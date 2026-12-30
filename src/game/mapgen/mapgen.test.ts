import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BIOME_IDS, BIOMES } from '@/game/config/biomes'
import { MAP, MAP_GENERATOR_VERSION } from '@/game/config/mapgen'
import { MATCH } from '@/game/config/match'
import { distance } from '@/game/mapgen/geometry'
import { generateCandidate } from '@/game/mapgen/generate'
import { generateMap, pickBiome, validateMap } from '@/game/mapgen'

/** Seeds checked for every biome. */
const SEEDS = Array.from({ length: 60 }, (_, i) => i * 7919 + 1)

describe('generateMap', () => {
  it('is deterministic for a seed, biome and generator version', () => {
    for (const biome of BIOME_IDS) {
      expect(generateMap(42, biome)).toEqual(generateMap(42, biome))
    }
  })

  it('gives different maps for different seeds', () => {
    const a = generateMap(1, 'kingsmead')
    const b = generateMap(2, 'kingsmead')
    expect(a.obstacles).not.toEqual(b.obstacles)
    expect(a.spawns).not.toEqual(b.spawns)
  })

  it('records the biome and generator version it was built with', () => {
    const map = generateMap(5, 'wyrmpass')
    expect(map).toMatchObject({ seed: 5, biome: 'wyrmpass', version: MAP_GENERATOR_VERSION, arenaRadius: MATCH.arenaRadius })
  })

  it('picks a biome from the seed for "Surprise me"', () => {
    expect(generateMap(6, null).biome).toBe(pickBiome(6))
    expect(new Set(SEEDS.map(pickBiome)).size).toBe(BIOME_IDS.length)
  })

  it('never uses Math.random', () => {
    const dir = 'src/game/mapgen'
    // Test files sit in the same folder and name Math.random in order to check for it.
    for (const file of readdirSync(dir).filter((name) => !name.endsWith('.test.ts'))) {
      expect(readFileSync(`${dir}/${file}`, 'utf8')).not.toContain('Math.random')
    }
  })
})

describe.each(BIOME_IDS)('%s maps', (biome) => {
  const maps = SEEDS.map((seed) => generateMap(seed, biome))

  it('pass validation for many seeds: reachable, fair and safe', () => {
    for (const map of maps) expect(validateMap(map)).toEqual({ ok: true, problems: [] })
  })

  it('place the landmark near the middle and ten spawns on the outer ring', () => {
    for (const map of maps) {
      expect(map.landmark.kind).toBe(BIOMES[biome].landmark)
      expect(Math.hypot(map.landmark.pos.x, map.landmark.pos.z)).toBeLessThanOrEqual(MAP.landmarkWander)
      expect(map.spawns).toHaveLength(MATCH.warbandCount)
      for (const spawn of map.spawns) {
        const r = Math.hypot(spawn.x, spawn.z)
        expect(Math.abs(r - MATCH.arenaRadius * MAP.spawnRingFactor)).toBeLessThanOrEqual(MAP.spawnRingJitter + 1e-6)
      }
    }
  })

  it('have 5 to 7 points of interest and obstacles only of the biome', () => {
    const wall = BIOMES[biome].wall
    const kinds = new Set([...BIOMES[biome].obstacles.map((o) => o.kind), ...(wall ? [wall.kind] : [])])
    for (const map of maps) {
      expect(map.pois.length).toBeGreaterThanOrEqual(MAP.poiMin)
      expect(map.pois.length).toBeLessThanOrEqual(MAP.poiMax)
      expect(map.obstacles.length).toBeGreaterThan(20)
      for (const obstacle of map.obstacles) expect(kinds.has(obstacle.kind)).toBe(true)
    }
  })

  it('keep everything inside the arena and obstacles off paths and spawns', () => {
    for (const map of maps) {
      for (const o of map.obstacles) {
        expect(Math.hypot(o.pos.x, o.pos.z) + o.radius).toBeLessThanOrEqual(map.arenaRadius)
        for (const spawn of map.spawns) expect(distance(o.pos, spawn)).toBeGreaterThanOrEqual(MAP.spawnClearance)
      }
      for (const point of [...map.coins, ...map.chests, ...map.creatures.map((c) => c.pos)]) {
        expect(Math.hypot(point.x, point.z)).toBeLessThanOrEqual(map.arenaRadius)
      }
    }
  })

  it('usually pass on the first try, so retries stay rare', () => {
    const firstTries = maps.filter((m) => m.attempt === 0).length
    expect(firstTries / maps.length).toBeGreaterThan(0.8)
  })
})

describe('validateMap', () => {
  it('rejects a map whose spawn is walled in', () => {
    const map = generateCandidate(3, 'kingsmead', 0)
    const spawn = map.spawns[2]
    if (!spawn) throw new Error('no spawn')
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      map.obstacles.push({ kind: 'hedge', pos: { x: spawn.x + Math.cos(a) * 3, z: spawn.z + Math.sin(a) * 3 }, radius: 1.4, rotation: 0 })
    }
    const result = validateMap(map)
    expect(result.ok).toBe(false)
    expect(result.problems.join(' ')).toContain('cannot be reached')
  })

  it('rejects a spawn inside an ember pit and one next to a creature', () => {
    const map = generateCandidate(3, 'ashenKeep', 0)
    const spawn = map.spawns[0]
    if (!spawn) throw new Error('no spawn')
    map.patches.push({ kind: 'embers', pos: { ...spawn }, radius: 3 })
    map.creatures.push({ kind: 'imp', pos: { x: spawn.x + 1, z: spawn.z } })
    const problems = validateMap(map).problems.join(' ')
    expect(problems).toContain('hazard')
    expect(problems).toContain('creature')
  })

  it('rejects a map where one spawn has no coin nearby', () => {
    const map = generateCandidate(3, 'drownedAbbey', 0)
    const spawn = map.spawns[4]
    if (!spawn) throw new Error('no spawn')
    map.coins = map.coins.filter((c) => distance(c, spawn) > MAP.fairnessCoinRadius)
    expect(validateMap(map).problems.join(' ')).toContain('coins nearby')
  })
})
