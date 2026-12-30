import { describe, expect, it } from 'vitest'
import { isTap, TAP_MAX_MS, TAP_MAX_TRAVEL } from './tap'

const down = { x: 100, y: 100, time: 0 }

describe('isTap', () => {
  it('counts a short, still touch as a tap', () => {
    expect(isTap(down, { x: 102, y: 99, time: 120 })).toBe(true)
  })

  it('does not count a drag, which is steering', () => {
    expect(isTap(down, { x: 100 + TAP_MAX_TRAVEL + 1, y: 100, time: 100 })).toBe(false)
    expect(isTap(down, { x: 100, y: 160, time: 100 })).toBe(false)
  })

  it('does not count a long press', () => {
    expect(isTap(down, { x: 100, y: 100, time: TAP_MAX_MS + 1 })).toBe(false)
  })

  it('allows the limits themselves', () => {
    expect(isTap(down, { x: 100 + TAP_MAX_TRAVEL, y: 100, time: TAP_MAX_MS })).toBe(true)
  })
})
