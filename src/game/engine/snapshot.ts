import { CLASS_IDS, type ClassId } from '../config/classes'
import { TIDE } from '../config/match'
import { chestPrice } from './chests'
import type { GameState } from './types'

export interface ClassSummary {
  classId: ClassId
  count: number
  knights: number
  rank: number
  /** Average health of the class, 0 to 1. */
  health: number
}

/** The small, cheap-to-copy view of a match the HUD reads a few times per second. */
export interface HudSnapshot {
  time: number
  warbandsLeft: number
  coin: number
  chestPrice: number
  /** Seconds until the circle starts moving, or 0 once it has. */
  secondsToTide: number
  burning: boolean
  march: number
  routed: boolean
  placement: number
  classes: ClassSummary[]
}

/**
 * Summarizes a match for one warband's HUD.
 * @param state - Match state.
 * @param warbandId - The warband the HUD belongs to.
 */
export function hudSnapshot(state: GameState, warbandId: number): HudSnapshot {
  const warband = state.warbands.find((w) => w.id === warbandId)
  if (!warband) throw new Error(`No warband ${warbandId}`)

  const classes: ClassSummary[] = []
  for (const classId of CLASS_IDS) {
    const units = warband.units.filter((u) => u.classId === classId)
    if (units.length === 0) continue
    classes.push({
      classId,
      count: units.length,
      knights: units.filter((u) => u.knight).length,
      rank: warband.ranks[classId],
      health: units.reduce((sum, u) => sum + u.hp / u.maxHp, 0) / units.length,
    })
  }

  return {
    time: state.time,
    warbandsLeft: state.warbands.filter((w) => !w.routed).length,
    coin: warband.coin,
    chestPrice: chestPrice(warband.units.length),
    secondsToTide: Math.max(0, TIDE.calmSeconds - state.time),
    burning: warband.burning,
    march: warband.march,
    routed: warband.routed,
    placement: warband.placement,
    classes,
  }
}
