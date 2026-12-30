import { statsFor } from '../config/classes'
import type { Creature, GameState, Unit, Vec2, Warband } from './types'
import { dist } from './vec'

export type Target =
  | { kind: 'unit'; unit: Unit; warband: Warband; pos: Vec2 }
  | { kind: 'creature'; creature: Creature; pos: Vec2 }

/** The best unit of one warband within range of a point, by the same taunt-aware score. */
function bestUnitOf(state: GameState, warbandId: number, ownerId: number, from: Vec2, range: number): Target | null {
  const warband = state.warbands.find((w) => w.id === warbandId)
  if (!warband || warband.id === ownerId || warband.routed) return null
  let best: Target | null = null
  let bestScore = Infinity
  for (const unit of warband.units) {
    const d = dist(from, unit.pos)
    if (d > range) continue
    const score = d - statsFor(unit.classId, warband.ranks[unit.classId], unit.knight).taunt
    if (score < bestScore) {
      bestScore = score
      best = { kind: 'unit', unit, warband, pos: unit.pos }
    }
  }
  return best
}

/**
 * Finds the best foe within `range` of a point: rival units and wild creatures.
 * Units with taunt (Shieldmen) count as closer than they are, so they take hits first.
 * @param state - Match state.
 * @param ownerId - Warband looking for a foe; its own units are skipped.
 * @param from - Where the attacker stands.
 * @param range - Largest real distance to a foe.
 * @param focusId - Enemy warband to fight first: when any of its units is in range, the best of them
 *   is chosen over everything else.
 * @returns The chosen target, or null when nothing is in range.
 */
export function nearestEnemy(state: GameState, ownerId: number, from: Vec2, range: number, focusId: number | null = null): Target | null {
  const focused = focusId === null ? null : bestUnitOf(state, focusId, ownerId, from, range)
  if (focused) return focused
  let best: Target | null = null
  let bestScore = Infinity

  for (const warband of state.warbands) {
    if (warband.id === ownerId || warband.routed) continue
    for (const unit of warband.units) {
      const d = dist(from, unit.pos)
      if (d > range) continue
      const taunt = statsFor(unit.classId, warband.ranks[unit.classId], unit.knight).taunt
      const score = d - taunt
      if (score < bestScore) {
        bestScore = score
        best = { kind: 'unit', unit, warband, pos: unit.pos }
      }
    }
  }

  for (const creature of state.creatures) {
    const d = dist(from, creature.pos)
    if (d <= range && d < bestScore) {
      bestScore = d
      best = { kind: 'creature', creature, pos: creature.pos }
    }
  }
  return best
}
