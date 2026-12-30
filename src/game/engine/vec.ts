import type { Vec2 } from './types'

/** Distance between two points. */
export function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.z - b.z)
}

/** Length of a vector. */
export function len(v: Vec2): number {
  return Math.hypot(v.x, v.z)
}

/** Linear interpolation between two points. */
export function lerpVec(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }
}

/**
 * Moves a point toward a target by at most `maxStep`, snapping onto it when close.
 * @param from - Point to move (mutated).
 * @param to - Destination.
 * @param maxStep - Largest distance to travel.
 */
export function stepToward(from: Vec2, to: Vec2, maxStep: number): void {
  const d = dist(from, to)
  if (d <= maxStep || d === 0) {
    from.x = to.x
    from.z = to.z
    return
  }
  from.x += ((to.x - from.x) / d) * maxStep
  from.z += ((to.z - from.z) / d) * maxStep
}

/** Clamps a number into a range. */
export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}
