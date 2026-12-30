import { describe, expect, it } from 'vitest'
import type { InstancedMesh } from 'three'
import { createMatch } from '@/game/engine/create'
import type { GameState, Unit } from '@/game/engine/types'
import { UnitRig } from '@/game/rendering/unitRig'

/** A match reduced to the player's one unit standing still at the origin. */
function loneUnit(): { state: GameState; unit: Unit } {
  const state = createMatch({ seed: 5, playerClass: 'shieldman' })
  const warband = state.warbands[0]
  const unit = warband?.units[0]
  if (!warband || !unit) throw new Error('no unit')
  state.warbands = [warband]
  unit.pos = { x: 0, z: 0 }
  unit.prev = { x: 0, z: 0 }
  return { state, unit }
}

/** Draws a number of frames so the turning has time to settle. */
function settle(rig: UnitRig, state: GameState, frames = 30): void {
  for (let i = 0; i < frames; i++) rig.draw(state, 0, 1 / 60)
}

describe('a unit fighting a target', () => {
  it('turns to face its foe, wherever the foe stands', () => {
    const { state, unit } = loneUnit()
    const rig = new UnitRig()
    unit.target = { x: 5, z: 0 }
    settle(rig, state)
    expect(rig.facingOf(unit.id)).toBeCloseTo(Math.PI / 2, 1)

    unit.target = { x: 0, z: -5 }
    settle(rig, state)
    expect(Math.abs(rig.facingOf(unit.id) ?? 0)).toBeCloseTo(Math.PI, 1)
    rig.dispose()
  })

  it('turns toward the foe faster than it turns toward where it walks', () => {
    const fighting = loneUnit()
    const walking = loneUnit()
    const a = new UnitRig()
    const b = new UnitRig()
    a.draw(fighting.state, 0, 0)
    b.draw(walking.state, 0, 0)
    const start = a.facingOf(fighting.unit.id) ?? 0

    fighting.unit.target = { x: 5, z: 0 }
    walking.unit.pos = { x: 0.05, z: 0 }
    a.draw(fighting.state, 0, 1 / 30)
    b.draw(walking.state, 0, 1 / 30)
    const turned = (rig: UnitRig, id: number): number => Math.abs(Math.atan2(Math.sin((rig.facingOf(id) ?? 0) - start), Math.cos((rig.facingOf(id) ?? 0) - start)))
    expect(turned(a, fighting.unit.id)).toBeGreaterThan(turned(b, walking.unit.id))
    a.dispose()
    b.dispose()
  })

  it('goes back to facing where it walks once the fight is over', () => {
    const { state, unit } = loneUnit()
    const rig = new UnitRig()
    unit.target = { x: 5, z: 0 }
    settle(rig, state)
    unit.target = null
    for (let i = 0; i < 60; i++) {
      unit.prev = { ...unit.pos }
      unit.pos = { x: unit.pos.x, z: unit.pos.z + 0.07 }
      rig.draw(state, 0, 1 / 60)
    }
    expect(rig.facingOf(unit.id)).toBeCloseTo(0, 1)
    rig.dispose()
  })
})

describe('a unit that is hit', () => {
  const firstMatrices = (rig: UnitRig): string[] =>
    (rig.group.children as InstancedMesh[]).map((m) => Array.from(m.instanceMatrix.array.slice(0, 16)).map((v) => v.toFixed(3)).join(','))

  it('reels back for a moment and then settles where it was', () => {
    const { state, unit } = loneUnit()
    const rig = new UnitRig()
    settle(rig, state, 90)
    const calm = firstMatrices(rig)

    rig.observe([{ type: 'attack', warbandId: 1, classId: 'shieldman', from: { x: 3, z: 0 }, to: { x: 0, z: 0 }, targetUnitId: unit.id }])
    rig.draw(state, 0, 1 / 60)
    const reeling = firstMatrices(rig)
    expect(reeling.filter((m, i) => m !== calm[i]).length).toBeGreaterThan(3)

    settle(rig, state, 60)
    expect(firstMatrices(rig).filter((m, i) => m !== calm[i]).length).toBeLessThanOrEqual(2)
    rig.dispose()
  })

  it('ignores blows that name no unit', () => {
    const { state } = loneUnit()
    const rig = new UnitRig()
    settle(rig, state, 90)
    const calm = firstMatrices(rig)
    rig.observe([{ type: 'attack', warbandId: 1, classId: 'shieldman', from: { x: 3, z: 0 }, to: { x: 0, z: 0 } }])
    rig.draw(state, 0, 1 / 60)
    expect(firstMatrices(rig).filter((m, i) => m !== calm[i]).length).toBeLessThanOrEqual(2)
    rig.dispose()
  })
})
