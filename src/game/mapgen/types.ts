import type { BiomeId, BridgeKind, LandmarkKind, ObstacleKind, PatchKind, WaterKind } from '../config/biomes'
import type { CreatureKind } from '../config/match'
import type { Vec2 } from '../engine/types'

export interface MapLandmark {
  kind: LandmarkKind
  pos: Vec2
  /** Blocking radius. */
  radius: number
}

export interface MapObstacle {
  kind: ObstacleKind
  pos: Vec2
  /** Blocking radius. */
  radius: number
  /** Turn about the vertical axis, so repeated obstacles do not look stamped. */
  rotation: number
}

export interface MapPatch {
  kind: PatchKind
  pos: Vec2
  radius: number
}

/** A river, canal or moat: a winding line with a width. Walkers cannot cross it except at bridges. */
export interface MapWater {
  kind: WaterKind
  width: number
  /** True for a moat that loops back on itself. */
  closed: boolean
  /** Points on the centre line, a couple of units apart. */
  points: Vec2[]
}

/** A crossing over the water: a gap in it, with a deck. A chokepoint where warbands meet. */
export interface MapBridge {
  kind: BridgeKind
  pos: Vec2
  /** Turn about the vertical axis that points the deck's length across the water. */
  rotation: number
  length: number
  width: number
}

export type PoiKind = 'chests' | 'den'

/** A point of interest: a cluster of chests, or a den of wild creatures. */
export interface MapPoi {
  kind: PoiKind
  pos: Vec2
  /** The creatures that live here, for a den. */
  creatures?: readonly CreatureKind[]
}

/** A wild creature standing at its den when the match begins. */
export interface MapCreature {
  kind: CreatureKind
  pos: Vec2
}

/** A walkable corridor from a spawn toward the middle, kept clear of obstacles. */
export interface MapPath {
  from: Vec2
  to: Vec2
}

/** Scenery with no effect on play: grass tufts, stones, snow drifts, cinders. */
export interface MapDecoration {
  pos: Vec2
  rotation: number
  scale: number
}

/** A generated arena. Plain data, so it can be saved, compared and replayed from its seed. */
export interface GameMap {
  seed: number
  biome: BiomeId
  /** Generator version it was made with. */
  version: number
  /** Which try passed validation; 0 means the first. */
  attempt: number
  arenaRadius: number
  landmark: MapLandmark
  spawns: Vec2[]
  pois: MapPoi[]
  paths: MapPath[]
  /** Includes the pieces of broken walls, which leave narrow passes between them. */
  obstacles: MapObstacle[]
  water: MapWater[]
  bridges: MapBridge[]
  patches: MapPatch[]
  /** Final positions of everything the points of interest expand into. */
  chests: Vec2[]
  creatures: MapCreature[]
  coins: Vec2[]
  decorations: MapDecoration[]
}
