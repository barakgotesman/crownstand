import { describe, expect, it } from 'vitest'
import { CLASS_IDS } from '../config/classes'
import { MATCH } from '../config/match'
import { pickNewUnitClass } from './chests'
import { createMatch } from './create'

describe('pickNewUnitClass', () => {
  it('favors a class the warband already has, by the configured weight', () => {
    const state = createMatch({ seed: 3, playerClass: 'herbalist' })
    const warband = state.warbands[0]
    if (!warband) throw new Error('no warband')
    const picks = { shieldman: 0, longbowman: 0, alchemist: 0, herbalist: 0, peddler: 0 }
    const rolls = 20_000
    for (let i = 0; i < rolls; i++) picks[pickNewUnitClass(state, warband)]++

    const weight = MATCH.ownedClassWeight
    const expectedOwned = weight / (weight + CLASS_IDS.length - 1)
    expect(picks.herbalist / rolls).toBeGreaterThan(expectedOwned - 0.02)
    expect(picks.herbalist / rolls).toBeLessThan(expectedOwned + 0.02)
    for (const id of CLASS_IDS) if (id !== 'herbalist') expect(picks[id]).toBeGreaterThan(0)
  })

  it('treats every class alike when the warband has no preference to follow', () => {
    const state = createMatch({ seed: 3, playerClass: 'herbalist' })
    const warband = state.warbands[0]
    if (!warband) throw new Error('no warband')
    warband.units = []
    const picks = new Set(Array.from({ length: 400 }, () => pickNewUnitClass(state, warband)))
    expect(picks.size).toBe(CLASS_IDS.length)
  })

  it('is deterministic for a seed', () => {
    const a = createMatch({ seed: 9, playerClass: 'peddler' })
    const b = createMatch({ seed: 9, playerClass: 'peddler' })
    const wa = a.warbands[0]
    const wb = b.warbands[0]
    if (!wa || !wb) throw new Error('no warband')
    expect(Array.from({ length: 30 }, () => pickNewUnitClass(a, wa))).toEqual(Array.from({ length: 30 }, () => pickNewUnitClass(b, wb)))
  })
})
