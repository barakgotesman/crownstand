import { describe, expect, it } from 'vitest'
import { createMatch } from '@/game/engine/create'
import { directionToSafety } from './safeDirection'

describe('directionToSafety', () => {
  it('is null while the warband stands on safe ground', () => {
    const state = createMatch({ seed: 4, playerClass: 'shieldman' })
    expect(directionToSafety(state, 0)).toBeNull()
  })

  it('points at the middle of the circle once the warband is outside it', () => {
    const state = createMatch({ seed: 4, playerClass: 'shieldman' })
    const player = state.warbands[0]
    if (!player) throw new Error('no player')
    state.tide.center = { x: 0, z: 0 }
    state.tide.radius = 10
    player.leader = { x: 20, z: 0 }
    const direction = directionToSafety(state, 0)
    expect(direction?.x).toBeCloseTo(-1)
    expect(direction?.z).toBeCloseTo(0)
  })
})
