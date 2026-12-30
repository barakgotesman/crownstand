import type { CreatureKind } from './match'

export const BIOME_IDS = ['kingsmead', 'drownedAbbey', 'wyrmpass', 'ashenKeep'] as const
export type BiomeId = (typeof BIOME_IDS)[number]

export type LandmarkKind = 'windmill' | 'bellTower' | 'watchtower' | 'burntGate'

export type ObstacleKind =
  | 'hedge'
  | 'hayCart'
  | 'orchardTree'
  | 'arch'
  | 'gravestone'
  | 'willow'
  | 'pine'
  | 'iceShard'
  | 'palisade'
  | 'rubble'
  | 'beam'
  | 'brazier'
  | 'ridge'
  | 'ruinWall'

/** Special ground: tall wheat hides units, mire slows, ice speeds and loosens, ember pits burn. */
export type PatchKind = 'wheat' | 'mire' | 'ice' | 'embers'

/** What the water is: a river, a canal around the middle, a frozen river or a moat of fire. */
export type WaterKind = 'river' | 'canal' | 'frozenRiver' | 'lavaMoat'

/** Water either runs across the arena as a winding river or rings the middle as a moat. */
export type WaterShape = 'river' | 'moat'

/** How a warband gets over the water: planks, a stone bridge, an ice bridge or a stone causeway. */
export type BridgeKind = 'plank' | 'stone' | 'ice' | 'causeway'

export interface WaterDef {
  kind: WaterKind
  shape: WaterShape
  bridge: BridgeKind
  /** How many crossings the water has; each is a chokepoint where warbands meet. */
  bridges: readonly [min: number, max: number]
}

/** A broken wall of rock or ruin with narrow passes through it. */
export interface WallDef {
  /** Obstacle kind each wall piece is drawn and blocks as. */
  kind: ObstacleKind
  radius: number
  /** Walls per map. */
  count: number
}

export interface ObstacleDef {
  kind: ObstacleKind
  /** Radius of the circle that blocks movement. */
  radius: number
  /** Relative chance of this kind within a cluster. */
  weight: number
}

export interface BiomeDef {
  id: BiomeId
  /**
   * The wild dens of the biome, most important first (a map gets one to three). Each den lists the
   * creatures that live in it, so every map holds at least two different kinds to hunt for coin.
   */
  dens: readonly (readonly CreatureKind[])[]
  landmark: LandmarkKind
  /** Blocking radius of the landmark at the middle of the arena. */
  landmarkRadius: number
  obstacles: readonly ObstacleDef[]
  patch: PatchKind
  water: WaterDef
  /** Walls with passes, in biomes that have them. */
  wall: WallDef | null
}

/** The four biomes: what stands in the middle, what gets in the way and what the ground does. */
export const BIOMES: Record<BiomeId, BiomeDef> = {
  kingsmead: {
    id: 'kingsmead',
    dens: [['fieldWolf', 'fieldWolf', 'imp'], ['imp', 'imp', 'fieldWolf'], ['fieldWolf', 'fieldWolf']],
    landmark: 'windmill',
    landmarkRadius: 3,
    obstacles: [
      { kind: 'hedge', radius: 1.4, weight: 4 },
      { kind: 'hayCart', radius: 1.3, weight: 2 },
      { kind: 'orchardTree', radius: 1.1, weight: 3 },
    ],
    patch: 'wheat',
    water: { kind: 'river', shape: 'river', bridge: 'plank', bridges: [3, 4] },
    wall: null,
  },
  drownedAbbey: {
    id: 'drownedAbbey',
    dens: [['mireWight', 'imp', 'imp'], ['imp', 'imp', 'imp'], ['mireWight', 'imp']],
    landmark: 'bellTower',
    landmarkRadius: 3,
    obstacles: [
      { kind: 'arch', radius: 1.6, weight: 2 },
      { kind: 'gravestone', radius: 0.8, weight: 4 },
      { kind: 'willow', radius: 1.5, weight: 3 },
    ],
    patch: 'mire',
    water: { kind: 'canal', shape: 'moat', bridge: 'stone', bridges: [3, 4] },
    wall: null,
  },
  wyrmpass: {
    id: 'wyrmpass',
    dens: [['frostTroll', 'rimeWolf'], ['rimeWolf', 'rimeWolf'], ['rimeWolf', 'rimeWolf']],
    landmark: 'watchtower',
    landmarkRadius: 3,
    obstacles: [
      { kind: 'pine', radius: 1.2, weight: 4 },
      { kind: 'iceShard', radius: 1.2, weight: 3 },
      { kind: 'palisade', radius: 1.5, weight: 2 },
    ],
    patch: 'ice',
    water: { kind: 'frozenRiver', shape: 'river', bridge: 'ice', bridges: [3, 4] },
    wall: { kind: 'ridge', radius: 1.3, count: 2 },
  },
  ashenKeep: {
    id: 'ashenKeep',
    dens: [['boar', 'cinderHound'], ['cinderHound', 'cinderHound'], ['cinderHound', 'cinderHound']],
    landmark: 'burntGate',
    landmarkRadius: 3.5,
    obstacles: [
      { kind: 'rubble', radius: 1.3, weight: 4 },
      { kind: 'beam', radius: 1.4, weight: 2 },
      { kind: 'brazier', radius: 0.9, weight: 2 },
    ],
    patch: 'embers',
    water: { kind: 'lavaMoat', shape: 'moat', bridge: 'causeway', bridges: [3, 4] },
    wall: { kind: 'ruinWall', radius: 1.3, count: 2 },
  },
}

/** What the ground under a warband's leader does to its speed. Ember pits burn instead. */
export const GROUND_SPEED: Record<PatchKind, number> = {
  wheat: 1,
  mire: 0.6,
  ice: 1.3,
  embers: 1,
}

/**
 * The kinds of wild creature that live in a biome.
 * @param biome - Biome to look up.
 * @returns Each kind once, in the order the biome's dens list them.
 */
export function biomeCreatureKinds(biome: BiomeId): CreatureKind[] {
  return [...new Set(BIOMES[biome].dens.flat())]
}
