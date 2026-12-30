import { MATCH } from '@/game/config/match'
import { chestHasUse, chestPrice } from '@/game/engine/chests'
import type { GameState, Vec2 } from '@/game/engine/types'

/** Chests this near the player's leader get a price label; farther ones say nothing. */
export const LABEL_RANGE = 6
/** Most labels shown at once; the view keeps exactly this many pooled. */
export const LABEL_SLOTS = 3

/**
 * What a chest says to the player:
 * - affordable: you can pay, walk up to it
 * - opening: you can pay and you are in reach, so it opens right now
 * - short: you cannot pay yet
 * - full: you could pay, but the warband is full and has nothing to upgrade
 */
export type ChestLabelState = 'affordable' | 'opening' | 'short' | 'full'

export interface ChestLabel {
  chestId: number
  pos: Vec2
  price: number
  state: ChestLabelState
  /** Coin still missing; 0 unless the state is short. */
  missing: number
}

/**
 * Works out the price labels to show over chests near a warband. The result is the nearest
 * few chests within range, nearest first, each with its price and whether the player can pay.
 * It is plain data, so the view can compare it cheaply and update the screen only on change.
 * @param state - Match state.
 * @param warbandId - The warband to label chests for, normally the player's.
 * @returns At most `LABEL_SLOTS` labels; empty when the warband is routed.
 */
export function chestLabels(state: GameState, warbandId: number): ChestLabel[] {
  const warband = state.warbands.find((w) => w.id === warbandId)
  if (!warband || warband.routed) return []
  const price = chestPrice(warband.units.length)
  const missing = Math.max(0, price - warband.coin)
  const useful = chestHasUse(warband)

  return state.chests
    .map((chest) => ({ chest, d: Math.hypot(chest.pos.x - warband.leader.x, chest.pos.z - warband.leader.z) }))
    .filter(({ d }) => d <= LABEL_RANGE)
    .sort((a, b) => a.d - b.d)
    .slice(0, LABEL_SLOTS)
    .map(({ chest, d }): ChestLabel => {
      let labelState: ChestLabelState = 'affordable'
      if (missing > 0) labelState = 'short'
      else if (!useful) labelState = 'full'
      else if (d <= MATCH.chestReachRadius) labelState = 'opening'
      return { chestId: chest.id, pos: chest.pos, price, state: labelState, missing }
    })
}

/**
 * A short string that changes whenever what a label shows changes, so the view can skip
 * redrawing a label that is already right.
 * @param label - A label, or null for an empty slot.
 */
export function labelSignature(label: ChestLabel | null): string {
  return label ? `${label.chestId}:${label.price}:${label.state}:${label.missing}` : ''
}
