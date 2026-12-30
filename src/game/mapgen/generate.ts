import { BIOME_IDS, BIOMES, type BiomeDef, type BiomeId, type ObstacleDef } from '../config/biomes'
import { MAP, MAP_GENERATOR_VERSION } from '../config/mapgen'
import { MATCH } from '../config/match'
import { createRng, type Rng } from '../engine/rng'
import type { Vec2 } from '../engine/types'
import { deriveSeed, distance, distanceToSegment, pointInDisc, polar } from './geometry'
import type { GameMap, MapDecoration, MapLandmark, MapObstacle, MapPatch, MapPath, MapPoi, PoiKind } from './types'

/** Order points of interest are filled in: four chest clusters for fair supplies, then the great beast and dens. */
const POI_ORDER: readonly PoiKind[] = ['chests', 'chests', 'chests', 'chests', 'boarDen', 'impDen', 'impDen']

/** Tries for each random placement before it is skipped. */
const PLACEMENT_TRIES = 60

/** Places the ten spawns evenly around an outer ring, each nudged a little off its mark. */
function placeSpawns(rng: Rng, radius: number): Vec2[] {
  return Array.from({ length: MATCH.warbandCount }, (_, i) => {
    const angle = (i / MATCH.warbandCount) * Math.PI * 2 + rng.range(-MAP.spawnAngleJitter, MAP.spawnAngleJitter)
    return polar(angle, radius * MAP.spawnRingFactor + rng.range(-MAP.spawnRingJitter, MAP.spawnRingJitter))
  })
}

/**
 * Places 5 to 7 points of interest between the landmark and the spawns, well apart from each
 * other. Chest clusters take evenly spaced directions around the ring so every spawn has
 * supplies at a similar distance; dens go wherever there is room.
 */
function placePois(rng: Rng, radius: number, landmark: MapLandmark, spawns: Vec2[]): MapPoi[] {
  const wanted = MAP.poiMin + rng.int(MAP.poiMax - MAP.poiMin + 1)
  const kinds = POI_ORDER.slice(0, wanted)
  const chestClusters = kinds.filter((k) => k === 'chests').length
  const firstChestAngle = rng.range(0, Math.PI * 2)
  let chestIndex = 0

  const pois: MapPoi[] = []
  for (const kind of kinds) {
    const sector = kind === 'chests' ? firstChestAngle + (chestIndex++ / chestClusters) * Math.PI * 2 : null
    for (let attempt = 0; attempt < PLACEMENT_TRIES; attempt++) {
      const angle = sector === null ? rng.range(0, Math.PI * 2) : sector + rng.range(-MAP.chestSectorJitter, MAP.chestSectorJitter)
      const [inner, outer] = sector === null ? [MAP.poiInner, MAP.poiOuter] : [MAP.chestInner, MAP.chestOuter]
      const pos = polar(angle, radius * rng.range(inner, outer))
      const clear =
        distance(pos, landmark.pos) >= landmark.radius + 6 &&
        spawns.every((s) => distance(pos, s) >= MAP.spawnClearance) &&
        pois.every((p) => distance(pos, p.pos) >= MAP.poiSpacing)
      if (!clear) continue
      pois.push({ kind, pos })
      break
    }
  }
  return pois
}

/** Walkable corridors from each spawn to a point just short of the landmark. */
function carvePaths(spawns: Vec2[], landmark: MapLandmark): MapPath[] {
  return spawns.map((from) => {
    const d = distance(from, landmark.pos) || 1
    const stop = landmark.radius + MAP.pathStopShort
    return {
      from,
      to: { x: landmark.pos.x + ((from.x - landmark.pos.x) / d) * stop, z: landmark.pos.z + ((from.z - landmark.pos.z) / d) * stop },
    }
  })
}

/** Picks an obstacle kind, favoring the ones the biome uses most. */
function pickObstacle(rng: Rng, defs: readonly ObstacleDef[]): ObstacleDef {
  let roll = rng.next() * defs.reduce((sum, d) => sum + d.weight, 0)
  for (const def of defs) {
    roll -= def.weight
    if (roll < 0) return def
  }
  const last = defs[defs.length - 1]
  if (!last) throw new Error('biome has no obstacles')
  return last
}

