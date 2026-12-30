import { GROUND_SPEED } from '../config/biomes'
import { MATCH } from '../config/match'
import type { GameMap } from '../mapgen/types'
import type { GameState, Vec2 } from './types'
import { dist } from './vec'

/**
 * Pushes a point out of every obstacle and the landmark so nobody walks through hedges, tombs
 * or towers. A point that walks straight at one slides along its edge instead of sticking.
 * @param pos - Point to move (mutated).
 * @param map - The arena's obstacles.
 * @param body - Radius of whatever is walking.
 */
export function pushOutOfObstacles(pos: Vec2, map: GameMap, body: number = MATCH.bodyRadius): void {
  for (const obstacle of map.obstacles) pushOutOf(pos, obstacle.pos, obstacle.radius + body)
  pushOutOf(pos, map.landmark.pos, map.landmark.radius + body)
}

/** Moves `pos` to the edge of a circle if it is inside it. */
function pushOutOf(pos: Vec2, center: Vec2, reach: number): void {
  const dx = pos.x - center.x
  const dz = pos.z - center.z
  const gap = Math.hypot(dx, dz)
  if (gap >= reach) return
  // Standing exactly on the center has no direction to leave by; pick one.
  if (gap < 1e-6) {
    pos.x = center.x + reach
    return
  }
  pos.x = center.x + (dx / gap) * reach
  pos.z = center.z + (dz / gap) * reach
}

/** How much the ground under a point speeds up or slows down walking: mire slows, ice speeds. */
export function groundSpeedFactor(map: GameMap, pos: Vec2): number {
  const patch = map.patches.find((p) => dist(pos, p.pos) <= p.radius)
  return patch ? GROUND_SPEED[patch.kind] : 1
}

/**
 * Burns units standing in an ember pit.
 * @param state - Match state.
 * @param dt - Step length in seconds.
 */
export function applyEmberDamage(state: GameState, dt: number): void {
  const pits = state.map.patches.filter((p) => p.kind === 'embers')
  if (pits.length === 0) return
  for (const warband of state.warbands) {
    if (warband.routed) continue
    for (const unit of warband.units) {
      if (pits.some((p) => dist(unit.pos, p.pos) <= p.radius)) unit.hp -= MATCH.emberDamagePerSecond * dt
    }
  }
}
