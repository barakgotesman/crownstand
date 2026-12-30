import type { ClassId } from '../../config/classes'
import { buildAlchemist } from './alchemist'
import { buildHerbalist } from './herbalist'
import { buildLongbowman } from './longbowman'
import { buildPeddler } from './peddler'
import { buildShieldman } from './shieldman'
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
  return BUILDERS[classId]()
}
