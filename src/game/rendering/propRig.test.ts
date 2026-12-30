import { describe, expect, it } from 'vitest'
import type { InstancedMesh } from 'three'
import { createMatch } from '@/game/engine/create'
import { PropRig } from '@/game/rendering/propRig'

describe('PropRig', () => {
  it('draws every coin and chest, and a body and head for each creature', () => {
    const state = createMatch({ seed: 9, playerClass: 'peddler' })
    const rig = new PropRig()
    rig.draw(state, 0, 1 / 60)

    const counts = (rig.group.children as InstancedMesh[]).map((mesh) => mesh.count)
    const [coins, chestBases, chestLids, imps, boarBodies, boarHeads] = counts
    expect(coins).toBe(state.coins.length)
    expect(chestBases).toBe(state.chests.length)
    expect(chestLids).toBe(state.chests.length)
    expect(imps).toBe(state.creatures.filter((c) => c.kind === 'imp').length)
    expect(boarBodies).toBe(state.creatures.filter((c) => c.kind === 'boar').length)
    expect(boarHeads).toBe(boarBodies)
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
})
