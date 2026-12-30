/**
 * The page elements the edge arrows are drawn with. The overlay (plain page markup above the
 * canvas) registers them when it mounts, and the driver inside the canvas moves them every frame.
 * They are shared through this one object because the two live in different React trees.
 * Only one match runs at a time, so a single shared set is enough.
 */
export interface ArrowElements {
  rivals: (HTMLDivElement | null)[]
  /** The wrapper that is moved and pulsed. */
  safe: HTMLDivElement | null
  /** The glyph inside the wrapper that is turned to point the way. */
  safeArrow: HTMLDivElement | null
}

export const arrowElements: ArrowElements = { rivals: [], safe: null, safeArrow: null }
