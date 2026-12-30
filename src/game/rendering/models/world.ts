import { BufferGeometry, Color, Float32BufferAttribute } from 'three'
import type { BiomeId, BridgeKind, LandmarkKind, ObstacleKind } from '../../config/biomes'
import type { MapWater } from '../../mapgen/types'
import { MODEL_COLORS as C } from '@/styles/tokens'
import { ball, box, cone, cyl, gem, merge } from './kit'

/** A pile of round leafy lumps for hedges and bushes. */
function leafy(width: number): BufferGeometry[] {
  return [
    box(width, 0.9, 1.0, C.leafDark, { at: [0, 0.45, 0] }),
    ball(0.6, C.leaf, { at: [-width / 3, 1.0, 0] }),
    ball(0.65, C.leaf, { at: [0, 1.05, 0.05] }),
    ball(0.6, C.leaf, { at: [width / 3, 1.0, 0] }),
  ]
}

/** Three stacked cones: a pine, with snow on the shoulders. */
function pine(): BufferGeometry[] {
  return [
    cyl(0.18, 0.24, 0.9, 5, C.bark, { at: [0, 0.45, 0] }),
    cone(1.1, 1.1, 6, C.pineDark, { at: [0, 1.3, 0] }),
    cone(0.85, 1.0, 6, C.pine, { at: [0, 2.0, 0] }),
    cone(0.55, 0.9, 6, C.pineDark, { at: [0, 2.65, 0] }),
    cone(0.3, 0.4, 6, C.snow, { at: [0, 3.15, 0] }),
  ]
}

