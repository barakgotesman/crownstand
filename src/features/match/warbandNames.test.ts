import { describe, expect, it } from 'vitest'
import type { Warband } from '@/game/engine/types'
import { createMatch } from '@/game/engine/create'
import { NEAR_ENEMY } from '@/game/rendering/healthBars'
import { TOON, UI_COLORS, WARBAND_COLORS } from '@/styles/tokens'
import { BADGE_SHIELDS, badgeFor, inkOn, NAME_SLOTS, nearbyWarbandNames } from './warbandNames'

describe('badgeFor', () => {
  it('gives every one of the ten warbands its own shield and emblem pair, so color is not needed', () => {
    const pairs = new Set(WARBAND_COLORS.map((_, id) => `${badgeFor(id).shield}-${badgeFor(id).emblem}`))
    expect(pairs.size).toBe(WARBAND_COLORS.length)
  })

  it('only uses shield outlines that exist and takes the warband color', () => {
    WARBAND_COLORS.forEach((color, id) => {
      expect(badgeFor(id).shield).toBeLessThan(BADGE_SHIELDS.length)
      expect(badgeFor(id).color).toBe(color)
    })
  })

  it('picks dark ink on light colors and parchment on dark ones', () => {
    expect(inkOn('#f0e442')).toBe(TOON.ink)
    expect(inkOn('#3b3b3b')).toBe(UI_COLORS.parchment)
  })
})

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

  it('carries the unit count and a badge for each rival', () => {
    const { state, player } = spreadMatch()
    const rival = state.warbands.find((w) => !w.isPlayer)!
    rival.leader = { ...player.leader }
    const [entry] = nearbyWarbandNames(state, player.id)
    expect(entry?.count).toBe(rival.units.length)
    expect(entry?.badge).toEqual(badgeFor(rival.id))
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
