import type { BufferGeometry } from 'three'
import type { CreatureKind } from '../../config/match'
import type { CreaturePart } from '../creaturePoses'
import { MODEL_COLORS as C } from '@/styles/tokens'
import { ball, box, cone, contactShade, cyl, gem, merge, type Vec3 } from './kit'

/** One animated piece of a creature: its geometry and the point it swings from. */
export interface CreatureModelPart {
  geometry: BufferGeometry
  pivot: Vec3
}

/** A creature as named parts. Model space has the feet at y = 0 and the face toward +z. */
export interface CreatureModel {
  parts: Partial<Record<CreaturePart, CreatureModelPart>>
  /** The point the whole creature squashes and leans about. */
  bodyPivot: Vec3
}

/** How a kind sits in the world, apart from its shape. */
export interface CreatureLook {
  /** Scale of the whole model. */
  size: number
  /** Height of its health bar above the ground, and the bar's width. */
  barLift: number
  barWidth: number
}

/** Look of each kind. The great beasts are big and carry their bars high. */
export const CREATURE_LOOK: Record<CreatureKind, CreatureLook> = {
  imp: { size: 1, barLift: 1.7, barWidth: 0.9 },
  fieldWolf: { size: 1, barLift: 1.9, barWidth: 1.1 },
  rimeWolf: { size: 1.15, barLift: 2.2, barWidth: 1.2 },
  cinderHound: { size: 1, barLift: 2.2, barWidth: 1.1 },
  boar: { size: 1, barLift: 2.6, barWidth: 1.6 },
  mireWight: { size: 1, barLift: 3.1, barWidth: 1.3 },
  frostTroll: { size: 1.15, barLift: 3.9, barWidth: 2.2 },
}

const FRONT_HIPS: Vec3 = [0, 0.62, 0.5]
const REAR_HIPS: Vec3 = [0, 0.62, -0.5]

/** Four legs of a wolf or hound at the given z, as two paws side by side. */
function wolfLegs(z: number, color: string, paw: string): BufferGeometry[] {
  return [-0.24, 0.24].flatMap((x) => [cyl(0.1, 0.13, 0.62, 5, color, { at: [x, 0.31, z] }), box(0.2, 0.1, 0.3, paw, { at: [x, 0.05, z + 0.05] })])
}

interface WolfLook {
  fur: string
  furDark: string
  belly: string
  eye: string
  /** What runs along the spine: plain dark fur, frost spikes or flames. */
  ridge: 'fur' | 'frost' | 'flame'
  /** Leaner body for a hound. */
  lean: boolean
}

/** A wolf-shaped creature built from a look, so the three wolves share a silhouette but differ in detail. */
function wolf(look: WolfLook): CreatureModel {
  const width = look.lean ? 0.72 : 0.85
  const spine = [0.35, 0, -0.35].map((z, i) => {
    const at: [number, number, number] = [0, 1.28 - i * 0.04, z]
    if (look.ridge === 'frost') return cone(0.11, 0.45, 4, C.ice, { at })
    if (look.ridge === 'flame') return cone(0.12, 0.5, 4, i === 1 ? C.glow : C.ember, { at })
    return cone(0.1, 0.3, 4, look.furDark, { at })
  })
  const body = merge([
    ball(0.5, look.fur, { at: [0, 0.85, 0], scale: [width, 0.75, 1.5] }),
    ball(0.4, look.fur, { at: [0, 0.85, 0.6], scale: [1, 0.95, 0.8] }),
    ball(0.35, look.belly, { at: [0, 0.62, 0], scale: [0.8, 0.5, 1.3] }),
    ...spine,
    ...(look.ridge === 'flame' ? [gem(0.1, C.ember, { at: [0.36, 0.95, 0.1] }), gem(0.08, C.ember, { at: [-0.34, 0.8, -0.3] })] : []),
  ])
  const head = merge([
    ball(0.34, look.fur, { at: [0, 1.05, 1.0], scale: [0.9, 0.85, 1] }),
    box(0.24, 0.2, 0.42, look.furDark, { at: [0, 0.97, 1.32] }),
    box(0.1, 0.08, 0.08, C.eye, { at: [0, 1.04, 1.55] }),
    cone(0.1, 0.3, 4, look.fur, { at: [-0.17, 1.36, 0.92] }),
    cone(0.1, 0.3, 4, look.fur, { at: [0.17, 1.36, 0.92] }),
    ball(0.05, look.eye, { at: [-0.14, 1.1, 1.22] }),
    ball(0.05, look.eye, { at: [0.14, 1.1, 1.22] }),
  ])
  const tail = merge([cone(0.13, 0.75, 5, look.ridge === 'flame' ? C.ember : look.fur, { at: [0, 0.95, -1.2], rot: [-2, 0, 0] })])
  return {
    bodyPivot: [0, 0.5, 0],
    parts: {
      body: { geometry: body, pivot: [0, 0.5, 0] },
      head: { geometry: head, pivot: [0, 0.95, 0.75] },
      tail: { geometry: tail, pivot: [0, 0.95, -0.85] },
      legsF: { geometry: merge(wolfLegs(0.5, look.fur, look.furDark)), pivot: FRONT_HIPS },
      legsR: { geometry: merge(wolfLegs(-0.5, look.fur, look.furDark)), pivot: REAR_HIPS },
    },
  }
}

