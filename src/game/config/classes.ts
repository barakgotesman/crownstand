export const CLASS_IDS = ['shieldman', 'longbowman', 'alchemist', 'herbalist', 'peddler'] as const
export type ClassId = (typeof CLASS_IDS)[number]

export interface ClassStats {
  hp: number
  /** Damage per attack (for the Herbalist, the weak staff strike). */
  damage: number
  range: number
  cooldown: number
  /** Splash radius around the target; 0 for single target. */
  splash: number
  /** Health restored per heal; 0 if the class cannot heal. */
  heal: number
  /** Chance of a bonus coin on a hit. */
  bonusCoinChance: number
  /** Foes treat this unit as closer than it is, so it takes hits first. */
  taunt: number
}

/** Base (rank 1) stats per class. */
export const CLASS_STATS: Record<ClassId, ClassStats> = {
  shieldman: { hp: 52, damage: 6, range: 1.8, cooldown: 0.9, splash: 0, heal: 0, bonusCoinChance: 0, taunt: 2 },
  longbowman: { hp: 28, damage: 7, range: 9, cooldown: 1.1, splash: 0, heal: 0, bonusCoinChance: 0, taunt: 0 },
  alchemist: { hp: 26, damage: 8, range: 6.5, cooldown: 1.8, splash: 2.2, heal: 0, bonusCoinChance: 0, taunt: 0 },
  herbalist: { hp: 30, damage: 2, range: 5, cooldown: 1.2, splash: 0, heal: 7, bonusCoinChance: 0, taunt: 0 },
  peddler: { hp: 36, damage: 4, range: 1.6, cooldown: 0.5, splash: 0, heal: 0, bonusCoinChance: 0.2, taunt: 0 },
}

/** Health and damage gained per rank above 1. */
export const RANK_BONUS = 0.3
/** Health and damage multiplier of a Knight. */
export const KNIGHT_MULTIPLIER = 2

/**
 * Effective stats of a unit given its class rank and Knight status.
 * @param classId - The unit's class.
 * @param rank - Rank of the class in its warband (1 to 3).
 * @param knight - Whether the unit is a Knight.
 * @returns Base stats with health, damage and healing scaled.
 */
export function statsFor(classId: ClassId, rank: number, knight: boolean): ClassStats {
  const base = CLASS_STATS[classId]
  const scale = (1 + RANK_BONUS * (rank - 1)) * (knight ? KNIGHT_MULTIPLIER : 1)
  return {
    ...base,
    hp: Math.round(base.hp * scale),
    damage: base.damage * scale,
    heal: base.heal * scale,
  }
}
