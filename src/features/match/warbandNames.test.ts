import { describe, expect, it } from 'vitest'
import type { Warband } from '@/game/engine/types'
import { createMatch } from '@/game/engine/create'
import { NEAR_ENEMY } from '@/game/rendering/healthBars'
import { NAME_SLOTS, nearbyWarbandNames } from './warbandNames'

/** A match with every rival moved far from the player, so each test places only the rivals it needs. */
function spreadMatch() {
  const state = createMatch({ seed: 2, playerClass: 'shieldman' })
  const player = state.warbands.find((w) => w.isPlayer)!
  for (const w of state.warbands) if (!w.isPlayer) w.leader = { x: player.leader.x + 1000, z: player.leader.z }
  return { state, player }
}

describe('nearbyWarbandNames', () => {
  it('names only rivals within the distance enemy health bars use', () => {
    const { state, player } = spreadMatch()
    const [near, far] = state.warbands.filter((w) => !w.isPlayer) as [Warband, Warband]
    near.leader = { x: player.leader.x + NEAR_ENEMY, z: player.leader.z }
    far.leader = { x: player.leader.x + NEAR_ENEMY + 1, z: player.leader.z }
    expect(nearbyWarbandNames(state, player.id).map((n) => n.name)).toEqual([near.name])
  })

  it('skips routed rivals and never names the player', () => {
    const { state, player } = spreadMatch()
    const rival = state.warbands.find((w) => !w.isPlayer)!
    rival.leader = { ...player.leader }
    rival.routed = true
    expect(nearbyWarbandNames(state, player.id)).toEqual([])
  })

  it('lists the nearest rivals first and no more than the pool holds', () => {
    const { state, player } = spreadMatch()
    state.warbands.filter((w) => !w.isPlayer).forEach((w, i) => {
      w.leader = { x: player.leader.x + 12 - i, z: player.leader.z }
    })
    const names = nearbyWarbandNames(state, player.id)
    expect(names).toHaveLength(NAME_SLOTS)
    expect(names[0]?.warbandId).toBe(state.warbands.filter((w) => !w.isPlayer)[8]?.id)
  })
})
