import type { BufferGeometry } from 'three'
import { MODEL_COLORS as C } from '@/styles/tokens'
import { ball, box, cone, cyl, gem, merge, type Vec3 } from './kit'

/** Height of the wooden base. Figures stand on top of it. */
export const BASE_HEIGHT = 0.2
/** Where the banner pole stands on the base: at the back left, clear of the figure. */
export const BANNER_AT: Vec3 = [-0.8, BASE_HEIGHT, -0.15]
/** Height of the pole top, where the cloth hangs. */
const POLE_TOP = 2.7
/** Number of distinct banner shapes and of emblems. Together they tell warbands apart without color. */
export const BANNER_SHAPES = 5
export const BANNER_EMBLEMS = 2

/** Wooden round base with the banner pole, drawn untinted. */
export function buildBase(): BufferGeometry {
  const [x, , z] = BANNER_AT
  return merge([
    cyl(0.95, 1.05, BASE_HEIGHT, 14, C.wood, { at: [0, BASE_HEIGHT / 2, 0] }),
    cyl(0.04, 0.05, POLE_TOP - BASE_HEIGHT, 5, C.woodDark, { at: [x, (POLE_TOP + BASE_HEIGHT) / 2, z] }),
    ball(0.07, C.gold, { at: [x, POLE_TOP + 0.05, z] }),
  ])
}

/** Thin rim around the base. It takes the warband color; the player's is white and a little wider. */
export function buildRing(): BufferGeometry {
  return merge([cyl(1.0, 1.08, 0.07, 14, C.linen, { at: [0, BASE_HEIGHT, 0] })])
}

/**
 * Banner cloth of one of five shapes, hanging from the pole top toward +x. It takes the warband color.
 * @param shape - Shape index, 0 to 4: pennant, swallowtail, square, three-tail and shield.
 */
export function buildBannerCloth(shape: number): BufferGeometry {
  const [px, , pz] = BANNER_AT
  const top = POLE_TOP - 0.1
  const at = (dx: number, dy: number): [number, number, number] => [px + dx, top + dy, pz]
  switch (shape % BANNER_SHAPES) {
    case 0:
      return merge([cone(0.3, 1.0, 3, C.linen, { at: at(0.5, -0.3), rot: [0, 0, -Math.PI / 2], scale: [1, 1, 0.12] })])
    case 1:
      return merge([
        box(0.5, 0.64, 0.05, C.linen, { at: at(0.25, -0.32) }),
        box(0.4, 0.2, 0.05, C.linen, { at: at(0.7, -0.16) }),
        box(0.4, 0.2, 0.05, C.linen, { at: at(0.7, -0.48) }),
      ])
    case 2:
      return merge([box(0.8, 0.8, 0.05, C.linen, { at: at(0.4, -0.4) })])
    case 3:
      return merge([
        box(0.8, 0.36, 0.05, C.linen, { at: at(0.4, -0.18) }),
        box(0.2, 0.4, 0.05, C.linen, { at: at(0.14, -0.56) }),
        box(0.2, 0.4, 0.05, C.linen, { at: at(0.4, -0.56) }),
        box(0.2, 0.4, 0.05, C.linen, { at: at(0.66, -0.56) }),
      ])
    default:
      return merge([
        box(0.8, 0.4, 0.05, C.linen, { at: at(0.4, -0.2) }),
        cone(0.46, 0.5, 3, C.linen, { at: at(0.4, -0.65), rot: [0, 0, Math.PI], scale: [1, 1, 0.1] }),
      ])
  }
}

/**
 * A raised mark in the middle of the cloth, on both faces: a disc or a cross.
 * @param kind - Emblem index, 0 or 1.
 */
export function buildEmblem(kind: number): BufferGeometry {
  const [px, , pz] = BANNER_AT
  const x = px + 0.4
  const y = POLE_TOP - 0.38
  const faces = [pz + 0.04, pz - 0.04]
  if (kind % BANNER_EMBLEMS === 0) {
    return merge(faces.map((z) => cyl(0.13, 0.13, 0.03, 6, C.wax, { at: [x, y, z], rot: [Math.PI / 2, 0, 0] })))
  }
  return merge(
    faces.flatMap((z) => [
      box(0.34, 0.09, 0.03, C.wax, { at: [x, y, z] }),
      box(0.09, 0.34, 0.03, C.wax, { at: [x, y, z] }),
    ]),
  )
}

/** A gold stud for the base rim. One is added per rank step above 1. */
export function buildStud(): BufferGeometry {
  return merge([cyl(0.08, 0.1, 0.12, 5, C.gold)])
}

/** A gold shoulder plate for rank 3, centered on the origin. */
export function buildPauldron(): BufferGeometry {
  return merge([
    ball(0.3, C.gold, { scale: [1, 0.6, 1.1] }),
    gem(0.09, C.ironDark, { at: [0, 0.18, 0] }),
  ])
}

/**
 * The Knight's heraldic mantle: a team-colored cape over the shoulders with a gold clasp.
 * @param y - Shoulder height of the class.
 * @param radius - How far it reaches from the spine, matched to the class's shoulders.
 * @returns The cloth (tinted) and the clasp (untinted) as separate geometries.
 */
export function buildMantle(y: number, radius: number): { cloth: BufferGeometry; clasp: BufferGeometry } {
  return {
    cloth: merge([cyl(radius * 0.7, radius, 0.34, 8, C.linen, { at: [0, y - 0.1, 0] })]),
    clasp: merge([gem(0.1, C.gold, { at: [0, y + 0.02, radius * 0.78] })]),
  }
}

/** The small gold crown that floats above a Knight. */
export function buildCrown(): BufferGeometry {
  const spikes = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2
    return cone(0.07, 0.2, 4, C.gold, { at: [Math.cos(a) * 0.24, 0.16, Math.sin(a) * 0.24] })
  })
  return merge([cyl(0.28, 0.25, 0.14, 6, C.gold), ...spikes])
}
