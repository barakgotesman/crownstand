import type { GameState, Vec2 } from '@/game/engine/types'
import { NEAR_ENEMY } from '@/game/rendering/healthBars'
import { BANNER_EMBLEMS, BANNER_SHAPES } from '@/game/rendering/models/heraldry'
import { TOON, UI_COLORS, WARBAND_COLORS } from '@/styles/tokens'

/** Most name tags shown at once; the view keeps exactly this many pooled. */
export const NAME_SLOTS = 4

/** Outline of each heraldic shield, in a 24 by 28 box: heater, round, square, kite and swallowtail. */
export const BADGE_SHIELDS: readonly string[] = [
  'M3 3 H21 V15 C21 22 14 25 12 27 C10 25 3 22 3 15 Z',
  'M12 3 A11 11 0 1 1 11.99 3 Z',
  'M3 3 H21 V24 H3 Z',
  'M12 1 L22 10 L12 27 L2 10 Z',
  'M3 3 H21 V20 L16 25 L12 21 L8 25 L3 20 Z',
]

/** A warband's badge look: shield outline and emblem tell teams apart without color; color is a bonus. */
export interface BadgeStyle {
  /** Index into `BADGE_SHIELDS`. */
  shield: number
  /** 0 for a disc, 1 for a cross, the same two marks the banners carry. */
  emblem: number
  /** Team color, filling the shield. */
  color: string
  /** Ink that stays readable on the team color. */
  ink: string
}

export interface WarbandName {
  warbandId: number
  name: string
  /** Where the tag sits on the ground: the middle of the warband. */
  pos: Vec2
  /** How many units the warband still has. */
  count: number
  badge: BadgeStyle
}

/**
 * Picks dark or light ink for a color by its brightness, so the unit count reads on every team color.
 * @param hex - A `#rrggbb` color.
 * @returns The dark ink for light colors, parchment for dark ones.
 */
export function inkOn(hex: string): string {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? TOON.ink : UI_COLORS.parchment
}

/**
 * Works out the badge of a warband. Shield and emblem follow the same rule as its banner on the
 * field, so the badge and the banner always agree, and all ten warbands differ.
 * @param warbandId - The warband's id.
 */
export function badgeFor(warbandId: number): BadgeStyle {
  const color = WARBAND_COLORS[warbandId % WARBAND_COLORS.length] ?? UI_COLORS.parchment
  return {
    shield: warbandId % BANNER_SHAPES,
    emblem: Math.floor(warbandId / BANNER_SHAPES) % BANNER_EMBLEMS,
    color,
    ink: inkOn(color),
  }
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
    .map(({ w }) => ({ warbandId: w.id, name: w.name, pos: w.leader, count: w.units.length, badge: badgeFor(w.id) }))
}
