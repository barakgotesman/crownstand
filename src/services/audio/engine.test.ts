import { describe, expect, it } from 'vitest'
import type { MusicPhase, SoundName } from './cues'
import { AudioEngine, MAX_VOICES, type AudioDeps, type HowlLike } from './engine'
import { SFX, SFX_RATE } from './sfx'

type Call = [method: string, ...args: unknown[]]

/** A Howl that only writes down what it was asked to do. */
class FakeHowl implements HowlLike {
  readonly calls: Call[] = []
  private nextId = 1
  constructor(readonly url: string, readonly loop: boolean) {}
  play(id?: number): number {
    this.calls.push(['play', id])
    return id ?? this.nextId++
  }
  pause(id?: number): void {
    this.calls.push(['pause', id])
  }
  stop(id?: number): void {
    this.calls.push(['stop', id])
  }
  volume(volume: number, id?: number): void {
    this.calls.push(['volume', volume, id])
  }
  rate(rate: number, id?: number): void {
    this.calls.push(['rate', rate, id])
  }
  stereo(pan: number, id?: number): void {
    this.calls.push(['stereo', pan, id])
  }
  fade(from: number, to: number, ms: number, id?: number): void {
    this.calls.push(['fade', from, to, ms, id])
  }
  unload(): void {
    this.calls.push(['unload'])
  }
  count(method: string): number {
    return this.calls.filter(([name]) => name === method).length
  }
  last(method: string): Call | undefined {
    return [...this.calls].reverse().find(([name]) => name === method)
  }
}

interface Harness {
  engine: AudioEngine
  howls: FakeHowl[]
  revoked: string[]
  clock: { now: number }
  random: { value: number }
  timers: { run: () => void; ms: number; cancelled: boolean }[]
  sfx: (name: SoundName) => FakeHowl
  layer: (phase: MusicPhase) => FakeHowl
}

/** An engine wired to fakes. Sound effect howls are created first, in the order of the SFX table. */
function harness(): Harness {
  const howls: FakeHowl[] = []
  const revoked: string[] = []
  const clock = { now: 0 }
  const random = { value: 0.5 }
  const timers: Harness['timers'] = []
  const names = Object.keys(SFX) as SoundName[]
  const deps: AudioDeps = {
    createHowl: (url, { loop }) => {
      const howl = new FakeHowl(url, loop)
      howls.push(howl)
      return howl
    },
    renderSfx: async () => Object.fromEntries(names.map((name) => [name, new Float32Array(SFX_RATE / 2)])) as Record<SoundName, Float32Array>,
    renderMusic: () => new Float32Array(100),
    toUrl: (_samples, rate) => `blob:${howls.length}-${rate}`,
    revokeUrl: (url) => void revoked.push(url),
    random: () => random.value,
    now: () => clock.now,
    yieldToBrowser: () => Promise.resolve(),
    later: (run, ms) => {
      const timer = { run, ms, cancelled: false }
      timers.push(timer)
      return () => {
        timer.cancelled = true
      }
    },
  }
  const engine = new AudioEngine(deps)
  const phases: MusicPhase[] = ['calm', 'tension', 'final']
  return {
    engine,
    howls,
    revoked,
    clock,
    random,
    timers,
    sfx: (name) => howls[names.indexOf(name)] as FakeHowl,
    layer: (phase) => howls[names.length + phases.indexOf(phase)] as FakeHowl,
  }
}

/** A harness with audio unlocked and every sound built. */
async function ready(): Promise<Harness> {
  const h = harness()
  h.engine.unlock()
  await h.engine.ready()
  return h
}