const OBSTACLES: Record<ObstacleKind, () => BufferGeometry[]> = {
  hedge: () => leafy(2.4),
  hayCart: () => [
    box(1.9, 0.4, 1.1, C.wood, { at: [0, 0.65, 0] }),
    ball(0.85, C.straw, { at: [0, 1.15, 0], scale: [1.2, 0.8, 0.9] }),
    cyl(0.5, 0.5, 0.12, 7, C.woodDark, { at: [-0.7, 0.5, 0.62], rot: [Math.PI / 2, 0, 0] }),
    cyl(0.5, 0.5, 0.12, 7, C.woodDark, { at: [0.7, 0.5, 0.62], rot: [Math.PI / 2, 0, 0] }),
    box(1.2, 0.08, 0.1, C.woodDark, { at: [1.5, 0.55, 0] }),
  ],
  orchardTree: () => [
    cyl(0.15, 0.22, 1.3, 5, C.bark, { at: [0, 0.65, 0] }),
    ball(1.05, C.leaf, { at: [0, 1.8, 0], scale: [1, 0.85, 1] }),
    ball(0.12, C.apple, { at: [0.6, 1.6, 0.5] }),
    ball(0.12, C.apple, { at: [-0.5, 1.9, 0.6] }),
    ball(0.12, C.apple, { at: [0.1, 1.5, -0.7] }),
  ],
  arch: () => [
    box(0.55, 2.4, 0.7, C.stone, { at: [-0.9, 1.2, 0] }),
    box(0.55, 1.7, 0.7, C.stoneDark, { at: [0.9, 0.85, 0] }),
    box(2.3, 0.5, 0.7, C.stone, { at: [-0.1, 2.55, 0], rot: [0, 0, 0.08] }),
    gem(0.3, C.stoneDark, { at: [1.3, 0.2, 0.5] }),
  ],
  gravestone: () => [
    box(0.7, 1.0, 0.25, C.stone, { at: [0, 0.5, 0] }),
    ball(0.38, C.stone, { at: [0, 1.0, 0], scale: [1, 0.8, 0.45] }),
    box(0.3, 0.06, 0.06, C.stoneDark, { at: [0, 0.85, 0.14] }),
    ball(0.25, C.moss, { at: [0.3, 0.1, 0.2], scale: [1, 0.5, 1] }),
  ],
  willow: () => [
    cyl(0.2, 0.3, 1.8, 5, C.bark, { at: [0, 0.9, 0] }),
    cone(1.5, 2.4, 7, C.willow, { at: [0, 1.5, 0], rot: [Math.PI, 0, 0] }),
    ball(0.8, C.willow, { at: [0, 2.4, 0], scale: [1.1, 0.7, 1.1] }),
  ],
  pine,
  iceShard: () => [
    cone(0.6, 2.6, 5, C.ice, { at: [0, 1.3, 0], rot: [0.1, 0, 0.1] }),
    cone(0.45, 1.8, 5, C.iceDeep, { at: [0.7, 0.9, 0.2], rot: [0, 0, -0.35] }),
    cone(0.4, 1.4, 5, C.ice, { at: [-0.6, 0.7, -0.2], rot: [0, 0, 0.4] }),
  ],
  palisade: () =>
    [-0.9, -0.3, 0.3, 0.9].flatMap((x, i) => [
      cyl(0.2, 0.22, 1.6 + (i % 2) * 0.4, 5, C.wood, { at: [x, 0.8 + (i % 2) * 0.2, 0] }),
      cone(0.22, 0.45, 5, C.woodDark, { at: [x, 1.8 + (i % 2) * 0.4, 0] }),
    ]),
  rubble: () => [
    gem(0.7, C.stoneDark, { at: [0, 0.5, 0] }),
    gem(0.5, C.stone, { at: [0.8, 0.35, 0.3] }),
    gem(0.45, C.ash, { at: [-0.7, 0.3, -0.3] }),
    box(0.9, 0.4, 0.5, C.stone, { at: [0.1, 0.2, -0.8], rot: [0, 0.6, 0] }),
  ],
  beam: () => [
    box(0.35, 0.35, 3.0, C.char, { at: [0, 0.6, 0], rot: [0.25, 0, 0] }),
    box(0.3, 0.3, 2.2, C.bark, { at: [0.6, 0.3, 0.3], rot: [0, 0.5, 0] }),
    gem(0.18, C.ember, { at: [0, 0.95, 0.5] }),
  ],
  ridge: () => [
    gem(1.05, C.stoneDark, { at: [0, 0.8, 0], scale: [1.15, 1.1, 1] }),
    gem(0.75, C.stone, { at: [0.75, 0.5, 0.35] }),
    gem(0.6, C.stoneDark, { at: [-0.7, 0.4, -0.3] }),
    cone(0.7, 0.6, 5, C.snow, { at: [0, 1.75, 0] }),
  ],
  ruinWall: () => [
    box(2.3, 1.7, 1.1, C.char, { at: [0, 0.85, 0] }),
    box(1.2, 0.9, 1.15, C.ash, { at: [0.6, 2.0, 0], rot: [0, 0, 0.1] }),
    gem(0.4, C.stoneDark, { at: [-0.9, 0.3, 0.7] }),
    gem(0.18, C.ember, { at: [0.2, 0.5, 0.6] }),
  ],
  brazier: () => [
    cyl(0.5, 0.3, 0.4, 6, C.ironDark, { at: [0, 1.05, 0] }),
    cyl(0.06, 0.06, 0.9, 4, C.ironDark, { at: [-0.25, 0.45, 0], rot: [0, 0, 0.3] }),
    cyl(0.06, 0.06, 0.9, 4, C.ironDark, { at: [0.25, 0.45, 0], rot: [0, 0, -0.3] }),
    cone(0.35, 0.8, 5, C.ember, { at: [0, 1.6, 0] }),
    cone(0.2, 0.5, 4, C.glow, { at: [0, 1.65, 0] }),
  ],
}

/**
 * Builds one obstacle model, standing on the ground at the origin and fitting its blocking radius.
 * @param kind - Obstacle kind from the biome.
 */
export function buildObstacle(kind: ObstacleKind): BufferGeometry {
  return merge(OBSTACLES[kind]())
}

