import { BufferGeometry, Color, Float32BufferAttribute } from 'three'
import type { BiomeId, BridgeKind, LandmarkKind, ObstacleKind } from '../../config/biomes'
import type { MapWater } from '../../mapgen/types'
import { MODEL_COLORS as C, SCENERY_COLORS } from '@/styles/tokens'
import { hash } from '../noise'
import { ball, box, cone, contactShade, cyl, gem, merge } from './kit'

/** Every color the world models use: the shared model colors plus the scenery colors. */
const S = { ...C, ...SCENERY_COLORS }

/** A tiny faceted ball (flowers, berries, lamp glass): few triangles, so it can be used freely. */
function bead(r: number, color: string, at: [number, number, number]): BufferGeometry {
  return ball(r, color, { at }, 4, 3)
}

/** A pile of round leafy lumps for hedges and bushes, in flower. */
function leafy(width: number): BufferGeometry[] {
  return [
    box(width + 0.1, 0.2, 1.1, S.stone, { at: [0, 0.1, 0] }),
    box(width, 0.9, 1.0, S.leafDark, { at: [0, 0.65, 0] }),
    ball(0.6, S.leaf, { at: [-width / 3, 1.2, 0] }),
    ball(0.65, S.leaf, { at: [0, 1.25, 0.05] }),
    ball(0.6, S.leaf, { at: [width / 3, 1.2, 0] }),
    bead(0.11, S.flowerRed, [-0.75, 1.55, 0.45]),
    bead(0.11, S.flowerWhite, [0.35, 1.7, 0.35]),
    bead(0.11, S.flowerYellow, [0.95, 1.5, -0.2]),
    bead(0.09, S.flowerPurple, [-0.2, 1.65, -0.4]),
  ]
}

/** Four tiers of snow-dusted pine, with a frosted top. */
function pine(): BufferGeometry[] {
  return [
    cyl(0.18, 0.24, 0.9, 5, S.bark, { at: [0, 0.45, 0] }),
    cone(1.1, 1.1, 6, S.pineDark, { at: [0, 1.3, 0] }),
    cone(0.95, 0.5, 6, S.snow, { at: [0, 1.6, 0] }),
    cone(0.85, 1.0, 6, S.pine, { at: [0, 2.0, 0] }),
    cone(0.7, 0.45, 6, S.snow, { at: [0, 2.3, 0] }),
    cone(0.55, 0.9, 6, S.pineDark, { at: [0, 2.65, 0] }),
    cone(0.3, 0.5, 6, S.snow, { at: [0, 3.1, 0] }),
  ]
}

