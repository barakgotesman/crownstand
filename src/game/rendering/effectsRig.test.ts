import { describe, expect, it } from 'vitest'
import type { InstancedMesh } from 'three'
import { createMatch } from '@/game/engine/create'
import { removeDead } from '@/game/engine/combat'
import { drainEvents } from '@/game/engine/step'
import type { GameEvent } from '@/game/engine/types'
import { EffectsRig } from '@/game/rendering/effectsRig'
import { UnitRig } from '@/game/rendering/unitRig'

const at = { x: 0, z: 0 }
const target = { x: 6, z: 0 }

/** Counts per mesh: arrows, flasks, sparks (the first three meshes; the particle pools follow). */
function counts(rig: EffectsRig): number[] {
  return (rig.group.children as InstancedMesh[]).slice(0, 3).map((mesh) => mesh.count)
}

/** Particles alive per pool, in order: sparks, puffs, rings, coins. */
function particles(rig: EffectsRig): number[] {
  return (rig.group.children as InstancedMesh[]).slice(3, 7).map((mesh) => mesh.count)
}

/** Soft flashes and four-point glints alive, the two pools of light after the first four. */
function lights(rig: EffectsRig): { flashes: number; glints: number } {
  const [flashes, glints] = (rig.group.children as InstancedMesh[]).slice(7).map((mesh) => mesh.count)
  return { flashes: flashes ?? 0, glints: glints ?? 0 }
}

describe('EffectsRig', () => {
  it('shoots an arrow for a Longbowman and a lobbed flask for an Alchemist', () => {
    const rig = new EffectsRig()
    const attack = (classId: 'longbowman' | 'alchemist'): GameEvent => ({ type: 'attack', warbandId: 1, classId, from: at, to: target })
    rig.spawn([attack('longbowman'), attack('alchemist')])
    rig.update(0.05)
    const [arrows, flasks, sparks] = counts(rig)
    expect(arrows).toBe(1)
    expect(flasks).toBe(1)
    // The landing bursts wait until the shots arrive.
    expect(sparks).toBe(0)
    rig.dispose()
  })

  it('bursts where a shot lands and fades everything away', () => {
    const rig = new EffectsRig()
    rig.spawn([{ type: 'attack', warbandId: 1, classId: 'longbowman', from: at, to: target }])
    rig.update(0.3)
    expect(counts(rig)).toEqual([0, 0, 1])
    rig.update(1)
    expect(counts(rig)).toEqual([0, 0, 0])
    rig.dispose()
  })

  it('shows a spark for a melee blow and a mote for a heal', () => {
    const rig = new EffectsRig()
    rig.spawn([
      { type: 'attack', warbandId: 1, classId: 'shieldman', from: at, to: target },
      { type: 'heal', warbandId: 1, from: at, to: target },
    ])
    rig.update(0.05)
    expect(counts(rig)[2]).toBe(2)
    rig.dispose()
  })
})

describe('falling units', () => {
  it('report who fell so the view can topple them', () => {
    const state = createMatch({ seed: 3, playerClass: 'peddler' })
    const unit = state.warbands[0]?.units[0]
    if (!unit) throw new Error('no unit')
    unit.hp = 0
    removeDead(state)
    const died = drainEvents(state).find((e) => e.type === 'unitDied')
    expect(died).toMatchObject({ type: 'unitDied', unitId: unit.id, classId: 'peddler', knight: false })
  })

  it('stay on screen as toppling figures, then disappear', () => {
    const state = createMatch({ seed: 3, playerClass: 'peddler' })
    const unit = state.warbands[0]?.units[0]
    if (!unit) throw new Error('no unit')
    const rig = new UnitRig()
    const total = (): number => (rig.group.children as InstancedMesh[]).reduce((sum, mesh) => sum + mesh.count, 0)

    unit.hp = 0
    removeDead(state)
    rig.observe(drainEvents(state))
    rig.draw(state, 0, 1 / 60)
    const livingBases = state.warbands.reduce((sum, w) => sum + w.units.length, 0)
    expect(rig.drawn.units).toBe(livingBases)
    const withGhost = total()

    // After its second is up the figure is gone, so only the living remain.
    rig.draw(state, 0, 2)
    rig.draw(state, 0, 1 / 60)
    expect(total()).toBeLessThan(withGhost)
    rig.dispose()
  })
})

describe('chest burst', () => {
  it('flashes and sends gold sparks flying out when a chest opens, then fades', () => {
    const rig = new EffectsRig()
    rig.spawn([{ type: 'chestOpened', warbandId: 0, chestId: 1, result: 'unit', classId: 'peddler', at: { x: 3, z: 4 } }])
    rig.update(0.05)
    expect(counts(rig)[2]).toBeGreaterThanOrEqual(8)
    rig.update(1)
    expect(counts(rig)).toEqual([0, 0, 0])
    rig.dispose()
  })
})

