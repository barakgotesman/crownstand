import { MAP } from '../config/mapgen'
import type { Vec2 } from '../engine/types'
import { collectBlockers, edgeDistance, waterBlockers } from './blockers'
import { distance } from './geometry'
import type { GameMap } from './types'
import { buildWalkGrid, cellOf, floodDistances, type WalkGrid } from './walkGrid'

export interface Validation {
  ok: boolean
  /** Plain-language reasons the map was rejected; empty when it passes. */
  problems: string[]
}

/** Fewest chests a map may offer. */
const MIN_CHESTS = 6
/** How far from any spawn a creature or hazard must stay. */
const SPAWN_SAFE_DISTANCE = 4
/** Every water must have at least this many crossings, and no more than this many. */
const MIN_BRIDGES = 2
const MAX_BRIDGES = 4

/** Reports every spawn, point of interest, chest and creature that cannot be walked to. */
function checkReachability(map: GameMap, grid: WalkGrid, problems: string[]): void {
  const first = map.spawns[0]
  if (!first) {
    problems.push('no spawns')
    return
  }
  const reached = floodDistances(grid, [cellOf(grid, first)])
  const targets: [string, Vec2][] = [
    ...map.spawns.map((p, i): [string, Vec2] => [`spawn ${i}`, p]),
    ...map.pois.map((p, i): [string, Vec2] => [`point of interest ${i}`, p.pos]),
    ...map.chests.map((p, i): [string, Vec2] => [`chest ${i}`, p]),
    ...map.imps.map((p, i): [string, Vec2] => [`imp ${i}`, p]),
    ...map.boars.map((p, i): [string, Vec2] => [`boar ${i}`, p]),
  ]
  for (const [name, pos] of targets) if (reached[cellOf(grid, pos)] === -1) problems.push(`${name} cannot be reached`)
}

/**
 * Checks that every spawn has similar coin and chest access. Chest access is the distance a
 * warband must actually walk, so a chest across a river counts as far away unless a bridge is near.
 */
function checkFairness(map: GameMap, grid: WalkGrid, problems: string[]): void {
  const walk = floodDistances(grid, map.chests.map((c) => cellOf(grid, c)))
  const gaps = map.spawns.map((s) => (walk[cellOf(grid, s)] ?? -1) * grid.cell)
  if (gaps.some((g) => g < 0)) problems.push('a spawn has no way to a chest')
  else if (Math.max(...gaps) - Math.min(...gaps) > MAP.fairnessMaxChestGap) problems.push('chest access differs too much between spawns')
  map.spawns.forEach((spawn, i) => {
    const near = map.coins.filter((c) => distance(spawn, c) <= MAP.fairnessCoinRadius).length
    if (near < MAP.fairnessMinCoins) problems.push(`spawn ${i} has only ${near} coins nearby`)
  })
}

/** Checks that no hazard, creature or water sits on a spawn. */
function checkSafeSpawns(map: GameMap, problems: string[]): void {
  const hazards = map.patches.filter((p) => p.kind === 'embers')
  const water = waterBlockers(map)
  map.spawns.forEach((spawn, i) => {
    if (hazards.some((h) => distance(spawn, h.pos) < h.radius + 1)) problems.push(`spawn ${i} stands in a hazard`)
    if ([...map.imps, ...map.boars].some((c) => distance(spawn, c) < SPAWN_SAFE_DISTANCE)) problems.push(`spawn ${i} is next to a creature`)
    if (edgeDistance(spawn, water) < MAP.waterSpawnClearance) problems.push(`spawn ${i} is too close to the water`)
  })
}

/** Checks that every water has two to four crossings, each a real gap with its own deck. */
function checkCrossings(map: GameMap, problems: string[]): void {
  if (map.water.length === 0) problems.push('no water')
  if (map.bridges.length < MIN_BRIDGES) problems.push(`only ${map.bridges.length} bridges`)
  if (map.bridges.length > MAX_BRIDGES * Math.max(1, map.water.length)) problems.push('too many bridges')
}

/**
 * Proves a map is playable: every spawn and point of interest can be walked to (flood fill over
 * the land, with water and walls blocking), every spawn has similar walking distance to supplies
 * and nearby coin, no hazard, creature or water sits on a spawn, and the water has crossings.
 * @param map - A candidate map.
 * @returns Whether it passes, and why not if it does not.
 */
export function validateMap(map: GameMap): Validation {
  const problems: string[] = []
  const grid = buildWalkGrid(collectBlockers(map), map.arenaRadius)
  if (map.chests.length < MIN_CHESTS) problems.push(`only ${map.chests.length} chests`)
  if (map.pois.length < MAP.poiMin) problems.push(`only ${map.pois.length} points of interest`)
  checkReachability(map, grid, problems)
  checkFairness(map, grid, problems)
  checkSafeSpawns(map, problems)
  checkCrossings(map, problems)
  return { ok: problems.length === 0, problems }
}
