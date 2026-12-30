import type { Settings } from '@/storage/settings'

/** Pixel ratio the 3D view may use at each quality: [lowest, highest]. */
const DPR: Record<Settings['graphics'], [number, number]> = {
  high: [1, 2],
  low: [1, 1.25],
}

/** The share of scenery (tufts, stones, drifts) a quality level draws. */
const SCENERY_SHARE: Record<Settings['graphics'], number> = {
  high: 1,
  low: 0.4,
}

/**
 * Reduced motion applies when the player turned it on in the game or their system asks for it.
 * @param setting - The in-game choice.
 * @param system - Whether the system asks for reduced motion.
 */
export function effectiveReducedMotion(setting: boolean, system: boolean): boolean {
  return setting || system
}

/**
 * The pixel-ratio range for the 3D view at a quality level. A lower cap saves a lot of work on
 * phones with very dense screens.
 * @param graphics - Chosen quality.
 * @returns A [min, max] pair for the canvas.
 */
export function dprRange(graphics: Settings['graphics']): [number, number] {
  return DPR[graphics]
}

/**
 * How much of the decorative scenery to draw at a quality level.
 * @param graphics - Chosen quality.
 * @returns A fraction from 0 to 1.
 */
export function sceneryShare(graphics: Settings['graphics']): number {
  return SCENERY_SHARE[graphics]
}

/** A volume from 0 to 1 as a whole-number percent for display. */
export function volumePercent(volume: number): number {
  return Math.round(volume * 100)
}

/**
 * Turns a slider position (0 to 100) back into a volume, clamped so a stray value never breaks it.
 * @param percent - Slider value.
 */
export function volumeFromPercent(percent: number): number {
  return Math.min(1, Math.max(0, percent / 100))
}
