import type { BiomeDef } from '../config/biomes'
import { MAP } from '../config/mapgen'
import type { Rng } from '../engine/rng'
import type { Vec2 } from '../engine/types'
import { edgeDistance, waterBlockers, type Blocker } from './blockers'
import { distance, polar } from './geometry'
import type { MapBridge, MapLandmark, MapObstacle, MapPath, MapPoi, MapWater } from './types'

/** Tries for a wall, which has the most to keep clear of. */
const WALL_TRIES = 120
/** Candidate waters tried before the best one is taken. */
const WATER_CANDIDATES = 14

/** Water and the crossings over it. */
export interface Terrain {
  water: MapWater[]
  bridges: MapBridge[]
}

/** The angle halfway between two spawns, going the short way round. */
function midAngle(a: Vec2, b: Vec2): number {
  const first = Math.atan2(a.z, a.x)
  const second = Math.atan2(b.z, b.x)
  const turn = Math.atan2(Math.sin(second - first), Math.cos(second - first))
  return first + turn / 2
}

/**
 * A river running across the arena. It enters and leaves the spawn ring in the gaps between two
 * spawns four places apart, so no warband starts on a bank and the river passes beside the middle
 * rather than through it. It meanders in between, settling back to the line near its ends.
 */
function riverPoints(rng: Rng, radius: number, spawns: Vec2[]): Vec2[] {
  const count = spawns.length
  const first = rng.int(count)
  const gap = (i: number): number => midAngle(spawns[i % count] as Vec2, spawns[(i + 1) % count] as Vec2)
  const ringRadius = radius * MAP.spawnRingFactor
  const start = polar(gap(first), ringRadius)
  const end = polar(gap(first + Math.round(count * 0.4)), ringRadius)
  const span = distance(start, end)
  const along = { x: (end.x - start.x) / span, z: (end.z - start.z) / span }
  const across = { x: -along.z, z: along.x }
  const meander = rng.range(MAP.riverMeander * 0.5, MAP.riverMeander) * (rng.chance(0.5) ? 1 : -1)
  const frequency = rng.range(1.2, 2.2)
  const reach = radius + 4 - ringRadius

  const points: Vec2[] = []
  for (let s = -reach; s <= span + reach; s += MAP.waterStep) {
    const u = Math.min(1, Math.max(0, s / span))
    const sideways = meander * Math.sin(Math.PI * u) * Math.sin(u * Math.PI * frequency * 2)
    const p = { x: start.x + along.x * s + across.x * sideways, z: start.z + along.z * s + across.z * sideways }
    if (Math.hypot(p.x, p.z) <= radius + 1.5) points.push(p)
  }
  return points
}

/** A moat that rings the middle, wobbling a little so it does not look drawn with a compass. */
function moatPoints(rng: Rng, center: Vec2): Vec2[] {
  const ringRadius = rng.range(MAP.moatMin, MAP.moatMax)
  const count = Math.ceil((Math.PI * 2 * ringRadius) / MAP.waterStep)
  const phase = rng.range(0, Math.PI * 2)
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2
    const p = polar(angle, ringRadius + MAP.moatWobble * Math.sin(angle * 3 + phase))
    return { x: center.x + p.x, z: center.z + p.z }
  })
}

/** Total length of a water's centre line, including the closing stretch of a moat. */
function lengthOf(water: MapWater): number {
  const points = water.closed ? [...water.points, water.points[0] as Vec2] : water.points
  let total = 0
  for (let i = 0; i + 1 < points.length; i++) total += distance(points[i] as Vec2, points[i + 1] as Vec2)
  return total
}

/** The point a given distance along a water's centre line, and the direction it runs there. */
function pointAlong(water: MapWater, travel: number): { pos: Vec2; tangent: Vec2 } {
  const points = water.closed ? [...water.points, water.points[0] as Vec2] : water.points
  let left = travel
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i] as Vec2
    const b = points[i + 1] as Vec2
    const d = distance(a, b)
    if (left <= d || i + 2 === points.length) {
      const k = d === 0 ? 0 : Math.min(1, left / d)
      return { pos: { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }, tangent: d === 0 ? { x: 1, z: 0 } : { x: (b.x - a.x) / d, z: (b.z - a.z) / d } }
    }
    left -= d
  }
  const first = points[0] as Vec2
  return { pos: first, tangent: { x: 1, z: 0 } }
}