/** Bog Imp: a squat blob with big ears and glowing eyes. It hops, so it has no legs to swing. */
function imp(): CreatureModel {
  const body = merge([
    ball(0.5, C.imp, { at: [0, 0.55, 0], scale: [1, 0.9, 1] }),
    ball(0.1, C.glow, { at: [-0.18, 0.72, 0.42] }),
    ball(0.1, C.glow, { at: [0.18, 0.72, 0.42] }),
    box(0.3, 0.07, 0.05, C.eye, { at: [0, 0.48, 0.48] }),
    box(0.2, 0.12, 0.28, C.impDark, { at: [-0.2, 0.06, 0.12] }),
    box(0.2, 0.12, 0.28, C.impDark, { at: [0.2, 0.06, 0.12] }),
  ])
  const ears = merge([
    cone(0.16, 0.5, 4, C.impDark, { at: [-0.46, 0.9, 0], rot: [0, 0, 0.9] }),
    cone(0.16, 0.5, 4, C.impDark, { at: [0.46, 0.9, 0], rot: [0, 0, -0.9] }),
  ])
  return { bodyPivot: [0, 0.3, 0], parts: { body: { geometry: body, pivot: [0, 0.3, 0] }, ears: { geometry: ears, pivot: [0, 0.85, 0] } } }
}

/** Cinder Boar: a long wedge on four legs with a spiked mane, tusks and ember eyes. A great beast. */
function boar(): CreatureModel {
  const mane = Array.from({ length: 5 }, (_, i) => cone(0.16, 0.45, 4, C.boarMane, { at: [0, 1.62, 0.5 - i * 0.42] }))
  const legs = (z: number): BufferGeometry[] => [-0.4, 0.4].map((x) => cyl(0.14, 0.18, 0.6, 5, C.boarMane, { at: [x, 0.3, z] }))
  const body = merge([ball(0.9, C.boar, { at: [0, 1.0, 0], scale: [1, 0.85, 1.45] }, 7, 5), ...mane, gem(0.14, C.ember, { at: [0, 1.74, -0.4] })])
  const head = merge([
    ball(0.6, C.boar, { at: [0, 1.0, 1.35], scale: [1, 0.9, 1.1] }, 7, 5),
    box(0.46, 0.34, 0.5, C.boarMane, { at: [0, 0.88, 1.85] }),
    cone(0.1, 0.55, 4, C.tusk, { at: [-0.3, 0.85, 1.85], rot: [-0.5, 0, 0.15] }),
    cone(0.1, 0.55, 4, C.tusk, { at: [0.3, 0.85, 1.85], rot: [-0.5, 0, -0.15] }),
    ball(0.08, C.ember, { at: [-0.25, 1.2, 1.78] }),
    ball(0.08, C.ember, { at: [0.25, 1.2, 1.78] }),
    cone(0.14, 0.3, 4, C.boarMane, { at: [-0.4, 1.5, 1.2] }),
    cone(0.14, 0.3, 4, C.boarMane, { at: [0.4, 1.5, 1.2] }),
  ])
  const tail = merge([cone(0.1, 0.5, 4, C.ember, { at: [0, 1.0, -1.45], rot: [-1.1, 0, 0] })])
  return {
    bodyPivot: [0, 0.5, 0],
    parts: {
      body: { geometry: body, pivot: [0, 0.5, 0] },
      head: { geometry: head, pivot: [0, 1.0, 0.85] },
      tail: { geometry: tail, pivot: [0, 1.0, -1.1] },
      legsF: { geometry: merge(legs(0.7)), pivot: [0, 0.6, 0.7] },
      legsR: { geometry: merge(legs(-0.7)), pivot: [0, 0.6, -0.7] },
    },
  }
}

