import { describe, expect, it } from 'vitest'
import { MATCH } from '../config/match'
import { createMatch } from './create'
import { stepMatch } from './step'
import type { Command, GameState, Warband } from './types'

const MARCH: Command = { move: { x: 1, z: 0 }, march: true, openChest: false }

/** A match with nothing but the player on an empty field, ready to walk east. */
function field(): { state: GameState; player: Warband } {
  const state = createMatch({ seed: 4, playerClass: 'shieldman', biome: 'kingsmead' })
  state.map.obstacles = []
  state.map.patches = []
  state.map.water = []
  state.map.landmark = { ...state.map.landmark, pos: { x: 500, z: 500 } }
  state.chests = []
  state.coins = []
  state.creatures = []
  const player = state.warbands[0]
  if (!player) throw new Error('no player')
  player.leader = { x: -30, z: 0 }
  player.units.forEach((u) => (u.pos = { ...player.leader }))
  return { state, player }
}

/** Holds March for a number of steps and returns how many of them were really marching. */
function holdMarch(state: GameState, player: Warband, steps: number): number {
  let marching = 0
  for (let i = 0; i < steps; i++) {
    stepMatch(state, new Map([[0, MARCH]]))
    if (player.marching) marching++
  }
  return marching
}

describe('March meter', () => {
  it('drains while marching and stops when empty', () => {
    const { state, player } = field()
    holdMarch(state, player, Math.ceil(2.5 / MATCH.dt))
    expect(player.march).toBeLessThan(MATCH.marchResume)
    expect(player.marching).toBe(false)
  })

  it('cannot be held down all the time: after running dry it waits for the meter to recover', () => {
    const { state, player } = field()
    const seconds = 14
    const marching = holdMarch(state, player, Math.ceil(seconds / MATCH.dt))
    // A full meter lasts 2 seconds and recharges slowly; the share of time spent marching stays small.
    expect(marching * MATCH.dt).toBeLessThan(seconds * 0.45)
    expect(marching * MATCH.dt).toBeGreaterThan(1.5)
  })

  it('does not start a march below the resume level, and starts once the meter has recovered', () => {
    const { state, player } = field()
    player.march = MATCH.marchResume - 0.05
    stepMatch(state, new Map([[0, MARCH]]))
    expect(player.marching).toBe(false)
    player.march = MATCH.marchResume + 0.05
    stepMatch(state, new Map([[0, MARCH]]))
    expect(player.marching).toBe(true)
  })

  it('keeps a march going until the meter is empty, even below the resume level', () => {
    const { state, player } = field()
    player.march = MATCH.marchResume + 0.01
    stepMatch(state, new Map([[0, MARCH]]))
    expect(player.marching).toBe(true)
    player.march = 0.05
    stepMatch(state, new Map([[0, MARCH]]))
    expect(player.marching).toBe(true)
  })
})
