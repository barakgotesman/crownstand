import type { SoundName } from './cues'

/** ZzFX is made at this many samples per second. */
export const SFX_RATE = 44100

/**
 * The 21 numbers ZzFX takes: volume, randomness, frequency, attack, sustain, release, shape,
 * shape curve, slide, delta slide, pitch jump, pitch jump time, repeat time, noise, modulation,
 * bit crush, delay, sustain volume, decay, tremolo, filter (negative filter is a low-pass).
 */
export type ZzfxParams = readonly number[]

/** One ZzFX sound placed some seconds into a longer effect. */
export interface SfxLayer {
  params: ZzfxParams
  /** Seconds after the effect starts. */
  at: number
}

/**
 * Placeholder effects, each built from ZzFX layers: wood, leather, iron and cloth thumps and
 * clacks, plus horns and bells for the big moments. They stand in until real recordings arrive;
 * the final game has no electronic-sounding effects.
 */
export const SFX: Record<SoundName, readonly SfxLayer[]> = {
  // A wooden token set down.
  'ui.tap': [{ at: 0, params: [0.5, 0.05, 260, 0, 0.01, 0.06, 1, 1.4, -8, 0, 0, 0, 0, 0.4, 0, 0, 0, 0.5, 0.02, 0, -2500] }],
  // A heavy thump, a creaking lid and a spill of coin.
  'chest.open': [
    { at: 0, params: [1, 0.1, 90, 0.005, 0.05, 0.25, 1, 1.5, -3, 0, 0, 0, 0, 0.3, 0, 0, 0, 0.8, 0.05, 0, -1800] },
    { at: 0.04, params: [0.5, 0.2, 240, 0.08, 0.18, 0.3, 2, 2, 6, 0, 0, 0, 0, 0.2, 40, 0, 0, 0.7, 0.1, 0, -1400] },
    { at: 0.2, params: [0.5, 0.05, 1500, 0, 0.02, 0.18, 1, 1.5, 0, 0, 350, 0.04, 0.07, 0, 0, 0, 0, 0.7, 0.05, 0, 0] },
    { at: 0.3, params: [0.4, 0.05, 1800, 0, 0.02, 0.2, 1, 1.5, 0, 0, 300, 0.04, 0.07, 0, 0, 0, 0, 0.7, 0.05, 0, 0] },
  ],
  // A bright little clink.
  'coin.pickup': [{ at: 0, params: [0.5, 0.02, 1250, 0, 0.02, 0.14, 1, 1.5, 0, 0, 320, 0.05, 0, 0, 0, 0, 0, 0.7, 0.05, 0, 0] }],
  // A dull blow on leather and wood.
  'unit.hit': [{ at: 0, params: [0.7, 0.1, 120, 0, 0.01, 0.12, 4, 2, -4, 0, 0, 0, 0, 1.4, 0, 0, 0, 0.6, 0.03, 0, -1500] }],
  // A figure toppling onto the table.
  'unit.die': [
    { at: 0, params: [0.8, 0.1, 100, 0.01, 0.08, 0.3, 4, 1.5, -6, 0, 0, 0, 0, 1.2, 0, 0, 0, 0.6, 0.05, 0, -1200] },
    { at: 0.18, params: [0.6, 0.1, 70, 0, 0.04, 0.25, 1, 1.5, -2, 0, 0, 0, 0, 0.6, 0, 0, 0, 0.7, 0.05, 0, -900] },
  ],
  // Three rising horn notes.
  'unit.knight': [
    { at: 0, params: [0.7, 0.02, 392, 0.03, 0.12, 0.2, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.7, 0.04, 0, -2200] },
    { at: 0.14, params: [0.7, 0.02, 523, 0.03, 0.12, 0.2, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.7, 0.04, 0, -2200] },
    { at: 0.28, params: [0.8, 0.02, 659, 0.03, 0.3, 0.45, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.7, 0.04, 0, -2400] },
  ],
  // Two plucked notes going up.
  'unit.rankUp': [
    { at: 0, params: [0.6, 0.02, 440, 0.005, 0.05, 0.25, 1, 1.2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.7, 0.06, 0, -3000] },
    { at: 0.12, params: [0.6, 0.02, 660, 0.005, 0.08, 0.4, 1, 1.2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.7, 0.08, 0, -3000] },
  ],
  // A bowstring twang and the whoosh of the arrow.
  'bow.loose': [
    { at: 0, params: [0.6, 0.05, 190, 0, 0.02, 0.22, 0, 1, -30, 0, 0, 0, 0, 0.1, 0, 0, 0, 0.6, 0.04, 0, -3500] },
    { at: 0.03, params: [0.3, 0.1, 900, 0.02, 0.06, 0.15, 4, 1, 20, 0, 0, 0, 0, 2, 0, 0, 0, 0.5, 0.05, 0, 1200] },
  ],
  // Glass breaking and a soft whump of fire.
  'flask.burst': [
    { at: 0, params: [0.5, 0.2, 2200, 0, 0.01, 0.12, 4, 1, 0, 0, 0, 0, 0, 1.6, 0, 0, 0, 0.5, 0.02, 0, 2500] },
    { at: 0.03, params: [0.8, 0.1, 70, 0.01, 0.1, 0.4, 4, 1, -5, 0, 0, 0, 0, 1.2, 0, 0, 0, 0.7, 0.08, 0, -900] },
  ],
  // A small hand bell.
  'heal.chime': [
    { at: 0, params: [0.4, 0, 880, 0.005, 0.1, 0.5, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.8, 0.12, 0.2, 0] },
    { at: 0.05, params: [0.25, 0, 1320, 0.005, 0.1, 0.5, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.8, 0.12, 0.2, 0] },
  ],
  // A long low horn as the fire begins to move.
  'tide.start': [{ at: 0, params: [0.9, 0.02, 65, 0.4, 0.7, 0.9, 2, 1, 0, 0, 0, 0, 0, 0.05, 6, 0, 0, 0.8, 0.1, 0.1, -900] }],
  // Crackling flame.
  'tide.burn': [{ at: 0, params: [0.35, 0.3, 300, 0.01, 0.2, 0.3, 4, 1, -2, 0, 0, 0, 0.05, 2, 0, 0, 0, 0.5, 0.1, 0.4, 1500] }],
  // Two deep horn blasts.
  'sudden.death': [
    { at: 0, params: [1, 0.02, 55, 0.2, 0.5, 0.6, 2, 1, 0, 0, 0, 0, 0, 0.05, 5, 0, 0, 0.8, 0.1, 0.1, -800] },
    { at: 0.9, params: [1, 0.02, 49, 0.2, 0.7, 0.9, 2, 1, 0, 0, 0, 0, 0, 0.05, 5, 0, 0, 0.8, 0.1, 0.1, -800] },
  ],
  // A rising horn fanfare.
  'match.win': [
    { at: 0, params: [0.8, 0.02, 392, 0.04, 0.2, 0.3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.7, 0.05, 0, -2200] },
    { at: 0.3, params: [0.8, 0.02, 523, 0.04, 0.2, 0.3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.7, 0.05, 0, -2200] },
    { at: 0.6, params: [0.8, 0.02, 659, 0.04, 0.2, 0.3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.7, 0.05, 0, -2200] },
    { at: 0.9, params: [0.9, 0.02, 784, 0.04, 0.6, 0.9, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.7, 0.05, 0.1, -2400] },
  ],
  // A slow falling horn.
  'match.lose': [
    { at: 0, params: [0.8, 0.02, 220, 0.05, 0.3, 0.5, 2, 1, -2, 0, 0, 0, 0, 0, 0, 0, 0, 0.7, 0.05, 0, -1500] },
    { at: 0.55, params: [0.8, 0.02, 165, 0.05, 0.5, 0.9, 2, 1, -2, 0, 0, 0, 0, 0, 0, 0, 0, 0.7, 0.05, 0.1, -1200] },
  ],
}

/**
 * Mixes layers of generated samples into one effect, each starting at its own time.
 * @param layers - Samples at SFX_RATE and the second they start at.
 * @returns One mono buffer, clipped to the range -1 to 1.
 */
export function mixSfx(layers: readonly { samples: ArrayLike<number>; at: number }[]): Float32Array {
  const length = Math.max(1, ...layers.map((l) => Math.round(l.at * SFX_RATE) + l.samples.length))
  const mixed = new Float32Array(length)
  for (const { samples, at } of layers) {
    const offset = Math.round(at * SFX_RATE)
    for (let i = 0; i < samples.length; i++) mixed[offset + i] = (mixed[offset + i] ?? 0) + (samples[i] ?? 0)
  }
  for (let i = 0; i < length; i++) mixed[i] = Math.max(-1, Math.min(1, mixed[i] ?? 0))
  return mixed
}
