import { describe, expect, it } from 'vitest'
import type { InstancedMesh } from 'three'
import { createMatch } from '../engine/create'
import { ShadowRig } from './shadowRig'

const drawn = (rig: ShadowRig): number => (rig.group.children[0] as InstancedMesh).count

describe('ShadowRig', () => {
  it('draws one shadow for every obstacle, the landmark and everything that moves, in one draw call', () => {
    const state = createMatch({ seed: 7, playerClass: 'shieldman', biome: 'kingsmead' })
    const rig = new ShadowRig(state.map)
    expect(rig.group.children).toHaveLength(1)

    rig.draw(state, 0)
    const units = state.warbands.reduce((sum, w) => sum + w.units.length, 0)
    const expected = state.map.obstacles.length + 1 + units + state.creatures.length + state.chests.length
    expect(drawn(rig)).toBe(expected)
    rig.dispose()
  })

  it('drops the shadow of a chest that was opened and of a routed warband', () => {
    const state = createMatch({ seed: 7, playerClass: 'shieldman', biome: 'kingsmead' })
    const rig = new ShadowRig(state.map)
    rig.draw(state, 0)
    const before = drawn(rig)

    state.chests.pop()
    const rival = state.warbands.find((w) => !w.isPlayer)
    if (!rival) throw new Error('no rival')
    const lost = rival.units.length
    rival.routed = true
    rig.draw(state, 0)
    expect(drawn(rig)).toBe(before - 1 - lost)
    rig.dispose()
  })

  it('keeps the fixed shadows when the moving ones come and go', () => {
    const state = createMatch({ seed: 7, playerClass: 'shieldman', biome: 'wyrmpass' })
    const rig = new ShadowRig(state.map)
    state.warbands.forEach((w) => (w.routed = true))
    state.creatures = []
    state.chests = []
    rig.draw(state, 0)
    expect(drawn(rig)).toBe(state.map.obstacles.length + 1)
    rig.dispose()
  })

  it('fades to nothing at the rim of the disc so the edge is soft', () => {
    const state = createMatch({ seed: 7, playerClass: 'shieldman' })
    const rig = new ShadowRig(state.map)
    const mesh = rig.group.children[0] as InstancedMesh
    const colors = mesh.geometry.getAttribute('color')
    expect(colors.itemSize).toBe(4)
    expect(colors.getW(0)).toBeGreaterThan(0.3)
    expect(colors.getW(colors.count - 1)).toBeCloseTo(0, 5)
    rig.dispose()
  })
})
