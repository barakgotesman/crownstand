import type { BufferGeometry } from 'three'
import { MODEL_COLORS as C } from '@/styles/tokens'
import { ball, box, cyl, merge } from './kit'
import type { UnitModel } from './types'

/** A corked bottle standing at the given spot; the shape most of the rack is made of. */
function bottle(x: number, y: number, z: number, body: string, tall = 0.42): BufferGeometry[] {
  return [
    cyl(0.14, 0.14, tall, 5, body, { at: [x, y, z] }),
    cyl(0.07, 0.07, 0.26, 4, C.leather, { at: [x, y + tall / 2 + 0.1, z] }),
  ]
}

/**
 * Alchemist: a scholar who studied the cursed flame. Silhouette anchor: round bulk, with a wooden
 * rack of bottles on the back. The Knight of the Flask carries a second flask.
 * @returns The model's parts, ready to be instanced.
 */
export function buildAlchemist(): UnitModel {
  const torso = merge([
    cyl(0.56, 0.68, 0.95, 8, C.leather, { at: [0, 0.85, 0] }),
    ball(0.1, C.gold, { at: [0, 0.62, 0.6] }),
  ])
  const torsoTeam = merge([box(0.74, 0.78, 0.06, C.linen, { at: [0, 0.78, 0.58], rot: [-0.1, 0, 0] })])

  const head = merge([
    ball(0.42, C.cowl, { at: [0, 1.58, 0], scale: [1.02, 0.95, 1] }),
    ball(0.34, C.skin, { at: [0, 1.55, 0.16], scale: [1, 0.95, 0.9] }),
    box(0.58, 0.22, 0.1, C.linen, { at: [0, 1.42, 0.38], rot: [-0.1, 0, 0] }),
    cyl(0.12, 0.12, 0.06, 6, C.glass, { at: [-0.16, 1.62, 0.45], rot: [Math.PI / 2, 0, 0] }),
    cyl(0.12, 0.12, 0.06, 6, C.glass, { at: [0.16, 1.62, 0.45], rot: [Math.PI / 2, 0, 0] }),
    cyl(0.15, 0.15, 0.04, 6, C.leatherDark, { at: [-0.16, 1.62, 0.43], rot: [Math.PI / 2, 0, 0] }),
    cyl(0.15, 0.15, 0.04, 6, C.leatherDark, { at: [0.16, 1.62, 0.43], rot: [Math.PI / 2, 0, 0] }),
    ball(0.28, C.cowl, { at: [0, 1.42, -0.3], scale: [1, 1.3, 0.7] }),
  ])

  const weapon = merge([
    box(0.26, 0.5, 0.26, C.leather, { at: [0.6, 0.95, 0.1], rot: [0, 0, -0.35] }),
    ball(0.17, C.skin, { at: [0.72, 0.8, 0.38] }),
    ball(0.24, C.potionRed, { at: [0.72, 1.05, 0.4] }),
    cyl(0.07, 0.07, 0.2, 5, C.glass, { at: [0.72, 1.3, 0.4] }),
    cyl(0.08, 0.08, 0.07, 5, C.leather, { at: [0.72, 1.42, 0.4] }),
  ])

  const offhand = merge([
    box(0.86, 0.95, 0.12, C.wood, { at: [0, 1.0, -0.58] }),
    box(0.92, 0.07, 0.34, C.woodDark, { at: [0, 0.6, -0.62] }),
    box(0.92, 0.07, 0.34, C.woodDark, { at: [0, 1.05, -0.62] }),
    ...bottle(-0.28, 0.82, -0.62, C.glass),
    ...bottle(0.0, 0.82, -0.62, C.clay),
    ...bottle(0.28, 0.82, -0.62, C.potion),
    ...bottle(-0.14, 1.3, -0.62, C.potion, 0.36),
    ...bottle(0.16, 1.3, -0.62, C.glass, 0.36),
  ])

  const spareFlask = merge([
    box(0.24, 0.45, 0.24, C.leather, { at: [-0.6, 0.9, 0.12], rot: [0, 0, 0.35] }),
    ball(0.17, C.skin, { at: [-0.7, 0.78, 0.4] }),
    ball(0.24, C.potion, { at: [-0.7, 1.03, 0.42] }),
    cyl(0.07, 0.07, 0.2, 5, C.glass, { at: [-0.7, 1.28, 0.42] }),
  ])

  const legL = merge([
    box(0.3, 0.4, 0.32, C.leatherDark, { at: [-0.22, 0.2, 0] }),
    box(0.36, 0.14, 0.46, C.leather, { at: [-0.22, 0.07, 0.05] }),
  ])

  const legR = merge([
    box(0.3, 0.4, 0.32, C.leatherDark, { at: [0.22, 0.2, 0] }),
    box(0.36, 0.14, 0.46, C.leather, { at: [0.22, 0.07, 0.05] }),
  ])

  return {
    parts: {
      torso: { solid: torso, team: torsoTeam, pivot: [0, 0.5, 0] },
      head: { solid: head, pivot: [0, 1.3, 0] },
      weapon: { solid: weapon, pivot: [0.55, 1.05, 0.1] },
      offhand: { solid: offhand, pivot: [0, 0.8, -0.58] },
      legL: { solid: legL, pivot: [-0.22, 0.4, 0] },
      legR: { solid: legR, pivot: [0.22, 0.4, 0] },
    },
    knight: { solid: spareFlask, pivot: [0, 0.5, 0], follows: 'torso' },
    shoulder: [0.5, 1.2, 0],
  }
}