const LANDMARKS: Record<LandmarkKind, () => BufferGeometry[]> = {
  windmill: () => [
    cyl(1.5, 2.1, 4.2, 8, C.linen, { at: [0, 2.1, 0] }),
    cone(2.0, 1.8, 8, C.woodDark, { at: [0, 5.1, 0] }),
    box(0.9, 1.3, 0.2, C.woodDark, { at: [0, 0.65, 2.0] }),
    cyl(0.25, 0.25, 1.4, 5, C.wood, { at: [0, 4.4, 1.7], rot: [Math.PI / 2, 0, 0] }),
    ...[0, 1, 2, 3].map((i) =>
      box(0.55, 4.4, 0.08, C.wax, { at: [Math.sin((i * Math.PI) / 2) * 2.2, 4.4 + Math.cos((i * Math.PI) / 2) * 2.2, 2.5], rot: [0, 0, (i * Math.PI) / 2 + 0.3] }),
    ),
  ],
  bellTower: () => [
    box(2.6, 5.5, 2.6, C.stone, { at: [0, 2.75, 0] }),
    box(2.0, 1.6, 2.0, C.stoneDark, { at: [0.2, 6.3, 0.1], rot: [0, 0.2, 0] }),
    box(0.7, 1.0, 0.7, C.stone, { at: [-0.9, 7.4, 0.6] }),
    box(0.8, 0.7, 0.8, C.stone, { at: [0.8, 7.2, -0.6] }),
    cone(0.55, 0.9, 6, C.gold, { at: [0, 5.2, 1.0], rot: [Math.PI, 0, 0] }),
    box(0.8, 1.4, 0.4, C.ironDark, { at: [0, 1.0, 1.4] }),
  ],
  watchtower: () => [
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => cyl(0.2, 0.28, 4.6, 5, C.wood, { at: [x * 1.1, 2.3, z * 1.1] }))),
    box(3.0, 0.3, 3.0, C.woodDark, { at: [0, 4.6, 0] }),
    box(2.6, 1.0, 0.2, C.wood, { at: [0, 5.2, 1.4] }),
    box(2.6, 1.0, 0.2, C.wood, { at: [0, 5.2, -1.4] }),
    cone(2.1, 1.7, 4, C.ice, { at: [0, 6.7, 0], rot: [0, Math.PI / 4, 0] }),
    cone(0.45, 1.6, 5, C.iceDeep, { at: [1.6, 0.8, 1.6] }),
  ],
  burntGate: () => [
    box(1.6, 6.0, 1.6, C.char, { at: [-2.0, 3.0, 0] }),
    box(1.6, 4.4, 1.6, C.ash, { at: [2.0, 2.2, 0] }),
    box(1.3, 0.8, 1.3, C.char, { at: [-2.0, 6.3, 0.1], rot: [0, 0.3, 0] }),
    box(3.2, 0.8, 1.2, C.char, { at: [-0.4, 5.2, 0], rot: [0, 0, 0.18] }),
    gem(0.35, C.ember, { at: [-2.0, 3.0, 0.9] }),
    gem(0.3, C.ember, { at: [2.0, 1.4, 0.9] }),
    gem(0.9, C.stoneDark, { at: [0.4, 0.5, 1.0] }),
  ],
}

/**
 * Builds the landmark that stands at the middle of the arena.
 * @param kind - Landmark kind from the biome.
 */
export function buildLandmark(kind: LandmarkKind): BufferGeometry {
  return merge(LANDMARKS[kind]())
}

/** A flat disc of special ground, one unit in radius; it is scaled to each patch. */
export function buildPatch(): BufferGeometry {
  return merge([cyl(1, 1, 0.06, 12, '#ffffff', { at: [0, 0.03, 0] })])
}

/** A clump of tall wheat stalks. */
export function buildWheat(): BufferGeometry {
  return merge(
    [[0, 0], [0.25, 0.1], [-0.2, 0.15], [0.05, -0.25]].map(([x, z], i) =>
      cone(0.12, 1.3 + i * 0.1, 4, i % 2 ? C.straw : C.coin, { at: [x ?? 0, 0.65, z ?? 0] }),
    ),
  )
}

