import { describe, expect, it } from 'vitest'
import type { InstancedMesh } from 'three'
import { createMatch } from '@/game/engine/create'
import { makeUnit } from '@/game/engine/units'
import { UnitRig } from '@/game/rendering/unitRig'

/** Draw-call budget for the whole match from the performance targets. */
const DRAW_CALLS = 150

describe('UnitRig', () => {
  it('draws one base per unit and stays well inside the draw-call budget', () => {
    const state = createMatch({ seed: 5, playerClass: 'shieldman' })
    const rig = new UnitRig()
    rig.draw(state, 0, 1 / 60)

    const units = state.warbands.reduce((sum, w) => sum + w.units.length, 0)
    expect(rig.drawn.units).toBe(units)
    expect(rig.group.children.length).toBeLessThan(DRAW_CALLS / 2)
    rig.dispose()
  })

  it('adds studs for rank 2, a shoulder plate for rank 3 and a crown for each Knight', () => {
    const state = createMatch({ seed: 5, playerClass: 'shieldman' })
    const warband = state.warbands[0]
    if (!warband) throw new Error('no player warband')
    const rig = new UnitRig()

    rig.draw(state, 0, 1 / 60)
    expect(rig.drawn).toMatchObject({ studs: 0, pauldrons: 0, knights: 0 })

    warband.ranks.shieldman = 2
    rig.draw(state, 0, 1 / 60)
    const studsAtRankTwo = rig.drawn.studs
    expect(studsAtRankTwo).toBeGreaterThan(0)
    expect(rig.drawn.pauldrons).toBe(0)

    warband.ranks.shieldman = 3
    warband.units.push(makeUnit(state, warband, 'shieldman', true, warband.leader))
    rig.draw(state, 0, 1 / 60)
    expect(rig.drawn.studs).toBeGreaterThan(studsAtRankTwo)
    expect(rig.drawn.pauldrons).toBeGreaterThan(0)
    expect(rig.drawn.knights).toBe(1)
    rig.dispose()
  })

  it('gives routed warbands no instances', () => {
    const state = createMatch({ seed: 5, playerClass: 'shieldman' })
    for (const warband of state.warbands) warband.routed = true
    const rig = new UnitRig()
    rig.draw(state, 0, 1 / 60)
    expect(rig.drawn.units).toBe(0)
    expect((rig.group.children as InstancedMesh[]).every((mesh) => mesh.count === 0)).toBe(true)
    rig.dispose()
  })
})