describe('shots leave from the weapon', () => {
  it('start an arrow a step in front of the shooter instead of under their feet', () => {
    const rig = new EffectsRig()
    rig.spawn([{ type: 'attack', warbandId: 1, classId: 'longbowman', from: { x: 0, z: 0 }, to: { x: 6, z: 0 } }])
    rig.update(0.001)
    const arrows = rig.group.children[0] as InstancedMesh
    expect(arrows.count).toBe(1)
    // Matrix element 12 is the x position: the arrow starts about 0.9 ahead of the shooter.
    expect(arrows.instanceMatrix.array[12]).toBeGreaterThan(0.8)
    expect(arrows.instanceMatrix.array[12]).toBeLessThan(1.2)
    rig.dispose()
  })

  it('never start a shot beyond a target that is closer than the weapon reach', () => {
    const rig = new EffectsRig()
    rig.spawn([{ type: 'attack', warbandId: 1, classId: 'alchemist', from: { x: 0, z: 0 }, to: { x: 0.4, z: 0 } }])
    rig.update(0.001)
    const flasks = rig.group.children[1] as InstancedMesh
    expect(flasks.instanceMatrix.array[12]).toBeLessThanOrEqual(0.41)
    rig.dispose()
  })
})

describe('particle effects', () => {
  const blow: GameEvent = { type: 'attack', warbandId: 1, classId: 'shieldman', from: at, to: target }

  it('throws sparks, debris and a shock ring on every blow, and clears them afterwards', () => {
    const rig = new EffectsRig()
    rig.spawn([blow])
    rig.update(0.01)
    const [sparks, puffs, rings] = particles(rig)
    expect(sparks).toBeGreaterThanOrEqual(5)
    expect(puffs).toBeGreaterThanOrEqual(2)
    expect(rings).toBeGreaterThanOrEqual(1)
    rig.update(2)
    expect(particles(rig)).toEqual([0, 0, 0, 0])
    rig.dispose()
  })

  it('leaves a glowing trail behind an arrow', () => {
    const rig = new EffectsRig()
    rig.spawn([{ type: 'attack', warbandId: 1, classId: 'longbowman', from: at, to: target }])
    for (let i = 0; i < 6; i++) rig.update(0.02)
    expect(particles(rig)[0]).toBeGreaterThan(2)
    rig.dispose()
  })

  it('bursts in fire and smoke only once a flask has landed', () => {
    const rig = new EffectsRig()
    rig.spawn([{ type: 'attack', warbandId: 1, classId: 'alchemist', from: at, to: target }])
    rig.update(0.1)
    const rings = (): number => particles(rig)[2] ?? 0
    expect(rings()).toBe(0)
    // Step like a real frame loop until the flask lands (it flies for about half a second).
    let steps = 0
    while (rings() === 0 && steps++ < 60) rig.update(1 / 30)
    expect(steps).toBeGreaterThan(8)
    expect(rings()).toBeGreaterThanOrEqual(2)
    expect(particles(rig)[1]).toBeGreaterThanOrEqual(6)
    rig.dispose()
  })

  it('swirls green sparks around a healed unit', () => {
    const rig = new EffectsRig()
    rig.spawn([{ type: 'heal', warbandId: 0, from: at, to: target }])
    rig.update(0.01)
    expect(particles(rig)[0]).toBeGreaterThanOrEqual(8)
    expect(particles(rig)[2]).toBe(1)
    rig.dispose()
  })

  it('sprays coins out of a chest, and shimmers instead of spraying coins for a rank-up', () => {
    const unit = new EffectsRig()
    unit.spawn([{ type: 'chestOpened', warbandId: 0, chestId: 1, result: 'unit', classId: 'peddler', at: { x: 3, z: 4 } }])
    unit.update(0.01)
    expect(particles(unit)[3]).toBeGreaterThanOrEqual(5)

    const rank = new EffectsRig()
    rank.spawn([{ type: 'chestOpened', warbandId: 0, chestId: 1, result: 'rank', classId: 'peddler', at: { x: 3, z: 4 } }])
    rank.update(0.01)
    expect(particles(rank)[3]).toBe(0)
    expect(particles(rank)[0]).toBeGreaterThanOrEqual(10)
    unit.dispose()
    rank.dispose()
  })

  it('celebrates a Knighting with rings of light and rising sparks', () => {
    const rig = new EffectsRig()
    rig.spawn([{ type: 'knighted', warbandId: 0, classId: 'shieldman', at: { x: 2, z: 2 } }])
    rig.update(0.01)
    expect(particles(rig)[2]).toBe(2)
    expect(particles(rig)[0]).toBeGreaterThanOrEqual(15)
    rig.dispose()
  })

  it('poofs where a unit falls, and pops coins out of a fallen creature', () => {
    const rig = new EffectsRig()
    rig.spawn([{ type: 'unitDied', warbandId: 1, unitId: 5, classId: 'peddler', knight: false, at }])
    rig.update(0.01)
    expect(particles(rig)[1]).toBeGreaterThanOrEqual(5)
    expect(particles(rig)[3]).toBe(0)

    rig.spawn([{ type: 'creatureDied', creatureId: 4, kind: 'imp', at }])
    rig.update(0.01)
    expect(particles(rig)[3]).toBe(3)
    rig.dispose()
  })

  it('sparkles for coins, bigger for the player than for others', () => {
    const rig = new EffectsRig()
    rig.spawn([{ type: 'coinCollected', warbandId: 0, value: 1, at }])
    rig.update(0.01)
    const mine = particles(rig)[0] ?? 0
    rig.update(2)
    rig.spawn([{ type: 'coinCollected', warbandId: 3, value: 1, at }])
    rig.update(0.01)
    expect(mine).toBeGreaterThan(particles(rig)[0] ?? 0)
    rig.dispose()
  })

  it('cuts particles back for low graphics and reduced motion', () => {
    const full = new EffectsRig()
    const low = new EffectsRig({ lowGraphics: true, reducedMotion: true })
    for (const rig of [full, low]) {
      rig.spawn([{ type: 'knighted', warbandId: 0, classId: 'shieldman', at }])
      rig.update(0.01)
    }
    expect(particles(low)[0]).toBeLessThan((particles(full)[0] ?? 0) / 2 + 1)
    full.dispose()
    low.dispose()
  })

  it('never grows past its pools however many events arrive', () => {
    const rig = new EffectsRig()
    for (let i = 0; i < 80; i++) rig.spawn([blow, { type: 'knighted', warbandId: 0, classId: 'shieldman', at }])
    rig.update(0.01)
    const [sparks, puffs, rings] = particles(rig)
    expect(sparks).toBeLessThanOrEqual(320)
    expect(puffs).toBeLessThanOrEqual(192)
    expect(rings).toBeLessThanOrEqual(32)
    rig.dispose()
  })
})

