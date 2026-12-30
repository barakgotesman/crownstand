/** Seeded random source. All game rules and map generation use this, never `Math.random`. */
export interface Rng {
  /** Float in [0, 1). */
  next: () => number
  /** Float in [min, max). */
  range: (min: number, max: number) => number
  /** Integer in [0, maxExclusive). */
  int: (maxExclusive: number) => number
  /** True with probability `p`. */
  chance: (p: number) => boolean
  /** A random element of a non-empty list. */
  pick: <T>(items: readonly T[]) => T
}

/**
 * Creates a deterministic generator (mulberry32). The same seed always gives the same sequence.
 * @param seed - Any integer.
 * @returns A seeded random source.
 */
export function createRng(seed: number): Rng {
  let a = seed >>> 0
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const range = (min: number, max: number): number => min + next() * (max - min)
  const int = (maxExclusive: number): number => Math.floor(next() * maxExclusive)
  const chance = (p: number): boolean => next() < p
  const pick = <T>(items: readonly T[]): T => {
    const item = items[int(items.length)]
    if (item === undefined) throw new Error('pick from empty list')
    return item
  }
  return { next, range, int, chance, pick }
}
