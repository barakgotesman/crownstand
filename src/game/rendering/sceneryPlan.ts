import type { Vec2 } from '../engine/types'
import { collectBlockers, edgeDistance } from '../mapgen/blockers'
import type { GameMap } from '../mapgen/types'
import { hash } from './noise'

/** One piece of scenery to place: where, how it is turned, how big, and how bright. */
export interface SceneryItem {
  x: number
  z: number
  rotation: number
  scale: number
  /** Brightness multiplier, so repeats of the same model do not look stamped. */
  tint: number
}

/** The scenery of a map, split by the model that draws it. */
export interface SceneryPlan {
  /** Common ground cover: grass, reeds, snow drifts, cinders. */
  cover: SceneryItem[]
  /** Rarer, eye-catching clumps: flowers, mushrooms, ice crystals, cracks of fire. */
  feature: SceneryItem[]
}

/** How many satellite pieces may grow around each decoration spot, at most. */
const SATELLITES = 2
/** Chance that a satellite is a feature rather than ground cover. */
const FEATURE_SHARE = 0.28
/** Free space kept between scenery and anything that blocks walking, in world units. */
const CLEARANCE = 0.4
/** Distance of satellites from their spot. */
const NEAR = 0.8
const FAR = 3

/**
 * Plans the scenery of a map. The map's seeded decoration spots are the seeds of drifts: each spot
 * gets ground cover and a few satellites around it, some of them features. Everything comes from
 * stable hashes of the map, so the same map always grows the same scenery, and nothing is put on
 * water, obstacles, the landmark or outside the arena.
 * @param map - The generated map.
 * @param density - 1 for everything; less (for low graphics) keeps only that share of the pieces.
 * @returns The pieces to draw.
 */
export function planScenery(map: GameMap, density: number = 1): SceneryPlan {
  const blockers = collectBlockers(map)
  const limit = map.arenaRadius - 1.5
  const seed = map.seed | 0
  const plan: SceneryPlan = { cover: [], feature: [] }

  const place = (at: Vec2, i: number, k: number, feature: boolean, base: number): void => {
    if (hash(i, k, seed + 90) >= density) return
    if (Math.hypot(at.x, at.z) > limit || edgeDistance(at, blockers) < CLEARANCE) return
    const item: SceneryItem = {
      x: at.x,
      z: at.z,
      rotation: hash(i, k, seed + 91) * Math.PI * 2,
      scale: base * 1.2 * (0.85 + hash(i, k, seed + 92) * 0.4),
      tint: 0.88 + hash(i, k, seed + 93) * 0.24,
    }
    ;(feature ? plan.feature : plan.cover).push(item)
  }

  map.decorations.forEach((spot, i) => {
    place(spot.pos, i, 0, false, spot.scale)
    const satellites = 1 + Math.floor(hash(i, 1, seed + 94) * SATELLITES)
    for (let k = 1; k <= satellites; k++) {
      const angle = hash(i, k, seed + 95) * Math.PI * 2
      const distance = NEAR + hash(i, k, seed + 96) * (FAR - NEAR)
      const at = { x: spot.pos.x + Math.cos(angle) * distance, z: spot.pos.z + Math.sin(angle) * distance }
      place(at, i, k, hash(i, k, seed + 97) < FEATURE_SHARE, spot.scale)
    }
  })
  return plan
}