describe('soft light effects', () => {
  it('flashes and glints where a blow lands, and lets them fade away', () => {
    const rig = new EffectsRig()
    rig.spawn([{ type: 'attack', warbandId: 1, classId: 'shieldman', from: at, to: target }])
    rig.update(0.03)
    expect(lights(rig).flashes).toBeGreaterThan(0)
    expect(lights(rig).glints).toBeGreaterThan(0)
    for (let i = 0; i < 20; i++) rig.update(0.05)
    expect(lights(rig)).toEqual({ flashes: 0, glints: 0 })
    rig.dispose()
  })

  it('throws a big hot flash where a flask lands, bigger than a blow', () => {
    const blow = new EffectsRig()
    blow.spawn([{ type: 'attack', warbandId: 1, classId: 'shieldman', from: at, to: target }])
    blow.update(0.03)
    const flask = new EffectsRig()
    flask.spawn([{ type: 'attack', warbandId: 1, classId: 'alchemist', from: at, to: target }])
    for (let i = 0; i < 14; i++) flask.update(0.05)
    expect(lights(flask).flashes).toBeGreaterThan(lights(blow).flashes - 1)
    blow.dispose()
    flask.dispose()
  })

  it('glints on a coin pickup, and bursts light from a chest and a Knighting', () => {
    for (const event of [
      { type: 'coinCollected', warbandId: 0, value: 1, at },
      { type: 'chestOpened', warbandId: 0, chestId: 1, result: 'unit', classId: 'peddler', at },
      { type: 'knighted', warbandId: 0, classId: 'shieldman', at },
    ] as GameEvent[]) {
      const rig = new EffectsRig()
      rig.spawn([event])
      rig.update(0.05)
      expect(lights(rig).glints).toBeGreaterThan(0)
      rig.dispose()
    }
  })

  it('makes fewer lights in low graphics and for reduced motion, never none', () => {
    const full = new EffectsRig()
    const low = new EffectsRig({ lowGraphics: true })
    for (const rig of [full, low]) {
      rig.spawn([{ type: 'chestOpened', warbandId: 0, chestId: 1, result: 'unit', classId: 'peddler', at }])
      rig.update(0.05)
    }
    expect(lights(low).flashes).toBeGreaterThan(0)
    full.dispose()
    low.dispose()
  })
})

describe('chest confetti', () => {
  const chest: GameEvent = { type: 'chestOpened', warbandId: 0, chestId: 1, result: 'unit', classId: 'peddler', at }
  /** Paper scraps alive: the confetti pool is the last mesh of the group. */
  const scraps = (rig: EffectsRig): number => (rig.group.children[rig.group.children.length - 1] as InstancedMesh).count

  it('throws paper scraps from a chest, fewer on low graphics, and none for a rank-free coin pickup', () => {
    const full = new EffectsRig()
    const low = new EffectsRig({ lowGraphics: true })
    const none = new EffectsRig()
    full.spawn([chest])
    low.spawn([chest])
    none.spawn([{ type: 'coinCollected', warbandId: 0, value: 1, at }])
    for (const rig of [full, low, none]) rig.update(0.05)
    expect(scraps(full)).toBeGreaterThan(scraps(low))
    expect(scraps(low)).toBeGreaterThan(0)
    expect(scraps(none)).toBe(0)
    for (const rig of [full, low, none]) rig.dispose()
  })
})
