import type { MusicPhase } from './cues'

/** Samples per second of the generated music; low enough to keep the loops small. */
export const MUSIC_RATE = 22050
/** Bars in every loop, four beats each. */
const BARS = 8
const BEATS_PER_BAR = 4
/** Loudest sample of a finished loop, leaving room for the mix with sound effects. */
const PEAK = 0.8

/** Tempo of each layer in beats per minute; the final circle is the fastest. */
export const TEMPO: Record<MusicPhase, number> = { calm: 88, tension: 100, final: 132 }

/** Chords of the loop, two bars each, as the notes of an arpeggio in MIDI numbers (D dorian mood). */
const CHORDS: readonly (readonly number[])[] = [
  [50, 57, 62, 65, 62, 57, 65, 62],
  [46, 53, 58, 62, 58, 53, 62, 58],
  [48, 55, 60, 64, 60, 55, 64, 60],
  [45, 52, 57, 60, 57, 52, 60, 57],
]
/** Root of each chord an octave and a half down, for the low horn. */
const HORN_ROOTS: readonly number[] = [38, 34, 36, 33]

/** Frequency of a MIDI note. */
function hz(note: number): number {
  return 440 * 2 ** ((note - 69) / 12)
}

/**
 * A small deterministic noise source (mulberry32). Music must come out identical every time, so it
 * never touches the global random number generator.
 */
function noiseSource(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1
  }
}

/**
 * A plucked string, in the manner of a lute: a burst of noise rings in a short loop whose
 * averaging slowly softens the tone (the Karplus-Strong method).
 */
function pluck(freq: number, seconds: number, noise: () => number): Float32Array {
  const length = Math.round(seconds * MUSIC_RATE)
  const period = Math.max(2, Math.round(MUSIC_RATE / freq))
  const ring = new Float32Array(period)
  let previous = 0
  // Smoothed noise gives a rounder, woodier first strike than raw noise.
  for (let i = 0; i < period; i++) ring[i] = previous = previous * 0.4 + noise() * 0.6
  const out = new Float32Array(length)
  const tail = Math.round(length * 0.15)
  for (let i = 0; i < length; i++) {
    const at = i % period
    const next = ring[(at + 1) % period] ?? 0
    const sample = ring[at] ?? 0
    ring[at] = 0.9965 * 0.5 * (sample + next)
    out[i] = sample * (i > length - tail ? (length - i) / tail : 1)
  }
  return out
}

/** A frame drum: a round thump that drops in pitch, with a short slap of noise at the start. */
function drum(startHz: number, endHz: number, seconds: number, noise: () => number): Float32Array {
  const length = Math.round(seconds * MUSIC_RATE)
  const out = new Float32Array(length)
  let phase = 0
  for (let i = 0; i < length; i++) {
    const t = i / MUSIC_RATE
    phase += (2 * Math.PI * (endHz + (startHz - endHz) * Math.exp(-t * 28))) / MUSIC_RATE
    out[i] = Math.sin(phase) * Math.exp(-t * 9) + noise() * 0.3 * Math.exp(-t * 180)
  }
  return out
}

/** A low horn: a rich stack of harmonics that swells in slowly and fades, with a slight wobble. */
function horn(freq: number, seconds: number, swell: number): Float32Array {
  const length = Math.round(seconds * MUSIC_RATE)
  const out = new Float32Array(length)
  for (let i = 0; i < length; i++) {
    const t = i / MUSIC_RATE
    const vibrato = 1 + 0.004 * Math.sin(2 * Math.PI * 5 * t)
    let sample = 0
    for (let k = 1; k <= 8; k++) sample += Math.sin(2 * Math.PI * freq * k * vibrato * t) / k ** 1.3
    const envelope = Math.min(1, t / swell) * Math.min(1, (seconds - t) / 0.35)
    out[i] = sample * 0.45 * Math.max(0, envelope)
  }
  return out
}

/** A distant bell: a few inharmonic overtones that die away at different speeds. */
function bell(freq: number, seconds: number): Float32Array {
  const length = Math.round(seconds * MUSIC_RATE)
  const out = new Float32Array(length)
  const partials: readonly (readonly [number, number, number])[] = [[1, 1, 1.4], [2.76, 0.5, 2.2], [5.4, 0.25, 3.4], [8.93, 0.12, 5]]
  for (let i = 0; i < length; i++) {
    const t = i / MUSIC_RATE
    let sample = 0
    for (const [ratio, level, decay] of partials) sample += Math.sin(2 * Math.PI * freq * ratio * t) * level * Math.exp(-t * decay)
    out[i] = sample * 0.4
  }
  return out
}

