import { CLASS_IDS, type ClassId } from '../config/classes'
import { MATCH } from '../config/match'
import type { ChestResult, GameState, Warband } from './types'
import { applyKnighting, hasRoom, makeUnit, rankUp, rankableClasses } from './units'
import { dist } from './vec'

/**
 * Price of a royal chest. Fewer units means a cheaper chest, which is why knighting pays off.
 * @param unitCount - Units in the warband.
 */
export function chestPrice(unitCount: number): number {
  return MATCH.chestBasePrice + MATCH.chestPricePerUnit * unitCount
}

/**
 * Whether a chest could give this warband anything: room for a new unit, or a class to upgrade.
 * A full warband with nothing to rank up keeps its coin, so the view says so plainly.
 * @param warband - Warband to check.
 */
export function chestHasUse(warband: Warband): boolean {
  return hasRoom(warband) || rankableClasses(warband).length > 0
}

/**
 * Picks the class of a chest's new unit. Classes the warband already has are likelier, so that
 * three of a kind, and with it Knighting, happens in a normal match instead of almost never.
 * @param state - Match state (its seeded random source decides).
 * @param warband - The warband opening the chest.
 * @returns The class of the new unit.
 */
export function pickNewUnitClass(state: GameState, warband: Warband): ClassId {
  const weight = (id: ClassId): number => (warband.units.some((u) => u.classId === id && !u.knight) ? MATCH.ownedClassWeight : 1)
  let roll = state.rng.next() * CLASS_IDS.reduce((sum, id) => sum + weight(id), 0)
  for (const id of CLASS_IDS) {
    roll -= weight(id)
    if (roll < 0) return id
  }
  return CLASS_IDS[CLASS_IDS.length - 1] ?? 'shieldman'
}

/**
 * Opens the nearest chest in reach if the warband can pay for it. The contents are random:
 * a new unit, or a higher rank for a class already in the warband.
 * @param state - Match state.
 * @param warband - Warband trying to open a chest.
 * @returns True when a chest was opened.
 */
export function tryOpenChest(state: GameState, warband: Warband): boolean {
  const price = chestPrice(warband.units.length)
  if (warband.coin < price) return false

  let chestIndex = -1
  let best: number = MATCH.chestReachRadius
  state.chests.forEach((chest, i) => {
    const d = dist(chest.pos, warband.leader)
    if (d <= best) {
      best = d
      chestIndex = i
    }
  })
  const chest = state.chests[chestIndex]
  if (!chest) return false

  const rankable = rankableClasses(warband)
  const canAdd = hasRoom(warband)
  let result: ChestResult
  if (canAdd && (rankable.length === 0 || state.rng.chance(MATCH.chestNewUnitChance))) result = 'unit'
  else if (rankable.length > 0) result = 'rank'
  else return false // Full warband with nothing to upgrade: keep the coin.

  warband.coin -= price
  state.chests.splice(chestIndex, 1)

  if (result === 'unit') {
    const classId = pickNewUnitClass(state, warband)
    warband.units.push(makeUnit(state, warband, classId, false, warband.leader))
    state.events.push({ type: 'chestOpened', warbandId: warband.id, chestId: chest.id, result, classId, at: { ...chest.pos } })
    applyKnighting(state, warband)
  } else {
    const classId = state.rng.pick(rankable)
    rankUp(warband, classId)
    state.events.push({ type: 'chestOpened', warbandId: warband.id, chestId: chest.id, result, classId, at: { ...chest.pos } })
  }
  return true
}
