import type { GameState, Vec2 } from '@/game/engine/types'
import { NEAR_ENEMY } from '@/game/rendering/healthBars'

/** Most name tags shown at once; the view keeps exactly this many pooled. */
export const NAME_SLOTS = 4

export interface WarbandName {
  warbandId: number
  name: string
  /** Where the tag sits on the ground: the middle of the warband. */
  pos: Vec2
}

/**
 * Works out which rival warbands are close enough to the player to show their name. It uses the
 * same distance as the enemy health bars, so a name appears whenever the bars do.
 * @param state - Match state.
 * @param playerId - The warband the names are shown to.
 * @returns At most `NAME_SLOTS` rivals, nearest first; empty when the player is routed.
 */
export function nearbyWarbandNames(state: GameState, playerId: number): WarbandName[] {
  const player = state.warbands.find((w) => w.id === playerId)
  if (!player || player.routed) return []
  return state.warbands
    .filter((w) => w.id !== playerId && !w.routed && w.units.length > 0)
    .map((w) => ({ w, d: Math.hypot(w.leader.x - player.leader.x, w.leader.z - player.leader.z) }))
    .filter(({ d }) => d <= NEAR_ENEMY)
    .sort((a, b) => a.d - b.d)
    .slice(0, NAME_SLOTS)
    .map(({ w }) => ({ warbandId: w.id, name: w.name, pos: w.leader }))
}
