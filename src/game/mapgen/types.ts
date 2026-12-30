import type { BiomeId, LandmarkKind, ObstacleKind, PatchKind } from '../config/biomes'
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

export type PoiKind = 'chests' | 'impDen' | 'boarDen'

/** A point of interest: a cluster of chests, or a den of wild creatures. */
export interface MapPoi {
  kind: PoiKind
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
  obstacles: MapObstacle[]
  patches: MapPatch[]
  /** Final positions of everything the points of interest expand into. */
  chests: Vec2[]
  imps: Vec2[]
  boars: Vec2[]
  coins: Vec2[]
  decorations: MapDecoration[]
}