const OBSTACLES: Record<ObstacleKind, () => BufferGeometry[]> = {
  hedge: () => leafy(2.4),
  hayCart: () => [
    box(1.9, 0.4, 1.1, S.wood, { at: [0, 0.65, 0] }),
    box(1.9, 0.12, 0.08, S.woodDark, { at: [0, 0.9, 0.55] }),
    ball(0.85, S.straw, { at: [0, 1.15, 0], scale: [1.2, 0.8, 0.9] }),
    cyl(0.5, 0.5, 0.12, 7, S.woodDark, { at: [-0.7, 0.5, 0.62], rot: [Math.PI / 2, 0, 0] }),
    cyl(0.5, 0.5, 0.12, 7, S.woodDark, { at: [0.7, 0.5, 0.62], rot: [Math.PI / 2, 0, 0] }),
    box(1.2, 0.08, 0.1, S.woodDark, { at: [1.5, 0.55, 0] }),
    ball(0.3, S.linen, { at: [-0.5, 1.05, 0.5], scale: [1, 0.8, 0.8] }),
    ball(0.28, S.sack, { at: [0.55, 1.1, 0.55], scale: [1, 0.8, 0.8] }),
    box(0.6, 0.4, 0.4, S.coin, { at: [0.2, 1.35, -0.2], rot: [0, 0.4, 0] }),
    cyl(0.03, 0.03, 1.3, 4, S.wood, { at: [-1.3, 0.7, -0.7], rot: [0.2, 0, 0.1] }),
    box(0.4, 0.04, 0.04, S.ironDark, { at: [-1.2, 1.3, -0.8] }),
  ],
  orchardTree: () => [
    cyl(0.15, 0.22, 1.3, 5, S.bark, { at: [0, 0.65, 0] }),
    cyl(0.07, 0.1, 0.6, 4, S.bark, { at: [0.25, 1.35, 0], rot: [0, 0, -0.6] }),
    ball(1.05, S.leaf, { at: [0, 1.8, 0], scale: [1, 0.85, 1] }),
    ball(0.7, S.leafDark, { at: [0.55, 2.05, 0.2] }),
    ball(0.6, S.leaf, { at: [-0.5, 2.15, -0.1] }),
    bead(0.14, S.apple, [0.6, 1.6, 0.5]),
    bead(0.14, S.apple, [-0.5, 1.9, 0.6]),
    bead(0.14, S.apple, [0.1, 1.5, -0.7]),
    bead(0.12, S.blossom, [0.3, 2.45, 0.3]),
    bead(0.12, S.blossom, [-0.35, 2.5, 0.1]),
    bead(0.12, S.blossom, [0.75, 2.25, -0.2]),
    bead(0.1, S.apple, [0.45, 0.1, 0.45]),
  ],
  arch: () => [
    box(0.55, 2.4, 0.7, S.stone, { at: [-0.9, 1.2, 0] }),
    box(0.55, 1.7, 0.7, S.stoneDark, { at: [0.9, 0.85, 0] }),
    box(2.3, 0.5, 0.7, S.stone, { at: [-0.1, 2.55, 0], rot: [0, 0, 0.08] }),
    box(0.4, 0.35, 0.75, S.stoneDark, { at: [-0.1, 2.9, 0] }),
    gem(0.3, S.stoneDark, { at: [1.3, 0.2, 0.5] }),
    ball(0.28, S.moss, { at: [-0.9, 0.5, 0.35], scale: [1, 1.4, 0.6] }),
    ball(0.22, S.leaf, { at: [-0.85, 1.4, 0.38], scale: [1, 1.4, 0.6] }),
    ball(0.2, S.moss, { at: [0.9, 1.5, 0.38], scale: [1, 1.2, 0.6] }),
    cyl(0.015, 0.015, 0.5, 3, S.ironDark, { at: [0.3, 2.2, 0.3] }),
    bead(0.14, S.lanternGlow, [0.3, 1.9, 0.3]),
  ],
  gravestone: () => [
    box(0.7, 1.0, 0.25, S.stone, { at: [0, 0.5, 0] }),
    ball(0.38, S.stone, { at: [0, 1.0, 0], scale: [1, 0.8, 0.45] }),
    box(0.3, 0.06, 0.06, S.stoneDark, { at: [0, 0.85, 0.14] }),
    box(0.06, 0.28, 0.06, S.stoneDark, { at: [0, 0.8, 0.14] }),
    ball(0.25, S.moss, { at: [0.3, 0.1, 0.2], scale: [1, 0.5, 1] }),
    bead(0.09, S.flowerWhite, [-0.3, 0.12, 0.3]),
    bead(0.09, S.flowerPurple, [-0.4, 0.1, 0.18]),
    box(0.4, 0.12, 0.4, S.stoneDark, { at: [0, 0.06, 0.05] }),
  ],
  willow: () => [
    cyl(0.2, 0.3, 1.8, 5, S.bark, { at: [0, 0.9, 0] }),
    cone(1.5, 2.4, 7, S.willow, { at: [0, 1.5, 0], rot: [Math.PI, 0, 0] }),
    ball(0.8, S.willow, { at: [0, 2.4, 0], scale: [1.1, 0.7, 1.1] }),
    ...[0, 1, 2, 3, 4, 5].map((i) =>
      cone(0.07, 1.4, 4, S.leafDark, { at: [Math.cos((i / 6) * Math.PI * 2) * 1.15, 0.95, Math.sin((i / 6) * Math.PI * 2) * 1.15], rot: [Math.PI, 0, 0] }),
    ),
    cone(0.18, 0.5, 4, S.bark, { at: [0.35, 0.1, 0.1], rot: [0, 0, -1.2] }),
  ],
  pine,
  iceShard: () => [
    cone(0.6, 2.6, 5, S.ice, { at: [0, 1.3, 0], rot: [0.1, 0, 0.1] }),
    cone(0.45, 1.8, 5, S.iceDeep, { at: [0.7, 0.9, 0.2], rot: [0, 0, -0.35] }),
    cone(0.4, 1.4, 5, S.ice, { at: [-0.6, 0.7, -0.2], rot: [0, 0, 0.4] }),
    cone(0.22, 0.9, 5, S.frost, { at: [0.3, 0.45, 0.7], rot: [0.5, 0, 0.1] }),
    cone(0.2, 0.7, 5, S.iceDeep, { at: [-0.4, 0.35, 0.6], rot: [0.5, 0, -0.2] }),
    cone(0.16, 0.5, 5, S.frost, { at: [0.9, 0.25, -0.5], rot: [-0.4, 0, -0.3] }),
    ball(0.5, S.snow, { at: [0, 0.1, 0], scale: [1.6, 0.4, 1.4] }),
  ],
  palisade: () => [
    ...[-0.9, -0.3, 0.3, 0.9].flatMap((x, i) => [
      cyl(0.2, 0.22, 1.6 + (i % 2) * 0.4, 5, S.wood, { at: [x, 0.8 + (i % 2) * 0.2, 0] }),
      cone(0.22, 0.45, 5, S.woodDark, { at: [x, 1.8 + (i % 2) * 0.4, 0] }),
    ]),
    box(2.2, 0.08, 0.1, S.leather, { at: [0, 0.7, 0.2] }),
    box(2.2, 0.08, 0.1, S.leather, { at: [0, 1.3, -0.2] }),
    cyl(0.03, 0.03, 0.9, 4, S.woodDark, { at: [1.15, 2.2, 0] }),
    box(0.45, 0.3, 0.03, S.banner, { at: [1.4, 2.5, 0] }),
    bead(0.14, S.bone, [-0.9, 2.5, 0.2]),
  ],
  rubble: () => [
    gem(0.7, S.stoneDark, { at: [0, 0.5, 0] }),
    gem(0.5, S.stone, { at: [0.8, 0.35, 0.3] }),
    gem(0.45, S.ash, { at: [-0.7, 0.3, -0.3] }),
    box(0.9, 0.4, 0.5, S.stone, { at: [0.1, 0.2, -0.8], rot: [0, 0.6, 0] }),
    cyl(0.32, 0.32, 0.45, 6, S.stone, { at: [-0.5, 0.25, 0.7], rot: [0, 0, 1.4] }),
    cyl(0.3, 0.3, 0.4, 6, S.stoneDark, { at: [0.9, 0.25, -0.5], rot: [0.2, 0, 0.1] }),
    ball(0.25, S.char, { at: [0.2, 0.1, 0.9], scale: [1, 0.5, 1] }),
  ],
  beam: () => [
    box(0.35, 0.35, 3.0, S.char, { at: [0, 0.6, 0], rot: [0.25, 0, 0] }),
    box(0.3, 0.3, 2.2, S.bark, { at: [0.6, 0.3, 0.3], rot: [0, 0.5, 0] }),
    gem(0.18, S.ember, { at: [0, 0.95, 0.5] }),
    gem(0.12, S.crack, { at: [0.1, 0.85, -0.6] }),
    gem(0.1, S.glow, { at: [0.7, 0.5, 0.9] }),
    box(0.5, 0.06, 0.08, S.crack, { at: [0, 0.8, 0.1], rot: [0.25, 0.3, 0] }),
  ],
  ridge: () => [
    gem(1.05, S.stoneDark, { at: [0, 0.8, 0], scale: [1.15, 1.1, 1] }),
    gem(0.75, S.stone, { at: [0.75, 0.5, 0.35] }),
    gem(0.6, S.stoneDark, { at: [-0.7, 0.4, -0.3] }),
    cone(0.7, 0.6, 5, S.snow, { at: [0, 1.75, 0] }),
    cone(0.45, 0.4, 5, S.snow, { at: [0.75, 1.05, 0.35] }),
    cone(0.12, 0.7, 4, S.frost, { at: [-0.3, 1.3, 0.85], rot: [Math.PI, 0, 0] }),
    cone(0.1, 0.5, 4, S.frost, { at: [0.4, 1.0, 0.95], rot: [Math.PI, 0, 0] }),
  ],
  ruinWall: () => [
    box(2.3, 1.7, 1.1, S.char, { at: [0, 0.85, 0] }),
    box(1.2, 0.9, 1.15, S.ash, { at: [0.6, 2.0, 0], rot: [0, 0, 0.1] }),
    box(0.5, 0.7, 1.2, S.ironDark, { at: [-0.6, 1.0, 0] }),
    gem(0.4, S.stoneDark, { at: [-0.9, 0.3, 0.7] }),
    gem(0.18, S.ember, { at: [0.2, 0.5, 0.6] }),
    box(0.5, 0.9, 0.04, S.banner, { at: [0.5, 1.5, 0.6], rot: [0, 0, 0.08] }),
    box(2.4, 0.15, 1.2, S.stoneDark, { at: [0, 1.75, 0] }),
  ],
  brazier: () => [
    cyl(0.5, 0.3, 0.4, 6, S.ironDark, { at: [0, 1.05, 0] }),
    cyl(0.06, 0.06, 0.9, 4, S.ironDark, { at: [-0.25, 0.45, 0], rot: [0, 0, 0.3] }),
    cyl(0.06, 0.06, 0.9, 4, S.ironDark, { at: [0.25, 0.45, 0], rot: [0, 0, -0.3] }),
    cyl(0.06, 0.06, 0.9, 4, S.ironDark, { at: [0, 0.45, 0.25], rot: [0.3, 0, 0] }),
    cone(0.4, 0.9, 5, S.ember, { at: [0, 1.7, 0] }),
    cone(0.22, 0.6, 4, S.glow, { at: [0, 1.75, 0] }),
    gem(0.14, S.crack, { at: [-0.25, 1.28, 0.1] }),
    gem(0.12, S.crack, { at: [0.2, 1.3, -0.15] }),
  ],
}