describe('AudioEngine effects', () => {
  it('makes no sound until the player has touched the page', async () => {
    const h = harness()
    h.engine.play({ name: 'coin.pickup' })
    expect(h.howls).toHaveLength(0)
    h.engine.unlock()
    await h.engine.ready()
    h.engine.play({ name: 'coin.pickup' })
    expect(h.sfx('coin.pickup').count('play')).toBe(1)
  })

  it('builds the effects and the three music layers once, however often it is unlocked', async () => {
    const h = await ready()
    h.engine.unlock()
    await h.engine.ready()
    expect(h.howls).toHaveLength(Object.keys(SFX).length + 3)
    expect(h.layer('calm').loop).toBe(true)
    expect(h.sfx('unit.hit').loop).toBe(false)
  })

  it('scales volume by the effects slider and by distance, and pans toward the source', async () => {
    const h = await ready()
    h.engine.setVolumes({ effects: 0.5 })
    h.engine.play({ name: 'unit.hit', position: { x: 20, z: 0 } }, { x: 0, z: 0 })
    const howl = h.sfx('unit.hit')
    const volume = howl.last('volume')?.[1] as number
    expect(volume).toBeLessThan(0.5)
    expect(volume).toBeGreaterThan(0)
    expect(howl.last('stereo')?.[1] as number).toBeGreaterThan(0)
  })

  it('varies the pitch a little each time, within the allowed range', async () => {
    const h = await ready()
    for (const value of [0, 1]) {
      h.random.value = value
      h.engine.play({ name: 'unit.hit' })
      h.clock.now += 5000
    }
    const rates = h.sfx('unit.hit').calls.filter(([m]) => m === 'rate').map(([, rate]) => rate as number)
    expect(rates[0]).toBeCloseTo(0.94)
    expect(rates[1]).toBeCloseTo(1.06)
  })

  it('caps the voices, silencing the oldest first', async () => {
    const h = await ready()
    for (let i = 0; i < MAX_VOICES + 2; i++) h.engine.play({ name: 'unit.hit' })
    const howl = h.sfx('unit.hit')
    expect(howl.count('play')).toBe(MAX_VOICES + 2)
    expect(howl.count('stop')).toBe(2)
    expect(howl.calls.filter(([m]) => m === 'stop').map(([, id]) => id)).toEqual([1, 2])
  })

  it('lets a voice go once its sound has finished, so quiet moments never hit the cap', async () => {
    const h = await ready()
    for (let i = 0; i < MAX_VOICES; i++) h.engine.play({ name: 'unit.hit' })
    h.clock.now += 10_000
    h.engine.play({ name: 'unit.hit' })
    expect(h.sfx('unit.hit').count('stop')).toBe(0)
  })

  it('is silent when muted or when the effects slider is at zero', async () => {
    const h = await ready()
    h.engine.setMuted(true)
    h.engine.play({ name: 'coin.pickup' })
    expect(h.sfx('coin.pickup').count('play')).toBe(0)
    h.engine.setMuted(false)
    h.engine.setVolumes({ effects: 0 })
    h.engine.play({ name: 'coin.pickup' })
    expect(h.sfx('coin.pickup').count('play')).toBe(0)
  })

  it('plays a tap for a button press and unlocks audio with it', async () => {
    const h = harness()
    h.engine.tap()
    await h.engine.ready()
    h.engine.tap()
    expect(h.sfx('ui.tap').count('play')).toBe(1)
  })
})

