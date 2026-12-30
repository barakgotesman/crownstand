import { describe, expect, it } from 'vitest'
import { createBots } from '../../ai/bot'
import { CLASS_IDS } from '../../config/classes'
import { MATCH } from '../../config/match'
import { createMatch } from '../create'
import { stepMatch } from '../step'
import { makeUnit } from '../units'

/**
 * Average milliseconds one simulation step (bots included) may take with every warband at full
 * strength. A phone has about 33 ms per frame at 30 fps, and several steps can run in one frame,
 * so the engine should stay near a millisecond. Measured on the development PC: about 1 ms with
 * eighty units, bots and obstacles. The bound is four times that so a slow or busy machine does
 * not make this flaky, yet it still catches an accidental quadratic slowdown.
 */
const MAX_STEP_MS = 4

/** Steps measured, after a warm-up so the JIT has settled. */
const STEPS = 600
const WARM_UP = 120

describe('simulation speed', () => {
  it('keeps a step with ten full warbands well inside the frame budget', { timeout: 60_000 }, () => {
    const state = createMatch({ seed: 3, playerClass: null, biome: 'kingsmead' })
    // Fill every warband to the unit cap, which is the heaviest case the engine allows.
    for (const warband of state.warbands) {
      while (warband.units.length < MATCH.maxUnits) {
        const classId = CLASS_IDS[warband.units.length % CLASS_IDS.length] ?? 'shieldman'
        warband.units.push(makeUnit(state, warband, classId, false, warband.leader))
      }
    }
    const bots = createBots(3)
    // Keep everyone alive and the Tide away, so every step does the same amount of work.
    const step = (): void => {
      stepMatch(state, bots.think(state))
      state.events.length = 0
      for (const warband of state.warbands) for (const unit of warband.units) unit.hp = unit.maxHp
      state.time = Math.min(state.time, 10)
    }
    for (let i = 0; i < WARM_UP; i++) step()

    const started = performance.now()
    for (let i = 0; i < STEPS; i++) step()
    const perStep = (performance.now() - started) / STEPS
    expect(perStep).toBeLessThan(MAX_STEP_MS)
  })
})
