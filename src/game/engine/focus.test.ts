import { describe, expect, it } from 'vitest'
import { MATCH } from '../config/match'
import { runCombat } from './combat'
import { createMatch } from './create'
import { applyFocus, pickFocus } from './focus'
import { drainEvents, stepMatch } from './step'
import { nearestEnemy } from './targeting'
import type { Command, GameState } from './types'
import { makeUnit } from './units'

const none = new Map<number, Command>()

/** Three warbands in a row: the player (0) at the origin, and rivals 1 and 2 close by, everyone else removed. */
function lineup(): GameState {
  const state = createMatch({ seed: 4, playerClass: 'longbowman' })
  state.map.obstacles = []
  state.map.water = []
  state.map.bridges = []
  state.chests = []
  state.coins = []
  state.creatures = []
  for (const warband of state.warbands) {
    if (warband.id > 2) {
      warband.units = []
      warband.routed = true
      warband.placement = 3
    }
  }
  const [player, left, right] = state.warbands
  if (!player || !left || !right) throw new Error('missing warbands')
  const place = (w: typeof player, x: number, z: number): void => {
    w.leader = { x, z }
    w.prevLeader = { x, z }
    for (const u of w.units) {
      u.pos = { x, z }
      u.prev = { x, z }
    }
  }
  place(player, 0, 0)
  place(left, 6, -3)
  place(right, 6, 3)
  return state
}

describe('pickFocus', () => {
  it('picks the warband of the enemy unit nearest to the tap', () => {
    const state = lineup()
    expect(pickFocus(state, 0, { x: 6, z: 2.5 })).toBe(2)
    expect(pickFocus(state, 0, { x: 6.5, z: -2 })).toBe(1)
  })

  it('does nothing when the tap is far from every enemy, or on the player\'s own units', () => {
    const state = lineup()
    expect(pickFocus(state, 0, { x: -20, z: 0 })).toBeUndefined()
    expect(pickFocus(state, 0, { x: 0, z: 0 })).toBeUndefined()
    expect(pickFocus(state, 0, { x: 6, z: 0 }, 1)).toBeUndefined()
  })

  it('lets go of a focus when the same warband is tapped again', () => {
    const state = lineup()
    const player = state.warbands[0]
    if (!player) throw new Error('no player')
    player.focus = 2
    expect(pickFocus(state, 0, { x: 6, z: 3 })).toBeNull()
    expect(pickFocus(state, 0, { x: 6, z: -3 })).toBe(1)
  })
})

describe('applyFocus', () => {
  it('sets, keeps and clears the focus from the command', () => {
    const state = lineup()
    const player = state.warbands[0]
    if (!player) throw new Error('no player')
    applyFocus(state, player, { move: { x: 0, z: 0 }, march: false, openChest: false, focus: 1 })
    expect(player.focus).toBe(1)
    applyFocus(state, player, { move: { x: 0, z: 0 }, march: false, openChest: false })
    expect(player.focus).toBe(1)
    applyFocus(state, player, { move: { x: 0, z: 0 }, march: false, openChest: false, focus: null })
    expect(player.focus).toBeNull()
  })

  it('drops a focus on a routed warband, on itself, or on one that is too far away', () => {
    const state = lineup()
    const [player, left, right] = state.warbands
    if (!player || !left || !right) throw new Error('missing warbands')
    const ask = (focus: number): void => applyFocus(state, player, { move: { x: 0, z: 0 }, march: false, openChest: false, focus })

    ask(0)
    expect(player.focus).toBeNull()
    right.leader = { x: MATCH.focusMaxDistance + 5, z: 0 }
    ask(2)
    expect(player.focus).toBeNull()
    left.routed = true
    ask(1)
    expect(player.focus).toBeNull()
  })
})

describe('target choice', () => {
  it('prefers the focused warband even when another enemy is nearer, and falls back when it is out of reach', () => {
    const state = lineup()
    const [player, left, right] = state.warbands
    if (!player || !left || !right) throw new Error('missing warbands')
    left.units.forEach((u) => (u.pos = { x: 2, z: 0 }))
    right.units.forEach((u) => (u.pos = { x: 6, z: 0 }))

    expect(nearestEnemy(state, 0, { x: 0, z: 0 }, 9)?.pos).toEqual({ x: 2, z: 0 })
    const focused = nearestEnemy(state, 0, { x: 0, z: 0 }, 9, 2)
    expect(focused?.kind === 'unit' && focused.warband.id).toBe(2)
    expect(nearestEnemy(state, 0, { x: 0, z: 0 }, 5, 2)?.pos).toEqual({ x: 2, z: 0 })
  })
})

describe('units fighting a target', () => {
  it('remember where their foe stands while the warband stands still, and forget it when it moves', () => {
    const state = lineup()
    const [player, left] = state.warbands
    if (!player || !left) throw new Error('missing warbands')
    player.units.push(makeUnit(state, player, 'longbowman', false, player.leader))
    runCombat(state, MATCH.dt)
    const unit = player.units[0]
    expect(unit?.target).not.toBeNull()
    expect(unit?.target?.x).toBeCloseTo(6)

    player.moving = true
    runCombat(state, MATCH.dt)
    expect(unit?.target).toBeNull()
  })

  it('shoot the focused warband first and report which unit was hit', () => {
    const state = lineup()
    const player = state.warbands[0]
    if (!player) throw new Error('no player')
    const focusRight: Command = { move: { x: 0, z: 0 }, march: false, openChest: false, focus: 2 }
    stepMatch(state, new Map([[0, focusRight]]))
    for (let i = 0; i < 40; i++) stepMatch(state, none)
    const attacks = drainEvents(state).filter((e) => e.type === 'attack' && e.warbandId === 0)
    expect(attacks.length).toBeGreaterThan(0)
    for (const attack of attacks) {
      if (attack.type !== 'attack') continue
      expect(attack.to.z).toBeGreaterThan(0)
      expect(attack.targetUnitId).toBeDefined()
    }
  })

  it('stay deterministic: the same seed and the same taps give the same match', () => {
    const run = (): number => {
      const state = lineup()
      stepMatch(state, new Map([[0, { move: { x: 0, z: 0 }, march: false, openChest: false, focus: 1 }]]))
      for (let i = 0; i < 120; i++) stepMatch(state, none)
      return state.warbands.reduce((sum, w) => sum + w.units.reduce((hp, u) => hp + u.hp, 0), 0)
    }
    expect(run()).toBe(run())
  })
})
