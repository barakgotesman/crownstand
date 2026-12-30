import { describe, expect, it } from 'vitest'
import type { InstancedMesh } from 'three'
import { createMatch } from '@/game/engine/create'
import { PropRig } from '@/game/rendering/propRig'

describe('PropRig', () => {
  it('draws every coin and chest, and builds the creatures of the biome', () => {
    const state = createMatch({ seed: 9, playerClass: 'peddler' })
    const rig = new PropRig(state.map.biome)
    rig.draw(state, 0, 1 / 60)

    const [coins, chestBases, chestLids, ...creatureMeshes] = rig.group.children as InstancedMesh[]
    expect(coins?.count).toBe(state.coins.length)
    expect(chestBases?.count).toBe(state.chests.length)
    expect(chestLids?.count).toBe(state.chests.length)
    expect(creatureMeshes.length).toBeGreaterThan(4)
    expect(creatureMeshes.some((mesh) => mesh.count > 0)).toBe(true)
    rig.dispose()
  })

  it('builds the creature meshes from the first match when no biome is given', () => {
    const state = createMatch({ seed: 9, playerClass: 'peddler' })
    const rig = new PropRig()
    expect(rig.group.children.length).toBe(3)
    rig.draw(state, 0, 1 / 60)
    expect(rig.group.children.length).toBeGreaterThan(3)
    rig.dispose()
  })

  it('stops drawing coins once they are collected', () => {
    const state = createMatch({ seed: 9, playerClass: 'peddler' })
    const rig = new PropRig()
    state.coins.length = 0
    rig.draw(state, 0, 1 / 60)
    expect((rig.group.children[0] as InstancedMesh).count).toBe(0)
    rig.dispose()
  })

  it('keeps an opened chest on screen while its lid flips, then removes it', () => {
    const state = createMatch({ seed: 9, playerClass: 'peddler' })
    const rig = new PropRig()
    const [, bases] = rig.group.children as InstancedMesh[]
    const before = state.chests.length
    const chest = state.chests.pop()
    if (!chest) throw new Error('no chest')
    rig.observe([{ type: 'chestOpened', warbandId: 0, chestId: chest.id, result: 'unit', classId: 'peddler', at: chest.pos }])
    rig.draw(state, 0, 0.1)
    // The engine already removed it, yet the view still draws it, lid mid-flip.
    expect(bases?.count).toBe(before)
    rig.draw(state, 0, 2)
    rig.draw(state, 0, 0.01)
    expect(bases?.count).toBe(before - 1)
    rig.dispose()
  })
})
