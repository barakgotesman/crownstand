import type { ClassId } from '@/game/config/classes'
import type { GameEvent } from '@/game/engine/types'
import { format, t, type TextKey } from '@/i18n'

/** What kind of upgrade a popup announces. */
export type ToastKind = 'unit' | 'rank' | 'knighted'

/** One popup: the upgrade, the class it is about, and the line shown to the player. */
export interface ToastMessage {
  kind: ToastKind
  classId: ClassId
  text: string
}

/**
 * Turns an engine event into a popup for the player's own upgrades. Other warbands' events, and
 * events that are not upgrades, give nothing.
 * @param event - Event emitted by the engine.
 * @param playerId - Id of the player's warband.
 * @param ranks - The player's class ranks at the moment of the event.
 * @returns The popup to show, or null.
 */
export function toastForEvent(event: GameEvent, playerId: number, ranks: Record<ClassId, number>): ToastMessage | null {
  if (event.type !== 'chestOpened' && event.type !== 'knighted') return null
  if (event.warbandId !== playerId) return null

  const unit = t(`class.${event.classId}` as TextKey)
  if (event.type === 'knighted') {
    const knight = t(`class.${event.classId}.knight` as TextKey)
    return { kind: 'knighted', classId: event.classId, text: format('toast.knighted', { knight }) }
  }
  if (event.result === 'rank') {
    return { kind: 'rank', classId: event.classId, text: format('toast.rank', { unit, rank: ranks[event.classId] }) }
  }
  return { kind: 'unit', classId: event.classId, text: format('toast.unit', { unit }) }
}
