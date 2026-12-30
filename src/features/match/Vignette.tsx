import { UI_COLORS } from '@/styles/tokens'

/** Darkest the edges get, as the opacity of the wood color at the very corner. */
export const VIGNETTE_STRENGTH = 0.5

/**
 * A soft dark vignette around the edges of the playfield, drawn as one CSS gradient above the
 * canvas. It pulls the eye to the warband in the middle and gives the scene depth for the cost
 * of a single fixed layer, with no post-processing pass. It never takes touches.
 */
export function Vignette() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{
        background: `radial-gradient(ellipse 85% 85% at 50% 52%, transparent 52%, color-mix(in srgb, ${UI_COLORS.wood} ${Math.round(VIGNETTE_STRENGTH * 100)}%, transparent) 100%)`,
      }}
    />
  )
}
