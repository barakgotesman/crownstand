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

/** Counts per mesh: arrows, flasks, sparks. */
function counts(rig: EffectsRig): number[] {
  return (rig.group.children as InstancedMesh[]).map((mesh) => mesh.count)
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
