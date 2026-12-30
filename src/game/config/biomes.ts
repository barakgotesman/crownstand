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

/** Special ground: tall wheat hides units, mire slows, ice speeds and loosens, ember pits burn. */
export type PatchKind = 'wheat' | 'mire' | 'ice' | 'embers'

export interface ObstacleDef {
  kind: ObstacleKind
  /** Radius of the circle that blocks movement. */
  radius: number
  /** Relative chance of this kind within a cluster. */
  weight: number
}

export interface BiomeDef {
  id: BiomeId
  landmark: LandmarkKind
  /** Blocking radius of the landmark at the middle of the arena. */
  landmarkRadius: number
  obstacles: readonly ObstacleDef[]
  patch: PatchKind
}

/** The four biomes: what stands in the middle, what gets in the way and what the ground does. */
export const BIOMES: Record<BiomeId, BiomeDef> = {
  kingsmead: {
    id: 'kingsmead',
    landmark: 'windmill',
    landmarkRadius: 3,
    obstacles: [
      { kind: 'hedge', radius: 1.4, weight: 4 },
      { kind: 'hayCart', radius: 1.3, weight: 2 },
      { kind: 'orchardTree', radius: 1.1, weight: 3 },
    ],
    patch: 'wheat',
  },
  drownedAbbey: {
    id: 'drownedAbbey',
    landmark: 'bellTower',
    landmarkRadius: 3,
    obstacles: [
      { kind: 'arch', radius: 1.6, weight: 2 },
      { kind: 'gravestone', radius: 0.8, weight: 4 },
      { kind: 'willow', radius: 1.5, weight: 3 },
    ],
    patch: 'mire',
  },
  wyrmpass: {
    id: 'wyrmpass',
    landmark: 'watchtower',
    landmarkRadius: 3,
    obstacles: [
      { kind: 'pine', radius: 1.2, weight: 4 },
      { kind: 'iceShard', radius: 1.2, weight: 3 },
      { kind: 'palisade', radius: 1.5, weight: 2 },
    ],
    patch: 'ice',
  },
  ashenKeep: {
    id: 'ashenKeep',
    landmark: 'burntGate',
    landmarkRadius: 3.5,
    obstacles: [
      { kind: 'rubble', radius: 1.3, weight: 4 },
      { kind: 'beam', radius: 1.4, weight: 2 },
      { kind: 'brazier', radius: 0.9, weight: 2 },
    ],
    patch: 'embers',
  },
}

/** What the ground under a warband's leader does to its speed. Ember pits burn instead. */
export const GROUND_SPEED: Record<PatchKind, number> = {
  wheat: 1,
  mire: 0.6,
  ice: 1.3,
  embers: 1,
}
