import type { BiomeId } from '../config/biomes'
import { BIOME_LOOK } from '@/styles/tokens'

/**
 * Everything that sets the mood of a scene: the sky, the fog and the two lights (a soft fill from
 * sky and ground, and one warm key light). CLAUDE.md asks for one key light, an ambient fill and a
 * gentle depth fog, with a match that opens cozy and bright and ends harsh and desperate.
 */
export interface Mood {
  /** Color straight overhead. */
  skyTop: string
  /** Color at the horizon, and the glow around the low sun. */
  skyHorizon: string
  /** Color below the horizon, seen past the edge of the arena. */
  skyBelow: string
  fog: string
  fogNear: number
  fogFar: number
  /** Fill light: sky color from above, ground color bounced from below, and its strength. */
  hemiSky: string
  hemiGround: string
  hemiIntensity: number
  /** The key light: color, strength and where it stands. */
  key: string
  keyIntensity: number
  keyPosition: readonly [number, number, number]
  /** Rim light: a colored light from behind the scene that outlines forms against the ground. */
  rim: string
  rimIntensity: number
  rimPosition: readonly [number, number, number]
  /** Tone mapping exposure: below 1 tames a bright biome, above 1 lifts a dark one. */
  exposure: number
}

/** Where the rim light stands: low, behind the scene and opposite the key light. */
export const RIM_POSITION: readonly [number, number, number] = [-24, 14, -22]

/** Warm light for the start of a match, per biome. Fog comes from the biome look. */
const GOLDEN: Record<BiomeId, Omit<Mood, 'fog' | 'fogNear' | 'fogFar' | 'rim' | 'rimIntensity' | 'rimPosition' | 'exposure'>> = {
  kingsmead: { skyTop: '#4f93e0', skyHorizon: '#ffe3a8', skyBelow: '#6fae78', hemiSky: '#cfe8ff', hemiGround: '#8cc063', hemiIntensity: 1.0, key: '#fff0c2', keyIntensity: 2.3, keyPosition: [26, 30, 14] },
  drownedAbbey: { skyTop: '#5d8fa6', skyHorizon: '#e6e2bd', skyBelow: '#4f7f6a', hemiSky: '#cfe6e4', hemiGround: '#6d9c7e', hemiIntensity: 1.0, key: '#fff3cf', keyIntensity: 2.1, keyPosition: [26, 30, 14] },
  wyrmpass: { skyTop: '#4f8fe0', skyHorizon: '#ffe6c8', skyBelow: '#8fb4d0', hemiSky: '#a9c8ee', hemiGround: '#5f86ad', hemiIntensity: 0.85, key: '#fff0d6', keyIntensity: 1.85, keyPosition: [26, 30, 14] },
  ashenKeep: { skyTop: '#6b3a4a', skyHorizon: '#ff9a55', skyBelow: '#4a2a26', hemiSky: '#d9a58a', hemiGround: '#7a4a3c', hemiIntensity: 0.95, key: '#ffb673', keyIntensity: 2.2, keyPosition: [26, 28, 14] },
}

/** Rim light and exposure per biome at the start of a match. */
const TONE: Record<BiomeId, { rim: string; rimIntensity: number; exposure: number }> = {
  kingsmead: { rim: '#ffd9a0', rimIntensity: 0.7, exposure: 1.1 },
  drownedAbbey: { rim: '#a9e0d0', rimIntensity: 0.7, exposure: 1.15 },
  wyrmpass: { rim: '#9fc4ff', rimIntensity: 0.9, exposure: 0.88 },
  ashenKeep: { rim: '#ff8a50', rimIntensity: 0.9, exposure: 1.2 },
}

/** Rim light and exposure of the last circle, shared by every biome. */
const DESPERATE_TONE = { rim: '#ff4a20', rimIntensity: 1.0, exposure: 1.05 } as const

