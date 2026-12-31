import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial } from 'three'
import { BIOME_IDS } from '../config/biomes'
import type { Vec2 } from '../engine/types'
import { sampleWater } from '../mapgen/blockers'
import type { GameMap, MapPatch } from '../mapgen/types'
import { GROUND_LOOK } from '@/styles/tokens'
import { fbm, hash, smooth } from './noise'

/** Size of one facet of the ground, in world units. Smaller is finer and costs more triangles. */
const CELL = 1.6
/** Width of one square of the two-tone ground pattern, and how much darker the alternate squares are. */
const STRIP = 7
const STRIP_SHADE = 0.94
/** Depth of the diorama's edge below the ground, and how far down the war table lies. */
const SKIRT_DEPTH = 2.6
const TABLE_Y = -3.2
/** How far the table reaches past the edge of the arena, in world units. */
const TABLE_REACH = 60
/** Planks of the war table. */
const PLANK = 4

/** Colors of the special ground, painted into the ground itself so its edges are ragged and soft. */
const PATCH_PAINT = {
  wheat: ['#cfa94a', '#b88f38'],
  mire: ['#2f4b3c', '#5f7d4a', '#27414a'],
  ice: ['#c2e6f3', '#92c4dc'],
  embers: ['#2a201c', '#8a2a14', '#ff7a2a', '#ffd05a'],
} as const

const WHEAT = PATCH_PAINT.wheat.map((c) => new Color(c))
const MIRE = PATCH_PAINT.mire.map((c) => new Color(c))
const ICE = PATCH_PAINT.ice.map((c) => new Color(c))
const EMBERS = PATCH_PAINT.embers.map((c) => new Color(c))

/** Distance from a point to a segment. */
function distanceToSegment(px: number, pz: number, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const lengthSquared = dx * dx + dz * dz
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / lengthSquared))
  return Math.hypot(px - (a.x + t * dx), pz - (a.z + t * dz))
}

/**
 * Paints the ground of one map: any point on it gets a color from broad soft swells of light and
 * dark, sprinkled accents, trodden dirt along the paths, ragged special ground, wet banks along the
 * water and a darker rim. Everything derives from the map and its seed, so it is always the same.
 */
export class GroundPainter {
  private readonly look
  private readonly seed: number
  private readonly radius: number
  private readonly base: Color
  private readonly light: Color
  private readonly dark: Color
  private readonly accent: Color
  private readonly dirt: Color
  private readonly wet: Color
  private readonly rim: Color
  private readonly water: { points: Vec2[]; half: number }[]
  private readonly scratch = new Color()

  /**
   * @param map - The map whose ground is painted.
   */
  constructor(private readonly map: GameMap) {
    this.look = GROUND_LOOK[map.biome]
    this.seed = (map.seed ^ (BIOME_IDS.indexOf(map.biome) * 7919)) | 0
    this.radius = map.arenaRadius + 2
    this.base = new Color(this.look.base)
    this.light = new Color(this.look.light)
    this.dark = new Color(this.look.dark)
    this.accent = new Color(this.look.accent)
    this.dirt = new Color(this.look.dirt)
    this.wet = new Color(this.look.wet)
    this.rim = new Color(this.look.rim)
    this.water = map.water.map((w) => ({ points: sampleWater(w, 1.5), half: w.width / 2 }))
  }

