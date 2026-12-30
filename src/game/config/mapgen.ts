/**
 * Version of the map generator. The same seed, biome and version always give the same map, so
 * bump this whenever generation changes in a way that alters its output.
 */
export const MAP_GENERATOR_VERSION = 2

/** Tunable values for map generation. */
export const MAP = {
  /** The landmark sits within this distance of the exact middle. */
  landmarkWander: 4,
  /** Spawn ring radius as a fraction of the arena radius, and how far a spawn may drift. */
  spawnRingFactor: 0.8,
  spawnRingJitter: 1,
  spawnAngleJitter: 0.1,

  /** Points of interest: how many, how far out, and how far apart. */
  poiMin: 5,
  poiMax: 7,
  poiInner: 0.25,
  poiOuter: 0.65,
  poiSpacing: 11,
  /** Chest clusters sit in a narrower band than dens, so supplies are about as far from every spawn. */
  chestInner: 0.32,
  chestOuter: 0.48,
  /** How far a chest cluster may stray from its evenly spaced direction, in radians. */
  chestSectorJitter: 0.3,
  chestsPerCluster: 5,
  chestClusterRadius: 2.5,
  impsPerDen: 3,
  denRadius: 2,

  /** Walkable corridors from each spawn toward the middle, kept free of obstacles. */
  pathHalfWidth: 3,
  /** How far from the landmark's edge a corridor stops. */
  pathStopShort: 4,

  /** Water: how far apart the points of a river or moat are, and how wide the water runs. */
  waterStep: 2.4,
  waterMinWidth: 3.5,
  waterMaxWidth: 4.5,
  /** A river's distance from the middle, so it passes the landmark but not through it. */
  riverOffsetMin: 8,
  riverOffsetMax: 15,
  riverMeander: 2.8,
  /** A moat's radius around the landmark. */
  moatMin: 11,
  moatMax: 13,
  moatWobble: 1,
  /** Water keeps this far from a spawn's and a landmark's edge, and from a chest cluster's centre. */
  waterSpawnClearance: 5,
  waterLandmarkClearance: 3,
  waterPoiClearance: 5,
  /** The free band a bridge opens in the water, and how wide its deck is. */
  bridgeWidth: 3.6,
  bridgeGap: 2,
  /** Closest two crossings of one water may be, so they are separate chokepoints. */
  bridgeSpacing: 12,
  /** Walls: piece spacing, how long a wall runs and how many pieces a pass leaves out. */
  wallPieceSpacing: 2.2,
  wallLength: 26,
  wallPassPieces: 2,
  wallClearance: 4,
  /** Spacing of the circles that stand in for water when walking is tested. */
  beadSpacing: 1,

  /** Obstacle clusters filled with Poisson-disk samples. */
  clusterCount: 9,
  clusterRadius: 8,
  clusterSpacing: 13,
  obstaclesPerCluster: 8,
  obstacleSpacing: 3,
  /** Clearance kept around spawns, points of interest and the landmark. */
  spawnClearance: 7,
  poiClearance: 6.5,
  landmarkClearance: 2,

  patchCount: 5,
  patchMinRadius: 4,
  patchMaxRadius: 7,
  patchSpawnClearance: 9,

  /** Coins: a fair share near every spawn, the rest scattered across the arena. */
  coinSpawnShare: 0.6,
  coinSpawnRadius: 8,
  coinObstacleClearance: 0.8,
  decorationCount: 140,

  /** Validation. */
  gridCell: 1.5,
  /** Radius of a walking warband when testing that routes are open. */
  walkerRadius: 0.7,
  fairnessCoinRadius: 14,
  fairnessMinCoins: 4,
  /** Largest difference between the walking distances from any two spawns to their nearest chest. */
  fairnessMaxChestGap: 24,
  /** Tries before generation gives up and reports the last failure. */
  maxAttempts: 12,
} as const