/**
 * Builds one obstacle model, standing on the ground at the origin and fitting its blocking radius.
 * @param kind - Obstacle kind from the biome.
 */
export function buildObstacle(kind: ObstacleKind): BufferGeometry {
  return contactShade(merge(OBSTACLES[kind]()))
}

/** A lit torch on a short pole: wood, an iron cup and a flame. */
function torch(x: number, y: number, z: number): BufferGeometry[] {
  return [
    cyl(0.05, 0.06, 0.8, 4, S.woodDark, { at: [x, y, z] }),
    cyl(0.12, 0.07, 0.14, 5, S.ironDark, { at: [x, y + 0.45, z] }),
    cone(0.13, 0.4, 5, S.ember, { at: [x, y + 0.7, z] }),
    cone(0.07, 0.26, 4, S.glow, { at: [x, y + 0.72, z] }),
  ]
}

/** One sail of the windmill: a spar, cross bars and two cloth panels, turned to point along an arm. */
function sail(index: number, hub: [number, number, number]): BufferGeometry[] {
  const angle = (index * Math.PI) / 2 + 0.35
  const dx = Math.sin(angle)
  const dy = Math.cos(angle)
  // A box turned by -angle about z has its long side along the arm.
  const along = (distance: number, sideways = 0): [number, number, number] => [hub[0] + dx * distance + dy * sideways, hub[1] + dy * distance - dx * sideways, hub[2]]
  const turn: [number, number, number] = [0, 0, -angle]
  return [
    box(0.14, 4.6, 0.1, S.woodDark, { at: along(2.4), rot: turn }),
    ...[1.1, 2.3, 3.5].map((r) => box(0.9, 0.07, 0.07, S.wood, { at: along(r), rot: turn })),
    box(0.62, 1.7, 0.05, index % 2 === 0 ? S.wax : S.banner, { at: along(3.2, 0.4), rot: turn }),
    box(0.62, 1.2, 0.05, index % 2 === 0 ? S.banner : S.wax, { at: along(1.7, 0.4), rot: turn }),
  ]
}

