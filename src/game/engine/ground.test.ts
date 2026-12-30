import { describe, expect, it } from 'vitest'
import { GROUND_SPEED } from '@/game/config/biomes'
import { MATCH } from '@/game/config/match'
import { createMatch } from '@/game/engine/create'
import { applyEmberDamage, groundSpeedFactor, pushOutOfObstacles } from '@/game/engine/ground'
import { stepMatch } from '@/game/engine/step'
import type { Command, GameState } from '@/game/engine/types'
import { distance } from '@/game/mapgen/geometry'

/** A match with the map cleared of everything but what a test adds. */
function emptyArena(): GameState {
  const state = createMatch({ seed: 4, playerClass: 'shieldman', biome: 'kingsmead' })
  state.map.obstacles = []
  state.map.patches = []
  state.map.water = []
  state.map.bridges = []
  state.map.landmark = { ...state.map.landmark, pos: { x: 500, z: 500 } }
  state.chests = []
  state.coins = []
  state.creatures = []
  return state
}

const walkEast = (state: GameState, seconds: number): void => {
  const east: Command = { move: { x: 1, z: 0 }, march: false, openChest: false }
  for (let i = 0; i < seconds / MATCH.dt; i++) stepMatch(state, new Map([[0, east]]))
}

describe('createMatch with a map', () => {
  it('starts every warband at a spawn and takes chests, coin and creatures from the map', () => {
    const state = createMatch({ seed: 21, playerClass: 'peddler', biome: 'wyrmpass' })
    expect(state.map.biome).toBe('wyrmpass')
    state.warbands.forEach((w, i) => expect(w.leader).toEqual(state.map.spawns[i]))
    expect(state.chests).toHaveLength(state.map.chests.length)
    expect(state.coins).toHaveLength(state.map.coins.length)
    expect(state.creatures).toHaveLength(state.map.imps.length + state.map.boars.length)
  })

  it('is deterministic for a seed and biome, and picks a biome when none is given', () => {
    const a = createMatch({ seed: 8, playerClass: null, biome: 'ashenKeep' })
    const b = createMatch({ seed: 8, playerClass: null, biome: 'ashenKeep' })
    expect(a.map).toEqual(b.map)
    expect(createMatch({ seed: 8, playerClass: null }).map.biome).toBeDefined()
  })
})

describe('obstacles', () => {
  it('push a point out to their edge', () => {
    const state = emptyArena()
    state.map.obstacles = [{ kind: 'hedge', pos: { x: 0, z: 0 }, radius: 2, rotation: 0 }]
    const pos = { x: 1, z: 0 }
    pushOutOfObstacles(pos, state.map)
    expect(distance(pos, { x: 0, z: 0 })).toBeCloseTo(2 + MATCH.bodyRadius)
  })

  it('stop a warband walking into them', () => {
    const state = emptyArena()
    const warband = state.warbands[0]
    if (!warband) throw new Error('no warband')
    warband.leader = { x: -10, z: 0 }
    warband.units.forEach((u) => (u.pos = { ...warband.leader }))
    state.map.obstacles = [{ kind: 'hedge', pos: { x: 0, z: 0.05 }, radius: 2, rotation: 0 }]
    walkEast(state, 6)
    // Six seconds is enough to cross the hedge at full speed, yet the leader never enters it.
    expect(distance(warband.leader, { x: 0, z: 0.05 })).toBeGreaterThanOrEqual(2 + MATCH.bodyRadius - 1e-6)
  })

  it('also block the landmark', () => {
    const state = emptyArena()
    const pos = { x: state.map.landmark.pos.x + 0.5, z: state.map.landmark.pos.z }
    state.map.landmark = { ...state.map.landmark, pos: { x: 0, z: 0 } }
    pushOutOfObstacles(pos, state.map)
    expect(distance(pos, { x: 0, z: 0 })).toBeGreaterThanOrEqual(state.map.landmark.radius)
  })
})

describe('special ground', () => {
  it('slows a warband in mire and speeds it up on ice', () => {
    const distanceWalked = (kind: 'mire' | 'ice' | null): number => {
      const state = emptyArena()
      const warband = state.warbands[0]
      if (!warband) throw new Error('no warband')
      warband.leader = { x: -25, z: 0 }
      warband.units.forEach((u) => (u.pos = { ...warband.leader }))
      if (kind) state.map.patches = [{ kind, pos: { x: -20, z: 0 }, radius: 30 }]
      walkEast(state, 2)
      return warband.leader.x + 25
    }
    const normal = distanceWalked(null)
    expect(distanceWalked('mire')).toBeCloseTo(normal * GROUND_SPEED.mire, 0)
    expect(distanceWalked('ice')).toBeCloseTo(normal * GROUND_SPEED.ice, 0)
    expect(groundSpeedFactor({ ...emptyArena().map, patches: [] }, { x: 0, z: 0 })).toBe(1)
  })

  it('burns units standing in an ember pit, and only them', () => {
    const state = emptyArena()
    const [inside, outside] = [state.warbands[0], state.warbands[1]]
    if (!inside || !outside) throw new Error('missing warbands')
    state.map.patches = [{ kind: 'embers', pos: { ...inside.leader }, radius: 3 }]
    const before = [inside.units[0]?.hp, outside.units[0]?.hp]
    applyEmberDamage(state, 1)
    expect(inside.units[0]?.hp).toBeCloseTo((before[0] ?? 0) - MATCH.emberDamagePerSecond)
    expect(outside.units[0]?.hp).toBe(before[1])
  })
})
