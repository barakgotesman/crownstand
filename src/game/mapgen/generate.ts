import { BIOME_IDS, BIOMES, type BiomeDef, type BiomeId, type ObstacleDef } from '../config/biomes'
import { MAP, MAP_GENERATOR_VERSION } from '../config/mapgen'
import { MATCH } from '../config/match'
import { createRng, type Rng } from '../engine/rng'
import type { Vec2 } from '../engine/types'
import { edgeDistance, waterBlockers, type Blocker } from './blockers'
import { deriveSeed, distance, distanceToSegment, pointInDisc, polar } from './geometry'
import { chestBand, placeWalls, placeWater, routePaths } from './terrain'
import type { GameMap, MapBridge, MapCreature, MapDecoration, MapLandmark, MapObstacle, MapPatch, MapPath, MapPoi, PoiKind } from './types'

/** Order points of interest are filled in: four chest clusters for fair supplies, then the biome's dens. */
const POI_ORDER: readonly PoiKind[] = ['chests', 'chests', 'chests', 'chests', 'den', 'den', 'den']

/** Tries for each random placement before it is skipped. */
const PLACEMENT_TRIES = 60
/** Tries for a point of interest, which has the most to keep clear of. */
const POI_TRIES = 150
/** A point of interest keeps this far from the middle of a bridge. */
const POI_BRIDGE_CLEARANCE = 7

/** Places the ten spawns evenly around an outer ring, each nudged a little off its mark. */
function placeSpawns(rng: Rng, radius: number): Vec2[] {
  return Array.from({ length: MATCH.warbandCount }, (_, i) => {
    const angle = (i / MATCH.warbandCount) * Math.PI * 2 + rng.range(-MAP.spawnAngleJitter, MAP.spawnAngleJitter)
    return polar(angle, radius * MAP.spawnRingFactor + rng.range(-MAP.spawnRingJitter, MAP.spawnRingJitter))
  })
}

/**
 * Places 5 to 7 points of interest between the landmark and the spawns, well apart from each
 * other and clear of the water and its bridges. Chest clusters take evenly spaced directions
 * around the ring so every spawn has supplies at a similar distance; dens go wherever there is room.
 */
