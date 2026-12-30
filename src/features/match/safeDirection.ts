import type { GameState, Vec2 } from '@/game/engine/types'

/** Rivals within this distance of the player's leader get an arrow when off screen. */
export const RIVAL_RANGE = 35
/** Most rival arrows shown at once. */
export const MAX_RIVAL_ARROWS = 3

/** Where an arrow sits on the screen and which way it points. */
export interface ArrowPlacement {
  /** Position as a fraction of the screen width, 0 at the left. */
  x: number
  /** Position as a fraction of the screen height, 0 at the top. */
  y: number
  /** Direction in radians: 0 points right, positive turns clockwise on screen. */
  angle: number
}

/**
 * Puts an arrow at the edge of the screen for something that is off screen.
 * @param ndcX - Horizontal position of the target in normalized screen space (-1 left to 1 right).
 * @param ndcY - Vertical position of the target (-1 bottom to 1 top).
 * @param behind - True when the target is behind the camera, where the projection is mirrored.
 * @param aspect - Screen width divided by height, so the pointing angle matches real pixels.
 * @param limitX - Furthest the arrow may sit from the center horizontally, in the same units as ndcX.
 * @param limitY - Furthest vertically.
 * @returns The placement, or null when the target is already inside the safe area of the screen.
 */
export function placeAtEdge(ndcX: number, ndcY: number, behind: boolean, aspect: number, limitX: number, limitY: number): ArrowPlacement | null {
  if (!behind && Math.abs(ndcX) <= limitX && Math.abs(ndcY) <= limitY) return null
  // Behind the camera the projection flips through the center, so flip it back.
  const dx = behind ? -ndcX : ndcX
  const dy = behind ? -ndcY : ndcY
  const length = Math.hypot(dx, dy)
  // Dead center behind the camera has no direction; point up the screen.
  const [ux, uy] = length < 1e-6 ? [0, 1] : [dx / length, dy / length]
  const scale = Math.min(Math.abs(ux) < 1e-6 ? Infinity : limitX / Math.abs(ux), Math.abs(uy) < 1e-6 ? Infinity : limitY / Math.abs(uy))
  return {
    x: (ux * scale + 1) / 2,
    y: (1 - uy * scale) / 2,
    angle: Math.atan2(-uy, ux * aspect),
  }
}

/** A rival warband the player may want an arrow for. */
export interface NearbyRival {
  warbandId: number
  pos: Vec2
  distance: number
}

/**
 * Finds the rival warbands closest to the player, within sight, nearest first.
 * @param state - Match state.
 * @param playerId - The player's warband id.
 * @param range - How far to look.
 * @param max - How many to return.
 */
export function nearbyRivals(state: GameState, playerId: number, range: number = RIVAL_RANGE, max: number = MAX_RIVAL_ARROWS): NearbyRival[] {
  const player = state.warbands.find((w) => w.id === playerId)
  if (!player || player.routed) return []
  return state.warbands
    .filter((w) => w.id !== playerId && !w.routed && w.units.length > 0)
    .map((w) => ({ warbandId: w.id, pos: w.leader, distance: Math.hypot(w.leader.x - player.leader.x, w.leader.z - player.leader.z) }))
    .filter((r) => r.distance <= range)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, max)
}

/**
 * The direction from the player's warband toward safe ground, when it stands outside the circle.
 * @param state - Match state.
 * @param playerId - The player's warband id.
 * @returns A unit vector pointing at the middle of the circle, or null while inside it.
 */
export function directionToSafety(state: GameState, playerId: number): Vec2 | null {
  const player = state.warbands.find((w) => w.id === playerId)
  if (!player || player.routed) return null
  const dx = state.tide.center.x - player.leader.x
  const dz = state.tide.center.z - player.leader.z
  const distance = Math.hypot(dx, dz)
  if (distance <= state.tide.radius) return null
  return { x: dx / distance, z: dz / distance }
}
