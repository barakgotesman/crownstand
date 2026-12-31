import { MODEL_COLORS as C } from '@/styles/tokens'
import { ball, box, cone, cyl, merge } from './kit'
import type { UnitModel } from './types'
import type { BufferGeometry } from 'three'

/** Height of the bow's arc: how far the limbs reach above and below the grip. */
const BOW_HALF_LENGTH = 1.25
/** How far the middle of the bow bulges away from its string. */
const BOW_BULGE = 0.34
const BOW_X = 0.68
const BOW_Y = 1.0

/**
 * Builds the bow limbs as short boxes laid along an arc in the x-y plane, so the arc is
 * visible from the high gameplay camera.
 */
function bowLimbs(): BufferGeometry[] {
  const pieces: BufferGeometry[] = []
  const steps = 7
  for (let i = 0; i < steps; i++) {
    const a = ((i + 0.5) / steps) * 2 - 1
    const b = ((i + 1.5) / steps) * 2 - 1
    const p = (s: number): [number, number] => [BOW_X + BOW_BULGE * (1 - s * s), BOW_Y + BOW_HALF_LENGTH * s]
    const [x1, y1] = p(a)
    const [x2, y2] = p(b)
    const length = Math.hypot(x2 - x1, y2 - y1)
    pieces.push(box(0.11, length * 1.08, 0.12, C.wood, { at: [(x1 + x2) / 2, (y1 + y2) / 2, 0.1], rot: [0, 0, Math.atan2(x2 - x1, y2 - y1) * -1] }))
  }
  return pieces
}

/** One arrow lying along +z at the given height, with a point and feather fletching. */
function arrow(y: number): BufferGeometry[] {
  return [
    cyl(0.025, 0.025, 1.0, 5, C.wood, { at: [BOW_X, y, 0.45], rot: [Math.PI / 2, 0, 0] }),
    cone(0.07, 0.18, 5, C.iron, { at: [BOW_X, y, 1.02], rot: [Math.PI / 2, 0, 0] }),
    box(0.02, 0.12, 0.2, C.feather, { at: [BOW_X, y, -0.02] }),
  ]
}

/**
 * Longbowman: a hunter of the royal forest. Silhouette anchor: a tall point (the hood) and a
 * bow arc held out to the side. The Knight of the Hunt nocks two arrows.
 * @returns The model's parts, ready to be instanced.
 */
export function buildLongbowman(): UnitModel {
  const torso = merge([
    box(0.72, 0.74, 0.5, C.hunterGreen, { at: [0, 0.82, 0] }),
    box(0.76, 0.1, 0.54, C.leather, { at: [0, 0.55, 0] }),
    box(0.1, 0.5, 0.05, C.leather, { at: [0.1, 0.92, 0.27], rot: [0, 0, 0.5] }),
  ])
  const torsoTeam = merge([
    box(0.86, 0.22, 0.6, C.linen, { at: [0, 1.22, 0] }),
    box(0.7, 0.8, 0.05, C.linen, { at: [0, 0.82, -0.3], rot: [0.12, 0, 0] }),
  ])

  const head = merge([
    ball(0.48, C.skin, { at: [0, 1.52, 0.1] }),
    box(0.09, 0.12, 0.04, C.eye, { at: [-0.17, 1.54, 0.57] }),
    box(0.09, 0.12, 0.04, C.eye, { at: [0.17, 1.54, 0.57] }),
    ball(0.6, C.hunterDark, { at: [0, 1.52, -0.12], scale: [1, 0.95, 0.95] }),
    cone(0.6, 1.1, 6, C.hunterDark, { at: [0, 2.12, -0.1] }),
    box(0.06, 0.6, 0.06, C.feather, { at: [0.32, 2.2, -0.18], rot: [0, 0, -0.5] }),
  ])

  const weapon = merge([
    box(0.26, 0.5, 0.26, C.hunterGreen, { at: [0.55, 0.92, 0.05], rot: [0, 0, -0.4] }),
    ball(0.21, C.skin, { at: [BOW_X - 0.04, BOW_Y, 0.12] }),
    ...bowLimbs(),
    box(0.02, BOW_HALF_LENGTH * 2, 0.02, C.linen, { at: [BOW_X, BOW_Y, 0.1] }),
    ...arrow(BOW_Y),
  ])

  const offhand = merge([
    cyl(0.18, 0.14, 0.9, 6, C.leather, { at: [-0.2, 1.05, -0.4], rot: [0, 0, 0.22] }),
    cone(0.07, 0.24, 4, C.feather, { at: [-0.3, 1.6, -0.4] }),
    cone(0.07, 0.24, 4, C.feather, { at: [-0.18, 1.62, -0.42] }),
    cone(0.07, 0.24, 4, C.linen, { at: [-0.24, 1.58, -0.34] }),
    ball(0.2, C.skin, { at: [-0.55, 0.78, 0.2] }),
    box(0.22, 0.5, 0.22, C.hunterGreen, { at: [-0.45, 0.95, 0.05], rot: [0, 0, 0.4] }),
  ])

  const secondArrow = merge(arrow(BOW_Y + 0.2))

  const legL = merge([
    box(0.24, 0.45, 0.28, C.hunterDark, { at: [-0.18, 0.225, 0] }),
    box(0.3, 0.14, 0.42, C.leatherDark, { at: [-0.18, 0.07, 0.05] }),
  ])

  const legR = merge([
    box(0.24, 0.45, 0.28, C.hunterDark, { at: [0.18, 0.225, 0] }),
    box(0.3, 0.14, 0.42, C.leatherDark, { at: [0.18, 0.07, 0.05] }),
  ])

  return {
    parts: {
      torso: { solid: torso, team: torsoTeam, pivot: [0, 0.5, 0] },
      head: { solid: head, pivot: [0, 1.3, 0] },
      weapon: { solid: weapon, pivot: [0.6, 1.0, 0.1] },
      offhand: { solid: offhand, pivot: [-0.3, 1.0, -0.3] },
      legL: { solid: legL, pivot: [-0.18, 0.45, 0] },
      legR: { solid: legR, pivot: [0.18, 0.45, 0] },
    },
    knight: { solid: secondArrow, pivot: [0.6, 1.0, 0.1], follows: 'weapon' },
    shoulder: [0.5, 1.2, 0],
  }
}