/** A flat strip of trodden path, one unit long and one wide; it is stretched along each corridor. */
export function buildPath(): BufferGeometry {
  return merge([box(1, 0.04, 1, '#ffffff', { at: [0, 0.02, 0] })])
}

/** Small scenery with no effect on play: tufts, stones, snow drifts or cinders. */
export function buildDecoration(biome: BiomeId): BufferGeometry {
  switch (biome) {
    case 'kingsmead':
      return merge([cone(0.1, 0.5, 4, C.leafDark, { at: [0, 0.25, 0] }), cone(0.08, 0.4, 4, C.leaf, { at: [0.15, 0.2, 0.05] }), ball(0.07, C.wax, { at: [-0.12, 0.12, 0.1] })])
    case 'drownedAbbey':
      return merge([gem(0.16, C.stoneDark, { at: [0, 0.1, 0] }), cone(0.05, 0.7, 4, C.reed, { at: [0.3, 0.35, 0] }), cone(0.05, 0.55, 4, C.reed, { at: [0.36, 0.28, 0.1] })])
    case 'wyrmpass':
      return merge([ball(0.35, C.snow, { at: [0, 0.1, 0], scale: [1.4, 0.4, 1] }), gem(0.12, C.stoneDark, { at: [0.3, 0.1, 0.1] })])
    case 'ashenKeep':
      return merge([gem(0.14, C.char, { at: [0, 0.08, 0] }), gem(0.08, C.ember, { at: [0.2, 0.06, 0.1] }), gem(0.1, C.ash, { at: [-0.2, 0.07, -0.1] })])
  }
}

const surfaceColor = new Color()

/**
 * Lays a flat ribbon along a river or moat: a wide, dark shore under a narrower surface. Corners
 * are joined by averaging the directions on either side, so a bend leaves no gap or overlap.
 * It is a single geometry with vertex colors, drawn in one call.
 * @param water - The river or moat.
 * @param surface - Color of the water.
 * @param shore - Color of the bank around it.
 */
export function buildWaterRibbon(water: MapWater, surface: string, shore: string): BufferGeometry {
  const points = water.points
  const count = points.length
  const positions: number[] = []
  const colors: number[] = []
  const normals: number[] = []

  const edge = (i: number, half: number): [number, number, number, number] => {
    const prev = points[water.closed ? (i + count - 1) % count : Math.max(0, i - 1)]
    const next = points[water.closed ? (i + 1) % count : Math.min(count - 1, i + 1)]
    const here = points[i]
    if (!prev || !next || !here) return [0, 0, 0, 0]
    const tx = next.x - prev.x
    const tz = next.z - prev.z
    const length = Math.hypot(tx, tz) || 1
    return [here.x - (tz / length) * half, here.z + (tx / length) * half, here.x + (tz / length) * half, here.z - (tx / length) * half]
  }

  const ribbon = (half: number, y: number, color: string): void => {
    surfaceColor.set(color)
    const last = water.closed ? count : count - 1
    for (let i = 0; i < last; i++) {
      const [ax, az, bx, bz] = edge(i, half)
      const [cx, cz, dx, dz] = edge((i + 1) % count, half)
      // Two triangles per segment, wound so they face up.
      for (const tri of [[ax, az, bx, bz, cx, cz], [bx, bz, dx, dz, cx, cz]] as const) {
        const [x0, z0, x1, z1, x2, z2] = tri
        const up = (z1 - z0) * (x2 - x0) - (x1 - x0) * (z2 - z0) > 0
        const order = up ? [0, 1, 2] : [0, 2, 1]
        const corners = [[x0, z0], [x1, z1], [x2, z2]] as const
        for (const k of order) {
          const corner = corners[k] as readonly [number, number]
          positions.push(corner[0], y, corner[1])
          normals.push(0, 1, 0)
          colors.push(surfaceColor.r, surfaceColor.g, surfaceColor.b)
        }
      }
    }
  }

  ribbon(water.width / 2 + 0.9, 0.03, shore)
  ribbon(water.width / 2, 0.06, surface)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geometry
}

