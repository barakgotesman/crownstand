import { describe, expect, it } from 'vitest'
import { dprRange, effectiveReducedMotion, sceneryShare, volumeFromPercent, volumePercent } from './settingsLogic'

describe('effectiveReducedMotion', () => {
  it('is on when either the game setting or the system asks for it', () => {
    expect(effectiveReducedMotion(false, false)).toBe(false)
    expect(effectiveReducedMotion(true, false)).toBe(true)
    expect(effectiveReducedMotion(false, true)).toBe(true)
    expect(effectiveReducedMotion(true, true)).toBe(true)
  })
})

describe('graphics quality', () => {
  it('caps the pixel ratio lower and draws less scenery on low', () => {
    expect(dprRange('low')[1]).toBeLessThan(dprRange('high')[1])
    expect(sceneryShare('low')).toBeLessThan(sceneryShare('high'))
    expect(sceneryShare('high')).toBe(1)
  })

  it('never lets the lowest pixel ratio pass the highest', () => {
    for (const quality of ['high', 'low'] as const) expect(dprRange(quality)[0]).toBeLessThanOrEqual(dprRange(quality)[1])
  })
})

describe('volume conversion', () => {
  it('round-trips a slider value and clamps stray ones', () => {
    expect(volumePercent(0.7)).toBe(70)
    expect(volumeFromPercent(70)).toBeCloseTo(0.7)
    expect(volumeFromPercent(150)).toBe(1)
    expect(volumeFromPercent(-5)).toBe(0)
  })
})
