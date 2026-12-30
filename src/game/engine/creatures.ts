import { CREATURES } from '../config/match'
import { pushOutOfObstacles } from './ground'
import { stepAround } from './navigation'
import type { GameState, Unit } from './types'
import { dist } from './vec'

/**
 * Wild creatures chase and bite the nearest unit that strays within their aggro range.
 * @param state - Match state.
 * @param dt - Step length in seconds.
 */
export function updateCreatures(state: GameState, dt: number): void {
  for (const creature of state.creatures) {
    const stats = CREATURES[creature.kind]
    creature.cooldown = Math.max(0, creature.cooldown - dt)

    let prey: Unit | null = null
    let bestDist: number = stats.aggro
    for (const warband of state.warbands) {
      if (warband.routed) continue
      for (const unit of warband.units) {
        const d = dist(creature.pos, unit.pos)
        if (d <= bestDist) {
          bestDist = d
          prey = unit
        }
      }
    }
    if (!prey) continue

    if (bestDist > stats.reach) {
      stepAround(state.map, creature.pos, prey.pos, stats.speed * dt)
      pushOutOfObstacles(creature.pos, state.map)
    } else if (creature.cooldown === 0) {
      prey.hp -= stats.damage
      creature.cooldown = stats.cooldown
      state.events.push({
        type: 'attack',
        warbandId: null,
        classId: creature.kind,
        from: { ...creature.pos },
        to: { ...prey.pos },
      })
    }
  }
}