/** Length of a bridge model along its deck; instances are stretched to fit the water they cross. */
export const BRIDGE_MODEL_LENGTH = 6

const BRIDGES: Record<BridgeKind, () => BufferGeometry[]> = {
  plank: () => [
    box(3.4, 0.2, 6, C.wood, { at: [0, 0.3, 0] }),
    ...[-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((z) => box(3.5, 0.05, 0.1, C.woodDark, { at: [0, 0.42, z] })),
    ...[-1.7, 1.7].flatMap((x) => [-2.6, 2.6].map((z) => cyl(0.12, 0.14, 0.9, 5, C.woodDark, { at: [x, 0.75, z] }))),
    box(0.1, 0.1, 5.4, C.wood, { at: [-1.7, 1.1, 0] }),
    box(0.1, 0.1, 5.4, C.wood, { at: [1.7, 1.1, 0] }),
  ],
  stone: () => [
    box(3.6, 0.45, 6.2, C.stone, { at: [0, 0.25, 0] }),
    box(0.35, 0.55, 6.2, C.stoneDark, { at: [-1.6, 0.75, 0] }),
    box(0.35, 0.55, 6.2, C.stoneDark, { at: [1.6, 0.75, 0] }),
    gem(0.3, C.moss, { at: [-1.6, 1.15, 2.2] }),
    gem(0.25, C.moss, { at: [1.6, 1.1, -1.8] }),
  ],
  ice: () => [
    box(3.4, 0.3, 6, C.ice, { at: [0, 0.3, 0] }),
    box(3.0, 0.12, 5.6, C.snow, { at: [0, 0.5, 0] }),
    ...[-1.5, 1.5].flatMap((x) => [-2.2, 0, 2.2].map((z) => cone(0.22, 0.7, 5, C.iceDeep, { at: [x, -0.05, z], rot: [Math.PI, 0, 0] }))),
  ],
  causeway: () => [
    box(3.6, 0.45, 6.2, C.char, { at: [0, 0.25, 0] }),
    box(3.0, 0.1, 5.8, C.ash, { at: [0, 0.5, 0] }),
    ...[-1.7, 1.7].flatMap((x) => [-2.4, -0.8, 0.8, 2.4].map((z) => gem(0.16, C.ember, { at: [x, 0.55, z] }))),
  ],
}

/**
 * Builds a bridge deck lying along +z, 3.6 wide and six long; instances are stretched to the water.
 * @param kind - Planks, a stone bridge, ice or a causeway.
 */
export function buildBridge(kind: BridgeKind): BufferGeometry {
  return merge(BRIDGES[kind]())
}

/** Small things that grow along the banks: reeds, lily pads, ice crystals or embers. */
export function buildShoreProp(biome: BiomeId): BufferGeometry {
  switch (biome) {
    case 'kingsmead':
      return merge([cone(0.05, 0.9, 4, C.reed, { at: [0, 0.45, 0] }), cone(0.05, 0.7, 4, C.leafDark, { at: [0.12, 0.35, 0.05] }), ball(0.08, C.bark, { at: [-0.1, 0.8, 0] })])
    case 'drownedAbbey':
      return merge([cone(0.05, 0.8, 4, C.reed, { at: [0, 0.4, 0] }), cone(0.05, 0.6, 4, C.reed, { at: [0.14, 0.3, 0.06] }), ball(0.25, C.leafDark, { at: [0.45, 0.04, 0.2], scale: [1, 0.15, 1] })])
    case 'wyrmpass':
      return merge([cone(0.18, 0.9, 5, C.iceDeep, { at: [0, 0.45, 0], rot: [0.1, 0, 0.12] }), cone(0.12, 0.55, 5, C.ice, { at: [0.2, 0.27, 0.1] })])
    case 'ashenKeep':
      return merge([gem(0.2, C.char, { at: [0, 0.15, 0] }), gem(0.11, C.ember, { at: [0.18, 0.1, 0.1] })])
  }
}
