import { TIDE } from '../config/match'
import type { GameState } from './types'
import { clamp, dist } from './vec'

/**
 * Updates the safe circle for the current time: calm, then a steady shrink toward the
 * final center, then sudden death when the circle collapses.
 * @param state - Match state; emits 'tideStarted' and 'suddenDeath' once each.
 */
export function updateTide(state: GameState): void {
  const { tide, time } = state
  const progress = clamp((time - TIDE.calmSeconds) / (TIDE.shrinkEndSeconds - TIDE.calmSeconds), 0, 1)
  tide.radius = state.arenaRadius + (TIDE.finalRadius - state.arenaRadius) * progress
  tide.center.x = tide.finalCenter.x * progress
  tide.center.z = tide.finalCenter.z * progress

  if (!tide.active && time >= TIDE.calmSeconds) {
    tide.active = true
    state.events.push({ type: 'tideStarted' })
  }
  if (time >= TIDE.suddenDeathSeconds) {
    const collapse = clamp((time - TIDE.suddenDeathSeconds) / TIDE.collapseSeconds, 0, 1)
    tide.radius = TIDE.finalRadius * (1 - collapse)
    if (!tide.suddenDeath) {
      tide.suddenDeath = true
      state.events.push({ type: 'suddenDeath' })
    }
  }
}

/**
 * Burns every unit outside the safe circle, the player's included.
 * @param state - Match state.
 * @param dt - Step length in seconds.
 */
export function applyTideDamage(state: GameState, dt: number): void {
  const { tide } = state
  const factor = tide.suddenDeath ? TIDE.suddenDeathDamageFactor : 1
  for (const warband of state.warbands) {
    warband.burning = false
    if (warband.routed) continue
    for (const unit of warband.units) {
      if (dist(unit.pos, tide.center) <= tide.radius) continue
      unit.hp -= TIDE.damagePerSecond * factor * dt
      warband.burning = true
    }
  }
}
