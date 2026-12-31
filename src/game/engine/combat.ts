import { statsFor } from '../config/classes'
import { CREATURES, MATCH } from '../config/match'
import { nearestEnemy, type Target } from './targeting'
import type { GameState, Unit, Warband } from './types'
import { dist } from './vec'

/** Deals damage to a single unit or creature. */
function hit(target: Target, damage: number): void {
  if (target.kind === 'unit') target.unit.hp -= damage
  else target.creature.hp -= damage
}

/** Deals splash damage to every foe of `ownerId` within `radius` of a point, except `skip`. */
function splashDamage(state: GameState, ownerId: number, skip: Target, radius: number, damage: number): void {
  for (const warband of state.warbands) {
    if (warband.id === ownerId || warband.routed) continue
    for (const unit of warband.units) {
      if (skip.kind === 'unit' && skip.unit === unit) continue
      if (dist(unit.pos, skip.pos) <= radius) unit.hp -= damage
    }
  }
  for (const creature of state.creatures) {
    if (skip.kind === 'creature' && skip.creature === creature) continue
    if (dist(creature.pos, skip.pos) <= radius) creature.hp -= damage
  }
}

/** The most wounded living ally within `range`, if any is hurt. */
function mostWounded(warband: Warband, healer: Unit, range: number): Unit | null {
  let best: Unit | null = null
  let bestRatio = 1
  for (const ally of warband.units) {
    const ratio = ally.hp / ally.maxHp
    if (ratio < bestRatio && dist(ally.pos, healer.pos) <= range) {
      bestRatio = ratio
      best = ally
    }
  }
  return best
}

/**
 * Lets every unit of every standing warband act once its cooldown is ready. Warbands that
 * moved this step only recover cooldowns: units attack only while the warband stands still.
 * @param state - Match state.
 * @param dt - Step length in seconds.
 */
export function runCombat(state: GameState, dt: number): void {
  for (const warband of state.warbands) {
    if (warband.routed) continue
    for (const unit of warband.units) {
      unit.cooldown = Math.max(0, unit.cooldown - dt)
      if (warband.moving) {
        unit.target = null
        continue
      }
      // Remember the foe, ready or not, so the view can turn the unit toward it between blows.
      const { range } = statsFor(unit.classId, warband.ranks[unit.classId], unit.knight)
      const foe = nearestEnemy(state, warband.id, unit.pos, range, warband.focus)
      unit.target = foe ? { ...foe.pos } : null
      if (unit.cooldown > 0) continue
      act(state, warband, unit, foe)
    }
  }
}

/** One unit's action: heal the most wounded ally, otherwise strike the best foe in range. */
function act(state: GameState, warband: Warband, unit: Unit, target: Target | null): void {
  const stats = statsFor(unit.classId, warband.ranks[unit.classId], unit.knight)

  if (stats.heal > 0) {
    const ally = mostWounded(warband, unit, stats.range)
    if (ally) {
      ally.hp = Math.min(ally.maxHp, ally.hp + stats.heal)
      unit.cooldown = stats.cooldown
      state.events.push({ type: 'heal', warbandId: warband.id, from: { ...unit.pos }, to: { ...ally.pos }, ...(unit.knight ? { knight: true } : {}) })
      return
    }
  }

  if (!target) return
  hit(target, stats.damage)
  if (stats.splash > 0) splashDamage(state, warband.id, target, stats.splash, stats.damage)
  if (stats.bonusCoinChance > 0 && state.rng.chance(stats.bonusCoinChance)) {
    warband.coin += 1
    state.events.push({ type: 'coinCollected', warbandId: warband.id, value: 1, at: { ...unit.pos } })
  }
  unit.cooldown = stats.cooldown
  state.events.push({
    type: 'attack',
    warbandId: warband.id,
    classId: unit.classId,
    from: { ...unit.pos },
    to: { ...target.pos },
    targetUnitId: target.kind === 'unit' ? target.unit.id : undefined,
  })
}

/**
 * How much coin a fallen unit leaves: a Knight is worth more than a plain unit, and each rank its
 * class had risen above the first adds a bonus, so rarer, stronger foes pay better.
 * @param unit - The fallen unit.
 * @param warband - The warband it belonged to, which holds the class ranks.
 * @returns The coin value of the drop.
 */
export function unitDropValue(unit: Unit, warband: Warband): number {
  const base = unit.knight ? MATCH.knightDropValue : MATCH.unitDropValue
  return base + (warband.ranks[unit.classId] - 1) * MATCH.rankDropBonus
}

/**
 * Removes fallen units and creatures. They topple and leave their coin behind.
 * @param state - Match state.
 */
export function removeDead(state: GameState): void {
  for (const warband of state.warbands) {
    if (warband.routed) continue
    const fallen = warband.units.filter((u) => u.hp <= 0)
    for (const unit of fallen) {
      const value = unitDropValue(unit, warband)
      state.coins.push({ id: state.nextId++, pos: { ...unit.pos }, value })
      state.events.push({
        type: 'unitDied',
        warbandId: warband.id,
        unitId: unit.id,
        classId: unit.classId,
        knight: unit.knight,
        at: { ...unit.pos },
      })
    }
    if (fallen.length > 0) warband.units = warband.units.filter((u) => u.hp > 0)
  }

  const living = []
  for (const creature of state.creatures) {
    if (creature.hp > 0) {
      living.push(creature)
      continue
    }
    state.coins.push({ id: state.nextId++, pos: { ...creature.pos }, value: CREATURES[creature.kind].dropValue })
    state.events.push({ type: 'creatureDied', creatureId: creature.id, kind: creature.kind, at: { ...creature.pos } })
  }
  state.creatures = living
}
