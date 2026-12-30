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

describe.each(BIOME_IDS)('tone and rim light in %s', (biome) => {
  it('has a rim light and an exposure that stay sensible from calm to the last circle', () => {
    for (const progress of [0, 0.25, 0.5, 0.75, 1]) {
      const mood = moodFor(biome, progress)
      expect(mood.exposure).toBeGreaterThan(0.7)
      expect(mood.exposure).toBeLessThan(1.5)
      expect(mood.rimIntensity).toBeGreaterThan(0)
      expect(mood.rim).toMatch(/^#[0-9a-f]{6}$/)
      // The rim light stands behind the scene, opposite the key light, so it outlines forms.
      expect(Math.sign(mood.rimPosition[0])).toBe(-Math.sign(mood.keyPosition[0]))
      expect(Math.sign(mood.rimPosition[2])).toBe(-Math.sign(mood.keyPosition[2]))
    }
  })
})

describe('Wyrmpass keeps its mid-tones', () => {
  it('is exposed and lit lower than the other biomes so snow does not blow out to white', () => {
    const wyrmpass = moodFor('wyrmpass', 0)
    for (const other of ['kingsmead', 'drownedAbbey', 'ashenKeep'] as const) {
      expect(wyrmpass.exposure).toBeLessThan(moodFor(other, 0).exposure)
    }
    expect(wyrmpass.hemiIntensity * 1.0 + wyrmpass.keyIntensity).toBeLessThan(3)
  })
})
