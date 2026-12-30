import type { Vec2 } from '@/game/engine/types'

/** Inside this distance from the player's warband a sound is at full volume. */
const NEAR = 5
/** Beyond this distance a sound is as quiet as it gets, but still audible. */
const FAR = 45
const QUIETEST = 0.12
/** How far to the side a sound must be to sit fully in one ear, and how far that ear goes. */
const FULL_PAN_DISTANCE = 25
const MAX_PAN = 0.7

/** How loud and how far left or right a sound should seem. */
export interface Placement {
  /** Volume multiplier from 0 to 1. */
  gain: number
  /** Stereo position from -1 (left) to 1 (right). */
  pan: number
}

/**
 * Places a sound in the stereo field from where it happened, so a fight to the left is heard to
 * the left and a far-off one is faint. The camera looks along -z, so world x is screen x.
 * @param listener - Where the player's warband is.
 * @param source - Where the sound happened; omit for sounds that are not in the arena.
 * @returns Gain and pan.
 */
export function placeSound(listener: Vec2, source: Vec2 | undefined): Placement {
  if (!source) return { gain: 1, pan: 0 }
  const distance = Math.hypot(source.x - listener.x, source.z - listener.z)
  const fade = Math.min(1, Math.max(0, (distance - NEAR) / (FAR - NEAR)))
  const side = Math.max(-1, Math.min(1, (source.x - listener.x) / FULL_PAN_DISTANCE))
  return { gain: 1 - fade * (1 - QUIETEST), pan: side * MAX_PAN }
}
