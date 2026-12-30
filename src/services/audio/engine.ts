import type { Vec2 } from '@/game/engine/types'
import type { MusicPhase, SoundCue, SoundName } from './cues'
import { MUSIC_RATE } from './music'
import { SFX_RATE } from './sfx'
import { placeSound } from './spatial'

/** The few things the engine asks of a Howl, so tests can stand in a fake. */
export interface HowlLike {
  play(id?: number): number
  pause(id?: number): unknown
  stop(id?: number): unknown
  volume(volume: number, id?: number): unknown
  rate(rate: number, id?: number): unknown
  stereo(pan: number, id?: number): unknown
  fade(from: number, to: number, durationMs: number, id?: number): unknown
  unload(): unknown
}

/** Everything the engine needs from the outside world; the real wiring lives in index.ts. */
export interface AudioDeps {
  createHowl(url: string, options: { loop: boolean }): HowlLike
  /** Builds every sound effect as mono samples at SFX_RATE. */
  renderSfx(): Promise<Record<SoundName, Float32Array>>
  /** Composes one layer of music as mono samples at MUSIC_RATE. */
  renderMusic(phase: MusicPhase): Float32Array
  toUrl(samples: Float32Array, sampleRate: number): string
  revokeUrl(url: string): void
  /** Randomness for pitch variation only; game rules never use it. */
  random(): number
  /** Milliseconds on a steady clock. */
  now(): number
  /** Lets the browser breathe between heavy steps. */
  yieldToBrowser(): Promise<void>
  /** Runs a function later and returns a way to cancel it. */
  later(run: () => void, ms: number): () => void
}

/** What the engine listens to: the page's window and document. */
export interface AudioEnvironment {
  win: Pick<Window, 'addEventListener' | 'removeEventListener'>
  doc: Pick<Document, 'addEventListener' | 'removeEventListener' | 'hidden'>
}

export interface Volumes {
  music: number
  effects: number
}

/** Most sound effects heard at once; a newer one silences the oldest. */
export const MAX_VOICES = 8
/** Music plays at this share of its slider, leaving room for effects over it. */
const MUSIC_GAIN = 0.5
/** How long the layers take to crossfade, and to fade out at the end. */
const CROSSFADE_MS = 1500
const FADE_OUT_MS = 900
/** How far a sound's pitch may wander each time, so repeated hits do not tire the ear. */
const PITCH_WANDER = 0.06
const TAP_PITCH_WANDER = 0.03
const ORIGIN: Vec2 = { x: 0, z: 0 }

interface Sfx {
  howl: HowlLike
  seconds: number
}

interface Layer {
  howl: HowlLike
  /** Id of the playing sound, or null while it is stopped. */
  id: number | null
  /** The volume the layer is at or fading to. */
  level: number
}

interface Voice {
  howl: HowlLike
  id: number
  endsAt: number
}

/**
 * The sound engine: named sound effects and three crossfading layers of music over Howler.
 * Nothing plays until the player has touched the page once, effects are placed by where they
 * happened, voices are capped, and everything pauses when the tab is hidden.
 */
export class AudioEngine {
  private readonly sfx = new Map<SoundName, Sfx>()
  private readonly layers = new Map<MusicPhase, Layer>()
  private readonly urls: string[] = []
  private voices: Voice[] = []
  private volumes: Volumes = { music: 0.6, effects: 0.8 }
  private muted = false
  private unlocked = false
  private prepared = false
  private preparing: Promise<void> | null = null
  private musicWanted = false
  private musicPlaying = false
  private hidden = false
  private phase: MusicPhase = 'calm'
  private cancelStop: (() => void) | null = null
  private detachListeners: (() => void) | null = null

  /** @param deps - The outside world: Howler, the sample builders and the clock. */
  constructor(private readonly deps: AudioDeps) {}

  /**
   * Allows sound. Call from a user gesture (a tap or a key); the first call starts building the
   * sounds in the background so the first effects are ready moments later.
   */
  unlock(): void {
    if (this.unlocked) return
    this.unlocked = true
    this.preparing = this.prepare()
  }

