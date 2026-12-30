import { describe, expect, it } from 'vitest'
import { CLASS_IDS } from '@/game/config/classes'
import { unitStatBars } from '@/features/units/unitStats'

describe('unitStatBars', () => {
  it('keeps every bar between 0 and 1', () => {
    for (const id of CLASS_IDS) {
      for (const value of Object.values(unitStatBars(id))) {
        expect(value).toBeGreaterThan(0)
        expect(value).toBeLessThanOrEqual(1)
      }
    }
  })

  it('compares classes: the Shieldman is the toughest, the Longbowman reaches furthest', () => {
    expect(unitStatBars('shieldman').health).toBe(1)
    expect(unitStatBars('longbowman').reach).toBe(1)
    for (const id of CLASS_IDS) {
      expect(unitStatBars('shieldman').health).toBeGreaterThanOrEqual(unitStatBars(id).health)
      expect(unitStatBars('longbowman').reach).toBeGreaterThanOrEqual(unitStatBars(id).reach)
    }
  })

  it('counts splash toward the Alchemist damage bar', () => {
    expect(unitStatBars('alchemist').damage).toBe(1)
  })
})
