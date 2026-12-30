import { describe, expect, it } from 'vitest'
import { BIOME_IDS, BIOMES } from '@/game/config/biomes'
import { MAP } from '@/game/config/mapgen'
import { MATCH } from '@/game/config/match'
import { createBots } from '@/game/ai/bot'
import { createMatch } from '@/game/engine/create'
import { pushOutOfObstacles } from '@/game/engine/ground'
import { directionAround, pathClear, reachableSlot, stepAround } from '@/game/engine/navigation'
import { stepMatch } from '@/game/engine/step'
import { collectBlockers, edgeDistance, sampleWater, waterBlockers } from '@/game/mapgen/blockers'
import { distance } from '@/game/mapgen/geometry'
import { generateMap } from '@/game/mapgen'
import type { GameMap } from '@/game/mapgen/types'
import { buildWalkGrid, cellOf, floodDistances } from '@/game/mapgen/walkGrid'

const SEEDS = Array.from({ length: 24 }, (_, i) => i * 4217 + 3)

/** The same map with every bridge removed, so the water is a solid barrier. */
function withoutBridges(map: GameMap): GameMap {
  return { ...map, bridges: [] }
}

/** Whether the first spawn can walk to each other spawn on the given map. */
function reachableSpawns(map: GameMap): boolean[] {
  const grid = buildWalkGrid(collectBlockers(map), map.arenaRadius)
  const reached = floodDistances(grid, [cellOf(grid, map.spawns[0] ?? { x: 0, z: 0 })])
  return map.spawns.map((s) => reached[cellOf(grid, s)] !== -1)
}

describe.each(BIOME_IDS)('%s terrain', (biome) => {
  const maps = SEEDS.map((seed) => generateMap(seed, biome))

  it('has water with two to four crossings, each standing on the water', () => {
    for (const map of maps) {
      expect(map.water.length).toBeGreaterThanOrEqual(1)
      expect(map.bridges.length).toBeGreaterThanOrEqual(2)
      expect(map.bridges.length).toBeLessThanOrEqual(4)
      for (const bridge of map.bridges) {
        const water = map.water[0]
        if (!water) throw new Error('no water')
        const onWater = sampleWater(water, 0.5).some((p) => distance(p, bridge.pos) < 0.6)
        expect(onWater).toBe(true)
        expect(bridge.kind).toBe(BIOMES[biome].water.bridge)
      }
    }
  })

  it('keeps spawns, points of interest, chests and creatures on dry land', () => {
    for (const map of maps) {
      const water = waterBlockers(map)
      for (const spawn of map.spawns) expect(edgeDistance(spawn, water)).toBeGreaterThanOrEqual(MAP.waterSpawnClearance)
      for (const poi of map.pois) expect(edgeDistance(poi.pos, water)).toBeGreaterThanOrEqual(MAP.waterPoiClearance)
      for (const point of [...map.chests, ...map.creatures.map((c) => c.pos), ...map.coins]) expect(edgeDistance(point, water)).toBeGreaterThan(0.5)
    }
  })

  it('needs the bridges: without them the water cuts the arena in two', () => {
    for (const map of maps) {
      const walkable = reachableSpawns(withoutBridges(map))
      const landmark = buildWalkGrid(collectBlockers(withoutBridges(map)), map.arenaRadius)
      const reached = floodDistances(landmark, [cellOf(landmark, map.spawns[0] ?? { x: 0, z: 0 })])
      const inner = { x: map.landmark.pos.x + map.landmark.radius + 1.5, z: map.landmark.pos.z }
      // A river leaves some spawns on the far bank; a moat shuts the middle off from every spawn.
      const cutOff = walkable.some((ok) => !ok) || reached[cellOf(landmark, inner)] === -1
      expect(cutOff).toBe(true)
    }
  })

  it('can be crossed on foot: every spawn reaches every other over the bridges', () => {
    for (const map of maps) expect(reachableSpawns(map).every(Boolean)).toBe(true)
  })

  it('routes a walker from one spawn to the far side over a bridge without touching the water', () => {
    for (const map of maps.slice(0, 8)) {
      const water = waterBlockers(map)
      const apart = withoutBridges(map)
      const grid = buildWalkGrid(collectBlockers(apart), map.arenaRadius)
      const from = map.spawns[0]
      if (!from) throw new Error('no spawn')
      const reached = floodDistances(grid, [cellOf(grid, from)])
      // Pick a spawn the water cuts off; a moat map cuts off the landmark's front step instead.
      const cutOff = map.spawns.find((s) => reached[cellOf(grid, s)] === -1)
      const goal = cutOff ?? { x: map.landmark.pos.x + map.landmark.radius + 1.5, z: map.landmark.pos.z }
      const pos = { ...from }
      let steps = 0
      while (distance(pos, goal) > 1 && steps < 900) {
        stepAround(map, pos, goal, 0.3)
        pushOutOfObstacles(pos, map)
        steps++
      }
      expect(distance(pos, goal)).toBeLessThanOrEqual(1.5)
      // It crossed over a bridge, so it was never inside the water.
      expect(edgeDistance(pos, water)).toBeGreaterThan(-0.2)
    }
  })
})

