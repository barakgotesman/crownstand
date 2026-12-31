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

/** Opacity of the ember tint at the brightest beat of the pulse. */
export const HEAT_STRENGTH = 0.28

/**
 * A warm ember tint around the screen edge while the warband stands in the Cinder Tide. It pulses
 * once per heat beat (the same rhythm as the heat sound and vibration) and holds still when motion
 * is reduced. Shown only while burning; it never takes touches.
 * @param props - Whether the warband is burning, and the reduced-motion setting.
 * @returns The glow layer, or nothing.
 */
export function HeatGlow({ active, reducedMotion }: { active: boolean; reducedMotion: boolean }) {
  if (!active) return null
  return (
    <div
      aria-hidden
      data-testid="heat-glow"
      className={`pointer-events-none absolute inset-0 ${reducedMotion ? '' : 'heat-glow'}`}
      style={{
        boxShadow: `inset 0 0 110px 26px color-mix(in srgb, ${UI_COLORS.fire} ${Math.round(HEAT_STRENGTH * 100)}%, transparent)`,
      }}
    />
  )
}
