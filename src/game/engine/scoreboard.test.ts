import { describe, expect, it } from 'vitest'
import { createMatch } from './create'
import { scoreboard, warbandPower } from './scoreboard'
import { makeUnit } from './units'

describe('warbandPower', () => {
  it('grows with more units, higher ranks and Knights', () => {
    const state = createMatch({ seed: 5, playerClass: 'shieldman' })
    const warband = state.warbands[0]
    if (!warband) throw new Error('no warband')
    const lone = warbandPower(warband)
    warband.units.push(makeUnit(state, warband, 'longbowman', false, warband.leader))
    const two = warbandPower(warband)
    expect(two).toBeGreaterThan(lone)
    warband.units.push(makeUnit(state, warband, 'longbowman', true, warband.leader))
    expect(warbandPower(warband)).toBeGreaterThan(two * 1.5)
    warband.ranks.longbowman = 3
    expect(warbandPower(warband)).toBeGreaterThan(two * 1.5)
  })

  it('drops as units are hurt', () => {
    const state = createMatch({ seed: 5, playerClass: 'shieldman' })
    const warband = state.warbands[0]
    const unit = warband?.units[0]
    if (!warband || !unit) throw new Error('no unit')
    const before = warbandPower(warband)
    unit.hp /= 2
    expect(warbandPower(warband)).toBeLessThan(before)
  })
})

describe('scoreboard', () => {
  it('lists the three strongest standing warbands in order', () => {
    const state = createMatch({ seed: 5, playerClass: 'peddler' })
    const [a, b, c] = [state.warbands[3], state.warbands[5], state.warbands[7]]
    if (!a || !b || !c) throw new Error('missing warbands')
    for (const [warband, extra] of [[a, 5], [b, 3], [c, 1]] as const) {
      for (let i = 0; i < extra; i++) warband.units.push(makeUnit(state, warband, 'shieldman', false, warband.leader))
    }
    const rows = scoreboard(state, 0)
    expect(rows.slice(0, 3).map((r) => r.warbandId)).toEqual([3, 5, 7])
    expect(rows.slice(0, 3).map((r) => r.rank)).toEqual([1, 2, 3])
    for (let i = 1; i < 3; i++) expect(rows[i - 1]?.power).toBeGreaterThanOrEqual(rows[i]?.power ?? 0)
  })

  it('lists only the top three, even when the player is not among them', () => {
    const state = createMatch({ seed: 5, playerClass: 'peddler' })
    for (const warband of state.warbands) {
      const extra = warband.isPlayer ? 0 : 3
      for (let i = 0; i < extra; i++) warband.units.push(makeUnit(state, warband, 'shieldman', false, warband.leader))
    }
    const rows = scoreboard(state, 0)
    expect(rows).toHaveLength(3)
    expect(rows.some((r) => r.isPlayer)).toBe(false)
  })

  it('leaves routed warbands out and does not list the player once routed', () => {
    const state = createMatch({ seed: 5, playerClass: 'peddler' })
    const strongest = scoreboard(state, 0)[0]
    const victim = state.warbands.find((w) => w.id === strongest?.warbandId)
    if (!victim) throw new Error('no warband')
    victim.routed = true
    victim.units = []
    expect(scoreboard(state, 0).some((r) => r.warbandId === victim.id)).toBe(false)

    const player = state.warbands[0]
    if (!player) throw new Error('no player')
    player.routed = true
    player.units = []
    expect(scoreboard(state, 0).some((r) => r.isPlayer)).toBe(false)
  })

  it('breaks ties the same way every time', () => {
    const state = createMatch({ seed: 5, playerClass: 'peddler' })
    for (const warband of state.warbands) warband.units = warband.units.slice(0, 1)
    expect(scoreboard(state, 0)).toEqual(scoreboard(state, 0))
  })
})
