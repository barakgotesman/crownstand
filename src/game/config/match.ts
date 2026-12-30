/** Tunable match values. Starting numbers from the first prototype, to be balanced in milestone 8. */
export const MATCH = {
  /** Fixed simulation step in seconds. */
  dt: 1 / 30,
  warbandCount: 10,
  arenaRadius: 40,
  startCoin: 5,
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

/** Wild creature stats. */
export const CREATURES = {
  imp: { hp: 8, damage: 1.5, cooldown: 1, speed: 3, aggro: 5, reach: 1.4, dropValue: 2 },
  boar: { hp: 80, damage: 6, cooldown: 1.4, speed: 3.5, aggro: 6, reach: 2, dropValue: 10 },
} as const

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
