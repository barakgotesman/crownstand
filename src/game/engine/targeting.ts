import { statsFor } from '../config/classes'
import type { Creature, GameState, Unit, Vec2, Warband } from './types'
import { dist } from './vec'

export type Target =
  | { kind: 'unit'; unit: Unit; warband: Warband; pos: Vec2 }
  | { kind: 'creature'; creature: Creature; pos: Vec2 }

/**
 * Finds the best foe within `range` of a point: rival units and wild creatures.
 * Units with taunt (Shieldmen) count as closer than they are, so they take hits first.
 * @param state - Match state.
 * @param ownerId - Warband looking for a foe; its own units are skipped.
 * @param from - Where the attacker stands.
 * @param range - Largest real distance to a foe.
 * @returns The chosen target, or null when nothing is in range.
 */
export function nearestEnemy(state: GameState, ownerId: number, from: Vec2, range: number): Target | null {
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
