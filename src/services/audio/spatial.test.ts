import { describe, expect, it } from 'vitest'
import { placeSound } from './spatial'

const listener = { x: 0, z: 0 }

describe('placeSound', () => {
  it('plays sounds with no place at full volume, in the middle', () => {
    expect(placeSound(listener, undefined)).toEqual({ gain: 1, pan: 0 })
  })

  it('is loudest close by and fades with distance, never to silence', () => {
    const near = placeSound(listener, { x: 2, z: 1 }).gain
    const middle = placeSound(listener, { x: 0, z: 25 }).gain
    const far = placeSound(listener, { x: 0, z: 200 }).gain
    expect(near).toBe(1)
    expect(middle).toBeLessThan(near)
    expect(far).toBeLessThan(middle)
    expect(far).toBeGreaterThan(0)
  })

  it('pans toward the side the sound came from, and stays inside the ear limits', () => {
    expect(placeSound(listener, { x: -20, z: 0 }).pan).toBeLessThan(0)
    expect(placeSound(listener, { x: 20, z: 0 }).pan).toBeGreaterThan(0)
    expect(placeSound(listener, { x: 0, z: 20 }).pan).toBe(0)
    expect(Math.abs(placeSound(listener, { x: 900, z: 0 }).pan)).toBeLessThanOrEqual(0.7)
  })
})
