import { MAP } from '../config/mapgen'
import type { Vec2 } from '../engine/types'
import type { GameMap, MapBridge, MapWater } from './types'

/** A circle that stops walking: an obstacle, wall piece, the landmark or a bead of water. */
export interface Blocker {
  x: number
  z: number
  r: number
}

/**
 * Walks along a river or moat and returns evenly spaced points on its centre line, including the
 * closing stretch of a moat. The water is turned into a string of circles so the same cheap
 * circle test that stops walkers at a hedge also stops them at a bank.
 * @param water - A river or moat.
 * @param spacing - Distance between points.
 * @returns Points on the centre line.
 */
export function sampleWater(water: MapWater, spacing: number = MAP.beadSpacing): Vec2[] {
  const points = water.closed ? [...water.points, water.points[0] as Vec2] : water.points
  const samples: Vec2[] = []
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i] as Vec2
    const b = points[i + 1] as Vec2
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / spacing))
    for (let s = 0; s < steps; s++) samples.push({ x: a.x + ((b.x - a.x) * s) / steps, z: a.z + ((b.z - a.z) * s) / steps })
  }
  const last = points[points.length - 1]
  if (last && !water.closed) samples.push(last)
  return samples
}

/** True when a bridge opens the water at this point. */
function underBridge(p: Vec2, halfWidth: number, bridges: readonly MapBridge[]): boolean {
  const reach = MAP.bridgeGap + halfWidth
  return bridges.some((b) => Math.hypot(p.x - b.pos.x, p.z - b.pos.z) < reach)
}

/**
 * The circles that make up all the water of a map, with a free band left at every bridge.
 * Beads near a bridge are left out far enough that the nearest ones stop exactly at the edge
 * of the gap, so the crossing is as wide as the deck.
 * @param map - The map.
 */
export function waterBlockers(map: Pick<GameMap, 'water' | 'bridges'>): Blocker[] {
  const blockers: Blocker[] = []
  for (const water of map.water) {
    const halfWidth = water.width / 2
    for (const p of sampleWater(water)) {
      if (!underBridge(p, halfWidth, map.bridges)) blockers.push({ x: p.x, z: p.z, r: halfWidth })
    }
  }
  return blockers
}

/**
 * Everything that stops walking on a map: obstacles (which include wall pieces), the landmark
 * and the water. Map generation, the walkability check, the engine and the bots all read this one
 * list, so they always agree about what can be walked on.
 * @param map - The map.
 */
export function collectBlockers(map: GameMap): Blocker[] {
  return [
    ...map.obstacles.map((o) => ({ x: o.pos.x, z: o.pos.z, r: o.radius })),
    { x: map.landmark.pos.x, z: map.landmark.pos.z, r: map.landmark.radius },
    ...waterBlockers(map),
  ]
}

/**
 * How far a point is from the nearest edge of any blocker; negative inside one.
 * @param pos - The point.
 * @param blockers - Circles to measure against.
 * @returns Distance to the closest edge, or Infinity with no blockers.
 */
export function edgeDistance(pos: Vec2, blockers: readonly Blocker[]): number {
  let best = Infinity
  for (const b of blockers) best = Math.min(best, Math.hypot(pos.x - b.x, pos.z - b.z) - b.r)
  return best
}