function placePois(rng: Rng, biome: BiomeDef, radius: number, landmark: MapLandmark, spawns: Vec2[], water: Blocker[], bridges: MapBridge[]): MapPoi[] {
  const wanted = MAP.poiMin + rng.int(MAP.poiMax - MAP.poiMin + 1)
  const kinds = POI_ORDER.slice(0, wanted)
  const chestClusters = kinds.filter((k) => k === 'chests').length
  const firstChestAngle = rng.range(0, Math.PI * 2)
  const band = chestBand(biome, radius)
  let chestIndex = 0
  let denIndex = 0

  const pois: MapPoi[] = []
  for (const kind of kinds) {
    const creatures = kind === 'den' ? biome.dens[denIndex++] : undefined
    const sector = kind === 'chests' ? firstChestAngle + (chestIndex++ / chestClusters) * Math.PI * 2 : null
    for (let attempt = 0; attempt < POI_TRIES; attempt++) {
      // A chest cluster that cannot stand in its own direction (water is in the way) strays further each try.
      const stray = Math.min(1.2, MAP.chestSectorJitter * (1 + attempt / 20))
      const angle = sector === null ? rng.range(0, Math.PI * 2) : sector + rng.range(-stray, stray)
      const [inner, outer] = sector === null ? [MAP.poiInner, MAP.poiOuter] : band
      const pos = polar(angle, radius * rng.range(inner, outer))
      const clear =
        distance(pos, landmark.pos) >= landmark.radius + 6 &&
        spawns.every((s) => distance(pos, s) >= MAP.spawnClearance) &&
        pois.every((p) => distance(pos, p.pos) >= MAP.poiSpacing) &&
        edgeDistance(pos, water) >= MAP.waterPoiClearance &&
        bridges.every((b) => distance(pos, b.pos) >= POI_BRIDGE_CLEARANCE)
      if (!clear) continue
      pois.push({ kind, pos, creatures })
      break
    }
  }
  return pois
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

/** Everything obstacle clusters have to keep clear of. */
interface Keepout {
  landmark: MapLandmark
  spawns: Vec2[]
  pois: MapPoi[]
  paths: MapPath[]
  water: Blocker[]
  bridges: MapBridge[]
  /** Wall pieces already standing, which clusters must not overlap. */
  walls: MapObstacle[]
}

/**
 * Fills a few clusters with obstacles by dart throwing: random points are kept when they are
 * far enough from everything already placed, which gives the even, natural spacing of
 * Poisson-disk sampling. Spawns, points of interest, the landmark, the paths, the water and the
 * bridge approaches stay clear.
 */
function placeObstacles(rng: Rng, biome: BiomeDef, radius: number, keep: Keepout): MapObstacle[] {
  const centers: Vec2[] = []
  for (let attempt = 0; attempt < PLACEMENT_TRIES * MAP.clusterCount && centers.length < MAP.clusterCount; attempt++) {
    const pos = pointInDisc(rng, radius * 0.85)
    if (centers.every((c) => distance(pos, c) >= MAP.clusterSpacing)) centers.push(pos)
  }

  const obstacles: MapObstacle[] = [...keep.walls]
  for (const center of centers) {
    let placed = 0
    for (let attempt = 0; attempt < PLACEMENT_TRIES * MAP.obstaclesPerCluster && placed < MAP.obstaclesPerCluster; attempt++) {
      const def = pickObstacle(rng, biome.obstacles)
      const pos = pointInDisc(rng, MAP.clusterRadius, center)
      const free =
        Math.hypot(pos.x, pos.z) + def.radius <= radius - 1 &&
        distance(pos, keep.landmark.pos) >= keep.landmark.radius + def.radius + MAP.landmarkClearance &&
        keep.spawns.every((s) => distance(pos, s) >= MAP.spawnClearance) &&
        keep.pois.every((p) => distance(pos, p.pos) >= MAP.poiClearance) &&
        keep.paths.every((p) => distanceToSegment(pos, p.from, p.to) >= MAP.pathHalfWidth + def.radius) &&
        edgeDistance(pos, keep.water) >= def.radius + 1 &&
        keep.bridges.every((b) => distance(pos, b.pos) >= MAP.bridgeWidth + def.radius + 2) &&
        obstacles.every((o) => distance(pos, o.pos) >= Math.max(MAP.obstacleSpacing, o.radius + def.radius + 0.5))
      if (!free) continue
      obstacles.push({ kind: def.kind, pos, radius: def.radius, rotation: rng.range(0, Math.PI * 2) })
      placed++
    }
  }
  return obstacles.slice(keep.walls.length)
}

/** Lays down the biome's special ground on dry land, keeping it off the spawns so nobody starts in a hazard. */
function placePatches(rng: Rng, biome: BiomeDef, radius: number, spawns: Vec2[], water: Blocker[]): MapPatch[] {
  const patches: MapPatch[] = []
  for (let i = 0; i < MAP.patchCount; i++) {
    const patchRadius = rng.range(MAP.patchMinRadius, MAP.patchMaxRadius)
    for (let attempt = 0; attempt < PLACEMENT_TRIES; attempt++) {
      const pos = pointInDisc(rng, radius * 0.9 - patchRadius)
      if (spawns.some((s) => distance(pos, s) < MAP.patchSpawnClearance + patchRadius)) continue
      if (edgeDistance(pos, water) < patchRadius) continue
      patches.push({ kind: biome.patch, pos, radius: patchRadius })
      break
    }
  }
  return patches
}

/** Turns points of interest into the chests and the wild creatures that stand in them. */
function populatePois(pois: MapPoi[]): { chests: Vec2[]; creatures: MapCreature[] } {
  const chests: Vec2[] = []
  const creatures: MapCreature[] = []
  for (const poi of pois) {
    if (poi.kind === 'chests') {
      chests.push(poi.pos)
      for (let i = 1; i < MAP.chestsPerCluster; i++) {
        const angle = (i / (MAP.chestsPerCluster - 1)) * Math.PI * 2
        chests.push({ x: poi.pos.x + Math.cos(angle) * MAP.chestClusterRadius, z: poi.pos.z + Math.sin(angle) * MAP.chestClusterRadius })
      }
      continue
    }
    const kinds = poi.creatures ?? []
    kinds.forEach((kind, i) => {
      // A lone creature stands at the den's heart; the others ring it.
      const angle = (i / kinds.length) * Math.PI * 2
      const reach = kinds.length === 1 ? 0 : MAP.denRadius
      creatures.push({ kind, pos: { x: poi.pos.x + Math.cos(angle) * reach, z: poi.pos.z + Math.sin(angle) * reach } })
    })
  }
  return { chests, creatures }
}

/** True when a point is clear of every obstacle, the landmark and the water by at least `gap`. */
function isOpen(pos: Vec2, radius: number, obstacles: MapObstacle[], landmark: MapLandmark, water: Blocker[], gap: number): boolean {
  return (
    Math.hypot(pos.x, pos.z) <= radius - 1 &&
    distance(pos, landmark.pos) >= landmark.radius + gap &&
    obstacles.every((o) => distance(pos, o.pos) >= o.radius + gap) &&
    edgeDistance(pos, water) >= gap
  )
}

/** Scatters coin: an equal share near every spawn so none starts poor, and the rest across the arena. */
function scatterCoins(rng: Rng, radius: number, spawns: Vec2[], obstacles: MapObstacle[], landmark: MapLandmark, water: Blocker[]): Vec2[] {
  const coins: Vec2[] = []
  const perSpawn = Math.floor((MATCH.coinCount * MAP.coinSpawnShare) / spawns.length)
  const place = (around: Vec2, reach: number): void => {
    for (let attempt = 0; attempt < PLACEMENT_TRIES; attempt++) {
      const pos = pointInDisc(rng, reach, around)
      if (!isOpen(pos, radius, obstacles, landmark, water, MAP.coinObstacleClearance)) continue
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
function scatterDecorations(rng: Rng, radius: number, obstacles: MapObstacle[], landmark: MapLandmark, water: Blocker[]): MapDecoration[] {
  const decorations: MapDecoration[] = []
  for (let i = 0; i < MAP.decorationCount; i++) {
    const pos = pointInDisc(rng, radius - 1)
    if (!isOpen(pos, radius, obstacles, landmark, water, 0.5)) continue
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
 * near the middle, ten spawns on an outer ring, water with its bridges, points of interest,
 * broken walls with passes, corridors that run over the bridges, obstacle clusters, special ground
 * and scattered coin. It is not yet validated; `generateMap` does that.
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
  const { water, bridges } = placeWater(rng, def, radius, landmark, spawns)
  const wet = waterBlockers({ water, bridges })
  const pois = placePois(rng, def, radius, landmark, spawns, wet, bridges)
  const walls = placeWalls(rng, def, radius, landmark, spawns, pois, wet)
  const paths = routePaths(spawns, landmark, wet, bridges)
  const obstacles = [...walls, ...placeObstacles(rng, def, radius, { landmark, spawns, pois, paths, water: wet, bridges, walls })]
  const patches = placePatches(rng, def, radius, spawns, wet)
  const { chests, creatures } = populatePois(pois)
  const coins = scatterCoins(rng, radius, spawns, obstacles, landmark, wet)
  const decorations = scatterDecorations(rng, radius, obstacles, landmark, wet)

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
    water,
    bridges,
    patches,
    chests,
    creatures,
    coins,
    decorations,
  }
}
