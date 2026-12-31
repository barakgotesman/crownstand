import { describe, expect, it } from 'vitest'
import type { InstancedMesh } from 'three'
import { EffectsRig } from './effectsRig'
import { along, CombatFx, strikeOf, type CombatPools } from './combatFx'
import { createFxRandom } from './fxRandom'
import { spritePool } from './particlePool'

const at = { x: 0, z: 0 }
const target = { x: 6, z: 0 }

/** Builds a CombatFx over real pools and returns how many particles each holds. */
function setup(density: number): { fx: CombatFx; pools: CombatPools; counts: () => Record<keyof CombatPools, number> } {
  const pools: CombatPools = {
    sparks: spritePool('soft', { capacity: 200, additive: true }),
    puffs: spritePool('soft', { capacity: 200 }),
    rings: spritePool('ring', { capacity: 50, additive: true, upright: true }),
    glints: spritePool('star', { capacity: 50, additive: true }),
  }
  const fx = new CombatFx(pools, { density, lifeScale: 1, random: createFxRandom(3) })
  return { fx, pools, counts: () => ({ sparks: pools.sparks.count, puffs: pools.puffs.count, rings: pools.rings.count, glints: pools.glints.count }) }
}

describe('CombatFx', () => {
  it('maps classes to their weapon strike and creatures to a plain spark', () => {
    expect(strikeOf('shieldman')).toBe('bash')
    expect(strikeOf('longbowman')).toBe('arrow')
    expect(strikeOf('alchemist')).toBe('flask')
    expect(strikeOf('peddler')).toBe('spark')
    expect(strikeOf('imp')).toBe('spark')
  })

  it('finds points along a line', () => {
    expect(along(at, target, 0.5)).toEqual({ x: 3, z: 0 })
  })

  it('throws a dust ring and puffs for a shield bash, but no sparks', () => {
    const { fx, counts } = setup(1)
    fx.impact('shieldman', target)
    expect(counts()).toMatchObject({ rings: 1, puffs: 6, sparks: 0 })
  })

  it('throws sparks and a glint for a mace or stick, and a sharp glint and ring for an arrow', () => {
    const mace = setup(1)
    mace.fx.impact('peddler', target)
    expect(mace.counts()).toMatchObject({ sparks: 5, glints: 1, rings: 0 })
    const arrow = setup(1)
    arrow.fx.impact('longbowman', target)
    expect(arrow.counts()).toMatchObject({ sparks: 3, glints: 1, rings: 1 })
  })

  it('draws a streak and a swing trail, and halves the density on low graphics', () => {
    const full = setup(1)
    full.fx.streak(at, target, 6)
    full.fx.swing(at, target)
    const low = setup(0.5)
    low.fx.streak(at, target, 6)
    low.fx.swing(at, target)
    expect(full.counts().sparks).toBe(10)
    expect(low.counts().sparks).toBe(5)
  })

  it('leaves a burning puddle ring that outlasts a blow', () => {
    const { fx, pools, counts } = setup(1)
    fx.puddle(target)
    expect(counts().rings).toBe(1)
    pools.rings.update(0.8)
    expect(counts().rings).toBe(1)
    pools.rings.update(0.5)
    expect(counts().rings).toBe(0)
  })

  it('dissolves a fallen unit into sparks, more for a Knight, and they fade away', () => {
    const unit = setup(1)
    unit.fx.dissolve(at, false)
    const knight = setup(1)
    knight.fx.dissolve(at, true)
    expect(knight.counts().sparks).toBeGreaterThan(unit.counts().sparks)
    unit.pools.sparks.update(2)
    expect(unit.counts().sparks).toBe(0)
  })
})

describe('EffectsRig combat effects', () => {
  /** Particles alive in the pools after the first three meshes: sparks, puffs, rings, coins, flashes, glints. */
  function pooled(rig: EffectsRig): number[] {
    return (rig.group.children as InstancedMesh[]).slice(3).map((mesh) => mesh.count)
  }

  it('lays an arrow streak on firing and a strike spark when the arrow lands', () => {
    const rig = new EffectsRig()
    rig.spawn([{ type: 'attack', warbandId: 1, classId: 'longbowman', from: at, to: target }])
    rig.update(0.01)
    const sparksBefore = pooled(rig)[0] ?? 0
    expect(sparksBefore).toBeGreaterThanOrEqual(6)
    const ringsBefore = pooled(rig)[2] ?? 0
    // Step in frames so the landing ring is caught while it is alive.
    for (let i = 0; i < 5; i++) rig.update(0.05)
    expect(pooled(rig)[2]).toBeGreaterThan(ringsBefore)
    rig.dispose()
  })

  it('leaves a puddle after a flask lands and dissolves fallen units into sparks', () => {
    const rig = new EffectsRig()
    rig.spawn([{ type: 'attack', warbandId: 1, classId: 'alchemist', from: at, to: target }])
    for (let i = 0; i < 12; i++) rig.update(0.05)
    // The blast rings plus the lingering puddle ring.
    expect(pooled(rig)[2]).toBeGreaterThanOrEqual(2)
    rig.update(2)
    rig.spawn([{ type: 'unitDied', warbandId: 1, unitId: 1, classId: 'peddler', knight: false, at: target }])
    rig.update(0.05)
    expect(pooled(rig)[0]).toBeGreaterThanOrEqual(9)
    rig.dispose()
  })

  it('spawns fewer combat particles on low graphics', () => {
    const count = (lowGraphics: boolean): number => {
      const rig = new EffectsRig({ lowGraphics })
      rig.spawn([{ type: 'unitDied', warbandId: 1, unitId: 1, classId: 'peddler', knight: true, at: target }])
      rig.update(0.01)
      const total = pooled(rig).reduce((sum, n) => sum + n, 0)
      rig.dispose()
      return total
    }
    expect(count(true)).toBeLessThan(count(false))
  })
})
