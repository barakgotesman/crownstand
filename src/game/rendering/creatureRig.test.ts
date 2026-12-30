import { describe, expect, it } from 'vitest'
import { Group, type InstancedMesh } from 'three'
import { BIOME_IDS, biomeCreatureKinds } from '../config/biomes'
import { CREATURES } from '../config/match'
import { createMatch } from '../engine/create'
import type { GameState } from '../engine/types'
import { CreatureRig } from './creatureRig'
import { buildCreatureModel } from './models/creatures'

/** Instances across all meshes of a group. */
function instances(group: Group): number {
  return (group.children as InstancedMesh[]).reduce((sum, mesh) => sum + mesh.count, 0)
}

/** How many instances a match's living creatures should cost: one per part of each. */
function expectedInstances(state: GameState): number {
  return state.creatures.reduce((sum, c) => {
    const parts = Object.values(buildCreatureModel(c.kind).parts)
    for (const part of parts) part?.geometry.dispose()
    return sum + parts.length
  }, 0)
}

/** True when every matrix drawn so far is made of real numbers. */
function finite(group: Group): boolean {
  return (group.children as InstancedMesh[]).every((mesh) => mesh.instanceMatrix.array.slice(0, mesh.count * 16).every(Number.isFinite))
}

describe.each(BIOME_IDS)('CreatureRig in %s', (biome) => {
  const state = createMatch({ seed: 14, playerClass: 'herbalist', biome })

  it('builds meshes only for the creatures of the biome, in a few draw calls', () => {
    const group = new Group()
    const rig = new CreatureRig(biomeCreatureKinds(biome), group)
    expect(group.children.length).toBeGreaterThan(4)
    expect(group.children.length).toBeLessThanOrEqual(14)
    rig.dispose()
    expect(group.children.length).toBe(0)
  })

  it('draws every creature of the match as all of its parts', () => {
    const group = new Group()
    const rig = new CreatureRig(biomeCreatureKinds(biome), group)
    rig.draw(state, 0, 1 / 60, state.time)
    expect(instances(group)).toBe(expectedInstances(state))
    rig.dispose()
  })
})

describe('CreatureRig states', () => {
  it('keeps every matrix finite through running, biting and being hurt', () => {
    const state = createMatch({ seed: 14, playerClass: 'herbalist', biome: 'ashenKeep' })
    const group = new Group()
    const rig = new CreatureRig(biomeCreatureKinds('ashenKeep'), group)
    const creature = state.creatures[0]
    const unit = state.warbands[0]?.units[0]
    if (!creature || !unit) throw new Error('missing creature or unit')

    rig.draw(state, 0, 1 / 60, 0)
    // Prey walks up: the creature runs, then bites, then is hurt.
    unit.pos = { x: creature.pos.x + 3, z: creature.pos.z }
    for (let i = 0; i < 20; i++) {
      creature.prev = { ...creature.pos }
      creature.pos = { x: creature.pos.x + 0.1, z: creature.pos.z }
      rig.draw(state, 0.5, 1 / 60, i / 60)
      expect(finite(group)).toBe(true)
    }
    creature.cooldown = CREATURES[creature.kind].cooldown
    creature.hp -= 3
    rig.draw(state, 0.5, 1 / 60, 1)
    expect(finite(group)).toBe(true)
    rig.dispose()
  })

  it('shows a creature tipping over after it dies, then removes it', () => {
    const state = createMatch({ seed: 14, playerClass: 'herbalist', biome: 'kingsmead' })
    const group = new Group()
    const rig = new CreatureRig(biomeCreatureKinds('kingsmead'), group)
    rig.draw(state, 0, 1 / 60, 0)
    const before = instances(group)

    const dead = state.creatures.pop()
    if (!dead) throw new Error('no creature')
    rig.observe([{ type: 'creatureDied', creatureId: dead.id, kind: dead.kind, at: dead.pos }])
    rig.draw(state, 0, 1 / 60, 0.1)
    expect(instances(group)).toBe(before)
    expect(finite(group)).toBe(true)

    rig.draw(state, 0, 2, 2)
    rig.draw(state, 0, 1 / 60, 2.1)
    expect(instances(group)).toBeLessThan(before)
    rig.dispose()
  })
})
