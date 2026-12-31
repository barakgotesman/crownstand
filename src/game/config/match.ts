/** Tunable match values. Starting numbers from the first prototype, to be balanced in milestone 8. */
export const MATCH = {
  /** Fixed simulation step in seconds. */
  dt: 1 / 30,
  warbandCount: 10,
  arenaRadius: 40,
  startCoin: 5,
  /** A tap picks an enemy warband when one of its units stands this close to the tapped spot. */
  focusPickRadius: 4,
  /** A focus on an enemy warband is let go once that warband is further than this away. */
  focusMaxDistance: 30,
  /** Radius of a walking unit, for bumping into obstacles. */
  bodyRadius: 0.6,
  /** Health an ember pit burns off a unit standing in it, per second. */
  emberDamagePerSecond: 3,
  maxUnits: 8,
  maxRank: 3,

  baseSpeed: 4,
  marchSpeedFactor: 1.6,
  /** March meter drained per second while marching (meter is 0..1). */
  marchDrain: 0.5,
  /** March meter regained per second while not marching. */
  marchRecharge: 0.2,
  /** Meter needed to start a march again after it ran dry, so it cannot be held down all the time. */
  marchResume: 0.25,
  /** How fast units catch up with their formation slot. */
  formationSpeed: 9.5,
  /** How far a standing unit may step away from its slot to reach a foe. */
  lungeLeash: 3.5,
  lungeSpeed: 4,

  coinPickupRadius: 2.2,
  chestReachRadius: 2.8,
  chestBasePrice: 3,
  chestPricePerUnit: 2,
  chestNewUnitChance: 0.55,
  /** How much likelier a chest's new unit is to be a class the warband already has, so three of a kind (Knighting) can happen. 1 means every class is equally likely. */
  ownedClassWeight: 8,
  /** Units of one class that merge into a Knight. */
  knightingCount: 3,

  /** Coin lying on the map at the start; the map generator places it. */
  coinCount: 70,
  /** Value of the coin a fallen unit leaves behind. */
  unitDropValue: 1,
  knightDropValue: 3,
  /** Extra coin for each rank a fallen unit's class had above the first, so a veteran is worth more. */
  rankDropBonus: 1,

  /** Hard stop in seconds; the Tide has already ended the match long before this. */
  maxSeconds: 200,
} as const

/** The Cinder Tide timeline. */
export const TIDE = {
  /** Calm seconds before the circle starts to shrink. */
  calmSeconds: 25,
  /** Time at which the circle reaches its final size. */
  shrinkEndSeconds: 135,
  finalRadius: 5,
  /** Sudden death: the circle collapses to nothing. */
  suddenDeathSeconds: 150,
  collapseSeconds: 20,
  damagePerSecond: 4,
  suddenDeathDamageFactor: 2,
  /** The final center lies within this fraction of the arena radius from the middle. */
  finalCenterMaxFraction: 1 / 3,
} as const

/**
 * Wild creature stats. Coin per kill grows with the danger: a lone wolf or imp is a small purse,
 * a Mire Wight or a Cinder Boar is a real prize, and the great beasts (Frost Troll, Cinder Boar)
 * are the richest.
 */
export const CREATURES = {
  /** Bog Imp: small, common, mischievous. */
  imp: { hp: 8, damage: 1.5, cooldown: 1, speed: 3, aggro: 5, reach: 1.4, dropValue: 2 },
  /** Field Wolf: quick and low, hunts in pairs on the farmland. */
  fieldWolf: { hp: 12, damage: 2, cooldown: 1, speed: 5.2, aggro: 6, reach: 1.5, dropValue: 3 },
  /** Mire Wight: a drowned monk, slow and tough, hits hard. */
  mireWight: { hp: 55, damage: 6, cooldown: 1.8, speed: 1.8, aggro: 5, reach: 1.8, dropValue: 7 },
  /** Rime Wolf: a frost-touched wolf of the pass. */
  rimeWolf: { hp: 16, damage: 2.5, cooldown: 1, speed: 5.5, aggro: 6.5, reach: 1.5, dropValue: 4 },
  /** Frost Troll: the great beast of Wyrmpass, rare. */
  frostTroll: { hp: 110, damage: 8, cooldown: 1.8, speed: 2.6, aggro: 6.5, reach: 2.4, dropValue: 12 },
  /** Cinder Hound: a hound touched by the Tide, quick and scorched. */
  cinderHound: { hp: 14, damage: 2.5, cooldown: 0.9, speed: 5.5, aggro: 6, reach: 1.5, dropValue: 4 },
  /** Cinder Boar: the great beast of the Ashen Keep; it will drop a Relic. */
  boar: { hp: 80, damage: 6, cooldown: 1.4, speed: 3.5, aggro: 6, reach: 2, dropValue: 10 },
} as const

/** Every kind of wild creature. */
export type CreatureKind = keyof typeof CREATURES

/** Creatures with at most this much health are weak enough for any bot warband to hunt. */
export const WEAK_CREATURE_HP = 20

/**
 * Whether a creature is weak enough to hunt for its coin without a strong warband.
 * @param kind - Creature kind.
 */
export function isWeakCreature(kind: CreatureKind): boolean {
  return CREATURES[kind].hp <= WEAK_CREATURE_HP
}

/** Names of the ten warbands. */
export const WARBAND_NAMES = [
  'Ashford Wardens',
  'Hollowmere Hunters',
  'Thornwick Band',
  'Saltmarsh Company',
  'Greywater Lancers',
  'Emberfell Guard',
  'Wolfsbane Reavers',
  'Mossgate Rangers',
  'Candlewick Crew',
  'Ironbrook Pikes',
] as const
