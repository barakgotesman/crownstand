import { statsFor } from '../config/classes'
import type { GameState, Warband } from './types'

/** How much one point of damage counts toward power, against one point of health. */
const DAMAGE_WEIGHT = 10

/** One line of the scoreboard. */
export interface ScoreRow {
  warbandId: number
  name: string
  /** Strength of the warband, as a whole number; bigger is stronger. */
  power: number
  /** Place by power among the warbands still standing, 1 for the strongest. */
  rank: number
  isPlayer: boolean
}

/**
 * The strength of a warband: the health of its units plus what their blows are worth, so a
 * warband of a few strong Knights can outrank a crowd of weak units. Ranks and Knights count,
 * since they raise both health and damage.
 * @param warband - Warband to measure.
 * @returns Power as a whole number.
 */
export function warbandPower(warband: Warband): number {
  const total = warband.units.reduce((sum, unit) => {
    const { damage } = statsFor(unit.classId, warband.ranks[unit.classId], unit.knight)
    return sum + unit.hp + damage * DAMAGE_WEIGHT
  }, 0)
  return Math.round(total)
}

/**
 * Ranks the warbands still standing by power and returns the strongest few. The player's own
 * line is always included, after the top places when they are not among them, so they can
 * see where they stand.
 * @param state - Match state.
 * @param playerId - The player's warband id.
 * @param top - How many of the strongest to list.
 * @returns Rows in rank order.
 */
export function scoreboard(state: GameState, playerId: number, top: number = 3): ScoreRow[] {
  const ranked: ScoreRow[] = state.warbands
    .filter((w) => !w.routed && w.units.length > 0)
    .map((w) => ({ warbandId: w.id, name: w.name, power: warbandPower(w), rank: 0, isPlayer: w.id === playerId }))
    // Ties break by id so the order never flickers from one refresh to the next.
    .sort((a, b) => b.power - a.power || a.warbandId - b.warbandId)
    .map((row, i) => ({ ...row, rank: i + 1 }))

  const rows = ranked.slice(0, top)
  const player = ranked.find((row) => row.isPlayer)
  if (player && !rows.includes(player)) rows.push(player)
  return rows
}
