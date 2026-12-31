import { describe, expect, it } from 'vitest'
import { MATCH } from '../config/match'
import { removeDead, unitDropValue } from './combat'
import { createMatch } from './create'

describe('unitDropValue', () => {
  it('pays more for a Knight and for each rank the class has risen', () => {
    const state = createMatch({ seed: 2, playerClass: 'shieldman' })
    const warband = state.warbands[0]!
    const unit = warband.units[0]!
    warband.ranks[unit.classId] = 1
    expect(unitDropValue(unit, warband)).toBe(MATCH.unitDropValue)
    warband.ranks[unit.classId] = 3
    expect(unitDropValue(unit, warband)).toBe(MATCH.unitDropValue + 2 * MATCH.rankDropBonus)
    unit.knight = true
    expect(unitDropValue(unit, warband)).toBe(MATCH.knightDropValue + 2 * MATCH.rankDropBonus)
  })
})

describe('removeDead', () => {
  it('leaves coin worth the unit\'s rarity where it fell', () => {
    const state = createMatch({ seed: 2, playerClass: 'shieldman' })
    const warband = state.warbands[0]!
    const unit = warband.units[0]!
    warband.ranks[unit.classId] = 2
    unit.hp = 0
    const before = state.coins.length
    removeDead(state)
    const drop = state.coins[before]
    expect(drop?.value).toBe(MATCH.unitDropValue + MATCH.rankDropBonus)
    expect(drop?.pos).toEqual(unit.pos)
  })
})
