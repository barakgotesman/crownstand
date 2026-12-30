/**
 * Version of the map generator. The same seed, biome and version always give the same map, so
 * bump this whenever generation changes in a way that alters its output.
 */
export const MAP_GENERATOR_VERSION = 1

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
  chestsPerCluster: 3,
  chestClusterRadius: 2.5,
  impsPerDen: 3,
  denRadius: 2,

  /** Walkable corridors from each spawn toward the middle, kept free of obstacles. */
  pathHalfWidth: 3,
  pathStopShort: 7,

  /** Obstacle clusters filled with Poisson-disk samples. */
  clusterCount: 9,
  clusterRadius: 8,
  clusterSpacing: 13,
  obstaclesPerCluster: 8,
  obstacleSpacing: 3,
  /** Clearance kept around spawns, points of interest and the landmark. */
  spawnClearance: 7,
  poiClearance: 5,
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
  /** Largest difference between the nearest-chest distances of any two spawns. */
  fairnessMaxChestGap: 16,
  /** Tries before generation gives up and reports the last failure. */
  maxAttempts: 12,
} as const
