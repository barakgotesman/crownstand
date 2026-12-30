import { describe, expect, it } from 'vitest'
import type { MusicPhase } from './cues'
import { MUSIC_RATE, TEMPO, loopLength, renderMusicLoop } from './music'

const PHASES: MusicPhase[] = ['calm', 'tension', 'final']

/** Average loudness of a loop. */
const rms = (loop: Float32Array): number => Math.sqrt(loop.reduce((sum, v) => sum + v * v, 0) / loop.length)

describe('renderMusicLoop', () => {
  const loops = Object.fromEntries(PHASES.map((phase) => [phase, renderMusicLoop(phase)])) as Record<MusicPhase, Float32Array>

  it.each(PHASES)('makes a loop of exactly eight bars for the %s layer', (phase) => {
    const bars = (loops[phase].length / MUSIC_RATE) * (TEMPO[phase] / 60) / 4
    expect(loops[phase].length).toBe(loopLength(phase))
    expect(bars).toBeCloseTo(8, 2)
  })

  it.each(PHASES)('stays finite, audible and under the peak limit in the %s layer', (phase) => {
    const loop = loops[phase]
    expect(loop.every(Number.isFinite)).toBe(true)
    const loudest = loop.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
    expect(loudest).toBeCloseTo(0.8, 3)
    expect(rms(loop)).toBeGreaterThan(0.02)
  })

  it('is identical every time, because it never uses the global random generator', () => {
    expect(renderMusicLoop('calm')).toEqual(loops.calm)
  })

  it('gets faster and denser as the match grows tenser', () => {
    expect(TEMPO.tension).toBeGreaterThan(TEMPO.calm)
    expect(TEMPO.final).toBeGreaterThan(TEMPO.tension)
    expect(loops.final.length).toBeLessThan(loops.calm.length)
    expect(rms(loops.tension)).toBeGreaterThan(rms(loops.calm))
    expect(rms(loops.final)).toBeGreaterThan(rms(loops.calm))
  })

  it('ends close to where it begins in level, so the loop does not click', () => {
    for (const phase of PHASES) {
      const loop = loops[phase]
      const jump = Math.abs((loop[0] ?? 0) - (loop[loop.length - 1] ?? 0))
      expect(jump).toBeLessThan(0.3)
    }
  })
})
