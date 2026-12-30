import { describe, expect, it } from 'vitest'
import { BIOME_IDS, biomeCreatureKinds } from '../config/biomes'
import { CREATURES, isWeakCreature, type CreatureKind } from '../config/match'
import { generateMap, validateMap } from '.'

const SEEDS = Array.from({ length: 40 }, (_, i) => i * 6007 + 3)
const KINDS = Object.keys(CREATURES) as CreatureKind[]

describe('creature stats', () => {
  it('give every kind positive stats and a coin reward that grows with its health', () => {
    for (const kind of KINDS) {
      const stats = CREATURES[kind]
      for (const value of Object.values(stats)) expect(value).toBeGreaterThan(0)
      expect(stats.dropValue).toBeGreaterThanOrEqual(2)
    }
    const richest = KINDS.reduce((best, k) => (CREATURES[k].dropValue > CREATURES[best].dropValue ? k : best))
    const toughest = KINDS.reduce((best, k) => (CREATURES[k].hp > CREATURES[best].hp ? k : best))
    expect(richest).toBe(toughest)
  })

  it('call only the small ones weak, so bots leave the great beasts alone', () => {
    expect(isWeakCreature('imp')).toBe(true)
    expect(isWeakCreature('fieldWolf')).toBe(true)
    expect(isWeakCreature('boar')).toBe(false)
    expect(isWeakCreature('frostTroll')).toBe(false)
    expect(isWeakCreature('mireWight')).toBe(false)
  })
})

describe.each(BIOME_IDS)('%s dens', (biome) => {
  const maps = SEEDS.map((seed) => generateMap(seed, biome))

  it('hold two or more different kinds of wild creature on every map, all native to the biome', () => {
    const native = new Set(biomeCreatureKinds(biome))
    expect(native.size).toBeGreaterThanOrEqual(2)
    for (const map of maps) {
      const kinds = new Set(map.creatures.map((c) => c.kind))
      expect(kinds.size).toBeGreaterThanOrEqual(2)
      for (const kind of kinds) expect(native.has(kind)).toBe(true)
    }
  })

  it('still pass validation, with every creature reachable and none on a spawn', () => {
    for (const map of maps) expect(validateMap(map)).toEqual({ ok: true, problems: [] })
  })
})

describe('the biomes differ', () => {
  it('give each biome its own set of creatures', () => {
    const sets = BIOME_IDS.map((b) => biomeCreatureKinds(b).sort().join(','))
    expect(new Set(sets).size).toBe(BIOME_IDS.length)
  })
})
