import { describe, expect, it } from 'vitest'
import { BIOME_IDS } from '../config/biomes'
import { mixHex, moodFor, tideProgress } from './lighting'

describe('mixHex', () => {
  it('returns the ends and the middle of a blend', () => {
    expect(mixHex('#000000', '#ffffff', 0)).toBe('#000000')
    expect(mixHex('#000000', '#ffffff', 1)).toBe('#ffffff')
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080')
  })

  it('clamps outside 0 to 1', () => {
    expect(mixHex('#102030', '#405060', -3)).toBe('#102030')
    expect(mixHex('#102030', '#405060', 9)).toBe('#405060')
  })
})

describe('tideProgress', () => {
  it('runs from calm to the final circle and jumps to 1 in sudden death', () => {
    expect(tideProgress(40, 40, 5, false)).toBe(0)
    expect(tideProgress(5, 40, 5, false)).toBe(1)
    expect(tideProgress(22.5, 40, 5, false)).toBeCloseTo(0.5, 5)
    expect(tideProgress(30, 40, 5, true)).toBe(1)
    expect(tideProgress(100, 40, 5, false)).toBe(0)
  })
})

describe.each(BIOME_IDS)('moodFor %s', (biome) => {
  it('is warm and bright at the start and harsh at the end', () => {
    const start = moodFor(biome, 0)
    const end = moodFor(biome, 1)
    expect(start.keyIntensity).toBeGreaterThan(end.keyIntensity)
    expect(start.hemiIntensity).toBeGreaterThan(end.hemiIntensity)
    expect(start.fogFar).toBeGreaterThan(end.fogFar)
    expect(start.fogNear).toBeGreaterThan(end.fogNear)
    // The end light is redder: more red than blue in the key color.
    const channel = (hex: string, i: number): number => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
    expect(channel(end.key, 0) - channel(end.key, 2)).toBeGreaterThan(channel(start.key, 0) - channel(start.key, 2) - 1)
  })

  it('changes smoothly and keeps valid colors and a sun above the horizon', () => {
    let previous = moodFor(biome, 0).keyIntensity
    for (let p = 0.05; p <= 1.0001; p += 0.05) {
      const mood = moodFor(biome, p)
      expect(Math.abs(mood.keyIntensity - previous)).toBeLessThan(0.2)
      previous = mood.keyIntensity
      for (const color of [mood.skyTop, mood.skyHorizon, mood.skyBelow, mood.fog, mood.hemiSky, mood.hemiGround, mood.key]) {
        expect(color).toMatch(/^#[0-9a-f]{6}$/)
      }
      expect(mood.keyPosition[1]).toBeGreaterThan(10)
    }
  })
})
