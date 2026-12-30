import type { GameState, Vec2 } from '@/game/engine/types'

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
