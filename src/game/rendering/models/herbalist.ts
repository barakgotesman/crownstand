import { MODEL_COLORS as C } from '@/styles/tokens'
import { ball, box, cone, cyl, merge } from './kit'
import type { UnitModel } from './types'

const STAFF_X = 0.72
const STAFF_Z = 0.25

/**
 * Herbalist: a village healer who knows the old plants. Silhouette anchor: a vertical staff
 * with a glowing seed lantern and a broad leaf hat. The Knight of the Grove wears a leaf wreath.
 * @returns The model's parts, ready to be instanced.
 */
export function buildHerbalist(): UnitModel {
  const torso = merge([
    cyl(0.4, 0.72, 1.15, 8, C.moss, { at: [0, 0.6, 0] }),
    box(0.4, 0.34, 0.2, C.leather, { at: [-0.5, 0.62, 0.08] }),
    box(0.08, 0.7, 0.04, C.leatherDark, { at: [0.12, 0.98, 0.34], rot: [0, 0, -0.7] }),
  ])
  const torsoTeam = merge([
    cyl(0.44, 0.48, 0.14, 8, C.linen, { at: [0, 0.78, 0] }),
    cyl(0.3, 0.6, 0.32, 8, C.linen, { at: [0, 1.12, 0] }),
  ])

  const head = merge([
    ball(0.5, C.skin, { at: [0, 1.52, 0.05] }),
    box(0.1, 0.13, 0.04, C.eye, { at: [-0.18, 1.52, 0.5] }),
    box(0.1, 0.13, 0.04, C.eye, { at: [0.18, 1.52, 0.5] }),
    cone(1.15, 0.5, 8, C.leaf, { at: [0, 1.92, 0] }),
    cyl(0.24, 0.24, 0.16, 8, C.leafDark, { at: [0, 1.7, 0] }),
    ball(0.12, C.wood, { at: [0, 2.2, 0] }),
  ])

  const weapon = merge([
    box(0.26, 0.5, 0.26, C.moss, { at: [0.52, 0.95, 0.1], rot: [0, 0, -0.3] }),
    ball(0.2, C.skin, { at: [STAFF_X, 0.92, STAFF_Z] }),
    cyl(0.07, 0.09, 2.3, 6, C.wood, { at: [STAFF_X, 1.15, STAFF_Z] }),
    cyl(0.06, 0.06, 0.46, 5, C.wood, { at: [STAFF_X + 0.17, 2.28, STAFF_Z], rot: [0, 0, Math.PI / 2] }),
    cyl(0.025, 0.025, 0.22, 4, C.woodDark, { at: [STAFF_X + 0.38, 2.15, STAFF_Z] }),
    ball(0.21, C.lantern, { at: [STAFF_X + 0.38, 1.92, STAFF_Z], scale: [1, 1.2, 1] }),
    cyl(0.12, 0.12, 0.06, 6, C.gold, { at: [STAFF_X + 0.38, 2.14, STAFF_Z] }),
  ])

  const offhand = merge([
    box(0.22, 0.5, 0.22, C.moss, { at: [-0.5, 0.95, 0.06], rot: [0, 0, 0.3] }),
    ball(0.2, C.skin, { at: [-0.6, 0.78, 0.3] }),
    cone(0.1, 0.45, 4, C.leafDark, { at: [-0.68, 1.0, 0.32], rot: [0, 0, 0.3] }),
    cone(0.1, 0.45, 4, C.leaf, { at: [-0.55, 1.02, 0.34], rot: [0, 0, -0.2] }),
    cone(0.1, 0.4, 4, C.leafDark, { at: [-0.6, 1.0, 0.42], rot: [0.3, 0, 0] }),
  ])

  const wreath = merge(
    Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2
      return i % 2 === 0
        ? ball(0.12, C.leafDark, { at: [Math.cos(a) * 0.52, 1.7, Math.sin(a) * 0.52], scale: [1, 0.7, 1] })
        : ball(0.08, C.potionRed, { at: [Math.cos(a) * 0.52, 1.72, Math.sin(a) * 0.52] })
    }),
  )

  const legL = merge([
    box(0.26, 0.14, 0.36, C.leatherDark, { at: [-0.2, 0.07, 0.4] }),
  ])

  const legR = merge([
    box(0.26, 0.14, 0.36, C.leatherDark, { at: [0.2, 0.07, 0.4] }),
  ])

  return {
    parts: {
      torso: { solid: torso, team: torsoTeam, pivot: [0, 0.5, 0] },
      head: { solid: head, pivot: [0, 1.3, 0] },
      weapon: { solid: weapon, pivot: [STAFF_X, 0.5, STAFF_Z] },
      offhand: { solid: offhand, pivot: [-0.5, 1.0, 0.1] },
      legL: { solid: legL, pivot: [-0.2, 0.5, 0.1] },
      legR: { solid: legR, pivot: [0.2, 0.5, 0.1] },
    },
    knight: { solid: wreath, pivot: [0, 1.3, 0], follows: 'head' },
    shoulder: [0.45, 1.25, 0],
  }
}
