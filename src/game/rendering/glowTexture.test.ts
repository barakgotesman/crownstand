import { describe, expect, it } from 'vitest'
import { glowPixels, glowTexture, glowValue, GLOW_SIZE, type GlowKind } from './glowTexture'

const KINDS: GlowKind[] = ['soft', 'star', 'streak', 'ring', 'flame']

describe('glowValue', () => {
  it.each(KINDS)('stays between 0 and 1 and fades to nothing at the edge: %s', (kind) => {
    for (let i = -10; i <= 10; i++) {
      for (let j = -10; j <= 10; j++) {
        const v = glowValue(kind, i / 10, j / 10)
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThanOrEqual(1)
      }
    }
    // A sprite must never show a hard square: the border of the texture is dark.
    for (let i = -10; i <= 10; i++) {
      expect(glowValue(kind, i / 10, -1)).toBeLessThan(0.02)
      expect(glowValue(kind, i / 10, 1)).toBeLessThan(0.02)
      expect(glowValue(kind, -1, i / 10)).toBeLessThan(0.02)
      expect(glowValue(kind, 1, i / 10)).toBeLessThan(0.02)
    }
  })

  it('makes the soft glow brightest in the middle and smoothly dimmer outward', () => {
    expect(glowValue('soft', 0, 0)).toBeGreaterThan(0.9)
    const ramp = [0, 0.2, 0.4, 0.6, 0.8].map((r) => glowValue('soft', r, 0))
    for (let i = 1; i < ramp.length; i++) expect(ramp[i]).toBeLessThan(ramp[i - 1] ?? 1)
  })

  it('gives the star four arms and dark corners', () => {
    expect(glowValue('star', 0.5, 0)).toBeGreaterThan(0.15)
    expect(glowValue('star', 0, 0.5)).toBeGreaterThan(0.15)
    expect(glowValue('star', 0.5, 0.5)).toBeLessThan(glowValue('star', 0.5, 0) / 2)
  })

  it('stretches the streak along x, not y', () => {
    expect(glowValue('streak', 0.5, 0)).toBeGreaterThan(glowValue('streak', 0, 0.3))
  })

  it('draws the ring as an outline: dark in the middle, bright near the rim', () => {
    expect(glowValue('ring', 0, 0)).toBeLessThan(0.02)
    expect(glowValue('ring', 0.8, 0)).toBeGreaterThan(0.9)
  })

  it('widens the flame toward its base', () => {
    expect(glowValue('flame', 0.15, -0.5)).toBeGreaterThan(glowValue('flame', 0.15, 0.6))
  })
})

describe('glowPixels and glowTexture', () => {
  it('writes white pixels whose alpha carries the shape', () => {
    const data = glowPixels('soft', 16)
    expect(data).toHaveLength(16 * 16 * 4)
    expect(data[0]).toBe(255)
    const center = (8 * 16 + 8) * 4
    expect(data[center + 3]).toBeGreaterThan(200)
    expect(data[3]).toBe(0)
  })

  it('is symmetric left to right for the round shapes', () => {
    const size = 16
    const data = glowPixels('soft', size)
    for (let row = 0; row < size; row++) {
      expect(data[(row * size + 2) * 4 + 3]).toBe(data[(row * size + (size - 3)) * 4 + 3])
    }
  })

  it('creates a small texture that can be freed', () => {
    const texture = glowTexture('star')
    expect(texture.image.width).toBe(GLOW_SIZE)
    expect(() => texture.dispose()).not.toThrow()
  })
})
