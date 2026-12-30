import { PATTERNS, type HapticName } from './patterns'

/** The same vibration is not repeated more often than this, so a long fight is a hum, not a drill. */
const MIN_GAP_MS = 120

/** What the haptics service needs from the device. */
export interface HapticsDevice {
  /** The browser's vibrate function, or undefined where it is not supported. */
  vibrate: ((pattern: number | readonly number[]) => boolean) | undefined
  now: () => number
}

/** A haptics service bound to a device. */
export interface Haptics {
  setEnabled(enabled: boolean): void
  play(name: HapticName): void
  /** Stops any vibration in progress. */
  cancel(): void
}

/**
 * Creates the haptics service. Where vibration is not supported, or the player turned it off,
 * every call does nothing and raises no error.
 * @param device - The vibrate function and a clock.
 */
export function createHaptics(device: HapticsDevice): Haptics {
  let enabled = true
  const lastPlayed = new Map<HapticName, number>()
  return {
    setEnabled(value) {
      enabled = value
      if (!value) device.vibrate?.(0)
    },
    play(name) {
      if (!enabled || !device.vibrate) return
      const now = device.now()
      const last = lastPlayed.get(name)
      if (last !== undefined && now - last < MIN_GAP_MS) return
      lastPlayed.set(name, now)
      try {
        device.vibrate(PATTERNS[name])
      } catch {
        // Some browsers refuse to vibrate without a recent tap; that is fine.
      }
    },
    cancel() {
      try {
        device.vibrate?.(0)
      } catch {
        // Nothing to cancel.
      }
    },
  }
}

/** The game's haptics, on the browser's Vibration API where it exists. */
export const haptics = createHaptics({
  vibrate: typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' ? (pattern) => navigator.vibrate(pattern as number | number[]) : undefined,
  now: () => performance.now(),
})

/**
 * Turns vibration on or off.
 * @param enabled - False to silence all vibration.
 */
export function setEnabled(enabled: boolean): void {
  haptics.setEnabled(enabled)
}

export { hapticForEvent, type HapticName } from './patterns'
