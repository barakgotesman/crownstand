/**
 * Small deterministic noise for painting and scattering. Nothing here uses a random source: the
 * same numbers always give the same result, so a map always looks the same.
 */

/** A stable pseudo-random number from 0 to 1 for a pair of whole numbers and a seed. */
export function hash(ix: number, iz: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed | 0, 2147483629)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Smooth value noise from 0 to 1: random corners blended with a soft curve. */
export function valueNoise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x)
  const iz = Math.floor(z)
  const fx = x - ix
  const fz = z - iz
  const sx = fx * fx * (3 - 2 * fx)
  const sz = fz * fz * (3 - 2 * fz)
  const a = hash(ix, iz, seed)
  const b = hash(ix + 1, iz, seed)
  const c = hash(ix, iz + 1, seed)
  const d = hash(ix + 1, iz + 1, seed)
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz
}

/** Three octaves of value noise, from 0 to 1: broad swells with finer detail on top. */
export function fbm(x: number, z: number, seed: number): number {
  return (valueNoise(x, z, seed) * 4 + valueNoise(x * 2.1, z * 2.1, seed + 1) * 2 + valueNoise(x * 4.3, z * 4.3, seed + 2)) / 7
}

/** Eases a value from 0 at `edge0` to 1 at `edge1`, either way round. */
export function smooth(value: number, edge0: number, edge1: number): number {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}
