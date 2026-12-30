import { MATCH } from '../config/match'
import type { Command, GameState, Vec2, Warband } from './types'
import { dist } from './vec'

/**
 * Lets the player tap on the ground to pick the enemy warband their units should fight first.
 * Finds the nearest enemy unit to the tapped spot and returns what to do with the focus.
 * @param state - Match state.
 * @param playerId - The player's warband id.
 * @param ground - The tapped point on the ground.
 * @param radius - How far from the tap an enemy unit may stand and still be picked.
 * @returns The focus to ask for (a warband id, or null to clear it when that warband was already
 *   the focus), or undefined when the tap hit no enemy and nothing should change.
 */
export function pickFocus(state: GameState, playerId: number, ground: Vec2, radius: number = MATCH.focusPickRadius): number | null | undefined {
  const player = state.warbands.find((w) => w.id === playerId)
  if (!player || player.routed) return undefined
  let best: Warband | null = null
  let bestDistance = radius
  for (const warband of state.warbands) {
    if (warband.id === playerId || warband.routed) continue
    for (const unit of warband.units) {
      const d = dist(unit.pos, ground)
      if (d <= bestDistance) {
        bestDistance = d
        best = warband
      }
    }
  }
  if (!best) return undefined
  // Tapping the warband that is already the focus lets go of it.
  return player.focus === best.id ? null : best.id
}

/**
 * Applies a command's focus to a warband and drops a focus that no longer makes sense: the
 * warband was routed, or has wandered too far away to fight. Bots send no focus and keep none.
 * @param state - Match state.
 * @param warband - Warband being commanded.
 * @param command - Its command for this step; `focus` undefined leaves the focus as it is.
 */
export function applyFocus(state: GameState, warband: Warband, command: Command): void {
  if (command.focus !== undefined) warband.focus = command.focus
  if (warband.focus === null) return
  const target = state.warbands.find((w) => w.id === warband.focus)
  if (!target || target.id === warband.id || target.routed || target.units.length === 0 || dist(target.leader, warband.leader) > MATCH.focusMaxDistance) {
    warband.focus = null
  }
}
