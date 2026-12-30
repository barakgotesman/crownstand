import { statsFor } from '../config/classes'
import { MATCH } from '../config/match'
import { groundSpeedFactor, pushOutOfObstacles } from './ground'
import { reachableSlot, stepAround } from './navigation'
import { nearestEnemy } from './targeting'
import type { Command, GameState, Warband } from './types'
import { formationSlot } from './units'
import { dist, len, stepToward } from './vec'

/** Steering below this length counts as standing still. */
const DEADZONE = 0.1

/**
 * Moves the leader point and manages the March meter. A warband that moves or marches
 * cannot attack this step: that is the central rule of the game.
 * @param state - Match state.
 * @param warband - Warband to move.
 * @param command - Its steering for this step.
 * @param dt - Step length in seconds.
 */
export function moveLeader(state: GameState, warband: Warband, command: Command, dt: number): void {
  const steer = len(command.move)
  warband.moving = steer > DEADZONE
  // A march in progress continues until the meter is empty; a new one needs the meter to recover first.
  const canMarch = warband.marching ? warband.march > 0 : warband.march >= MATCH.marchResume
  warband.marching = warband.moving && command.march && canMarch

  if (warband.marching) warband.march = Math.max(0, warband.march - MATCH.marchDrain * dt)
  else warband.march = Math.min(1, warband.march + MATCH.marchRecharge * dt)
  if (!warband.moving) return

  const speed = MATCH.baseSpeed * (warband.marching ? MATCH.marchSpeedFactor : 1) * groundSpeedFactor(state.map, warband.leader)
  const scale = (Math.min(steer, 1) / steer) * speed * dt
  const limit = state.arenaRadius - 1
  const x = warband.leader.x + command.move.x * scale
  const z = warband.leader.z + command.move.z * scale
  const r = Math.hypot(x, z)
  const k = r > limit ? limit / r : 1
  warband.leader.x = x * k
  warband.leader.z = z * k
  pushOutOfObstacles(warband.leader, state.map)
}

/**
 * Moves each unit. While the warband moves, units hurry to their formation slots. While it
 * stands, a unit with a foe just out of reach may step toward it, but never far from its slot.
 * @param state - Match state.
 * @param warband - Warband whose units move.
 * @param dt - Step length in seconds.
 */
export function updateFormation(state: GameState, warband: Warband, dt: number): void {
  const count = warband.units.length
  warband.units.forEach((unit, index) => {
    // A slot across a river from the leader would strand its unit, so slots stay on the leader's side.
    const slot = reachableSlot(state.map, warband.leader, formationSlot(index, count, warband.leader))
    if (warband.moving) {
      stepAround(state.map, unit.pos, slot, MATCH.formationSpeed * dt)
      pushOutOfObstacles(unit.pos, state.map)
      return
    }
    const { range } = statsFor(unit.classId, warband.ranks[unit.classId], unit.knight)
    const target = nearestEnemy(state, warband.id, unit.pos, range + MATCH.lungeLeash, warband.focus)
    if (!target) {
      stepAround(state.map, unit.pos, slot, MATCH.formationSpeed * dt)
      pushOutOfObstacles(unit.pos, state.map)
      return
    }
    if (dist(unit.pos, target.pos) <= range * 0.9) return // In reach: hold the ground.
    const next = { ...unit.pos }
    stepToward(next, target.pos, MATCH.lungeSpeed * dt)
    pushOutOfObstacles(next, state.map)
    if (dist(next, slot) <= MATCH.lungeLeash) unit.pos = next
  })
}
