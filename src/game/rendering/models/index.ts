import type { ClassId } from '../../config/classes'
import { buildAlchemist } from './alchemist'
import { buildHerbalist } from './herbalist'
import { buildLongbowman } from './longbowman'
import { buildPeddler } from './peddler'
import { buildShieldman } from './shieldman'
import { contactShade } from './kit'
import type { UnitModel } from './types'

const BUILDERS: Record<ClassId, () => UnitModel> = {
  shieldman: buildShieldman,
  longbowman: buildLongbowman,
  alchemist: buildAlchemist,
  herbalist: buildHerbalist,
  peddler: buildPeddler,
}

/**
 * Builds the model of a unit class. Each call makes new geometry, so the caller owns it and
 * must dispose of it when the match ends.
 * @param classId - Class to build.
 * @returns The class as a kit of named parts.
 */
export function buildUnitModel(classId: ClassId): UnitModel {
  const model = BUILDERS[classId]()
  // Contact shading gives every figure depth where it meets the ground and under its hat, shield and sack.
  for (const part of [...Object.values(model.parts), model.knight]) {
    contactShade(part.solid)
    if (part.team) contactShade(part.team)
  }
  return model
}