/**
 * Opens crossings along the water, spread out so each is its own chokepoint. A river gets them
 * between its ends; a moat gets them evenly around the ring with a random turn.
 */
function placeBridges(rng: Rng, biome: BiomeDef, water: MapWater, radius: number): MapBridge[] {
  const [min, max] = biome.water.bridges
  const wanted = min + rng.int(max - min + 1)
  const total = lengthOf(water)
  const start = water.closed ? rng.range(0, 1) : 0
  const bridges: MapBridge[] = []
  for (let k = 0; k < wanted; k++) {
    const jitter = rng.range(-0.04, 0.04)
    const fraction = water.closed ? (start + k / wanted + jitter / 2) % 1 : 0.12 + (0.76 * (k + 0.5)) / wanted + jitter
    const { pos, tangent } = pointAlong(water, fraction * total)
    if (Math.hypot(pos.x, pos.z) > radius - 5) continue
    if (bridges.some((b) => distance(b.pos, pos) < MAP.bridgeSpacing)) continue
    const across = { x: -tangent.z, z: tangent.x }
    bridges.push({ kind: biome.water.bridge, pos, rotation: Math.atan2(across.x, across.z), length: water.width + 2.4, width: MAP.bridgeWidth })
  }
  return bridges
}

/** How far the nearest spawn and the landmark are from the water's edge, the worse of the two. */
function clearanceOf(terrain: Terrain, landmark: MapLandmark, spawns: Vec2[]): number {
  const blockers = waterBlockers(terrain)
  const spawn = Math.min(...spawns.map((s) => edgeDistance(s, blockers))) - MAP.waterSpawnClearance
  const mark = edgeDistance(landmark.pos, blockers) - landmark.radius - MAP.waterLandmarkClearance
  return Math.min(spawn, mark)
}

/**
 * Lays down the biome's water and its crossings. Several candidates are tried and the first that
 * keeps clear of every spawn and the landmark wins; if none does, the best is kept and
 * validation will send the map back for another try.
 * @param rng - Seeded random source.
 * @param biome - The biome, which decides the kind of water.
 * @param radius - Arena radius.
 * @param landmark - The landmark at the middle.
 * @param spawns - Where the warbands start.
 */
export function placeWater(rng: Rng, biome: BiomeDef, radius: number, landmark: MapLandmark, spawns: Vec2[]): Terrain {
  let best: { terrain: Terrain; clearance: number } | null = null
  for (let attempt = 0; attempt < WATER_CANDIDATES; attempt++) {
    const closed = biome.water.shape === 'moat'
    const water: MapWater = {
      kind: biome.water.kind,
      width: rng.range(MAP.waterMinWidth, MAP.waterMaxWidth),
      closed,
      points: closed ? moatPoints(rng, landmark.pos) : riverPoints(rng, radius, spawns),
    }
    const terrain: Terrain = { water: [water], bridges: placeBridges(rng, biome, water, radius) }
    const clearance = clearanceOf(terrain, landmark, spawns)
    if (clearance >= 0 && terrain.bridges.length >= 2) return terrain
    if (!best || clearance > best.clearance) best = { terrain, clearance }
  }
  if (!best) throw new Error('no water candidate')
  return best.terrain
}

/** The band of the arena, as fractions of its radius, where chest clusters may stand: beyond the moat when there is one. */
export function chestBand(biome: BiomeDef, radius: number): [inner: number, outer: number] {
  if (biome.water.shape !== 'moat') return [MAP.chestInner, MAP.chestOuter]
  const reach = MAP.moatMax + MAP.waterMaxWidth / 2 + MAP.moatWobble + MAP.waterPoiClearance + 0.5
  const inner = Math.max(MAP.chestInner, reach / radius)
  return [inner, inner + 0.12]
}

/**
 * Builds broken walls of rock or ruin: a straight run of pieces with a narrow pass left in each.
 * Pieces that would land on a spawn, a point of interest, the landmark or the water are dropped.
 * @param rng - Seeded random source.
 * @param biome - The biome, which may have walls.
 * @param radius - Arena radius.
 * @param landmark - The landmark at the middle.
 * @param spawns - Where the warbands start.
 * @param pois - Points of interest to keep clear.
 * @param water - Circles standing in for the water.
 * @returns Wall pieces, as obstacles.
 */
