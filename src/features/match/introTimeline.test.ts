import { describe, expect, it } from 'vitest'
import { INTRO_TIMING, introLength, introStage } from './introTimeline'

describe('introStage', () => {
  it('starts high with no number, then lands the camera before counting', () => {
    expect(introStage(0, false)).toEqual({ amount: 0, count: null, done: false })
    const midFlight = introStage(INTRO_TIMING.fly / 2, false)
    expect(midFlight.amount).toBeGreaterThan(0.5)
    expect(midFlight.amount).toBeLessThan(1)
    expect(midFlight.count).toBeNull()
  })

  it('counts 3, 2, 1 after the fly-in, then finishes', () => {
    const at = (seconds: number): number | null => introStage(INTRO_TIMING.fly + seconds, false).count
    expect(at(0)).toBe(3)
    expect(at(INTRO_TIMING.tick)).toBe(2)
    expect(at(INTRO_TIMING.tick * 2)).toBe(1)
    expect(introStage(introLength(false), false)).toEqual({ amount: 1, count: null, done: true })
  })

  it('never moves the camera backwards', () => {
    let last = 0
    for (let t = 0; t <= INTRO_TIMING.fly; t += 0.05) {
      const { amount } = introStage(t, false)
      expect(amount).toBeGreaterThanOrEqual(last)
      last = amount
    }
  })

  it('skips the fly-in and counts faster with reduced motion', () => {
    expect(introStage(0, true)).toEqual({ amount: 1, count: 3, done: false })
    expect(introLength(true)).toBeLessThan(introLength(false) / 2)
    expect(introStage(introLength(true), true).done).toBe(true)
  })
})
