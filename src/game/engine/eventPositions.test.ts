import { describe, expect, it } from 'vitest'
import { createMatch } from './create'
import { drainEvents, stepMatch } from './step'
import { applyKnighting, makeUnit } from './units'

describe('event positions for effects', () => {
  it('reports where a coin was picked up', () => {
    const state = createMatch({ seed: 3, playerClass: 'peddler' })
    const player = state.warbands[0]
    if (!player) throw new Error('no player')
    state.coins = [{ id: 9001, pos: { x: player.leader.x + 0.5, z: player.leader.z }, value: 2 }]
    stepMatch(state, new Map())
    const event = drainEvents(state).find((e) => e.type === 'coinCollected' && e.warbandId === 0)
    expect(event).toMatchObject({ type: 'coinCollected', value: 2, at: { x: player.leader.x + 0.5, z: player.leader.z } })
  })

  it('reports where three units were joined into a Knight', () => {
    const state = createMatch({ seed: 3, playerClass: 'shieldman' })
    const warband = state.warbands[0]
    if (!warband) throw new Error('no player')
    warband.units = [0, 3, 6].map((x) => makeUnit(state, warband, 'shieldman', false, { x, z: 4 }))
    applyKnighting(state, warband)
    const event = drainEvents(state).find((e) => e.type === 'knighted')
    expect(event).toMatchObject({ type: 'knighted', classId: 'shieldman', at: { x: 3, z: 4 } })
  })
})
