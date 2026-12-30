import type { BufferGeometry } from 'three'
import type { Vec3 } from './kit'

/**
 * Named parts of a unit model. The animation code moves them independently: the legs step
 * alternately and the arms swing against them. The left leg is the one at negative x.
 */
export const PART_NAMES = ['torso', 'head', 'weapon', 'offhand', 'legL', 'legR', 'knight'] as const
export type PartName = (typeof PART_NAMES)[number]

/** One animated piece of a model. */
export interface ModelPart {
  /** Fixed gear: leather, iron, skin. Drawn untinted. */
  solid: BufferGeometry
  /** Cloth that takes the warband color: tabards, capes, sashes, shield faces. */
  team?: BufferGeometry
  /** Point the part rotates around, in model space. */
  pivot: Vec3
}

/** A unit class as a kit of named parts. Model space has the feet at y = 0 and the face toward +z. */
export interface UnitModel {
  parts: Record<Exclude<PartName, 'knight'>, ModelPart>
  /**
   * Extra gear that only a Knight wears. It moves with the part named in `follows`.
   * Its signature piece is what makes the Knight different from a plain unit.
   */
  knight: ModelPart & { follows: Exclude<PartName, 'knight'> }
  /** Where the rank 3 shoulder plate sits. */
  shoulder: Vec3
}