export function placeWalls(rng: Rng, biome: BiomeDef, radius: number, landmark: MapLandmark, spawns: Vec2[], pois: MapPoi[], water: Blocker[]): MapObstacle[] {
  const def = biome.wall
  if (!def) return []
  const pieces: MapObstacle[] = []
  for (let w = 0; w < def.count; w++) {
    for (let attempt = 0; attempt < WALL_TRIES; attempt++) {
      const center = polar(rng.range(0, Math.PI * 2), rng.range(radius * 0.2, radius * 0.65))
      const heading = rng.range(0, Math.PI)
      const count = Math.round(MAP.wallLength / MAP.wallPieceSpacing)
      const pass = Math.floor(count * rng.range(0.35, 0.65))
      const wall: MapObstacle[] = []
      for (let i = 0; i < count; i++) {
        if (i >= pass && i < pass + MAP.wallPassPieces) continue
        const along = (i - (count - 1) / 2) * MAP.wallPieceSpacing
        const pos = { x: center.x + Math.cos(heading) * along, z: center.z + Math.sin(heading) * along }
        const free =
          Math.hypot(pos.x, pos.z) + def.radius <= radius - 1 &&
          distance(pos, landmark.pos) >= landmark.radius + def.radius + 2 &&
          spawns.every((s) => distance(pos, s) >= MAP.spawnClearance) &&
          pois.every((p) => distance(pos, p.pos) >= MAP.poiClearance + def.radius) &&
          edgeDistance(pos, water) >= def.radius + MAP.wallClearance &&
          pieces.every((o) => distance(pos, o.pos) >= o.radius + def.radius)
        if (free) wall.push({ kind: def.kind, pos, radius: def.radius, rotation: -heading })
      }
      // A wall that lost most of its pieces is not a wall; try somewhere else.
      if (wall.length < count * 0.5) continue
      pieces.push(...wall)
      break
    }
  }
  return pieces
}

/** True when a straight walk between two points never touches the blockers. */
export function lineClear(a: Vec2, b: Vec2, blockers: readonly Blocker[], margin: number = 0.3): boolean {
  const steps = Math.max(1, Math.ceil(distance(a, b) / 0.6))
  for (let i = 0; i <= steps; i++) {
    const p = { x: a.x + ((b.x - a.x) * i) / steps, z: a.z + ((b.z - a.z) * i) / steps }
    if (edgeDistance(p, blockers) < margin) return false
  }
  return true
}

/** The point on the way from the landmark to `from`, where a corridor stops short of the landmark. */
function stopPoint(from: Vec2, landmark: MapLandmark): Vec2 {
  const d = distance(from, landmark.pos) || 1
  const stop = landmark.radius + MAP.pathStopShort
  return { x: landmark.pos.x + ((from.x - landmark.pos.x) / d) * stop, z: landmark.pos.z + ((from.z - landmark.pos.z) / d) * stop }
}

/**
 * Carves a walkable corridor from every spawn toward the landmark. A spawn whose straight way is
 * cut by water is routed through the bridge that costs it the least detour, so corridors meet at
 * the crossings and the roads show where warbands will run into each other.
 * @param spawns - Where the warbands start.
 * @param landmark - The landmark at the middle.
 * @param water - Circles standing in for the water.
 * @param bridges - The crossings.
 */
export function routePaths(spawns: Vec2[], landmark: MapLandmark, water: Blocker[], bridges: MapBridge[]): MapPath[] {
  const paths: MapPath[] = []
  for (const from of spawns) {
    const end = stopPoint(from, landmark)
    if (lineClear(from, end, water) || bridges.length === 0) {
      paths.push({ from, to: end })
      continue
    }
    const cost = (b: MapBridge): number => distance(from, b.pos) + distance(b.pos, stopPoint(b.pos, landmark))
    const bridge = bridges.reduce((best, b) => (cost(b) < cost(best) ? b : best))
    paths.push({ from, to: bridge.pos }, { from: bridge.pos, to: stopPoint(bridge.pos, landmark) })
  }
  return paths
}
