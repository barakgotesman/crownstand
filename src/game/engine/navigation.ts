import { MAP } from '../config/mapgen'
import { MATCH } from '../config/match'
import { collectBlockers } from '../mapgen/blockers'
import type { GameMap } from '../mapgen/types'
import { buildWalkGrid, cellCenter, cellOf, floodDistances, type WalkGrid } from '../mapgen/walkGrid'
import { blockersNear } from './ground'
import type { Vec2 } from './types'
import { dist } from './vec'

/** Spacing of the samples taken along a walk to see whether it is open. */
const SAMPLE = 0.6
/** How many cells along the way to the goal to look ahead when picking the next heading. */
const LOOKAHEAD = 10
/** Distance fields kept per map; one per recent goal. */
const FIELD_CACHE = 48
/** How far out from a blocked goal to search for open ground. */
const GOAL_SEARCH = 3

/** A walking grid for a map and the recent distance fields over it. */
interface Navigation {
  grid: WalkGrid
  fields: Map<number, Int16Array>
  sources: readonly unknown[]
}

const navigations = new WeakMap<GameMap, Navigation>()
const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const

/** The navigation data of a map, built the first time it is needed or when its blockers change. */
function navigationFor(map: GameMap): Navigation {
  const sources: readonly unknown[] = [map.obstacles, map.landmark, map.water, map.bridges]
  const cached = navigations.get(map)
  if (cached && cached.sources.every((s, i) => s === sources[i])) return cached
  const built: Navigation = { grid: buildWalkGrid(collectBlockers(map), map.arenaRadius, MAP.gridCell, MAP.walkerRadius), fields: new Map(), sources }
  navigations.set(map, built)
  return built
}

/**
 * Tells whether a straight walk between two points is open: nothing in the way, no river bank
 * or wall to bump into.
 * @param map - The map.
 * @param a - Where the walk starts.
 * @param b - Where it ends.
 * @param body - Radius of the walker.
 */
export function pathClear(map: GameMap, a: Vec2, b: Vec2, body: number = MATCH.bodyRadius): boolean {
  const steps = Math.max(1, Math.ceil(dist(a, b) / SAMPLE))
  const p = { x: 0, z: 0 }
  for (let i = 1; i <= steps; i++) {
    p.x = a.x + ((b.x - a.x) * i) / steps
    p.z = a.z + ((b.z - a.z) * i) / steps
    for (const blocker of blockersNear(map, p)) {
      if (Math.hypot(p.x - blocker.x, p.z - blocker.z) < blocker.r + body) return false
    }
  }
  return true
}

/** The nearest open cell to a goal cell, or the goal itself if it is open. -1 if none is near. */
function openCellNear(grid: WalkGrid, goal: number): number {
  if (!grid.blocked[goal]) return goal
  const row = Math.floor(goal / grid.size)
  const col = goal % grid.size
  for (let ring = 1; ring <= GOAL_SEARCH; ring++) {
    for (let dr = -ring; dr <= ring; dr++) {
      for (let dc = -ring; dc <= ring; dc++) {
        const r = row + dr
        const c = col + dc
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring || r < 0 || c < 0 || r >= grid.size || c >= grid.size) continue
        if (!grid.blocked[r * grid.size + c]) return r * grid.size + c
      }
    }
  }
  return -1
}

/** Steps-to-the-goal for every cell, remembered for recent goals. */
function fieldFor(nav: Navigation, goal: number): Int16Array | null {
  const cached = nav.fields.get(goal)
  if (cached) {
    nav.fields.delete(goal)
    nav.fields.set(goal, cached)
    return cached
  }
  const start = openCellNear(nav.grid, goal)
  if (start === -1) return null
  const field = floodDistances(nav.grid, [start])
  nav.fields.set(goal, field)
  if (nav.fields.size > FIELD_CACHE) nav.fields.delete(nav.fields.keys().next().value as number)
  return field
}