describe('walls with passes', () => {
  it.each(['wyrmpass', 'ashenKeep'] as const)('%s has broken walls a warband can walk through', (biome) => {
    const spacing = MAP.wallPieceSpacing
    const maps = SEEDS.slice(0, 12).map((s) => generateMap(s, biome))
    const withPass = maps.filter((map) => {
      const pieces = map.obstacles.filter((o) => o.kind === BIOMES[biome].wall?.kind)
      expect(pieces.length).toBeGreaterThanOrEqual(8)
      // A pass is a place where two pieces of a wall stand apart with nothing between them.
      return pieces.some((a) =>
        pieces.some((b) => {
          const apart = distance(a.pos, b.pos)
          if (apart < spacing * 1.9 || apart > spacing * 6.1) return false
          const middle = { x: (a.pos.x + b.pos.x) / 2, z: (a.pos.z + b.pos.z) / 2 }
          return pieces.every((o) => distance(o.pos, middle) >= spacing * 0.9)
        }),
      )
    })
    // Most walls have a pass in the middle; the rest end in open ground, which can be walked around.
    expect(withPass.length / maps.length).toBeGreaterThanOrEqual(0.6)
  })

  it('leave kingsmead and drowned abbey without walls', () => {
    expect(generateMap(5, 'kingsmead').obstacles.some((o) => o.kind === 'ridge' || o.kind === 'ruinWall')).toBe(false)
    expect(generateMap(5, 'drownedAbbey').obstacles.some((o) => o.kind === 'ridge' || o.kind === 'ruinWall')).toBe(false)
  })
})

describe('navigation around water', () => {
  /** A straight river down the middle of an empty arena with one bridge at the middle. */
  function riverArena(bridge: boolean): GameMap {
    const map = generateMap(2, 'kingsmead')
    return {
      ...map,
      obstacles: [],
      patches: [],
      landmark: { ...map.landmark, pos: { x: 500, z: 500 } },
      water: [{ kind: 'river', width: 4, closed: false, points: Array.from({ length: 31 }, (_, i) => ({ x: 0, z: -36 + i * 2.4 })) }],
      bridges: bridge ? [{ kind: 'plank', pos: { x: 0, z: 0 }, rotation: Math.PI / 2, length: 6.4, width: MAP.bridgeWidth }] : [],
    }
  }

  it('blocks a straight walk across the river and opens it at the bridge', () => {
    const shut = riverArena(false)
    const open = riverArena(true)
    expect(pathClear(shut, { x: -8, z: 0 }, { x: 8, z: 0 })).toBe(false)
    expect(pathClear(open, { x: -8, z: 0 }, { x: 8, z: 0 })).toBe(true)
    expect(pathClear(open, { x: -8, z: 12 }, { x: 8, z: 12 })).toBe(false)
  })

  it('heads for the bridge when the straight way is shut', () => {
    const map = riverArena(true)
    const heading = directionAround(map, { x: -8, z: 14 }, { x: 8, z: 14 })
    // The bridge is south (smaller z) of the start, so the route leans that way.
    expect(heading.z).toBeLessThan(-0.1)
    expect(heading.x).toBeGreaterThan(0)
  })

  it('walks over the bridge to the far bank', () => {
    const map = riverArena(true)
    const pos = { x: -8, z: 14 }
    for (let i = 0; i < 400 && distance(pos, { x: 8, z: 14 }) > 1; i++) {
      stepAround(map, pos, { x: 8, z: 14 }, 0.3)
      pushOutOfObstacles(pos, map)
    }
    expect(distance(pos, { x: 8, z: 14 })).toBeLessThanOrEqual(1.5)
  })

  it('keeps a formation slot on the leader side of the river', () => {
    const map = riverArena(false)
    const leader = { x: -4, z: 20 }
    const slot = reachableSlot(map, leader, { x: 4, z: 20 })
    expect(slot.x).toBeLessThan(0)
    expect(reachableSlot(map, leader, { x: -6, z: 20 })).toEqual({ x: -6, z: 20 })
  })

  it('stops a walker at the bank', () => {
    const map = riverArena(false)
    const pos = { x: -1, z: 10 }
    pushOutOfObstacles(pos, map)
    expect(pos.x).toBeLessThanOrEqual(-(2 + MATCH.bodyRadius) + 0.02)
  })
})

describe('bots and the water', () => {
  it.each(BIOME_IDS)('cross the %s water over its bridges, and matches still end', { timeout: 120_000 }, (biome) => {
    let crossings = 0
    for (const seed of [1, 2, 3, 4]) {
      const state = createMatch({ seed, playerClass: null, biome })
      const bots = createBots(seed)
      const crossed = new Set<string>()
      while (!state.ended && state.time < 90) {
        stepMatch(state, bots.think(state))
        state.events.length = 0
        for (const warband of state.warbands) {
          if (warband.routed) continue
          state.map.bridges.forEach((bridge, i) => {
            if (distance(warband.leader, bridge.pos) < 2.2) crossed.add(`${warband.id}:${i}`)
          })
        }
      }
      crossings += crossed.size
      // Nobody ends up inside the water.
      const water = waterBlockers(state.map)
      for (const warband of state.warbands) {
        if (!warband.routed) expect(edgeDistance(warband.leader, water)).toBeGreaterThan(-0.3)
      }
    }
    expect(crossings).toBeGreaterThan(0)
  })
})