  /**
   * The color of the ground at a point.
   * @param x - World x.
   * @param z - World z.
   * @param out - Color to write, so painting thousands of facets allocates nothing.
   * @returns `out`.
   */
  colorAt(x: number, z: number, out: Color): Color {
    const seed = this.seed
    const broad = fbm(x * 0.06, z * 0.06, seed)
    const fine = fbm(x * 0.4, z * 0.4, seed + 7)
    out.copy(this.base)
    // Calm base: soft swells and a faint accent, so figures and obstacles stand out against the floor.
    if (broad < 0.46) out.lerp(this.dark, smooth(broad, 0.46, 0.2) * 0.4)
    else out.lerp(this.light, smooth(broad, 0.5, 0.78) * 0.4)
    const accent = fbm(x * 0.12 + 40, z * 0.12 - 17, seed + 3)
    if (accent > 0.7) out.lerp(this.accent, smooth(accent, 0.7, 0.85) * 0.3)
    out.multiplyScalar(0.97 + fine * 0.06)
    // Two-tone strips like sewn cloth or plowed fields: a gentle checker of broad squares.
    if ((Math.floor(x / STRIP) + Math.floor(z / STRIP)) % 2 !== 0) out.multiplyScalar(STRIP_SHADE)

    for (const patch of this.map.patches) this.paintPatch(patch, x, z, fine, out)
    this.paintPaths(x, z, fine, out)
    this.paintBanks(x, z, out)

    const r = Math.hypot(x, z)
    if (r > this.radius - 4) out.lerp(this.rim, smooth(r, this.radius - 4, this.radius) * 0.9)
    return out
  }

  /** Special ground: golden earth, murky mire, cracked ice or glowing ember pits, with ragged edges. */
  private paintPatch(patch: MapPatch, x: number, z: number, fine: number, out: Color): void {
    const d = Math.hypot(x - patch.pos.x, z - patch.pos.z) / patch.radius
    if (d > 1.25) return
    const q = d + (fbm(x * 0.28, z * 0.28, this.seed + 11) - 0.5) * 0.4
    if (q >= 1) return
    const soft = smooth(q, 1, 0.8)
    switch (patch.kind) {
      case 'wheat':
        out.lerp(fine > 0.5 ? (WHEAT[0] as Color) : (WHEAT[1] as Color), soft * 0.9)
        break
      case 'mire': {
        out.lerp(MIRE[0] as Color, soft * 0.92)
        if (fine > 0.62) out.lerp(MIRE[1] as Color, 0.55)
        else if (q < 0.55 && fine < 0.35) out.lerp(MIRE[2] as Color, 0.7)
        break
      }
      case 'ice': {
        out.lerp(ICE[0] as Color, soft * 0.9)
        // Hairline cracks where the noise crosses a level.
        if (Math.abs(fine - 0.5) < 0.025) out.lerp(ICE[1] as Color, 0.8)
        break
      }
      case 'embers': {
        const char = EMBERS[0] as Color
        const red = EMBERS[1] as Color
        const glow = EMBERS[2] as Color
        out.lerp(char, soft * 0.95)
        if (q < 0.85) out.lerp(red, smooth(q, 0.85, 0.6) * 0.95)
        if (q < 0.55) out.lerp(glow, smooth(q, 0.55, 0.3) * 0.95)
        if (q < 0.7 && fine > 0.74) out.lerp(EMBERS[3] as Color, 0.85)
        break
      }
    }
  }

  /** Trodden dirt along each corridor from a spawn, soft and ragged at the edges instead of a slab. */
  private paintPaths(x: number, z: number, fine: number, out: Color): void {
    let nearest = Infinity
    for (const path of this.map.paths) nearest = Math.min(nearest, distanceToSegment(x, z, path.from, path.to))
    if (nearest > 3) return
    const wobble = (fbm(x * 0.3, z * 0.3, this.seed + 5) - 0.5) * 1.1
    const weight = smooth(nearest + wobble, 1.9, 0.9)
    if (weight <= 0) return
    this.scratch.copy(this.dirt).multiplyScalar(0.88 + fine * 0.24)
    out.lerp(this.scratch, weight * 0.92)
  }

  /** Wet, darker banks along rivers and moats. */
  private paintBanks(x: number, z: number, out: Color): void {
    for (const water of this.water) {
      let nearest = Infinity
      for (const p of water.points) nearest = Math.min(nearest, Math.hypot(x - p.x, z - p.z))
      const edge = nearest - water.half
      if (edge > 2.6) continue
      const wobble = (fbm(x * 0.35, z * 0.35, this.seed + 9) - 0.5) * 1.2
      out.lerp(this.wet, smooth(edge + wobble, 2.6, 0.2) * 0.85)
    }
  }
}

/** Collects triangles with per-triangle colors, which gives the ground its carved, faceted look. */
class TriangleBuffer {
  readonly positions: number[] = []
  readonly normals: number[] = []
  readonly colors: number[] = []