/** Mire Wight: a drowned monk in a sodden robe, hunched, with long arms and pale lantern eyes. */
function mireWight(): CreatureModel {
  const body = merge([
    cyl(0.38, 0.85, 1.6, 7, C.wight, { at: [0, 0.8, 0] }),
    ball(0.55, C.wight, { at: [0, 1.5, 0.1], scale: [1.1, 0.8, 0.9] }),
    box(0.8, 0.1, 0.5, C.leatherDark, { at: [0, 0.95, 0.15] }),
    ball(0.2, C.moss, { at: [0.45, 1.5, -0.2], scale: [1, 0.5, 1] }),
    ball(0.18, C.moss, { at: [-0.4, 0.5, 0.5], scale: [1, 0.5, 1] }),
    box(0.1, 0.35, 0.1, C.wightHood, { at: [0.3, 0.2, 0.7] }),
    box(0.1, 0.4, 0.1, C.wightHood, { at: [-0.2, 0.18, 0.75] }),
  ])
  const head = merge([
    ball(0.4, C.wightHood, { at: [0, 1.85, 0.3], scale: [1, 1.05, 1] }),
    box(0.3, 0.3, 0.12, C.eye, { at: [0, 1.82, 0.62] }),
    ball(0.07, C.wightGlow, { at: [-0.1, 1.84, 0.66] }),
    ball(0.07, C.wightGlow, { at: [0.1, 1.84, 0.66] }),
    cone(0.3, 0.45, 5, C.wightHood, { at: [0, 2.22, 0.15], rot: [-0.3, 0, 0] }),
  ])
  const arm = (x: number): CreatureModelPart => ({
    pivot: [x, 1.55, 0.15],
    geometry: merge([
      cyl(0.1, 0.13, 1.1, 5, C.wight, { at: [x, 1.0, 0.4], rot: [-0.7, 0, 0] }),
      gem(0.17, C.wightSkin, { at: [x, 0.62, 0.8] }),
    ]),
  })
  return { bodyPivot: [0, 0.4, 0], parts: { body: { geometry: body, pivot: [0, 0.4, 0] }, head: { geometry: head, pivot: [0, 1.6, 0.2] }, armL: arm(0.55), armR: arm(-0.55) } }
}

/** Frost Troll: the great beast of Wyrmpass, a hunched giant with a crust of ice on its shoulders. */
function frostTroll(): CreatureModel {
  const crust = [-0.6, -0.2, 0.2, 0.6].map((x, i) => cone(0.18, 0.7 - Math.abs(x) * 0.3, 4, i % 2 ? C.ice : C.iceDeep, { at: [x, 2.65, -0.1] }))
  const body = merge([
    ball(0.95, C.troll, { at: [0, 1.75, 0], scale: [1.1, 1, 0.95] }, 7, 5),
    ball(0.7, C.trollDark, { at: [0, 1.4, 0.35], scale: [1, 0.9, 0.7] }),
    box(1.2, 0.55, 0.8, C.leatherDark, { at: [0, 0.95, 0] }),
    ...crust,
  ])
  const head = merge([
    ball(0.5, C.troll, { at: [0, 2.45, 0.55], scale: [1, 0.9, 1] }, 7, 5),
    box(0.6, 0.14, 0.2, C.trollDark, { at: [0, 2.6, 0.9] }),
    cone(0.08, 0.35, 4, C.tusk, { at: [-0.22, 2.22, 0.95], rot: [0.4, 0, 0] }),
    cone(0.08, 0.35, 4, C.tusk, { at: [0.22, 2.22, 0.95], rot: [0.4, 0, 0] }),
    ball(0.07, C.ice, { at: [-0.18, 2.52, 0.95] }),
    ball(0.07, C.ice, { at: [0.18, 2.52, 0.95] }),
  ])
  const arm = (x: number): CreatureModelPart => ({
    pivot: [x, 2.2, 0.1],
    geometry: merge([
      cyl(0.22, 0.28, 1.7, 6, C.troll, { at: [x, 1.4, 0.35], rot: [-0.5, 0, 0] }),
      ball(0.38, C.trollDark, { at: [x, 0.65, 0.8] }),
    ]),
  })
  const leg = (x: number): CreatureModelPart => ({
    pivot: [x, 0.95, 0],
    geometry: merge([cyl(0.26, 0.3, 0.95, 6, C.trollDark, { at: [x, 0.48, 0] }), box(0.55, 0.14, 0.7, C.troll, { at: [x, 0.07, 0.1] })]),
  })
  return {
    bodyPivot: [0, 0.6, 0],
    parts: { body: { geometry: body, pivot: [0, 0.6, 0] }, head: { geometry: head, pivot: [0, 2.3, 0.4] }, armL: arm(1.05), armR: arm(-1.05), legL: leg(0.45), legR: leg(-0.45) },
  }
}

const BUILDERS: Record<CreatureKind, () => CreatureModel> = {
  imp,
  fieldWolf: () => wolf({ fur: C.wolf, furDark: C.wolfDark, belly: C.wolfBelly, eye: C.glow, ridge: 'fur', lean: false }),
  rimeWolf: () => wolf({ fur: C.rime, furDark: C.rimeDark, belly: C.snow, eye: C.ice, ridge: 'frost', lean: false }),
  cinderHound: () => wolf({ fur: C.char, furDark: C.ash, belly: C.ash, eye: C.ember, ridge: 'flame', lean: true }),
  boar,
  mireWight,
  frostTroll,
}

/**
 * Builds the model of a wild creature. Each call makes new geometry, so the caller owns it and
 * must dispose of it when the match ends.
 * @param kind - Creature kind.
 * @returns The creature as a kit of named parts.
 */
export function buildCreatureModel(kind: CreatureKind): CreatureModel {
  const model = BUILDERS[kind]()
  for (const part of Object.values(model.parts)) if (part) contactShade(part.geometry)
  return model
}