/** The harsh, red-orange light of the last circle, shared by every biome. */
const DESPERATE = { skyTop: '#2c1630', skyHorizon: '#ff5a2a', skyBelow: '#3a1814', hemiSky: '#a2564a', hemiGround: '#5a2a22', hemiIntensity: 0.75, key: '#ff8350', keyIntensity: 1.75 } as const

/** How near and far the fog starts and ends at the start and at the end of a match. */
const FOG = { nearStart: 48, farStart: 105, nearEnd: 28, farEnd: 72 } as const

/**
 * Blends two hex colors.
 * @param a - Color at t = 0, as `#rrggbb`.
 * @param b - Color at t = 1.
 * @param t - Blend from 0 to 1.
 * @returns The mixed color as `#rrggbb`.
 */
export function mixHex(a: string, b: string, t: number): string {
  const k = Math.min(1, Math.max(0, t))
  const channel = (hex: string, i: number): number => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
  const part = (i: number): string =>
    Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * k)
      .toString(16)
      .padStart(2, '0')
  return `#${part(0)}${part(1)}${part(2)}`
}

/** Linear blend of two numbers. */
function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/**
 * How far the Tide has closed in, from 0 (calm, full circle) to 1 (the final circle or sudden death).
 * @param radius - Current safe radius.
 * @param arenaRadius - Radius of the whole arena.
 * @param finalRadius - Radius the circle shrinks to.
 * @param suddenDeath - True once the circle collapses.
 */
export function tideProgress(radius: number, arenaRadius: number, finalRadius: number, suddenDeath: boolean): number {
  if (suddenDeath) return 1
  const span = arenaRadius - finalRadius
  return span <= 0 ? 0 : Math.min(1, Math.max(0, (arenaRadius - radius) / span))
}

/**
 * The mood of a biome at a point in the match: bright golden hour while the circle is wide, sliding to
 * the harsh red of the last circle as the Tide closes, with the fog drawing in.
 * @param biome - The biome being played.
 * @param progress - Tide progress from 0 to 1.
 * @returns Colors and strengths for the sky, fog and lights.
 */
export function moodFor(biome: BiomeId, progress: number): Mood {
  // An eased curve keeps the start cozy for a while and lets the change gather speed near the end.
  const t = progress * progress * (3 - 2 * progress)
  const start = GOLDEN[biome]
  const fogStart = BIOME_LOOK[biome].fog
  return {
    skyTop: mixHex(start.skyTop, DESPERATE.skyTop, t),
    skyHorizon: mixHex(start.skyHorizon, DESPERATE.skyHorizon, t),
    skyBelow: mixHex(start.skyBelow, DESPERATE.skyBelow, t),
    fog: mixHex(fogStart, mixHex(fogStart, '#7a2e22', 0.7), t),
    fogNear: mix(FOG.nearStart, FOG.nearEnd, t),
    fogFar: mix(FOG.farStart, FOG.farEnd, t),
    hemiSky: mixHex(start.hemiSky, DESPERATE.hemiSky, t),
    hemiGround: mixHex(start.hemiGround, DESPERATE.hemiGround, t),
    hemiIntensity: mix(start.hemiIntensity, DESPERATE.hemiIntensity, t),
    key: mixHex(start.key, DESPERATE.key, t),
    keyIntensity: mix(start.keyIntensity, DESPERATE.keyIntensity, t),
    // The sun sinks a little as the night closes in, lengthening the shadows.
    keyPosition: [start.keyPosition[0], mix(start.keyPosition[1], start.keyPosition[1] * 0.75, t), start.keyPosition[2]],
    rim: mixHex(TONE[biome].rim, DESPERATE_TONE.rim, t),
    rimIntensity: mix(TONE[biome].rimIntensity, DESPERATE_TONE.rimIntensity, t),
    rimPosition: RIM_POSITION,
    exposure: mix(TONE[biome].exposure, DESPERATE_TONE.exposure, t),
  }
}
