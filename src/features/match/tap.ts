/** A finger that moves further than this, in pixels, is steering, not tapping. */
export const TAP_MAX_TRAVEL = 12
/** A touch that lasts longer than this, in milliseconds, is a hold, not a tap. */
export const TAP_MAX_MS = 300

/** Where and when a touch began or ended. */
export interface TouchPoint {
  x: number
  y: number
  /** Time in milliseconds. */
  time: number
}

/**
 * Tells a quick tap from the start of a steering drag or a long press. A tap barely moves and is
 * over quickly, so steering with a finger never counts as picking a target.
 * @param down - Where and when the finger went down.
 * @param up - Where and when it came up.
 * @returns True when the touch was a tap.
 */
export function isTap(down: TouchPoint, up: TouchPoint): boolean {
  return Math.hypot(up.x - down.x, up.y - down.y) <= TAP_MAX_TRAVEL && up.time - down.time <= TAP_MAX_MS
}
