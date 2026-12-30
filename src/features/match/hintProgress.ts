import type { GameEvent, Vec2 } from '@/game/engine/types'

/** The three first-match hints, in the order they are shown. */
export const HINTS = ['move', 'fight', 'chest'] as const
export type HintId = (typeof HINTS)[number]

/** What the player has done so far in this match. */
export interface HintProgress {
  /** Walked a little way from where the match began. */
  moved: boolean
  /** The player's warband has struck a blow, which only happens standing still. */
  fought: boolean
  /** The player's warband has opened a chest. */
  openedChest: boolean
}

/** How far the leader must walk, in arena units, to count as having moved. */
export const MOVE_DISTANCE = 4
/** A hint that has been shown this long without being done gives way to the next one. */
export const HINT_TIMEOUT = 14

/** A fresh record of nothing done yet. */
export function newProgress(): HintProgress {
  return { moved: false, fought: false, openedChest: false }
}

/**
 * Records that the player walked far enough from where they began.
 * @param progress - Record to update (mutated).
 * @param start - Where the leader was when the match began.
 * @param leader - Where it is now.
 */
export function noteMovement(progress: HintProgress, start: Vec2, leader: Vec2): void {
  if (!progress.moved && Math.hypot(leader.x - start.x, leader.z - start.z) >= MOVE_DISTANCE) progress.moved = true
}

/**
 * Records the player's own fights and chests from a batch of engine events.
 * @param progress - Record to update (mutated).
 * @param events - Events the engine emitted.
 * @param playerId - The player's warband id.
 */
export function noteEvents(progress: HintProgress, events: readonly GameEvent[], playerId: number): void {
  for (const event of events) {
    if (event.type === 'attack' && event.warbandId === playerId) progress.fought = true
    if (event.type === 'chestOpened' && event.warbandId === playerId) progress.openedChest = true
  }
}

/** Whether the player has already done what a hint asks. */
export function hintDone(id: HintId, progress: HintProgress): boolean {
  switch (id) {
    case 'move':
      return progress.moved
    case 'fight':
      return progress.fought
    case 'chest':
      return progress.openedChest
  }
}

/**
 * Moves the hints along: when the player has done the current one, or it has been shown long
 * enough, the next one takes its place.
 * @param index - Index of the current hint; the list's length means all are finished.
 * @param shownSeconds - How long the current hint has been on screen.
 * @param progress - What the player has done.
 * @returns The index of the hint to show now.
 */
export function advanceHint(index: number, shownSeconds: number, progress: HintProgress): number {
  const id = HINTS[index]
  if (!id) return HINTS.length
  return hintDone(id, progress) || shownSeconds >= HINT_TIMEOUT ? index + 1 : index
}