describe('AudioEngine music', () => {
  it('starts every layer together and brings up only the one for the mood', async () => {
    const h = await ready()
    h.engine.startMusic('calm')
    for (const phase of ['calm', 'tension', 'final'] as const) expect(h.layer(phase).count('play')).toBe(1)
    expect(h.layer('calm').last('fade')?.slice(1, 3)).toEqual([0, 0.3])
    expect(h.layer('tension').last('fade')?.[2]).toBe(0)
  })

  it('waits for the sounds to be built if the music is asked for early', async () => {
    const h = harness()
    h.engine.startMusic('tension')
    h.engine.unlock()
    await h.engine.ready()
    expect(h.layer('tension').count('play')).toBe(1)
    expect(h.layer('tension').last('fade')?.[2]).toBe(0.3)
  })

  it('crossfades to the next layer when the phase changes, and not when it does not', async () => {
    const h = await ready()
    h.engine.startMusic('calm')
    h.engine.setMusicPhase('calm')
    expect(h.layer('calm').count('fade')).toBe(1)
    h.engine.setMusicPhase('tension')
    expect(h.layer('calm').last('fade')?.slice(1, 3)).toEqual([0.3, 0])
    expect(h.layer('tension').last('fade')?.slice(1, 3)).toEqual([0, 0.3])
  })

  it('follows the music slider at once and goes silent when muted', async () => {
    const h = await ready()
    h.engine.startMusic('calm')
    h.engine.setVolumes({ music: 1 })
    expect(h.layer('calm').last('volume')?.[1]).toBe(0.5)
    h.engine.setMuted(true)
    expect(h.layer('calm').last('volume')?.[1]).toBe(0)
    h.engine.setMuted(false)
    expect(h.layer('calm').last('volume')?.[1]).toBe(0.5)
  })

  it('pauses while the tab is hidden and resumes when it is shown', async () => {
    const h = await ready()
    h.engine.startMusic('calm')
    h.engine.setHidden(true)
    expect(h.layer('calm').count('pause')).toBe(1)
    h.engine.setHidden(false)
    expect(h.layer('calm').calls.filter(([m, id]) => m === 'play' && id !== undefined)).toHaveLength(1)
  })

  it('fades out and then stops, and a restart cancels a pending stop', async () => {
    const h = await ready()
    h.engine.startMusic('calm')
    h.engine.stopMusic(500)
    expect(h.layer('calm').last('fade')?.slice(1, 4)).toEqual([0.3, 0, 500])
    expect(h.layer('calm').count('stop')).toBe(0)
    h.timers[0]?.run()
    expect(h.layer('calm').count('stop')).toBe(1)

    h.engine.startMusic('calm')
    h.engine.stopMusic(500)
    h.engine.startMusic('calm')
    expect(h.timers.at(-1)?.cancelled).toBe(true)
  })
})

describe('AudioEngine remounting', () => {
  it('brings the music back when it is asked for again during a fade out, without stopping it', async () => {
    const h = await ready()
    h.engine.startMusic('calm')
    h.engine.stopMusic(500)
    expect(h.layer('calm').last('fade')?.[2]).toBe(0)

    // The match screen mounted again before the fade finished.
    h.engine.startMusic('calm')
    expect(h.layer('calm').last('fade')?.slice(1, 3)).toEqual([0, 0.3])
    // The pending stop was cancelled, so the real clock never runs it.
    expect(h.timers[0]?.cancelled).toBe(true)
    expect(h.layer('calm').count('stop')).toBe(0)
    expect(h.layer('calm').count('play')).toBe(1)
  })

  it('survives the mount, unmount, mount of a development double render', async () => {
    const h = await ready()
    h.engine.startMusic('calm')
    h.engine.stopMusic()
    h.engine.startMusic('calm')
    h.engine.stopMusic()
    h.engine.startMusic('calm')
    expect(h.layer('calm').last('fade')?.[2]).toBe(0.3)
    expect(h.layer('tension').last('fade')?.[2]).toBe(0)
  })
})

describe('AudioEngine cleanup', () => {
  it('unloads every sound, frees every generated file and forgets the unlock', async () => {
    const h = await ready()
    h.engine.startMusic('calm')
    h.engine.dispose()
    expect(h.howls.every((howl) => howl.count('unload') === 1)).toBe(true)
    expect(h.revoked).toHaveLength(h.howls.length)
    h.engine.play({ name: 'coin.pickup' })
    expect(h.sfx('coin.pickup').count('play')).toBe(0)
  })

  it('listens for the first gesture and for the tab being hidden, and stops listening when detached', () => {
    const h = harness()
    const listeners = new Map<string, () => void>()
    const doc = { hidden: false, addEventListener: (type: string, fn: () => void) => void listeners.set(`doc:${type}`, fn), removeEventListener: (type: string) => void listeners.delete(`doc:${type}`) }
    const win = { addEventListener: (type: string, fn: () => void) => void listeners.set(`win:${type}`, fn), removeEventListener: (type: string) => void listeners.delete(`win:${type}`) }
    h.engine.attach({ win: win as never, doc: doc as never })
    expect([...listeners.keys()].sort()).toEqual(['doc:visibilitychange', 'win:keydown', 'win:pointerdown', 'win:touchend'])
    listeners.get('win:pointerdown')?.()
    expect(h.howls).toHaveLength(0)
    h.engine.detach()
    expect(listeners.size).toBe(0)
  })
})
