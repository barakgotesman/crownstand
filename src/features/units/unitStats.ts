import { CLASS_IDS, CLASS_STATS, type ClassId } from '@/game/config/classes'

/** The three bars shown for a unit, each from 0 to 1 against the best of any class. */
export interface StatBars {
  health: number
  damage: number
  reach: number
}

/** Largest value of a stat over all classes, so bars compare classes with each other. */
function best(pick: (id: ClassId) => number): number {
  return Math.max(...CLASS_IDS.map(pick))
}

/**
 * Turns a class's stats into bar lengths for the unit screen. Damage counts the splash an
 * Alchemist's flask adds, since that is how its attack hurts a crowd.
 * @param classId - Class to describe.
 * @returns Health, damage and reach as fractions of the strongest class.
 */
export function unitStatBars(classId: ClassId): StatBars {
  const damage = (id: ClassId): number => CLASS_STATS[id].damage * (CLASS_STATS[id].splash > 0 ? 1.5 : 1)
  return {
    health: CLASS_STATS[classId].hp / best((id) => CLASS_STATS[id].hp),
    damage: damage(classId) / best(damage),
    reach: CLASS_STATS[classId].range / best((id) => CLASS_STATS[id].range),
  }
}
