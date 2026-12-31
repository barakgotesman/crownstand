import { describe, expect, it } from 'vitest'
import type { GameEvent } from '../engine/types'
import { HEAL_CAPACITY, HealRig } from './healRig'

const heal: GameEvent = { type: 'heal', warbandId: 0, from: { x: 0, z: 0 }, to: { x: 3, z: 1 } }
const grove: GameEvent = { ...heal, knight: true }

describe('HealRig', () => {
  it('is a single draw call', () => {
    const rig = new HealRig()
    expect(rig.group.children).toHaveLength(1)
    rig.dispose()
  })

  it('shows motes and a ring for a heal, and ignores other events', () => {
    const rig = new HealRig()
    rig.spawn([{ type: 'tideStarted' }, { type: 'coinCollected', warbandId: 0, value: 1, at: { x: 0, z: 0 } }])
    expect(rig.alive).toBe(0)
    rig.spawn([heal])
    expect(rig.alive).toBeGreaterThan(5)
    rig.dispose()
  })

  it('adds a wide ring when a Knight of the Grove heals', () => {
    const plain = new HealRig()
    const knight = new HealRig()
    plain.spawn([heal])
    knight.spawn([grove])
    expect(knight.alive).toBeGreaterThan(plain.alive)
    plain.dispose()
    knight.dispose()
  })

  it('uses about half the leaves in low graphics', () => {
    const full = new HealRig()
    const low = new HealRig({ lowGraphics: true })
    full.spawn([grove])
    low.spawn([grove])
    expect(low.alive).toBeLessThan(full.alive * 0.6)
    full.dispose()
    low.dispose()
  })

  it('lets the leaves fade away and never exceeds its capacity', () => {
    const rig = new HealRig()
    rig.spawn(Array.from({ length: 40 }, () => grove))
    expect(rig.alive).toBeLessThanOrEqual(HEAL_CAPACITY)
    for (let i = 0; i < 120; i++) rig.update(1 / 60)
    expect(rig.alive).toBe(0)
    rig.dispose()
  })

  it('cuts back under reduced motion', () => {
    const full = new HealRig()
    const calm = new HealRig({ reducedMotion: true })
    full.spawn([heal])
    calm.spawn([heal])
    expect(calm.alive).toBeLessThan(full.alive)
    full.dispose()
    calm.dispose()
  })
})
