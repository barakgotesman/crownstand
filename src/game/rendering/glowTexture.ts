import { DataTexture, LinearFilter, RGBAFormat, UnsignedByteType } from 'three'

/**
 * The soft shapes that glow and fire are drawn with. Each is white with a fading alpha, so it
 * can be tinted per particle and blended additively to look like light rather than a solid shape.
 * - soft: a round glow, bright in the middle and fading smoothly to nothing
 * - star: a four-point glint, for sparkling coins and gems
 * - streak: a thin horizontal sliver, for fast sparks and trails
 * - ring: a soft circle outline, for shock rings and halos
 * - flame: a teardrop that is wide at the bottom and pointed at the top
 */
export type GlowKind = 'soft' | 'star' | 'streak' | 'ring' | 'flame'

/** Pixels along one side of a glow texture. Small, since the shapes are smooth. */
export const GLOW_SIZE = 64

/** A smooth 0 to 1 ramp between two edges. */
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/**
 * How bright a glow shape is at one point. Coordinates run from -1 to 1 across the texture, with y
 * pointing up, and everything fades to exactly 0 at the edge so a sprite never shows a square.
 * @param kind - Which shape.
 * @param x - Horizontal position, -1 at the left edge.
 * @param y - Vertical position, -1 at the bottom edge.
 * @returns Brightness from 0 to 1.
 */
export function glowValue(kind: GlowKind, x: number, y: number): number {
  const r = Math.hypot(x, y)
  const edge = 1 - smoothstep(0.7, 1, r)
  switch (kind) {
    case 'soft':
      return Math.min(1, (0.7 * Math.exp(-r * r * 7) + 0.4 * (1 - r) * (1 - r)) * edge * (r < 1 ? 1 : 0))
    case 'star': {
      const core = Math.exp(-r * r * 22)
      const arm = (along: number, across: number): number => Math.exp(-Math.abs(across) * 16) * Math.pow(Math.max(0, 1 - Math.abs(along)), 2.2)
      return Math.min(1, (core + 0.75 * Math.max(arm(x, y), arm(y, x))) * (1 - smoothstep(0.85, 1, Math.max(Math.abs(x), Math.abs(y)))))
    }
    case 'streak':
      return Math.min(1, Math.exp(-y * y * 70) * Math.pow(Math.max(0, 1 - Math.abs(x)), 1.6) * (0.4 + 0.9 * Math.exp(-x * x * 4)))
    case 'ring':
      return r < 1 ? Math.exp(-Math.pow(r - 0.8, 2) * 150) * (1 - smoothstep(0.9, 1, r)) : 0
    case 'flame': {
      // Height from the bottom of the shape (0) to the tip (1); the body narrows toward the tip.
      const h = (y + 1) / 2
      const halfWidth = 0.62 * Math.pow(Math.max(0, 1 - h), 0.85) * smoothstep(0, 0.12, h) + 0.001
      const body = Math.exp(-Math.pow(x / halfWidth, 2) * 2.2)
      return Math.min(1, body * (0.35 + 0.8 * (1 - h)) * smoothstep(0, 0.1, h) * (1 - smoothstep(0.88, 1, h)))
    }
  }
}

/**
 * The pixels of a glow shape, as white with a varying alpha.
 * @param kind - Which shape.
 * @param size - Pixels along one side.
 * @returns RGBA bytes, row 0 at the bottom, as a texture expects.
 */
export function glowPixels(kind: GlowKind, size: number = GLOW_SIZE): Uint8Array {
  const data = new Uint8Array(size * size * 4)
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const x = ((col + 0.5) / size) * 2 - 1
      const y = ((row + 0.5) / size) * 2 - 1
      const o = (row * size + col) * 4
      data[o] = 255
      data[o + 1] = 255
      data[o + 2] = 255
      data[o + 3] = Math.round(255 * glowValue(kind, x, y))
    }
  }
  return data
}

/**
 * Makes a texture of a glow shape. Every caller gets its own texture and frees it with the rig that
 * uses it, so nothing outlives a match.
 * @param kind - Which shape.
 * @param size - Pixels along one side.
 */
export function glowTexture(kind: GlowKind, size: number = GLOW_SIZE): DataTexture {
  const texture = new DataTexture(glowPixels(kind, size), size, size, RGBAFormat, UnsignedByteType)
  texture.magFilter = LinearFilter
  texture.minFilter = LinearFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return texture
}
