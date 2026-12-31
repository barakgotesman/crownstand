import { TIDE } from '../config/match'
import { scoreboard, type ScoreRow } from './scoreboard'
import type { GameState } from './types'

/** The small, cheap-to-copy view of a match the HUD reads a few times per second. */
export interface HudSnapshot {
  time: number
  warbandsLeft: number
  coin: number
  /** Seconds until the circle starts moving, or 0 once it has. */
  secondsToTide: number
  burning: boolean
  march: number
  routed: boolean
  placement: number
  /** The strongest warbands by power, with the player's own line always included. */
  scoreboard: ScoreRow[]
  /** The warband's own place by power among those still standing, even outside the top few. */
  playerRank: number
}

/**
 * Summarizes a match for one warband's HUD.
 * @param state - Match state.
 * @param warbandId - The warband the HUD belongs to.
 */
export function hudSnapshot(state: GameState, warbandId: number): HudSnapshot {
  const warband = state.warbands.find((w) => w.id === warbandId)
  if (!warband) throw new Error(`No warband ${warbandId}`)

  return {
    time: state.time,
    warbandsLeft: state.warbands.filter((w) => !w.routed).length,
    coin: warband.coin,
    secondsToTide: Math.max(0, TIDE.calmSeconds - state.time),
    burning: warband.burning,
    march: warband.march,
    routed: warband.routed,
    placement: warband.placement,
    scoreboard: scoreboard(state, warbandId),
    playerRank: scoreboard(state, warbandId, state.warbands.length).find((row) => row.isPlayer)?.rank ?? state.warbands.length,
  }
}
