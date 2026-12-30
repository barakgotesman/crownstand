import { describe, expect, it } from 'vitest'
import { createBots } from '@/game/ai/bot'
import { MATCH, TIDE } from '@/game/config/match'
import { chestPrice, tryOpenChest } from '@/game/engine/chests'
import { createMatch } from '@/game/engine/create'
import { createRng } from '@/game/engine/rng'
import { drainEvents, stepMatch } from '@/game/engine/step'
import type { Command, GameState } from '@/game/engine/types'
import { applyKnighting, makeUnit } from '@/game/engine/units'

const NO_COMMANDS = new Map<number, Command>()

/** A match with every bot removed from the arena except warbands 0 and 1, placed face to face. */
function duel(): GameState {
  const state = createMatch({ seed: 1, playerClass: 'longbowman' })
  state.chests = []
  state.coins = []
  state.creatures = []
  // An empty arena: a duel is about combat, not about walking around the terrain.
  state.map.obstacles = []
  state.map.water = []
  state.map.bridges = []
  state.map.landmark = { ...state.map.landmark, pos: { x: 500, z: 500 } }
  for (const warband of state.warbands) {
    if (warband.id > 1) {
      warband.units = []
      warband.routed = true
      warband.placement = 3
    }
  }
  const [a, b] = state.warbands
  if (!a || !b) throw new Error('missing warbands')
  a.leader = { x: 0, z: 0 }
  b.leader = { x: 5, z: 0 }
  for (const w of [a, b]) w.units.forEach((u) => (u.pos = { ...w.leader }))
  return state
}

describe('rng', () => {
  it('is deterministic per seed', () => {
    const a = createRng(7)
    const b = createRng(7)
    expect([a.next(), a.next(), a.next()]).toEqual([b.next(), b.next(), b.next()])
    expect(createRng(8).next()).not.toBe(createRng(7).next())
  })
})

describe('createMatch', () => {
  it('builds ten warbands with one unit and a little coin each', () => {
    const state = createMatch({ seed: 3, playerClass: 'shieldman' })
    expect(state.warbands).toHaveLength(10)
    expect(state.warbands[0]?.isPlayer).toBe(true)
    expect(state.warbands[0]?.units[0]?.classId).toBe('shieldman')
    for (const w of state.warbands) {
      expect(w.units).toHaveLength(1)
      expect(w.coin).toBe(MATCH.startCoin)
    }
  })

  it('picks the final circle center inside the middle third', () => {
    for (let seed = 0; seed < 50; seed++) {
      const { tide, arenaRadius } = createMatch({ seed, playerClass: null })
      expect(Math.hypot(tide.finalCenter.x, tide.finalCenter.z)).toBeLessThanOrEqual(
        arenaRadius * TIDE.finalCenterMaxFraction,
      )
    }
  })
})

describe('move or fight', () => {
  it('attacks only while standing still', () => {
    const moving = duel()
    const toward: Command = { move: { x: 0, z: 1 }, march: false, openChest: false }
    stepMatch(moving, new Map([[0, toward], [1, toward]]))
    expect(drainEvents(moving).some((e) => e.type === 'attack')).toBe(false)

    const standing = duel()
    stepMatch(standing, NO_COMMANDS)
    expect(drainEvents(standing).some((e) => e.type === 'attack')).toBe(true)
  })

  it('marching is faster than walking and drains the meter', () => {
    const walk = duel()
    const march = duel()
    const right: Command = { move: { x: -1, z: 0 }, march: false, openChest: false }
    stepMatch(walk, new Map([[0, right]]))
    stepMatch(march, new Map([[0, { ...right, march: true }]]))
    expect(Math.abs(march.warbands[0]?.leader.x ?? 0)).toBeGreaterThan(Math.abs(walk.warbands[0]?.leader.x ?? 0))
    expect(march.warbands[0]?.march).toBeLessThan(1)
  })
})

describe('chests', () => {
  it('cost 3 + 2 per unit', () => {
    expect(chestPrice(1)).toBe(5)
    expect(chestPrice(4)).toBe(11)
  })

  it('refuse to open when the warband cannot pay', () => {
    const state = createMatch({ seed: 2, playerClass: 'peddler' })
    const warband = state.warbands[0]
    if (!warband) throw new Error('no warband')
    state.chests = [{ id: 999, pos: { ...warband.leader } }]
    warband.coin = chestPrice(1) - 1
    expect(tryOpenChest(state, warband)).toBe(false)
    expect(state.chests).toHaveLength(1)
  })

  it('open for coin and give a unit or a rank', () => {
    const state = createMatch({ seed: 2, playerClass: 'peddler' })
    const warband = state.warbands[0]
    if (!warband) throw new Error('no warband')
    state.chests = [{ id: 999, pos: { ...warband.leader } }]
    warband.coin = 20
    expect(tryOpenChest(state, warband)).toBe(true)
    expect(state.chests).toHaveLength(0)
    expect(warband.coin).toBe(20 - chestPrice(1))
    const grewOrRanked = warband.units.length === 2 || Object.values(warband.ranks).some((r) => r === 2)
    expect(grewOrRanked).toBe(true)
  })
})

describe('knighting', () => {
  it('merges three base units of a class into one Knight', () => {
    const state = createMatch({ seed: 4, playerClass: 'shieldman' })
    const warband = state.warbands[0]
    if (!warband) throw new Error('no warband')
    warband.units.push(makeUnit(state, warband, 'shieldman', false, warband.leader))
    warband.units.push(makeUnit(state, warband, 'shieldman', false, warband.leader))
    applyKnighting(state, warband)
    expect(warband.units).toHaveLength(1)
    expect(warband.units[0]?.knight).toBe(true)
    expect(chestPrice(warband.units.length)).toBe(5)
  })
})

describe('the Cinder Tide', () => {
  it('burns units outside the safe circle', () => {
    const state = createMatch({ seed: 5, playerClass: 'shieldman' })
    const warband = state.warbands[0]
    const unit = warband?.units[0]
    if (!warband || !unit) throw new Error('no unit')
    state.time = TIDE.shrinkEndSeconds
    warband.leader = { x: 30, z: 0 }
    unit.pos = { x: 30, z: 0 }
    const before = unit.hp
    stepMatch(state, NO_COMMANDS)
    expect(unit.hp).toBeLessThan(before)
    expect(warband.burning).toBe(true)
  })
})

describe('bots', () => {
  it('escape the Tide when the circle closes on them', () => {
    const state = createMatch({ seed: 6, playerClass: null })
    const bots = createBots(6)
    state.time = TIDE.shrinkEndSeconds
    stepMatch(state, NO_COMMANDS)
    bots.think(state)
    const outside = state.warbands.filter((w) => !w.routed)
    expect(outside.length).toBeGreaterThan(0)
    expect(outside.every((w) => bots.modeOf(w.id) === 'escapeTide')).toBe(true)
  })
})