const LANDMARKS: Record<LandmarkKind, () => BufferGeometry[]> = {
  windmill: () => [
    cyl(1.9, 2.3, 0.6, 8, S.stone, { at: [0, 0.3, 0] }),
    cyl(1.5, 2.1, 4.2, 8, S.linen, { at: [0, 2.1, 0] }),
    cone(2.1, 1.0, 8, S.woodDark, { at: [0, 4.6, 0] }),
    cone(1.6, 1.4, 8, S.clay, { at: [0, 5.4, 0] }),
    bead(0.18, S.gold, [0, 6.2, 0]),
    box(0.9, 1.3, 0.2, S.woodDark, { at: [0, 0.95, 2.05] }),
    box(0.7, 0.3, 0.22, S.woodDark, { at: [0, 1.65, 2.05] }),
    bead(0.06, S.gold, [0.28, 0.95, 2.18]),
    ...[-0.9, 0.9].map((x) => box(0.4, 0.6, 0.12, S.woodDark, { at: [x, 2.3, 1.75] })),
    box(0.45, 0.65, 0.1, S.lanternGlow, { at: [0, 3.2, 1.6] }),
    ...[-0.9, 0.9].map((x) => box(0.5, 0.08, 0.18, S.wood, { at: [x, 2.0, 1.8] })),
    cyl(0.3, 0.3, 0.9, 6, S.wood, { at: [0, 4.4, 2.2], rot: [Math.PI / 2, 0, 0] }),
    ...[0, 1, 2, 3].flatMap((i) => sail(i, [0, 4.4, 2.6])),
    ball(0.45, S.sack, { at: [1.3, 0.45, 2.3], scale: [1, 0.9, 0.9] }),
    ball(0.4, S.linen, { at: [1.75, 0.4, 1.95], scale: [1, 0.9, 0.9] }),
    box(1.4, 0.2, 0.6, S.stoneDark, { at: [0, 0.1, 2.4] }),
    cyl(0.03, 0.03, 1.2, 4, S.woodDark, { at: [0, 6.6, 0] }),
    box(0.6, 0.3, 0.03, S.banner, { at: [0.35, 6.85, 0] }),
  ],
  bellTower: () => [
    box(2.6, 5.5, 2.6, S.stone, { at: [0, 2.75, 0] }),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(0.5, 3.2, 0.5, S.stoneDark, { at: [x * 1.45, 1.6, z * 1.45] }))),
    box(2.0, 1.6, 2.0, S.stoneDark, { at: [0.2, 6.3, 0.1], rot: [0, 0.2, 0] }),
    box(0.7, 1.0, 0.7, S.stone, { at: [-0.9, 7.4, 0.6] }),
    box(0.8, 0.7, 0.8, S.stone, { at: [0.8, 7.2, -0.6] }),
    box(0.5, 0.5, 0.5, S.stoneDark, { at: [-0.2, 7.1, -0.8] }),
    box(1.0, 1.3, 0.12, S.ironDark, { at: [0, 6.2, 1.1] }),
    cone(0.55, 0.9, 6, S.gold, { at: [0, 5.9, 1.0], rot: [Math.PI, 0, 0] }),
    bead(0.14, S.ironDark, [0, 5.35, 1.0]),
    ...[2.2, 3.6].map((y) => box(0.5, 0.9, 0.1, S.ironDark, { at: [0, y, 1.32] })),
    box(0.9, 1.4, 0.2, S.woodDark, { at: [0, 0.9, 1.35] }),
    box(1.0, 0.25, 0.25, S.stoneDark, { at: [0, 1.7, 1.35] }),
    // A faded banner on the belfry wall and a lamp by the door: both move in the wind.
    box(0.5, 1.1, 0.04, S.banner, { at: [-0.95, 4.4, 1.34] }),
    bead(0.15, S.lanternGlow, [0.9, 2.1, 1.5]),
    ball(0.5, S.moss, { at: [-1.2, 0.5, 1.2], scale: [1, 1.2, 0.6] }),
    ball(0.4, S.leaf, { at: [1.2, 2.2, 1.35], scale: [1, 1.5, 0.5] }),
    ball(0.35, S.moss, { at: [-1.3, 3.4, 1.35], scale: [1, 1.4, 0.5] }),
    ...torch(-1.2, 1.1, 1.5),
    ...torch(1.2, 1.1, 1.5),
    gem(0.5, S.stoneDark, { at: [1.7, 0.3, 1.6] }),
  ],
  watchtower: () => [
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => cyl(0.2, 0.28, 4.6, 5, S.wood, { at: [x * 1.1, 2.3, z * 1.1] }))),
    ...[-1, 1].map((x) => box(0.08, 3.0, 0.08, S.woodDark, { at: [x * 1.1, 2.0, 0], rot: [1.2, 0, 0] })),
    ...[-1, 1].map((z) => box(0.08, 3.0, 0.08, S.woodDark, { at: [0, 2.0, z * 1.1], rot: [0, 0, 1.2] })),
    box(3.0, 0.3, 3.0, S.woodDark, { at: [0, 4.6, 0] }),
    box(3.0, 0.12, 3.0, S.snow, { at: [0, 4.82, 0] }),
    box(2.6, 1.0, 0.2, S.wood, { at: [0, 5.2, 1.4] }),
    box(2.6, 1.0, 0.2, S.wood, { at: [0, 5.2, -1.4] }),
    box(0.2, 1.0, 2.6, S.wood, { at: [-1.4, 5.2, 0] }),
    cone(2.2, 1.7, 4, S.ice, { at: [0, 6.7, 0], rot: [0, Math.PI / 4, 0] }),
    cone(2.35, 0.5, 4, S.snow, { at: [0, 6.0, 0], rot: [0, Math.PI / 4, 0] }),
    ...[0, 1, 2, 3, 4, 5].map((i) => cone(0.1, 0.7, 4, S.frost, { at: [-1.3 + i * 0.52, 5.55, 1.55], rot: [Math.PI, 0, 0] })),
    cyl(0.03, 0.03, 0.5, 4, S.ironDark, { at: [0, 5.2, 0] }),
    bead(0.22, S.lanternGlow, [0, 4.9, 0]),
    cyl(0.03, 0.03, 1.1, 4, S.woodDark, { at: [1.45, 5.6, 1.45] }),
    box(0.55, 0.32, 0.03, S.banner, { at: [1.75, 6.0, 1.45] }),
    ...[0, 1, 2, 3, 4, 5].map((i) => box(0.9, 0.07, 0.06, S.wood, { at: [-1.1, 0.6 + i * 0.6, 1.4], rot: [0, 0, 0] })),
    cone(0.45, 1.6, 5, S.iceDeep, { at: [1.6, 0.8, 1.6] }),
    cone(0.3, 1.0, 5, S.ice, { at: [-1.7, 0.5, -1.6] }),
  ],
  burntGate: () => [
    box(1.6, 6.0, 1.6, S.char, { at: [-2.0, 3.0, 0] }),
    box(1.6, 4.4, 1.6, S.ash, { at: [2.0, 2.2, 0] }),
    ...[-2.6, -2.0, -1.4].map((x) => box(0.4, 0.5, 1.7, S.char, { at: [x, 6.25, 0] })),
    ...[1.4, 2.0, 2.6].map((x, i) => box(0.4, 0.5, 1.7, S.ash, { at: [x, 4.65 + (i % 2) * 0.2, 0] })),
    box(1.3, 0.8, 1.3, S.char, { at: [-2.0, 6.3, 0.1], rot: [0, 0.3, 0] }),
    box(3.2, 0.8, 1.2, S.char, { at: [-0.4, 5.2, 0], rot: [0, 0, 0.18] }),
    ...[-0.9, 0, 0.9].map((x) => box(0.12, 2.4, 0.12, S.ironDark, { at: [x - 0.2, 3.7, 0.2] })),
    box(2.0, 0.1, 0.1, S.ironDark, { at: [-0.2, 3.3, 0.2] }),
    box(0.2, 0.9, 0.12, S.ironDark, { at: [1.1, 2.1, 0.5], rot: [0, 0, 0.4] }),
    box(0.3, 0.7, 0.1, S.crack, { at: [-2.0, 3.6, 0.85] }),
    box(0.3, 0.7, 0.1, S.crack, { at: [2.0, 2.6, 0.85] }),
    gem(0.35, S.ember, { at: [-2.0, 2.2, 0.9] }),
    gem(0.3, S.ember, { at: [2.0, 1.4, 0.9] }),
    gem(0.9, S.stoneDark, { at: [0.4, 0.5, 1.0] }),
    gem(0.5, S.char, { at: [-0.8, 0.3, 1.4] }),
    box(0.5, 1.2, 0.04, S.banner, { at: [-2.0, 4.6, 0.84], rot: [0, 0, 0.06] }),
    ...torch(-1.0, 1.0, 1.1),
    ...torch(1.0, 1.0, 1.1),
  ],
}

