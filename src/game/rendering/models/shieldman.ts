import { MODEL_COLORS as C } from '@/styles/tokens'
import { ball, box, cyl, gem, merge } from './kit'
import type { UnitModel } from './types'

/**
 * Shieldman: a castle guard with no castle left. Silhouette anchor: a wide square of kite
 * shield and kettle helm. The Knight of the Gate adds a tower shield.
 * @returns The model's parts, ready to be instanced.
 */
export function buildShieldman(): UnitModel {
  const torso = merge([
    box(0.95, 0.75, 0.62, C.iron, { at: [0, 0.82, 0] }),
    box(1.0, 0.12, 0.66, C.leatherDark, { at: [0, 0.52, 0] }),
    box(0.16, 0.14, 0.05, C.gold, { at: [0, 0.52, 0.34] }),
  ])
  const torsoTeam = merge([
    box(0.62, 0.62, 0.05, C.linen, { at: [0, 0.8, 0.34] }),
    box(0.9, 0.8, 0.05, C.linen, { at: [0, 0.82, -0.34], rot: [0.08, 0, 0] }),
  ])

  const head = merge([
    ball(0.42, C.skin, { at: [0, 1.5, 0.03] }),
    box(0.08, 0.1, 0.04, C.eye, { at: [-0.15, 1.5, 0.4] }),
    box(0.08, 0.1, 0.04, C.eye, { at: [0.15, 1.5, 0.4] }),
    ball(0.46, C.iron, { at: [0, 1.64, 0], scale: [1, 0.75, 1] }),
    cyl(0.64, 0.64, 0.07, 10, C.iron, { at: [0, 1.58, 0] }),
    gem(0.08, C.gold, { at: [0, 1.96, 0] }),
  ])

  const weapon = merge([
    box(0.28, 0.5, 0.28, C.iron, { at: [0.62, 0.88, 0.05] }),
    ball(0.17, C.skin, { at: [0.66, 0.6, 0.3] }),
    cyl(0.06, 0.06, 0.85, 6, C.woodDark, { at: [0.66, 0.95, 0.3] }),
    gem(0.21, C.ironDark, { at: [0.66, 1.45, 0.3] }),
  ])

  const offhand = merge([
    box(0.9, 0.85, 0.14, C.wood, { at: [-0.72, 1.0, 0.32] }),
    box(0.64, 0.64, 0.14, C.wood, { at: [-0.72, 0.58, 0.32], rot: [0, 0, Math.PI / 4] }),
    ball(0.15, C.gold, { at: [-0.72, 1.0, 0.42], scale: [1, 1, 0.6] }),
  ])
  const offhandTeam = merge([box(0.66, 0.5, 0.03, C.linen, { at: [-0.72, 1.0, 0.4] })])

  const towerShield = merge([
    box(0.95, 1.5, 0.14, C.woodDark, { at: [-0.8, 1.0, 0.56] }),
    box(1.0, 0.1, 0.18, C.ironDark, { at: [-0.8, 1.52, 0.56] }),
    box(1.0, 0.1, 0.18, C.ironDark, { at: [-0.8, 0.5, 0.56] }),
    ball(0.17, C.gold, { at: [-0.8, 1.0, 0.68], scale: [1, 1, 0.6] }),
  ])

  const legL = merge([
    box(0.3, 0.45, 0.34, C.leatherDark, { at: [-0.22, 0.225, 0] }),
    box(0.36, 0.16, 0.46, C.ironDark, { at: [-0.22, 0.08, 0.05] }),
  ])

  const legR = merge([
    box(0.3, 0.45, 0.34, C.leatherDark, { at: [0.22, 0.225, 0] }),
    box(0.36, 0.16, 0.46, C.ironDark, { at: [0.22, 0.08, 0.05] }),
  ])

  return {
    parts: {
      torso: { solid: torso, team: torsoTeam, pivot: [0, 0.5, 0] },
      head: { solid: head, pivot: [0, 1.3, 0] },
      weapon: { solid: weapon, pivot: [0.6, 1.05, 0.1] },
      offhand: { solid: offhand, team: offhandTeam, pivot: [-0.72, 0.9, 0.2] },
      legL: { solid: legL, pivot: [-0.22, 0.45, 0] },
      legR: { solid: legR, pivot: [0.22, 0.45, 0] },
    },
    knight: { solid: towerShield, pivot: [-0.72, 0.9, 0.2], follows: 'offhand' },
    shoulder: [0.55, 1.18, 0],
  }
}