  /** Adds one flat-colored triangle; its corners may come in either order, it is turned to face `up`. */
  add(a: readonly [number, number, number], b: readonly [number, number, number], c: readonly [number, number, number], color: Color, up: readonly [number, number, number]): void {
    const abx = b[0] - a[0]
    const aby = b[1] - a[1]
    const abz = b[2] - a[2]
    const acx = c[0] - a[0]
    const acy = c[1] - a[1]
    const acz = c[2] - a[2]
    let nx = aby * acz - abz * acy
    let ny = abz * acx - abx * acz
    let nz = abx * acy - aby * acx
    const facing = nx * up[0] + ny * up[1] + nz * up[2] >= 0
    const length = Math.hypot(nx, ny, nz) || 1
    nx /= length
    ny /= length
    nz /= length
    const corners = facing ? [a, b, c] : [a, c, b]
    const sign = facing ? 1 : -1
    for (const corner of corners) {
      this.positions.push(corner[0], corner[1], corner[2])
      this.normals.push(nx * sign, ny * sign, nz * sign)
      this.colors.push(color.r, color.g, color.b)
    }
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    return geometry
  }
}

const UP3 = [0, 1, 0] as const
const point = (x: number, y: number, z: number): [number, number, number] => [x, y, z]

/** A ring of points at a radius, as many as keep the facets about one cell wide. */
function ringPoints(radius: number, cell: number): [number, number][] {
  const count = Math.max(6, Math.round((2 * Math.PI * radius) / cell))
  return Array.from({ length: count }, (_, i) => [Math.cos((i / count) * Math.PI * 2) * radius, Math.sin((i / count) * Math.PI * 2) * radius])
}

/**
 * Joins two rings of different point counts with triangles and no gaps, by always advancing
 * whichever ring's next point comes first around the circle.
 */
function stitch(inner: [number, number][], outer: [number, number][], emit: (a: [number, number], b: [number, number], c: [number, number]) => void): void {
  const ni = inner.length
  const no = outer.length
  let i = 0
  let j = 0
  while (i < ni || j < no) {
    const advanceInner = i < ni && (j >= no || (i + 1) / ni <= (j + 1) / no)
    const a = inner[i % ni] as [number, number]
    const b = outer[j % no] as [number, number]
    if (advanceInner) {
      emit(a, b, inner[(i + 1) % ni] as [number, number])
      i++
    } else {
      emit(a, b, outer[(j + 1) % no] as [number, number])
      j++
    }
  }
}

/**
 * Builds the whole diorama base as one geometry: the faceted, painted ground, the layered edge
 * (grass lip, soil, rock) that drops away below it, and the war table it stands on.
 * @param map - The map to paint.
 * @param cell - Width of one facet of the ground.
 */
