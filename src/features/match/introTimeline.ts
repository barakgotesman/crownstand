/** Timing of the match intro, in seconds. */
export const INTRO_TIMING = {
  /** The camera flying down from the high view to the warband. */
  fly: 1.8,
  /** Each number of the countdown. */
  tick: 0.8,
  /** Numbers counted down: 3, 2, 1. */
  count: 3,
  /** With reduced motion there is no fly-in and the countdown is quicker. */
  reducedTick: 0.4,
} as const

/** Where the intro is at a moment in time. */
export interface IntroStage {
  /** How far the camera has come down from the high view: 0 is at the top, 1 is in place. */
  amount: number
  /** The countdown number to show, or null while the camera is still flying or once it is over. */
  count: number | null
  /** True once the countdown has ended and the match may begin. */
  done: boolean
}

/** Starts fast and settles gently, like a camera landing. */
function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3
}

/**
 * Works out the intro's state from the time since it began: first the camera flies down, then
 * the 3-2-1 countdown, then the match begins.
 * @param elapsed - Seconds since the intro began.
 * @param reducedMotion - True to skip the fly-in and count down faster.
 * @returns The camera amount, the number to show and whether the intro is over.
 */
export function introStage(elapsed: number, reducedMotion: boolean): IntroStage {
  const fly = reducedMotion ? 0 : INTRO_TIMING.fly
  const tick = reducedMotion ? INTRO_TIMING.reducedTick : INTRO_TIMING.tick
  const total = fly + INTRO_TIMING.count * tick
  if (elapsed >= total) return { amount: 1, count: null, done: true }

  const amount = fly === 0 ? 1 : easeOutCubic(Math.min(1, Math.max(0, elapsed / fly)))
  if (elapsed < fly) return { amount, count: null, done: false }
  return { amount, count: INTRO_TIMING.count - Math.floor((elapsed - fly) / tick), done: false }
}

/**
 * How long the whole intro lasts.
 * @param reducedMotion - True when the fly-in is skipped and the countdown is quicker.
 * @returns Seconds.
 */
export function introLength(reducedMotion: boolean): number {
  return (reducedMotion ? 0 : INTRO_TIMING.fly) + INTRO_TIMING.count * (reducedMotion ? INTRO_TIMING.reducedTick : INTRO_TIMING.tick)
}
