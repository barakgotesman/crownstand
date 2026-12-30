import type { Vec2 } from '../engine/types'
import type { Rng } from '../engine/rng'

/** A point on a circle around the origin. */
export function polar(angle: number, radius: number): Vec2 {
  return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius }
}

/** A random point in a disc around `center`, evenly spread over the area. */
export function pointInDisc(rng: Rng, radius: number, center: Vec2 = { x: 0, z: 0 }): Vec2 {
  const angle = rng.range(0, Math.PI * 2)
  const r = Math.sqrt(rng.next()) * radius
  return { x: center.x + Math.cos(angle) * r, z: center.z + Math.sin(angle) * r }
}

/** Distance between two points. */
export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.z - b.z)
}

/** Distance from a point to the closest point of a segment. */
export function distanceToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const lengthSquared = dx * dx + dz * dz
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / lengthSquared))
  return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz))
}

/**
 * Mixes a seed with a biome slot and a retry number into a new seed, so each retry is a
 * different but repeatable map.
 */
export function deriveSeed(seed: number, slot: number, attempt: number, version: number): number {
  let h = (seed ^ Math.imul(slot + 1, 0x9e3779b1) ^ Math.imul(attempt + 1, 0x85ebca6b) ^ Math.imul(version, 0xc2b2ae35)) >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0
  return (h ^ (h >>> 16)) >>> 0
}