const BANNER_COLOR = new Color(S.banner)
const LANTERN_COLOR = new Color(S.lanternGlow)
const pieceColor = new Color()

/** Whether two colors match, allowing for the rounding of a color stored as 32-bit floats. */
function sameColor(a: Color, b: Color): boolean {
  return Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) < 1e-3
}
/** Banners are thin cloth; the windmill's sails are a hair thicker, so they are told apart by it. */
const CLOTH_THICKNESS = 0.045

/**
 * Says how much each vertex of a piece sways in the wind, as the `aSway` attribute: banners flutter
 * at their free end, lanterns swing a little from their top, and everything else stays still.
 * A piece is recognized by its color and shape, because the landmark pieces are baked and merged.
 * @param piece - A baked landmark piece (changed in place).
 */
function tagSway(piece: BufferGeometry): void {
  const positions = piece.getAttribute('position')
  const colors = piece.getAttribute('color')
  const weights = new Float32Array(positions.count)
  pieceColor.fromBufferAttribute(colors, 0)
  const banner = sameColor(pieceColor, BANNER_COLOR)
  const lantern = sameColor(pieceColor, LANTERN_COLOR)
  piece.computeBoundingBox()
  const bounds = piece.boundingBox
  if (bounds && (lantern || (banner && bounds.max.z - bounds.min.z <= CLOTH_THICKNESS))) {
    const width = Math.max(bounds.max.x - bounds.min.x, 1e-3)
    const height = Math.max(bounds.max.y - bounds.min.y, 1e-3)
    // A tall banner hangs from its top edge; a wide one streams from its pole, free at the +x end.
    const hangs = lantern || height >= width * 0.9
    for (let i = 0; i < positions.count; i++) {
      const w = hangs ? (bounds.max.y - positions.getY(i)) / height : (positions.getX(i) - bounds.min.x) / width
      weights[i] = (lantern ? 0.35 : 1) * w
    }
  }
  piece.setAttribute('aSway', new Float32BufferAttribute(weights, 1))
}

/**
 * Builds the landmark that stands at the middle of the arena. Its banners and lanterns carry an
 * `aSway` attribute so they can move in the wind while the building stays still.
 * @param kind - Landmark kind from the biome.
 */