  /** Resolves once the sounds are built; for tests and for waiting before the first play. */
  ready(): Promise<void> {
    return this.preparing ?? Promise.resolve()
  }

  /**
   * Plays a named effect, quieter and to one side when it happened away from the player.
   * @param cue - What to play and where it happened.
   * @param listener - Where the player's warband is.
   */
  play(cue: SoundCue, listener: Vec2 = ORIGIN): void {
    if (!this.prepared || this.muted || this.volumes.effects <= 0) return
    const sound = this.sfx.get(cue.name)
    if (!sound) return

    const now = this.deps.now()
    this.voices = this.voices.filter((voice) => voice.endsAt > now)
    while (this.voices.length >= MAX_VOICES) {
      const oldest = this.voices.shift()
      oldest?.howl.stop(oldest.id)
    }

    const { gain, pan } = placeSound(listener, cue.position)
    const wander = cue.name === 'ui.tap' ? TAP_PITCH_WANDER : PITCH_WANDER
    const rate = 1 + (this.deps.random() * 2 - 1) * wander
    const id = sound.howl.play()
    sound.howl.volume(this.volumes.effects * gain, id)
    sound.howl.rate(rate, id)
    sound.howl.stereo(pan, id)
    this.voices.push({ howl: sound.howl, id, endsAt: now + (sound.seconds / rate) * 1000 })
  }

  /** The sound of a button press. Unlocks audio, since a press is a user gesture. */
  tap(): void {
    this.unlock()
    this.play({ name: 'ui.tap' })
  }

  /**
   * Starts the music, fading in the layer for the current mood.
   * @param phase - Layer to start on.
   */
  startMusic(phase: MusicPhase): void {
    this.cancelStop?.()
    this.cancelStop = null
    this.musicWanted = true
    this.phase = phase
    if (!this.prepared) return
    // If a fade-out was under way (the screen remounted), bring the layers back up instead.
    if (this.musicPlaying) this.applyLevels(CROSSFADE_MS)
    else this.beginMusic()
  }

  /**
   * Crossfades to another layer of the music.
   * @param phase - Layer to bring up.
   */
  setMusicPhase(phase: MusicPhase): void {
    if (phase === this.phase) return
    this.phase = phase
    if (this.musicPlaying) this.applyLevels(CROSSFADE_MS)
  }

  /**
   * Fades the music out and stops it.
   * @param fadeMs - Length of the fade.
   */
  stopMusic(fadeMs: number = FADE_OUT_MS): void {
    this.musicWanted = false
    if (!this.musicPlaying) return
    for (const layer of this.layers.values()) this.fadeLayer(layer, 0, fadeMs)
    this.cancelStop?.()
    this.cancelStop = this.deps.later(() => {
      for (const layer of this.layers.values()) {
        if (layer.id !== null) layer.howl.stop(layer.id)
        layer.id = null
      }
      this.musicPlaying = false
      this.cancelStop = null
    }, fadeMs)
  }

  /** Sets the music and effects volumes (0 to 1); the music follows at once. */
  setVolumes(volumes: Partial<Volumes>): void {
    const clamp = (value: number): number => Math.min(1, Math.max(0, value))
    this.volumes = { music: clamp(volumes.music ?? this.volumes.music), effects: clamp(volumes.effects ?? this.volumes.effects) }
    this.applyLevels(0)
  }

  /** Mutes or unmutes everything, keeping the chosen volumes. */
  setMuted(muted: boolean): void {
    this.muted = muted
    if (muted) this.silenceVoices()
    this.applyLevels(0)
  }

  /** Pauses the music while the tab is hidden and resumes it when it is shown again. */
  setHidden(hidden: boolean): void {
    if (hidden === this.hidden) return
    this.hidden = hidden
    if (!this.musicPlaying) return
    for (const layer of this.layers.values()) {
      if (layer.id === null) continue
      if (hidden) layer.howl.pause(layer.id)
      else layer.howl.play(layer.id)
    }
    if (hidden) this.silenceVoices()
  }

