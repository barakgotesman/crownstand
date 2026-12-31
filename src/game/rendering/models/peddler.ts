import { MODEL_COLORS as C } from '@/styles/tokens'
import { ball, box, cone, cyl, merge } from './kit'
import type { UnitModel } from './types'

/**
 * Peddler: a traveling trader who smells coin. Silhouette anchor: low and lumpy, dominated by
 * a huge sack that spills pots, cloth and candlesticks. The Knight of the Purse wears a
 * fat coin purse.
 * @returns The model's parts, ready to be instanced.
 */
export function buildPeddler(): UnitModel {
  const torso = merge([
    ball(0.56, C.wool, { at: [0, 0.72, 0], scale: [1.05, 0.85, 0.9] }),
    ball(0.1, C.gold, { at: [0, 0.6, 0.47] }),
  ])
  const torsoTeam = merge([
    cyl(0.4, 0.44, 0.14, 8, C.linen, { at: [0, 1.06, 0] }),
    box(0.16, 0.5, 0.05, C.linen, { at: [0.22, 0.82, 0.42], rot: [0.1, 0, 0] }),
  ])

  const head = merge([
    ball(0.54, C.skin, { at: [0, 1.4, 0.04] }),
    ball(0.13, C.skinRosy, { at: [0, 1.36, 0.55] }),
    box(0.1, 0.13, 0.04, C.eye, { at: [-0.19, 1.47, 0.5] }),
    box(0.1, 0.13, 0.04, C.eye, { at: [0.19, 1.47, 0.5] }),
    cyl(0.64, 0.64, 0.08, 9, C.felt, { at: [0, 1.7, 0] }),
    cone(0.5, 0.65, 7, C.felt, { at: [0.05, 2.04, 0], rot: [0, 0, -0.2] }),
    box(0.06, 0.65, 0.06, C.feather, { at: [0.34, 2.3, 0], rot: [0, 0, -0.6] }),
  ])

  const weapon = merge([
    box(0.24, 0.42, 0.24, C.wool, { at: [0.55, 0.85, 0.12], rot: [0, 0, -0.35] }),
    ball(0.2, C.skin, { at: [0.64, 0.8, 0.32] }),
    cyl(0.055, 0.065, 1.7, 6, C.wood, { at: [0.64, 0.9, 0.32] }),
    ball(0.13, C.gold, { at: [0.64, 1.78, 0.32] }),
  ])

  const offhand = merge([
    ball(0.95, C.sack, { at: [0, 1.05, -0.7], scale: [1, 1.05, 0.85] }),
    cyl(0.24, 0.35, 0.34, 6, C.sack, { at: [0, 2.0, -0.7] }),
    cyl(0.2, 0.24, 0.32, 7, C.ironDark, { at: [0.18, 2.28, -0.7] }),
    cyl(0.05, 0.06, 0.7, 5, C.gold, { at: [-0.18, 2.3, -0.7] }),
    cyl(0.11, 0.11, 0.06, 6, C.gold, { at: [-0.18, 1.98, -0.7] }),
    ball(0.06, C.wax, { at: [-0.18, 2.68, -0.7] }),
    cyl(0.13, 0.13, 0.62, 6, C.potionRed, { at: [0.0, 2.14, -0.55], rot: [0, 0, 1.2] }),
  ])

  const purse = merge([
    ball(0.28, C.leather, { at: [0.5, 0.42, 0.34], scale: [1, 1.1, 1] }),
    cyl(0.1, 0.16, 0.12, 6, C.leatherDark, { at: [0.5, 0.7, 0.34] }),
    cyl(0.1, 0.1, 0.03, 5, C.gold, { at: [0.6, 0.76, 0.44], rot: [0.5, 0, 0.3] }),
  ])

  const legL = merge([
    box(0.28, 0.35, 0.32, C.leatherDark, { at: [-0.22, 0.175, 0] }),
    box(0.34, 0.14, 0.46, C.leather, { at: [-0.22, 0.07, 0.06] }),
  ])

  const legR = merge([
    box(0.28, 0.35, 0.32, C.leatherDark, { at: [0.22, 0.175, 0] }),
    box(0.34, 0.14, 0.46, C.leather, { at: [0.22, 0.07, 0.06] }),
  ])

  return {
    parts: {
      torso: { solid: torso, team: torsoTeam, pivot: [0, 0.4, 0] },
      head: { solid: head, pivot: [0, 1.15, 0] },
      weapon: { solid: weapon, pivot: [0.6, 1.3, 0.25] },
      offhand: { solid: offhand, pivot: [0, 0.9, -0.5] },
      legL: { solid: legL, pivot: [-0.22, 0.35, 0] },
      legR: { solid: legR, pivot: [0.22, 0.35, 0] },
    },
    knight: { solid: purse, pivot: [0, 0.4, 0], follows: 'torso' },
    shoulder: [0.5, 1.05, 0],
  }
}