export function buildLandmark(kind: LandmarkKind): BufferGeometry {
  const pieces = LANDMARKS[kind]()
  for (const piece of pieces) tagSway(piece)
  return contactShade(merge(pieces))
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

/**
 * The ground cover of a biome: a clump of small things that grows in drifts across the open ground,
 * so the field reads as grown over instead of bare.
 * @param biome - Biome whose cover to build.
 */
export function buildCover(biome: BiomeId): BufferGeometry {
  switch (biome) {
    case 'kingsmead':
      return merge([
        cone(0.1, 0.55, 4, S.leaf, { at: [0, 0.27, 0] }),
        cone(0.08, 0.42, 4, S.leafDark, { at: [0.16, 0.21, 0.06], rot: [0, 0, -0.2] }),
        cone(0.08, 0.5, 4, S.clover, { at: [-0.14, 0.25, 0.1], rot: [0, 0, 0.25] }),
        cone(0.07, 0.36, 4, S.fern, { at: [0.05, 0.18, -0.16], rot: [0.2, 0, 0] }),
        cone(0.07, 0.4, 4, S.leaf, { at: [-0.1, 0.2, -0.12], rot: [-0.2, 0, 0.1] }),
        bead(0.09, S.clover, [0.22, 0.05, -0.1]),
        bead(0.07, S.flowerWhite, [-0.2, 0.08, 0.18]),
      ])
    case 'drownedAbbey':
      return merge([
        cone(0.05, 0.9, 4, S.reed, { at: [0, 0.45, 0] }),
        cone(0.05, 0.7, 4, S.leafDark, { at: [0.14, 0.35, 0.06], rot: [0, 0, -0.12] }),
        cone(0.05, 0.8, 4, S.reed, { at: [-0.12, 0.4, 0.1], rot: [0, 0, 0.15] }),
        cone(0.06, 0.45, 4, S.fern, { at: [0.2, 0.22, -0.14], rot: [0.3, 0, 0.3] }),
        gem(0.13, S.stoneDark, { at: [-0.25, 0.09, -0.12] }),
        ball(0.14, S.moss, { at: [-0.25, 0.16, -0.12], scale: [1.2, 0.5, 1] }),
      ])
    case 'wyrmpass':
      return merge([
        ball(0.36, S.snow, { at: [0, 0.1, 0], scale: [1.5, 0.45, 1.1] }),
        ball(0.22, S.frost, { at: [0.35, 0.07, 0.2], scale: [1.3, 0.4, 1] }),
        gem(0.12, S.stoneDark, { at: [-0.3, 0.1, 0.12] }),
        cone(0.05, 0.4, 4, S.frost, { at: [0.1, 0.25, -0.2] }),
        cone(0.04, 0.3, 4, S.iceDeep, { at: [0.18, 0.2, -0.16], rot: [0, 0, -0.2] }),
      ])
    case 'ashenKeep':
      return merge([
        gem(0.14, S.char, { at: [0, 0.08, 0] }),
        gem(0.09, S.ember, { at: [0.2, 0.06, 0.1] }),
        gem(0.11, S.ash, { at: [-0.2, 0.07, -0.1] }),
        gem(0.08, S.stoneDark, { at: [0.05, 0.05, 0.22] }),
        ball(0.22, S.ash, { at: [-0.25, 0.05, 0.2], scale: [1.4, 0.3, 1] }),
      ])
  }
}

/**
 * A rarer, more eye-catching clump per biome: flowers, mushrooms, ice crystals or a crack of fire.
 * @param biome - Biome whose feature to build.
 */
export function buildFeature(biome: BiomeId): BufferGeometry {
  switch (biome) {
    case 'kingsmead':
      return merge([
        cyl(0.02, 0.02, 0.4, 3, S.leafDark, { at: [0, 0.2, 0] }),
        bead(0.12, S.flowerRed, [0, 0.45, 0]),
        cyl(0.02, 0.02, 0.32, 3, S.leafDark, { at: [0.2, 0.16, 0.08] }),
        bead(0.11, S.flowerYellow, [0.2, 0.37, 0.08]),
        cyl(0.02, 0.02, 0.36, 3, S.leafDark, { at: [-0.18, 0.18, 0.1] }),
        bead(0.11, S.flowerPurple, [-0.18, 0.41, 0.1]),
        cyl(0.02, 0.02, 0.3, 3, S.leafDark, { at: [0.05, 0.15, -0.2] }),
        bead(0.1, S.flowerWhite, [0.05, 0.34, -0.2]),
        cyl(0.03, 0.04, 0.12, 4, S.mushroomStem, { at: [-0.3, 0.06, -0.15] }),
        ball(0.09, S.mushroomCap, { at: [-0.3, 0.14, -0.15], scale: [1, 0.6, 1] }),
      ])
    case 'drownedAbbey':
      return merge([
        cyl(0.05, 0.06, 0.22, 4, S.mushroomStem, { at: [0, 0.11, 0] }),
        ball(0.17, S.mushroomCap, { at: [0, 0.26, 0], scale: [1, 0.6, 1] }),
        cyl(0.04, 0.05, 0.16, 4, S.mushroomStem, { at: [0.25, 0.08, 0.1] }),
        ball(0.12, S.mushroomCapBrown, { at: [0.25, 0.18, 0.1], scale: [1, 0.6, 1] }),
        cyl(0.03, 0.04, 0.12, 4, S.mushroomStem, { at: [-0.2, 0.06, 0.16] }),
        ball(0.1, S.mushroomCap, { at: [-0.2, 0.14, 0.16], scale: [1, 0.6, 1] }),
        bead(0.05, S.spore, [0.1, 0.5, 0.05]),
        bead(0.04, S.spore, [-0.1, 0.62, -0.05]),
        cone(0.08, 0.5, 4, S.fern, { at: [0.05, 0.25, -0.25], rot: [0.3, 0, 0.2] }),
      ])
    case 'wyrmpass':
      return merge([
        cone(0.14, 0.8, 5, S.ice, { at: [0, 0.4, 0], rot: [0.1, 0, 0.1] }),
        cone(0.1, 0.55, 5, S.iceDeep, { at: [0.2, 0.27, 0.1], rot: [0, 0, -0.3] }),
        cone(0.09, 0.45, 5, S.frost, { at: [-0.18, 0.22, 0.05], rot: [0, 0, 0.35] }),
        cyl(0.03, 0.04, 0.25, 4, S.bark, { at: [-0.4, 0.12, -0.3] }),
        cone(0.18, 0.4, 5, S.pineDark, { at: [-0.4, 0.4, -0.3] }),
        cone(0.12, 0.3, 5, S.pine, { at: [-0.4, 0.6, -0.3] }),
        cone(0.1, 0.2, 5, S.snow, { at: [-0.4, 0.75, -0.3] }),
      ])
    case 'ashenKeep':
      return merge([
        box(0.5, 0.03, 0.07, S.crack, { at: [0, 0.03, 0], rot: [0, 0.3, 0] }),
        box(0.35, 0.03, 0.06, S.ember, { at: [0.15, 0.03, 0.15], rot: [0, -0.5, 0] }),
        box(0.3, 0.03, 0.06, S.crack, { at: [-0.12, 0.03, 0.12], rot: [0, 1.1, 0] }),
        cyl(0.1, 0.13, 0.3, 5, S.char, { at: [-0.35, 0.15, -0.25] }),
        cone(0.1, 0.18, 5, S.ash, { at: [-0.35, 0.36, -0.25] }),
        box(0.3, 0.05, 0.05, S.bone, { at: [0.3, 0.06, -0.2], rot: [0, 0.4, 0.2] }),
        ball(0.09, S.bone, { at: [0.45, 0.08, -0.28] }),
        box(0.22, 0.04, 0.04, S.bone, { at: [0.28, 0.05, -0.35], rot: [0, -0.3, -0.2] }),
      ])
  }
}

const bandColor = new Color()

/** The colors a river or moat is painted with. */
export interface WaterColors {
  surface: string
  shallow: string
  deep: string
  foam: string
  glint: string
  shore: string
}

/**
 * Lays a ribbon along a river or moat, painted in bands: a dark bank, a pale foam rim, shallow water
 * toward the edges, the surface, a deeper middle and short bright dashes that read as flow (or as
 * cracks in ice and sparks on lava). Corners are joined by averaging the directions on either side,
 * so a bend leaves no gap or overlap. It is a single flat-shaded geometry with vertex colors, drawn
 * in one call.
 * @param water - The river or moat.
 * @param look - Band colors for the biome.
 */
export function buildWaterRibbon(water: MapWater, look: WaterColors): BufferGeometry {
  const points = water.points
  const count = points.length
  const positions: number[] = []
  const colors: number[] = []
  const normals: number[] = []
  const foams: number[] = []
  /** How foamy the band being painted is; the water shader makes foam shimmer and pulse. */
  let foamLevel = 0
  const half = water.width / 2
  const last = water.closed ? count : count - 1

  /** The point on the centre line at index i, with the unit sideways direction there. */
  const frame = (index: number): { x: number; z: number; nx: number; nz: number } => {
    const i = ((index % count) + count) % count
    const prev = points[water.closed ? (i + count - 1) % count : Math.max(0, i - 1)]
    const next = points[water.closed ? (i + 1) % count : Math.min(count - 1, i + 1)]
    const here = points[i]
    if (!prev || !next || !here) return { x: 0, z: 0, nx: 0, nz: 1 }
    const tx = next.x - prev.x
    const tz = next.z - prev.z
    const length = Math.hypot(tx, tz) || 1
    return { x: here.x, z: here.z, nx: -tz / length, nz: tx / length }
  }

  /** Adds a triangle turned to face up. */
  const triangle = (a: [number, number], b: [number, number], c: [number, number], y: number): void => {
    const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0
    const order = up ? [a, b, c] : [a, c, b]
    for (const corner of order) {
      positions.push(corner[0], y, corner[1])
      normals.push(0, 1, 0)
      colors.push(bandColor.r, bandColor.g, bandColor.b)
      foams.push(foamLevel)
    }
  }

  /** Paints a band between two sideways distances along the whole ribbon, or only some segments of it. */
  const band = (from: number, to: number, y: number, color: string, keep?: (segment: number) => boolean): void => {
    bandColor.set(color)
    for (let i = 0; i < last; i++) {
      if (keep && !keep(i)) continue
      const a = frame(i)
      const b = frame(i + 1)
      const a0: [number, number] = [a.x + a.nx * from, a.z + a.nz * from]
      const a1: [number, number] = [a.x + a.nx * to, a.z + a.nz * to]
      const b0: [number, number] = [b.x + b.nx * from, b.z + b.nz * from]
      const b1: [number, number] = [b.x + b.nx * to, b.z + b.nz * to]
      triangle(a0, a1, b0, y)
      triangle(a1, b1, b0, y)
    }
  }

  const seed = Math.round((points[0]?.x ?? 0) * 7 + (points[0]?.z ?? 0) * 13)
  band(-(half + 0.9), half + 0.9, 0.03, look.shore)
  foamLevel = 1
  band(-(half + 0.3), half + 0.3, 0.045, look.foam)
  foamLevel = 0.35
  band(-(half - 0.05), half - 0.05, 0.06, look.shallow)
  foamLevel = 0
  band(-half * 0.72, half * 0.72, 0.075, look.surface)
  band(-half * 0.38, half * 0.38, 0.09, look.deep)
  // Short dashes drifting along the flow, each at its own sideways spot.
  for (let pass = 0; pass < 2; pass++) {
    const offset = (hash(pass, seed, 3) - 0.5) * half * 0.8
    band(offset - 0.14, offset + 0.14, 0.105, look.glint, (i) => hash(i, pass + 1, seed) < 0.32)
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setAttribute('aFoam', new Float32BufferAttribute(foams, 1))
  return geometry
}

/** Length of a bridge model along its deck; instances are stretched to fit the water they cross. */
export const BRIDGE_MODEL_LENGTH = 6

const BRIDGES: Record<BridgeKind, () => BufferGeometry[]> = {
  plank: () => [
    box(3.4, 0.2, 6, S.wood, { at: [0, 0.3, 0] }),
    ...[-2.2, -0.7, 0.7, 2.2].map((z) => box(3.5, 0.05, 0.1, S.woodDark, { at: [0, 0.42, z] })),
    ...[-1.5, 1.5].map((x) => box(0.2, 0.35, 6, S.woodDark, { at: [x, 0.14, 0] })),
    ...[-1.7, 1.7].flatMap((x) => [-2.6, 2.6].flatMap((z) => [cyl(0.12, 0.14, 0.9, 4, S.woodDark, { at: [x, 0.75, z] }), bead(0.16, S.wood, [x, 1.25, z])])),
    ...[-1.7, 1.7].flatMap((x) => [box(0.06, 0.06, 5.2, S.leather, { at: [x, 1.0, 0] }), box(0.06, 0.06, 5.2, S.leather, { at: [x, 0.65, 0] })]),
    bead(0.15, S.lanternGlow, [-1.7, 1.55, 2.6]),
    bead(0.15, S.lanternGlow, [1.7, 1.55, -2.6]),
  ],
  stone: () => [
    box(3.6, 0.45, 6.2, S.stone, { at: [0, 0.25, 0] }),
    box(3.0, 0.25, 5.6, S.stoneDark, { at: [0, -0.05, 0] }),
    ...[-1.6, 1.6].flatMap((x) => [box(0.35, 0.55, 6.2, S.stoneDark, { at: [x, 0.75, 0] }), box(0.46, 0.12, 6.3, S.stone, { at: [x, 1.08, 0] })]),
    ...[-1.6, 1.6].flatMap((x) => [-2.9, 2.9].map((z) => box(0.5, 1.1, 0.5, S.stoneDark, { at: [x, 0.8, z] }))),
    bead(0.16, S.lanternGlow, [-1.6, 1.5, 2.9]),
    bead(0.16, S.lanternGlow, [1.6, 1.5, -2.9]),
    gem(0.3, S.moss, { at: [-1.6, 1.25, 1.4] }),
    gem(0.25, S.moss, { at: [1.6, 1.2, -1.2] }),
  ],
  ice: () => [
    box(3.4, 0.3, 6, S.ice, { at: [0, 0.3, 0] }),
    box(3.0, 0.12, 5.6, S.snow, { at: [0, 0.5, 0] }),
    ...[-1.5, 1.5].flatMap((x) => [-2.2, 0, 2.2].map((z) => cone(0.22, 0.7, 5, S.iceDeep, { at: [x, -0.05, z], rot: [Math.PI, 0, 0] }))),
    ...[-1.65, 1.65].flatMap((x) => [-2.4, -0.8, 0.8, 2.4].map((z) => cone(0.14, 0.7, 5, S.frost, { at: [x, 0.85, z] }))),
  ],
  causeway: () => [
    box(3.6, 0.45, 6.2, S.char, { at: [0, 0.25, 0] }),
    box(3.0, 0.1, 5.8, S.ash, { at: [0, 0.5, 0] }),
    ...[-1.7, 1.7].flatMap((x) => [-2.4, 2.4].flatMap((z) => [box(0.4, 0.9, 0.4, S.stoneDark, { at: [x, 0.8, z] }), cyl(0.3, 0.2, 0.25, 6, S.ironDark, { at: [x, 1.35, z] }), cone(0.22, 0.6, 5, S.ember, { at: [x, 1.7, z] })])),
    ...[-1.7, 1.7].map((x) => gem(0.12, S.crack, { at: [x, 0.58, 0] })),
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

/**
 * A flat ring of white foam, drawn where a bridge's posts meet the water. It is one unit across and
 * lies just above the water surface.
 */
export function buildFoamRing(): BufferGeometry {
  const ring = merge(
    Array.from({ length: 8 }, (_, i) => {
      const angle = (i / 8) * Math.PI * 2
      return box(0.34, 0.03, 0.16, '#ffffff', { at: [Math.cos(angle) * 0.5, 0.115, Math.sin(angle) * 0.5], rot: [0, -angle, 0] })
    }),
  )
  // All of it is foam, so the water shader makes it shimmer and pulse like the foam along the banks.
  ring.setAttribute('aFoam', new Float32BufferAttribute(new Float32Array(ring.getAttribute('position').count).fill(1), 1))
  return ring
}
