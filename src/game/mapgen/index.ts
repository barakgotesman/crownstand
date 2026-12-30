import { MAP } from '../config/mapgen'
import type { BiomeId } from '../config/biomes'
import { generateCandidate, pickBiome } from './generate'
import type { GameMap } from './types'
import { validateMap } from './validate'

export { pickBiome } from './generate'
export { validateMap } from './validate'
export type { GameMap } from './types'

/**
 * Generates the arena for a match. The same seed, biome and generator version always give the
 * same map. A candidate that fails validation is replaced by one from a derived seed.
 * @param seed - Match seed.
 * @param biome - Biome to build, or null to pick one from the seed ("Surprise me").
 * @returns A validated map.
 * @throws When no candidate passes validation within the allowed tries.
 */
export function generateMap(seed: number, biome: BiomeId | null = null): GameMap {
  const chosen = biome ?? pickBiome(seed)
  let lastProblems: string[] = []
  for (let attempt = 0; attempt < MAP.maxAttempts; attempt++) {
    const candidate = generateCandidate(seed, chosen, attempt)
    const result = validateMap(candidate)
    if (result.ok) return candidate
    lastProblems = result.problems
  }
  throw new Error(`Map generation failed for seed ${seed} (${chosen}): ${lastProblems.join('; ')}`)
}
