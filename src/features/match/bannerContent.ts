import type { ClassId } from '@/game/config/classes'
import type { GameEvent } from '@/game/engine/types'
import { t, type TextKey } from '@/i18n'

/** How long the banner slides in, holds and leaves, in milliseconds. It never blocks input. */
export const BANNER_TIMING = { in: 250, hold: 800, out: 200 } as const

/** What the knighting banner says: the Knight title and one line on what changed. */
export interface KnightBannerContent {
  classId: ClassId
  /** The Knight's title, for example "Knight of the Gate". */
  title: string
  /** What the Knight does that the plain unit did not. */
  effect: string
}

/**
 * Turns an engine event into the banner for the player's own knighting. Other warbands' knightings
 * and every other event give nothing.
 * @param event - Event emitted by the engine.
 * @param playerId - Id of the player's warband.
 * @returns The banner to show, or null.
 */
export function bannerForEvent(event: GameEvent, playerId: number): KnightBannerContent | null {
  if (event.type !== 'knighted' || event.warbandId !== playerId) return null
  return {
    classId: event.classId,
    title: t(`class.${event.classId}.knight` as TextKey),
    effect: t(`class.${event.classId}.knightEffect` as TextKey),
  }
}
