import { describe, expect, it } from 'vitest'
import { chestLabels, labelSignature, LABEL_RANGE, LABEL_SLOTS } from '@/features/match/chestPrices'
import { MATCH } from '@/game/config/match'
import { chestPrice, tryOpenChest } from '@/game/engine/chests'
import { createMatch } from '@/game/engine/create'
import { drainEvents } from '@/game/engine/step'
import type { GameState } from '@/game/engine/types'
import { makeUnit } from '@/game/engine/units'

/** A match where the player stands at the origin with `chests` placed at the given x offsets. */
function arenaWithChests(xs: number[]): GameState {
  const state = createMatch({ seed: 4, playerClass: 'shieldman', biome: 'kingsmead' })
  const player = state.warbands[0]
  if (!player) throw new Error('no player')
  player.leader = { x: 0, z: 0 }
  player.units.forEach((u) => (u.pos = { x: 0, z: 0 }))
  state.chests = xs.map((x, i) => ({ id: 100 + i, pos: { x, z: 0 } }))
  return state
}

describe('chestLabels', () => {
  it('shows nearest chests first, at most a few, and none out of range', () => {
    const state = arenaWithChests([5.5, 2, 3, 4, LABEL_RANGE + 5])
    const labels = chestLabels(state, 0)
    expect(labels).toHaveLength(LABEL_SLOTS)
    expect(labels.map((l) => l.pos.x)).toEqual([2, 3, 4])
  })

  it('prices chests by the warband size and says when the player is short', () => {
    const state = arenaWithChests([5])
    const player = state.warbands[0]
    if (!player) throw new Error('no player')
    player.coin = 2
    const [label] = chestLabels(state, 0)
    expect(label).toMatchObject({ state: 'short', price: chestPrice(1), missing: chestPrice(1) - 2 })
  })

  it('is affordable when the player can pay but is not yet in reach', () => {
    const state = arenaWithChests([5])
    const player = state.warbands[0]
    if (!player) throw new Error('no player')
    player.coin = 99
    expect(chestLabels(state, 0)[0]).toMatchObject({ state: 'affordable', missing: 0 })
  })

  it('says it is opening when the player can pay and is in reach', () => {
    const state = arenaWithChests([MATCH.chestReachRadius - 0.5])
    const player = state.warbands[0]
    if (!player) throw new Error('no player')
    player.coin = 99
    expect(chestLabels(state, 0)[0]?.state).toBe('opening')
  })

  it('says the warband is full when a chest could give nothing', () => {
    const state = arenaWithChests([MATCH.chestReachRadius - 0.5])
    const player = state.warbands[0]
    if (!player) throw new Error('no player')
    player.coin = 99
    while (player.units.length < MATCH.maxUnits) player.units.push(makeUnit(state, player, 'shieldman', false, player.leader))
    for (const id of Object.keys(player.ranks) as (keyof typeof player.ranks)[]) player.ranks[id] = MATCH.maxRank
    expect(chestLabels(state, 0)[0]?.state).toBe('full')
  })

  it('shows nothing for a routed warband or a missing one', () => {
    const state = arenaWithChests([3])
    const player = state.warbands[0]
    if (!player) throw new Error('no player')
    player.routed = true
    expect(chestLabels(state, 0)).toEqual([])
    expect(chestLabels(state, 999)).toEqual([])
  })

  it('gives a signature that changes only when what the label shows changes', () => {
    const state = arenaWithChests([5])
    const player = state.warbands[0]
    if (!player) throw new Error('no player')
    player.coin = 0
    const [a] = chestLabels(state, 0)
    const [b] = chestLabels(state, 0)
    expect(labelSignature(a ?? null)).toBe(labelSignature(b ?? null))
    player.coin = 1
    expect(labelSignature(chestLabels(state, 0)[0] ?? null)).not.toBe(labelSignature(a ?? null))
    expect(labelSignature(null)).toBe('')
  })
})

describe('chestOpened event', () => {
  it('carries where the chest stood, so the view can flip its lid and burst coin there', () => {
    const state = arenaWithChests([1.5])
    const player = state.warbands[0]
    if (!player) throw new Error('no player')
    player.coin = 99
    expect(tryOpenChest(state, player)).toBe(true)
    const opened = drainEvents(state).find((e) => e.type === 'chestOpened')
    expect(opened).toMatchObject({ type: 'chestOpened', chestId: 100, at: { x: 1.5, z: 0 } })
    expect(state.chests).toHaveLength(0)
  })
})
