import { describe, expect, it } from 'vitest'
import { createBots } from '@/game/ai/bot'
import { MATCH } from '@/game/config/match'
import { createMatch } from '@/game/engine/create'
import { stepMatch } from '@/game/engine/step'
import type { GameState } from '@/game/engine/types'

/** Plays a whole bot-only match headless and returns the final state. */
function playBotMatch(seed: number): GameState {
  const state = createMatch({ seed, playerClass: null })
  const bots = createBots(seed)
  while (!state.ended) {
    stepMatch(state, bots.think(state))
    state.events.length = 0
  }
  return state
}

describe('headless bot matches', () => {
  // Ten whole matches are heavy work, so give them room when the whole suite runs in parallel.
  it('always finish with exactly one winner', { timeout: 30_000 }, () => {
    for (let seed = 1; seed <= 10; seed++) {
      const state = playBotMatch(seed)
      const winners = state.warbands.filter((w) => w.placement === 1)
      expect(winners).toHaveLength(1)
      expect(state.winnerId).toBe(winners[0]?.id)
      expect(state.time).toBeLessThanOrEqual(MATCH.maxSeconds)
    }
  })

  it('give every warband a distinct placement', () => {
    const state = playBotMatch(11)
    const placements = state.warbands.map((w) => w.placement).sort((a, b) => a - b)
    expect(placements).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })

  it('are deterministic for a seed', () => {
    const a = playBotMatch(12)
    const b = playBotMatch(12)
    expect(a.winnerId).toBe(b.winnerId)
    expect(a.tick).toBe(b.tick)
  })

  it('rarely rout anyone in the first 20 seconds, on average over many maps', { timeout: 30_000 }, () => {
    // One seed is luck; the balance goal is about the typical match. Milestone 8 tunes it further.
    const seeds = Array.from({ length: 20 }, (_, i) => i + 1)
    const routed = seeds.map((seed) => {
      const state = createMatch({ seed, playerClass: null })
      const bots = createBots(seed)
      while (state.time < 20) {
        stepMatch(state, bots.think(state))
        state.events.length = 0
      }
      return state.warbands.filter((w) => w.routed).length
    })
    expect(routed.reduce((sum, n) => sum + n, 0) / seeds.length).toBeLessThanOrEqual(2)
  })
})
