import { describe, expect, it } from 'vitest'
import { BIOME_IDS } from '../config/biomes'
import { generateMap } from '../mapgen'
import { collectBlockers, edgeDistance } from '../mapgen/blockers'
import { planScenery } from './sceneryPlan'

describe.each(BIOME_IDS)('scenery plan in %s', (biome) => {
  const map = generateMap(23, biome)

  it('is the same every time for the same map', () => {
    expect(planScenery(map)).toEqual(planScenery(map))
  })

  it('grows much more than the bare decoration spots, in cover and rarer features', () => {
    const plan = planScenery(map)
    expect(plan.cover.length + plan.feature.length).toBeGreaterThan(map.decorations.length * 1.5)
    expect(plan.feature.length).toBeGreaterThan(0)
    expect(plan.cover.length).toBeGreaterThan(plan.feature.length)
  })

  it('never puts scenery on water, obstacles, the landmark or outside the arena', () => {
    const blockers = collectBlockers(map)
    const plan = planScenery(map)
    for (const item of [...plan.cover, ...plan.feature]) {
      expect(Math.hypot(item.x, item.z)).toBeLessThanOrEqual(map.arenaRadius)
      expect(edgeDistance({ x: item.x, z: item.z }, blockers)).toBeGreaterThan(0)
    }
  })

  it('varies size and brightness so repeats do not look stamped', () => {
    const plan = planScenery(map)
    const tints = new Set(plan.cover.map((c) => c.tint.toFixed(2)))
    const scales = new Set(plan.cover.map((c) => c.scale.toFixed(2)))
    expect(tints.size).toBeGreaterThan(5)
    expect(scales.size).toBeGreaterThan(5)
    for (const item of plan.cover) {
      expect(item.tint).toBeGreaterThanOrEqual(0.88)
      expect(item.tint).toBeLessThanOrEqual(1.12)
    }
  })

  it('keeps only a share of it in low graphics', () => {
    const full = planScenery(map, 1)
    const low = planScenery(map, 0.4)
    const count = (p: typeof full): number => p.cover.length + p.feature.length
    expect(count(low)).toBeLessThan(count(full) * 0.6)
    expect(count(low)).toBeGreaterThan(0)
  })
})