  /**
   * Starts listening for the first user gesture (which unlocks audio) and for the tab being
   * hidden or shown. Call `detach` or `dispose` to stop.
   * @param env - The page's window and document.
   */
  attach(env: AudioEnvironment): void {
    this.detach()
    const unlock = (): void => this.unlock()
    const visibility = (): void => this.setHidden(env.doc.hidden)
    const gestures = ['pointerdown', 'touchend', 'keydown'] as const
    for (const gesture of gestures) env.win.addEventListener(gesture, unlock)
    env.doc.addEventListener('visibilitychange', visibility)
    this.detachListeners = () => {
      for (const gesture of gestures) env.win.removeEventListener(gesture, unlock)
      env.doc.removeEventListener('visibilitychange', visibility)
    }
  }

  /** Stops listening for gestures and visibility. */
  detach(): void {
    this.detachListeners?.()
    this.detachListeners = null
  }

  /** Stops everything and frees every sound, so nothing is left running. */
  dispose(): void {
    this.detach()
    this.cancelStop?.()
    this.cancelStop = null
    this.silenceVoices()
    for (const layer of this.layers.values()) layer.howl.unload()
    for (const sound of this.sfx.values()) sound.howl.unload()
    for (const url of this.urls) this.deps.revokeUrl(url)
    this.layers.clear()
    this.sfx.clear()
    this.urls.length = 0
    this.unlocked = false
    this.prepared = false
    this.preparing = null
    this.musicWanted = false
    this.musicPlaying = false
    this.hidden = false
  }

  /** Builds the sound effects, then the music one layer at a time so the page never stalls long. */
  private async prepare(): Promise<void> {
    const effects = await this.deps.renderSfx()
    for (const [name, samples] of Object.entries(effects) as [SoundName, Float32Array][]) {
      this.sfx.set(name, { howl: this.deps.createHowl(this.makeUrl(samples, SFX_RATE), { loop: false }), seconds: samples.length / SFX_RATE })
    }
    for (const phase of ['calm', 'tension', 'final'] as const) {
      await this.deps.yieldToBrowser()
      if (!this.unlocked) return
      const howl = this.deps.createHowl(this.makeUrl(this.deps.renderMusic(phase), MUSIC_RATE), { loop: true })
      this.layers.set(phase, { howl, id: null, level: 0 })
    }
    this.prepared = true
    if (this.musicWanted) this.beginMusic()
  }

  private makeUrl(samples: Float32Array, rate: number): string {
    const url = this.deps.toUrl(samples, rate)
    this.urls.push(url)
    return url
  }

  /** Starts every layer together, silent, so they stay in step, then brings up the current one. */
  private beginMusic(): void {
    if (this.musicPlaying) return
    for (const layer of this.layers.values()) {
      layer.id = layer.howl.play()
      layer.howl.volume(0, layer.id)
      layer.level = 0
      if (this.hidden) layer.howl.pause(layer.id)
    }
    this.musicPlaying = true
    this.applyLevels(CROSSFADE_MS)
  }

  /** Moves every layer to the volume its mood and the sliders call for. */
  private applyLevels(fadeMs: number): void {
    if (!this.musicPlaying) return
    for (const [phase, layer] of this.layers) {
      const target = !this.muted && phase === this.phase ? this.volumes.music * MUSIC_GAIN : 0
      this.fadeLayer(layer, target, fadeMs)
    }
  }

  private fadeLayer(layer: Layer, target: number, fadeMs: number): void {
    if (layer.id === null) return
    if (fadeMs > 0) layer.howl.fade(layer.level, target, fadeMs, layer.id)
    else layer.howl.volume(target, layer.id)
    layer.level = target
  }

  private silenceVoices(): void {
    for (const voice of this.voices) voice.howl.stop(voice.id)
    this.voices = []
  }
}