/**
 * Fills a few clusters with obstacles by dart throwing: random points are kept when they are
 * far enough from everything already placed, which gives the even, natural spacing of
 * Poisson-disk sampling. Spawns, points of interest, the landmark and the paths stay clear.
 */
function placeObstacles(
  rng: Rng,
  biome: BiomeDef,
  radius: number,
  landmark: MapLandmark,
  spawns: Vec2[],
  pois: MapPoi[],
  paths: MapPath[],
): MapObstacle[] {
  const centers: Vec2[] = []
  for (let attempt = 0; attempt < PLACEMENT_TRIES * MAP.clusterCount && centers.length < MAP.clusterCount; attempt++) {
    const pos = pointInDisc(rng, radius * 0.85)
    if (centers.every((c) => distance(pos, c) >= MAP.clusterSpacing)) centers.push(pos)
  }

  const obstacles: MapObstacle[] = []
  for (const center of centers) {
    let placed = 0
    for (let attempt = 0; attempt < PLACEMENT_TRIES * MAP.obstaclesPerCluster && placed < MAP.obstaclesPerCluster; attempt++) {
      const def = pickObstacle(rng, biome.obstacles)
      const pos = pointInDisc(rng, MAP.clusterRadius, center)
      const free =
        Math.hypot(pos.x, pos.z) + def.radius <= radius - 1 &&
        distance(pos, landmark.pos) >= landmark.radius + def.radius + MAP.landmarkClearance &&
        spawns.every((s) => distance(pos, s) >= MAP.spawnClearance) &&
        pois.every((p) => distance(pos, p.pos) >= MAP.poiClearance) &&
        paths.every((p) => distanceToSegment(pos, p.from, p.to) >= MAP.pathHalfWidth + def.radius) &&
        obstacles.every((o) => distance(pos, o.pos) >= Math.max(MAP.obstacleSpacing, o.radius + def.radius + 0.5))
      if (!free) continue
      obstacles.push({ kind: def.kind, pos, radius: def.radius, rotation: rng.range(0, Math.PI * 2) })
      placed++
    }
  }
  return obstacles
}

/** Lays down the biome's special ground, keeping it off the spawns so nobody starts in a hazard. */
function placePatches(rng: Rng, biome: BiomeDef, radius: number, spawns: Vec2[]): MapPatch[] {
  const patches: MapPatch[] = []
  for (let i = 0; i < MAP.patchCount; i++) {
    const patchRadius = rng.range(MAP.patchMinRadius, MAP.patchMaxRadius)
    for (let attempt = 0; attempt < PLACEMENT_TRIES; attempt++) {
      const pos = pointInDisc(rng, radius * 0.9 - patchRadius)
      if (spawns.some((s) => distance(pos, s) < MAP.patchSpawnClearance + patchRadius)) continue
      patches.push({ kind: biome.patch, pos, radius: patchRadius })
      break
    }
  }
  return patches
}

/** Turns points of interest into the chests, imps and boars that stand in them. */
function populatePois(pois: MapPoi[]): { chests: Vec2[]; imps: Vec2[]; boars: Vec2[] } {
  const chests: Vec2[] = []
  const imps: Vec2[] = []
  const boars: Vec2[] = []
  for (const poi of pois) {
    if (poi.kind === 'boarDen') boars.push(poi.pos)
    else if (poi.kind === 'chests') {
      chests.push(poi.pos)
      for (let i = 1; i < MAP.chestsPerCluster; i++) {
        const angle = (i / (MAP.chestsPerCluster - 1)) * Math.PI * 2
        chests.push({ x: poi.pos.x + Math.cos(angle) * MAP.chestClusterRadius, z: poi.pos.z + Math.sin(angle) * MAP.chestClusterRadius })
      }
    } else {
      for (let i = 0; i < MAP.impsPerDen; i++) {
        const angle = (i / MAP.impsPerDen) * Math.PI * 2
        imps.push({ x: poi.pos.x + Math.cos(angle) * MAP.denRadius, z: poi.pos.z + Math.sin(angle) * MAP.denRadius })
      }
    }
  }
  return { chests, imps, boars }
}

