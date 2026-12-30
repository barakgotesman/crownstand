import { GROUND_SPEED } from '../config/biomes'
import { MATCH } from '../config/match'
import { collectBlockers, type Blocker } from '../mapgen/blockers'
import type { GameMap } from '../mapgen/types'
import type { GameState, Vec2 } from './types'
import { dist } from './vec'

/** Width of one cell of the lookup grid, in arena units. */
const CELL = 4
/** Largest walker radius the lookup is built for. */
const MAX_BODY = 1.2
/** Passes over the blockers when pushing a point out, so leaving one circle cannot land in the next. */
const PASSES = 2

/** The blockers of a map sorted into a coarse grid, so a walker only tests the few that are close. */
interface BlockerIndex {
  origin: number
  size: number
  cells: Blocker[][]
  /** The map arrays it was built from; it is rebuilt if any of them is replaced. */
  sources: readonly unknown[]
}

const indexes = new WeakMap<GameMap, BlockerIndex>()
const NONE: readonly Blocker[] = []

/** The arrays a blocker index depends on. */
function sourcesOf(map: GameMap): readonly unknown[] {
  return [map.obstacles, map.landmark, map.water, map.bridges]
}

/** Builds the grid of blockers for a map. */
function buildIndex(map: GameMap): BlockerIndex {
  const origin = -map.arenaRadius - CELL
  const size = Math.ceil((map.arenaRadius * 2 + CELL * 2) / CELL) + 1
  const cells: Blocker[][] = Array.from({ length: size * size }, () => [])
  const clamp = (i: number): number => Math.max(0, Math.min(size - 1, i))
  for (const b of collectBlockers(map)) {
    const reach = b.r + MAX_BODY
    for (let row = clamp(Math.floor((b.z - reach - origin) / CELL)); row <= clamp(Math.floor((b.z + reach - origin) / CELL)); row++) {
      for (let col = clamp(Math.floor((b.x - reach - origin) / CELL)); col <= clamp(Math.floor((b.x + reach - origin) / CELL)); col++) {
        cells[row * size + col]?.push(b)
      }
    }
  }
  return { origin, size, cells, sources: sourcesOf(map) }
}

/** The blocker index of a map, built the first time it is needed. */
function indexFor(map: GameMap): BlockerIndex {
  const cached = indexes.get(map)
  const sources = sourcesOf(map)
  if (cached && cached.sources.every((s, i) => s === sources[i])) return cached
  const built = buildIndex(map)
  indexes.set(map, built)
  return built
}

/**
 * The blockers that could touch a walker standing at a point: only those in its grid cell.
 * @param map - The map.
 * @param pos - Where the walker is.
 * @returns A shared list; do not change it.
 */
export function blockersNear(map: GameMap, pos: Vec2): readonly Blocker[] {
  const index = indexFor(map)
  const col = Math.floor((pos.x - index.origin) / CELL)
  const row = Math.floor((pos.z - index.origin) / CELL)
  if (col < 0 || row < 0 || col >= index.size || row >= index.size) return NONE
  return index.cells[row * index.size + col] ?? NONE
}

/** Moves `pos` to the edge of a circle if it is inside it. */
function pushOutOf(pos: Vec2, blocker: Blocker, body: number): void {
  const dx = pos.x - blocker.x
  const dz = pos.z - blocker.z
  const gap = Math.hypot(dx, dz)
  const reach = blocker.r + body
  if (gap >= reach) return
  // Standing exactly on the center has no direction to leave by; pick one.
  if (gap < 1e-6) {
    pos.x = blocker.x + reach
    return
  }
  pos.x = blocker.x + (dx / gap) * reach
  pos.z = blocker.z + (dz / gap) * reach
}

/**
 * Pushes a point out of every obstacle, wall piece, the landmark and the water, so nobody walks
 * through hedges, tombs, towers or rivers. A point that walks straight at one slides along its
 * edge instead of sticking. Bridges are gaps in the water, so they can be walked over.
 * @param pos - Point to move (mutated).
 * @param map - The arena's blockers.
 * @param body - Radius of whatever is walking.
 */
export function pushOutOfObstacles(pos: Vec2, map: GameMap, body: number = MATCH.bodyRadius): void {
  const near = blockersNear(map, pos)
  for (let pass = 0; pass < PASSES; pass++) for (const blocker of near) pushOutOf(pos, blocker, body)
}

/** How much the ground under a point speeds up or slows down walking: mire slows, ice speeds. */
export function groundSpeedFactor(map: GameMap, pos: Vec2): number {
  const patch = map.patches.find((p) => dist(pos, p.pos) <= p.radius)
  return patch ? GROUND_SPEED[patch.kind] : 1
}

/**
 * Burns units standing in an ember pit.
 * @param state - Match state.
 * @param dt - Step length in seconds.
 */
export function applyEmberDamage(state: GameState, dt: number): void {
  const pits = state.map.patches.filter((p) => p.kind === 'embers')
  if (pits.length === 0) return
  for (const warband of state.warbands) {
    if (warband.routed) continue
    for (const unit of warband.units) {
      if (pits.some((p) => dist(unit.pos, p.pos) <= p.radius)) unit.hp -= MATCH.emberDamagePerSecond * dt
    }
  }
}