export function buildGround(map: GameMap, cell: number = CELL): BufferGeometry {
  const painter = new GroundPainter(map)
  const buffer = new TriangleBuffer()
  const color = new Color()
  const radius = map.arenaRadius + 2
  const seed = map.seed | 0
  const look = GROUND_LOOK[map.biome]

  // The ground: rings of triangles, each colored at its middle with a faint jitter so facets show.
  const paint = (a: [number, number], b: [number, number], c: [number, number]): void => {
    const x = (a[0] + b[0] + c[0]) / 3
    const z = (a[1] + b[1] + c[1]) / 3
    painter.colorAt(x, z, color)
    color.multiplyScalar(0.965 + hash(Math.round(x * 31), Math.round(z * 31), seed) * 0.07)
    buffer.add(point(a[0], 0, a[1]), point(b[0], 0, b[1]), point(c[0], 0, c[1]), color, UP3)
  }
  const rings = Math.ceil(radius / cell)
  let previous: [number, number][] = [[0, 0]]
  for (let k = 1; k <= rings; k++) {
    const current = ringPoints(Math.min(radius, k * cell), cell)
    if (previous.length === 1) {
      for (let i = 0; i < current.length; i++) paint(previous[0] as [number, number], current[i] as [number, number], current[(i + 1) % current.length] as [number, number])
    } else {
      stitch(previous, current, (a, b, c) => paint(a, b, c))
    }
    previous = current
  }

  // The edge: three bands (grass lip, soil, rock) that flare out a little as they go down, with a ragged bottom.
  const segments = 96
  const bands = [
    { top: 0, bottom: -0.5, flare: 0, color: look.rim },
    { top: -0.5, bottom: -1.6, flare: 0.25, color: look.soil },
    { top: -1.6, bottom: -SKIRT_DEPTH, flare: 0.6, color: look.rock },
  ] as const
  const bottomOf = (i: number): number => -SKIRT_DEPTH - hash(i, 3, seed) * 0.7
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2
    const a1 = ((i + 1) / segments) * Math.PI * 2
    const mid = (a0 + a1) / 2
    const out = [Math.cos(mid), 0, Math.sin(mid)] as const
    bands.forEach((band, b) => {
      const last = b === bands.length - 1
      const r0 = radius + band.flare
      const r1 = radius + (last ? 0.9 : band.flare + 0.2)
      const y1a = last ? bottomOf(i) : band.bottom
      const y1b = last ? bottomOf(i + 1) : band.bottom
      const tint = color.set(band.color).multiplyScalar(0.88 + hash(i, b, seed + 4) * 0.22)
      const topA = point(Math.cos(a0) * r0, band.top, Math.sin(a0) * r0)
      const topB = point(Math.cos(a1) * r0, band.top, Math.sin(a1) * r0)
      const botA = point(Math.cos(a0) * r1, y1a, Math.sin(a0) * r1)
      const botB = point(Math.cos(a1) * r1, y1b, Math.sin(a1) * r1)
      buffer.add(topA, botA, topB, tint, out)
      buffer.add(topB, botA, botB, tint, out)
    })
  }

  // The war table under it: planks of two browns, with a dark pool of shadow around the base of the edge.
  const reach = radius + TABLE_REACH
  const plankCount = Math.ceil((reach * 2) / PLANK)
  for (let p = 0; p < plankCount; p++) {
    const z0 = -reach + p * PLANK
    const shade = 0.82 + hash(p, 7, seed) * 0.3
    const tint = color.set(look.table).multiplyScalar(shade)
    buffer.add(point(-reach, TABLE_Y, z0), point(-reach, TABLE_Y, z0 + PLANK - 0.12), point(reach, TABLE_Y, z0), tint, UP3)
    buffer.add(point(reach, TABLE_Y, z0), point(-reach, TABLE_Y, z0 + PLANK - 0.12), point(reach, TABLE_Y, z0 + PLANK - 0.12), tint, UP3)
  }
  const shadowRings = [0.5, 0.3, 0.15]
  shadowRings.forEach((strength, s) => {
    const inner = radius + 0.9 + s * 1.6
    const outer = radius + 0.9 + (s + 1) * 1.6
    const a = ringPoints(inner, 4)
    const b = ringPoints(outer, 4)
    const shade = color.set(look.table).multiplyScalar(strength + 0.2)
    stitch(a, b, (p, q, r) => buffer.add(point(p[0], TABLE_Y + 0.02, p[1]), point(q[0], TABLE_Y + 0.02, q[1]), point(r[0], TABLE_Y + 0.02, r[1]), shade, UP3))
  })
  return buffer.build()
}

/**
 * The ground of a battlefield: a faceted, painted disc standing as a hand-carved diorama on a war
 * table. It is static, one draw call, and owns its geometry, so it must be disposed.
 */
export class GroundRig {
  readonly group = new Group()
  private readonly geometry: BufferGeometry
  private readonly material = new MeshStandardMaterial({ vertexColors: true, flatShading: true })

  /**
   * @param map - The map whose ground to draw.
   * @param detail - 1 for full detail; lower values (for low graphics) make the facets bigger.
   */
  constructor(map: GameMap, detail: number = 1) {
    this.geometry = buildGround(map, CELL / Math.max(0.4, detail))
    const mesh = new Mesh(this.geometry, this.material)
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    this.group.add(mesh)
  }

  /** Frees the geometry and material. */
  dispose(): void {
    this.geometry.dispose()
    this.material.dispose()
  }
}
