import { MAP } from '../config/mapgen'
import type { Vec2 } from '../engine/types'
import type { Blocker } from './blockers'

/** A square grid over the arena marking which cells a walking warband cannot enter. */
export interface WalkGrid {
  size: number
  origin: number
  cell: number
  blocked: Uint8Array
}

/**
 * Builds the walkability grid: every blocker is grown by the walker's radius and stamped on the
 * cells it covers, and everything beyond the arena edge is blocked.
 * @param blockers - Circles that stop walking.
 * @param arenaRadius - Radius of the arena.
 * @param cell - Width of a grid cell.
 * @param walker - Radius of whatever is walking.
 */
export function buildWalkGrid(blockers: readonly Blocker[], arenaRadius: number, cell: number = MAP.gridCell, walker: number = MAP.walkerRadius): WalkGrid {
  const size = Math.ceil((arenaRadius * 2) / cell) + 1
  const origin = -arenaRadius
  const blocked = new Uint8Array(size * size)
  const clamp = (i: number): number => Math.max(0, Math.min(size - 1, i))

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (Math.hypot(origin + col * cell, origin + row * cell) > arenaRadius - 0.5) blocked[row * size + col] = 1
    }
  }
  for (const b of blockers) {
    const reach = b.r + walker
    const c0 = clamp(Math.floor((b.x - reach - origin) / cell))
    const c1 = clamp(Math.ceil((b.x + reach - origin) / cell))
    const r0 = clamp(Math.floor((b.z - reach - origin) / cell))
    const r1 = clamp(Math.ceil((b.z + reach - origin) / cell))
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        if (Math.hypot(origin + col * cell - b.x, origin + row * cell - b.z) < reach) blocked[row * size + col] = 1
      }
    }
  }
  return { size, origin, cell, blocked }
}

/** The index of the grid cell a point falls in, clamped to the grid. */
export function cellOf(grid: WalkGrid, pos: Vec2): number {
  const col = Math.round((pos.x - grid.origin) / grid.cell)
  const row = Math.round((pos.z - grid.origin) / grid.cell)
  return Math.max(0, Math.min(grid.size - 1, row)) * grid.size + Math.max(0, Math.min(grid.size - 1, col))
}

/** The middle of a grid cell, in arena coordinates. */
export function cellCenter(grid: WalkGrid, index: number): Vec2 {
  return { x: grid.origin + (index % grid.size) * grid.cell, z: grid.origin + Math.floor(index / grid.size) * grid.cell }
}

/** Neighbour offsets: four sides, then four diagonals. */
const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const

/**
 * Counts, for every open cell, the steps to the nearest of some starting cells by a breadth-first
 * flood over open neighbours (a diagonal step counts as one). Cells that cannot be reached stay
 * at -1. One flood from several starts serves "distance to the nearest chest" for every spawn.
 * @param grid - The walkability grid.
 * @param starts - Cell indices to flood from; blocked ones are ignored.
 * @returns Steps per cell, or -1.
 */
export function floodDistances(grid: WalkGrid, starts: readonly number[]): Int16Array {
  const steps = new Int16Array(grid.blocked.length).fill(-1)
  const queue: number[] = []
  for (const start of starts) {
    if (grid.blocked[start] || steps[start] !== -1) continue
    steps[start] = 0
    queue.push(start)
  }
  for (let head = 0; head < queue.length; head++) {
    const cellIndex = queue[head] as number
    const row = Math.floor(cellIndex / grid.size)
    const col = cellIndex % grid.size
    for (const [dr, dc] of NEIGHBOURS) {
      const r = row + dr
      const c = col + dc
      if (r < 0 || c < 0 || r >= grid.size || c >= grid.size) continue
      const next = r * grid.size + c
      // A diagonal step may not cut the corner of a blocked cell.
      if (steps[next] !== -1 || grid.blocked[next] || (dr !== 0 && dc !== 0 && (grid.blocked[row * grid.size + c] || grid.blocked[r * grid.size + col]))) continue
      steps[next] = (steps[cellIndex] as number) + 1
      queue.push(next)
    }
  }
  return steps
}
