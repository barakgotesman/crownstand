import { Howl } from 'howler'
import type { SoundName } from './cues'
import { AudioEngine, type AudioDeps, type Volumes } from './engine'
import { renderMusicLoop } from './music'
import { SFX, mixSfx } from './sfx'
import { encodeWav } from './wav'

/**
 * Builds every sound effect with ZzFX. ZzFX opens an audio context when it loads, so it is only
 * loaded after the player's first tap, when the browser allows sound.
 */
async function renderSfx(): Promise<Record<SoundName, Float32Array>> {
  const { ZZFX } = await import('zzfx')
  const built = {} as Record<SoundName, Float32Array>
  for (const name of Object.keys(SFX) as SoundName[]) {
    built[name] = mixSfx(SFX[name].map((layer) => ({ samples: ZZFX.buildSamples(...layer.params), at: layer.at })))
  }
  return built
}

const deps: AudioDeps = {
  createHowl: (url, { loop }) => new Howl({ src: [url], format: ['wav'], loop }),
  renderSfx,
  renderMusic: renderMusicLoop,
  toUrl: (samples, sampleRate) => URL.createObjectURL(new Blob([encodeWav(samples, sampleRate).buffer as ArrayBuffer], { type: 'audio/wav' })),
  revokeUrl: (url) => URL.revokeObjectURL(url),
  random: () => Math.random(),
  now: () => performance.now(),
  yieldToBrowser: () => new Promise((resolve) => window.setTimeout(resolve, 0)),
  later: (run, ms) => {
    const timer = window.setTimeout(run, ms)
    return () => window.clearTimeout(timer)
  },
}

/** The game's one sound engine. Everything else asks it for sounds by name. */
export const audio = new AudioEngine(deps)

/**
 * Sets the music and effects volumes.
 * @param volumes - New values from 0 to 1; leave one out to keep it.
 */
export function setVolumes(volumes: Partial<Volumes>): void {
  audio.setVolumes(volumes)
}

/**
 * Mutes or unmutes all sound, keeping the volumes.
 * @param muted - True to silence everything.
 */
export function setMuted(muted: boolean): void {
  audio.setMuted(muted)
}

export type { MusicPhase, SoundCue, SoundName } from './cues'
export { gameEventToSound, musicPhaseFor } from './cues'