/** A vector of length 1 from one point toward another, or zero if they coincide. */
function unit(from: Vec2, to: Vec2): Vec2 {
  const d = dist(from, to)
  return d === 0 ? { x: 0, z: 0 } : { x: (to.x - from.x) / d, z: (to.z - from.z) / d }
}

/**
 * The direction to walk from one point to reach another. If the straight way is open that is
 * simply toward it; if water, a wall or the landmark is in the way, it follows a route over the
 * nearest bridge or through the nearest pass, looking ahead along the route so the path is
 * smooth instead of stepping from cell to cell.
 * @param map - The map.
 * @param from - Where the walker is.
 * @param to - Where it wants to go.
 * @returns A unit vector, or zero when already there.
 */
export function directionAround(map: GameMap, from: Vec2, to: Vec2): Vec2 {
  if (pathClear(map, from, to)) return unit(from, to)
  const nav = navigationFor(map)
  const field = fieldFor(nav, cellOf(nav.grid, to))
  if (!field) return unit(from, to)

  let cell = cellOf(nav.grid, from)
  const route: number[] = []
  for (let step = 0; step < LOOKAHEAD; step++) {
    const row = Math.floor(cell / nav.grid.size)
    const col = cell % nav.grid.size
    const here = field[cell] ?? -1
    let best = -1
    let bestSteps = here === -1 ? Infinity : here
    for (const [dr, dc] of NEIGHBOURS) {
      const r = row + dr
      const c = col + dc
      if (r < 0 || c < 0 || r >= nav.grid.size || c >= nav.grid.size) continue
      const next = r * nav.grid.size + c
      const steps = field[next] ?? -1
      if (steps !== -1 && steps < bestSteps) {
        bestSteps = steps
        best = next
      }
    }
    if (best === -1) break
    route.push(best)
    cell = best
  }
  if (route.length === 0) return unit(from, to)
  // String pulling: head for the furthest point of the route that can be walked to directly.
  for (let i = route.length - 1; i >= 0; i--) {
    const waypoint = cellCenter(nav.grid, route[i] as number)
    if (pathClear(map, from, waypoint)) return unit(from, waypoint)
  }
  return unit(from, cellCenter(nav.grid, route[0] as number))
}

/**
 * Tells whether a point is open ground a walker could stand on, not in the water or a wall.
 * @param map - The map.
 * @param pos - The point.
 */
export function isOpenGround(map: GameMap, pos: Vec2): boolean {
  return blockersNear(map, pos).every((b) => Math.hypot(pos.x - b.x, pos.z - b.z) >= b.r + MATCH.bodyRadius + 1)
}

/**
 * Moves a point toward a goal by at most `maxStep`, going around water and walls by the
 * nearest bridge or pass when the straight way is shut.
 * @param map - The map.
 * @param pos - Point to move (mutated).
 * @param to - The goal.
 * @param maxStep - Largest distance to travel.
 */
export function stepAround(map: GameMap, pos: Vec2, to: Vec2, maxStep: number): void {
  const d = dist(pos, to)
  if (d === 0) return
  const heading = directionAround(map, pos, to)
  const travel = Math.min(maxStep, d)
  pos.x += heading.x * travel
  pos.z += heading.z * travel
}

/**
 * Pulls a formation slot back toward the leader until the leader could walk to it, so a unit
 * never gets a place to stand on the far bank of a river from its leader.
 * @param map - The map.
 * @param leader - The leader point.
 * @param slot - Where the formation would like the unit.
 * @returns The slot, or the nearest point along the way to the leader that can be reached.
 */
export function reachableSlot(map: GameMap, leader: Vec2, slot: Vec2): Vec2 {
  if (pathClear(map, leader, slot)) return slot
  for (let t = 0.75; t > 0; t -= 0.25) {
    const candidate = { x: leader.x + (slot.x - leader.x) * t, z: leader.z + (slot.z - leader.z) * t }
    if (pathClear(map, leader, candidate)) return candidate
  }
  return leader
}
