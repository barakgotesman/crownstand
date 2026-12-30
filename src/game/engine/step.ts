import { MATCH } from '../config/match'
import { tryOpenChest } from './chests'
import { removeDead, runCombat } from './combat'
import { updateCreatures } from './creatures'
import { applyEmberDamage } from './ground'
import { applyFocus } from './focus'
import { moveLeader, updateFormation } from './movement'
import { applyTideDamage, updateTide } from './tide'
import type { Command, Commands, GameEvent, GameState, Warband } from './types'
import { dist } from './vec'

/** What a warband does when nobody gives it a command. */
export const IDLE_COMMAND: Command = { move: { x: 0, z: 0 }, march: false, openChest: false }

/** Remembers where everything was so rendering can interpolate between steps. */
function savePrevious(state: GameState): void {
  for (const warband of state.warbands) {
    warband.prevLeader = { ...warband.leader }
    for (const unit of warband.units) unit.prev = { ...unit.pos }
  }
  for (const creature of state.creatures) creature.prev = { ...creature.pos }
}

/** Picks up coin lying within reach of each warband's leader point. */
function collectCoins(state: GameState): void {
  for (const warband of state.warbands) {
    if (warband.routed) continue
    state.coins = state.coins.filter((coin) => {
      if (dist(coin.pos, warband.leader) > MATCH.coinPickupRadius) return true
      warband.coin += coin.value
      state.events.push({ type: 'coinCollected', warbandId: warband.id, value: coin.value, at: { ...coin.pos } })
      return false
    })
  }
}

/** Marks empty warbands as routed, gives out placements and ends the match when one remains. */
function resolveElimination(state: GameState): void {
  const standing = state.warbands.filter((w) => !w.routed)
  const fallen = standing.filter((w) => w.units.length === 0)
  if (fallen.length > 0) rout(state, fallen, standing.length)

  const left = state.warbands.filter((w) => !w.routed)
  if (left.length <= 1) finish(state, left[0] ?? null)
  else if (state.time >= MATCH.maxSeconds) finish(state, strongest(left))
}

/** Routs warbands that fell this step; the one with the least coin takes the worst place. */
function rout(state: GameState, fallen: Warband[], standingBefore: number): void {
  const order = [...fallen].sort((a, b) => a.coin - b.coin)
  order.forEach((warband, i) => {
    warband.routed = true
    warband.placement = standingBefore - i
    state.events.push({ type: 'warbandRouted', warbandId: warband.id, placement: warband.placement })
  })
}

/** The warband with the most total health, used only if the clock runs out. */
function strongest(warbands: Warband[]): Warband {
  const health = (w: Warband): number => w.units.reduce((sum, u) => sum + u.hp, 0)
  return warbands.reduce((best, w) => (health(w) > health(best) ? w : best))
}

/** Ends the match. If everyone fell at once, the best-placed fallen warband wins. */
function finish(state: GameState, winner: Warband | null): void {
  const champion = winner ?? state.warbands.reduce((best, w) => (w.placement < best.placement ? w : best))
  state.warbands.forEach((w) => {
    if (w !== champion && !w.routed) {
      w.routed = true
      w.placement = 2
    }
  })
  champion.placement = 1
  state.ended = true
  state.winnerId = champion.id
  state.events.push({ type: 'matchEnded', winnerId: champion.id })
}

/**
 * Advances the simulation by one fixed step. Mutates `state` in place.
 * Order: steering, creatures, formation, combat, the Tide, deaths, coin, chests, elimination.
 * @param state - Match state.
 * @param commands - Commands by warband id; warbands without one stand still.
 * @param dt - Step length in seconds (the fixed step by default).
 */
export function stepMatch(state: GameState, commands: Commands, dt: number = MATCH.dt): void {
  if (state.ended) return
  state.tick += 1
  state.time += dt
  savePrevious(state)

  for (const warband of state.warbands) {
    if (warband.routed) continue
    const command = commands.get(warband.id) ?? IDLE_COMMAND
    applyFocus(state, warband, command)
    moveLeader(state, warband, command, dt)
    updateFormation(state, warband, dt)
  }
  updateCreatures(state, dt)
  runCombat(state, dt)
  updateTide(state)
  applyTideDamage(state, dt)
  applyEmberDamage(state, dt)
  removeDead(state)
  collectCoins(state)

  for (const warband of state.warbands) {
    if (!warband.routed && commands.get(warband.id)?.openChest) tryOpenChest(state, warband)
  }
  resolveElimination(state)
}

/**
 * Hands over the events emitted since the last call and clears the buffer.
 * @param state - Match state.
 */
export function drainEvents(state: GameState): GameEvent[] {
  return state.events.splice(0)
}