/** True when a point is clear of every obstacle and the landmark by at least `gap`. */
function isOpen(pos: Vec2, radius: number, obstacles: MapObstacle[], landmark: MapLandmark, gap: number): boolean {
  return (
    Math.hypot(pos.x, pos.z) <= radius - 1 &&
    distance(pos, landmark.pos) >= landmark.radius + gap &&
    obstacles.every((o) => distance(pos, o.pos) >= o.radius + gap)
  )
}

/** Scatters coin: an equal share near every spawn so none starts poor, and the rest across the arena. */
function scatterCoins(rng: Rng, radius: number, spawns: Vec2[], obstacles: MapObstacle[], landmark: MapLandmark): Vec2[] {
  const coins: Vec2[] = []
  const perSpawn = Math.floor((MATCH.coinCount * MAP.coinSpawnShare) / spawns.length)
  const place = (around: Vec2, reach: number): void => {
    for (let attempt = 0; attempt < PLACEMENT_TRIES; attempt++) {
      const pos = pointInDisc(rng, reach, around)
      if (!isOpen(pos, radius, obstacles, landmark, MAP.coinObstacleClearance)) continue
      coins.push(pos)
      return
    }
  }
  for (const spawn of spawns) for (let i = 0; i < perSpawn; i++) place(spawn, MAP.coinSpawnRadius)
  const scattered = MATCH.coinCount - coins.length
  for (let i = 0; i < scattered; i++) place({ x: 0, z: 0 }, radius * 0.85)
  return coins
}

/** Scatters scenery that has no effect on play. */
function scatterDecorations(rng: Rng, radius: number, obstacles: MapObstacle[], landmark: MapLandmark): MapDecoration[] {
  const decorations: MapDecoration[] = []
  for (let i = 0; i < MAP.decorationCount; i++) {
    const pos = pointInDisc(rng, radius - 1)
    if (!isOpen(pos, radius, obstacles, landmark, 0.5)) continue
    decorations.push({ pos, rotation: rng.range(0, Math.PI * 2), scale: rng.range(0.7, 1.3) })
  }
  return decorations
}

/** Picks a biome from a seed, for "Surprise me". */
export function pickBiome(seed: number): BiomeId {
  return BIOME_IDS[Math.abs(Math.trunc(seed)) % BIOME_IDS.length] ?? 'kingsmead'
}

/**
 * Makes one candidate map. It follows the steps of the design: a round arena with the landmark
 * near the middle, ten spawns on an outer ring, points of interest, paths, obstacle clusters,
 * special ground and scattered coin. It is not yet validated; `generateMap` does that.
 * Only the seeded generator is used, so the same inputs always give the same map.
 * @param seed - Match seed.
 * @param biome - Biome to build.
 * @param attempt - Retry number; each one is a different map derived from the seed.
 * @returns A candidate map.
 */
export function generateCandidate(seed: number, biome: BiomeId, attempt: number): GameMap {
  const def = BIOMES[biome]
  const radius = MATCH.arenaRadius
  const rng = createRng(deriveSeed(seed, BIOME_IDS.indexOf(biome), attempt, MAP_GENERATOR_VERSION))

  const landmark: MapLandmark = { kind: def.landmark, pos: pointInDisc(rng, MAP.landmarkWander), radius: def.landmarkRadius }
  const spawns = placeSpawns(rng, radius)
  const pois = placePois(rng, radius, landmark, spawns)
  const paths = carvePaths(spawns, landmark)
  const obstacles = placeObstacles(rng, def, radius, landmark, spawns, pois, paths)
  const patches = placePatches(rng, def, radius, spawns)
  const { chests, imps, boars } = populatePois(pois)
  const coins = scatterCoins(rng, radius, spawns, obstacles, landmark)
  const decorations = scatterDecorations(rng, radius, obstacles, landmark)

  return {
    seed,
    biome,
    version: MAP_GENERATOR_VERSION,
    attempt,
    arenaRadius: radius,
    landmark,
    spawns,
    pois,
    paths,
    obstacles,
    patches,
    chests,
    imps,
    boars,
    coins,
    decorations,
  }
}
