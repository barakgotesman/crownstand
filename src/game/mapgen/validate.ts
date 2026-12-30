import { MAP } from '../config/mapgen'
import type { Vec2 } from '../engine/types'
import { distance } from './geometry'
import type { GameMap } from './types'

export interface Validation {
  ok: boolean
  /** Plain-language reasons the map was rejected; empty when it passes. */
  problems: string[]
}

/** Fewest chests a map may offer. */
const MIN_CHESTS = 6
/** How far from any spawn a creature or hazard must stay. */
const SPAWN_SAFE_DISTANCE = 4

/** A square grid over the arena marking which cells a walking warband cannot enter. */
interface Grid {
  size: number
  origin: number
  blocked: Uint8Array
}

/** Builds the walkability grid: obstacles and the landmark block, grown by the walker's radius. */
function buildGrid(map: GameMap): Grid {
  const size = Math.ceil((map.arenaRadius * 2) / MAP.gridCell) + 1
  const origin = -map.arenaRadius
  const blocked = new Uint8Array(size * size)
  const blockers = [...map.obstacles, map.landmark]

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const pos = { x: origin + col * MAP.gridCell, z: origin + row * MAP.gridCell }
      const outside = Math.hypot(pos.x, pos.z) > map.arenaRadius - 0.5
      if (outside || blockers.some((b) => distance(pos, b.pos) < b.radius + MAP.walkerRadius)) blocked[row * size + col] = 1
    }
  }
  return { size, origin, blocked }
}

/** The grid cell a point falls in. */
function cellOf(grid: Grid, pos: Vec2): number {
  const col = Math.round((pos.x - grid.origin) / MAP.gridCell)
  const row = Math.round((pos.z - grid.origin) / MAP.gridCell)
  return Math.max(0, Math.min(grid.size - 1, row)) * grid.size + Math.max(0, Math.min(grid.size - 1, col))
}

/** Flood fills from a start cell through open neighbours and returns the cells reached. */
function floodFill(grid: Grid, start: number): Uint8Array {
  const reached = new Uint8Array(grid.blocked.length)
  if (grid.blocked[start]) return reached
  const queue = [start]
  reached[start] = 1
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head] as number
    const row = Math.floor(cell / grid.size)
    const col = cell % grid.size
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const r = row + dr
      const c = col + dc
      if (r < 0 || c < 0 || r >= grid.size || c >= grid.size) continue
      const next = r * grid.size + c
      if (reached[next] || grid.blocked[next]) continue
      reached[next] = 1
      queue.push(next)
    }
  }
  return reached
}

/** Reports every spawn, point of interest, chest and creature that cannot be walked to. */
function checkReachability(map: GameMap, problems: string[]): void {
  const grid = buildGrid(map)
  const first = map.spawns[0]
  if (!first) {
    problems.push('no spawns')
    return
  }
  const reached = floodFill(grid, cellOf(grid, first))
  const targets: [string, Vec2][] = [
    ...map.spawns.map((p, i): [string, Vec2] => [`spawn ${i}`, p]),
    ...map.pois.map((p, i): [string, Vec2] => [`point of interest ${i}`, p.pos]),
    ...map.chests.map((p, i): [string, Vec2] => [`chest ${i}`, p]),
    ...map.imps.map((p, i): [string, Vec2] => [`imp ${i}`, p]),
    ...map.boars.map((p, i): [string, Vec2] => [`boar ${i}`, p]),
  ]
  for (const [name, pos] of targets) if (!reached[cellOf(grid, pos)]) problems.push(`${name} cannot be reached`)
}

/** Checks that every spawn has similar coin and chest access. */
function checkFairness(map: GameMap, problems: string[]): void {
  const chestGaps = map.spawns.map((s) => Math.min(...map.chests.map((c) => distance(s, c))))
  if (Math.max(...chestGaps) - Math.min(...chestGaps) > MAP.fairnessMaxChestGap) problems.push('chest access differs too much between spawns')
  map.spawns.forEach((spawn, i) => {
    const near = map.coins.filter((c) => distance(spawn, c) <= MAP.fairnessCoinRadius).length
    if (near < MAP.fairnessMinCoins) problems.push(`spawn ${i} has only ${near} coins nearby`)
  })
}

/** Checks that no hazard or creature sits on a spawn. */
function checkSafeSpawns(map: GameMap, problems: string[]): void {
  const hazards = map.patches.filter((p) => p.kind === 'embers')
  map.spawns.forEach((spawn, i) => {
    if (hazards.some((h) => distance(spawn, h.pos) < h.radius + 1)) problems.push(`spawn ${i} stands in a hazard`)
    if ([...map.imps, ...map.boars].some((c) => distance(spawn, c) < SPAWN_SAFE_DISTANCE)) problems.push(`spawn ${i} is next to a creature`)
  })
}

/**
 * Proves a map is playable: every spawn and point of interest can be walked to (flood fill),
 * every spawn has similar coin and chest access, and no hazard or creature sits on a spawn.
 * @param map - A candidate map.
 * @returns Whether it passes, and why not if it does not.
 */
export function validateMap(map: GameMap): Validation {
  const problems: string[] = []
  if (map.chests.length < MIN_CHESTS) problems.push(`only ${map.chests.length} chests`)
  checkReachability(map, problems)
  checkFairness(map, problems)
  checkSafeSpawns(map, problems)
  return { ok: problems.length === 0, problems }
}