/**
 * Adds a sound into a loop at a position, wrapping past the end, so a note that rings over the
 * loop point continues at the start and the loop repeats without a seam.
 */
function mixInto(loop: Float32Array, sound: ArrayLike<number>, offset: number, gain: number): void {
  for (let i = 0; i < sound.length; i++) {
    const at = (offset + i) % loop.length
    loop[at] = (loop[at] ?? 0) + (sound[i] ?? 0) * gain
  }
}

/** Scales a loop so its loudest sample is exactly PEAK. */
function normalize(loop: Float32Array): Float32Array {
  const loudest = loop.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
  if (loudest > 0) for (let i = 0; i < loop.length; i++) loop[i] = (loop[i] ?? 0) * (PEAK / loudest)
  return loop
}

/** Number of samples in the loop of a layer. */
export function loopLength(phase: MusicPhase): number {
  return Math.round(((BARS * BEATS_PER_BAR * 60) / TEMPO[phase]) * MUSIC_RATE)
}

/**
 * Composes one layer of the soundtrack as a seamless loop. Calm is a lute arpeggio over a soft
 * frame drum and a far bell; tension brings steady drums and a low horn; the final circle is
 * faster and urgent, with the lute doubled high and a horn stab on every bar.
 * No synthesized electronic sounds: only plucked string, drum, horn and bell timbres.
 * @param phase - Which layer to render.
 * @returns Mono samples at MUSIC_RATE, between -0.8 and 0.8.
 */
export function renderMusicLoop(phase: MusicPhase): Float32Array {
  const noise = noiseSource(phase === 'calm' ? 11 : phase === 'tension' ? 23 : 37)
  const total = loopLength(phase)
  const loop = new Float32Array(total)
  const beat = Math.round((60 / TEMPO[phase]) * MUSIC_RATE)
  const eighth = beat / 2
  const bar = beat * BEATS_PER_BAR

  const lute = phase === 'tension' ? -12 : 0
  const luteGain = phase === 'calm' ? 0.3 : 0.26
  for (let b = 0; b < BARS; b++) {
    const arpeggio = CHORDS[Math.floor(b / 2)] ?? []
    arpeggio.forEach((note, i) => {
      const accent = i === 0 ? 1.4 : i % 2 === 0 ? 1 : 0.75
      const at = Math.round(b * bar + i * eighth)
      mixInto(loop, pluck(hz(note + lute), phase === 'calm' ? 1.4 : 0.9, noise), at, luteGain * accent)
      if (phase === 'final') mixInto(loop, pluck(hz(note + 12), 0.5, noise), at, luteGain * 0.45 * accent)
    })
  }

  const low = drum(110, 55, 0.5, noise)
  const mid = drum(180, 100, 0.3, noise)
  for (let b = 0; b < BARS; b++) {
    const start = b * bar
    if (phase === 'calm') {
      mixInto(loop, low, start, 0.45)
      mixInto(loop, mid, start + 2 * beat, 0.22)
    } else {
      for (let k = 0; k < BEATS_PER_BAR; k++) mixInto(loop, low, start + k * beat, k % 2 === 0 ? 0.6 : 0.4)
      for (let k = 0; k < BEATS_PER_BAR * 2; k++) if (k % 2 === 1 || phase === 'final') mixInto(loop, mid, Math.round(start + k * eighth), 0.2)
    }
  }

  if (phase === 'calm') {
    mixInto(loop, bell(hz(74), 3.5), 0, 0.5)
    mixInto(loop, bell(hz(69), 3.5), 4 * bar, 0.4)
  } else if (phase === 'tension') {
    HORN_ROOTS.forEach((root, i) => mixInto(loop, horn(hz(root), (2 * bar) / MUSIC_RATE, 0.5), i * 2 * bar, 0.5))
  } else {
    for (let b = 0; b < BARS; b++) mixInto(loop, horn(hz(HORN_ROOTS[Math.floor(b / 2)] ?? 38), 0.7, 0.05), b * bar, 0.55)
  }

  return normalize(loop)
}
