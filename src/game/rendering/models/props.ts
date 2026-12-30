import { MODEL_COLORS as C } from '@/styles/tokens'
import { ball, box, cone, contactShade, cyl, gem, merge, type Vec3 } from './kit'
import type { BufferGeometry } from 'three'

/** Hinge of the chest lid: the back top edge. */
export const CHEST_HINGE: Vec3 = [0, 0.62, -0.5]

/**
 * A stamped royal coin standing on its edge: a thick disc with a raised mark on both faces.
 * @returns One geometry, to be spun about the vertical axis.
 */
export function buildCoin(): BufferGeometry {
  const flat: [number, number, number] = [Math.PI / 2, 0, 0]
  return merge([
    cyl(0.4, 0.4, 0.12, 10, C.coin, { rot: flat }),
    cyl(0.24, 0.24, 0.16, 5, C.coinDark, { rot: flat }),
    cyl(0.12, 0.12, 0.2, 5, C.coin, { rot: flat }),
  ])
}

/** The abandoned royal chest: a banded box on the ground. */
export function buildChestBase(): BufferGeometry {
  return contactShade(merge([
    box(1.4, 0.6, 1.0, C.wood, { at: [0, 0.3, 0] }),
    box(0.14, 0.64, 1.06, C.ironDark, { at: [-0.5, 0.3, 0] }),
    box(0.14, 0.64, 1.06, C.ironDark, { at: [0.5, 0.3, 0] }),
    box(1.46, 0.1, 1.06, C.ironDark, { at: [0, 0.05, 0] }),
  ]))
}

/** The chest's hinged lid with its wax seal, drawn separately so it can rattle and flip. */
export function buildChestLid(): BufferGeometry {
  const [, hingeY, hingeZ] = CHEST_HINGE
  return merge([
    cyl(0.5, 0.5, 1.4, 6, C.woodDark, { at: [0, hingeY, hingeZ + 0.5], rot: [0, 0, Math.PI / 2], scale: [1, 1, 1] }),
    box(0.14, 0.5, 1.06, C.ironDark, { at: [-0.5, hingeY + 0.05, hingeZ + 0.5], rot: [0, 0, 0] }),
    box(0.14, 0.5, 1.06, C.ironDark, { at: [0.5, hingeY + 0.05, hingeZ + 0.5], rot: [0, 0, 0] }),
    cyl(0.14, 0.14, 0.08, 6, C.potionRed, { at: [0, hingeY + 0.05, hingeZ + 1.03], rot: [Math.PI / 2, 0, 0] }),
  ])
}

/** An arrow in flight, pointing along +z. */
export function buildArrow(): BufferGeometry {
  const along: [number, number, number] = [Math.PI / 2, 0, 0]
  return merge([
    cyl(0.03, 0.03, 1.2, 4, C.wood, { rot: along }),
    cone(0.08, 0.22, 4, C.iron, { at: [0, 0, 0.7], rot: along }),
    box(0.02, 0.14, 0.2, C.feather, { at: [0, 0, -0.52] }),
  ])
}

/** The Alchemist's flask in flight: a corked bottle of red fire. */
export function buildFlask(): BufferGeometry {
  return merge([
    ball(0.2, C.potionRed),
    cyl(0.07, 0.07, 0.2, 5, C.glass, { at: [0, 0.24, 0] }),
    cyl(0.08, 0.08, 0.07, 5, C.leather, { at: [0, 0.38, 0] }),
  ])
}

/** A white faceted spark; its color comes from the instance, so it serves blows, bursts and healing motes. */
export function buildSpark(): BufferGeometry {
  return merge([gem(0.22, '#ffffff'), gem(0.14, '#ffffff', { rot: [0.8, 0.6, 0] })])
}
