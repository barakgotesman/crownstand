import { CLASS_IDS, statsFor, type ClassId } from '../config/classes'
import { MATCH } from '../config/match'
import type { GameState, Unit, Vec2, Warband } from './types'

/**
 * Creates a unit at full health.
 * @param state - Match state (supplies the next id).
 * @param warband - The warband the unit will join (supplies its class rank).
 * @param classId - Class of the new unit.
 * @param knight - Whether the unit is a Knight.
 * @param pos - Starting position.
 */
export function makeUnit(state: GameState, warband: Warband, classId: ClassId, knight: boolean, pos: Vec2): Unit {
  const maxHp = statsFor(classId, warband.ranks[classId], knight).hp
  return {
    id: state.nextId++,
    classId,
    knight,
    hp: maxHp,
    maxHp,
    pos: { ...pos },
    prev: { ...pos },
    cooldown: 0,
    target: null,
  }
}

/** True when the warband has room for another unit. */
export function hasRoom(warband: Warband): boolean {
  return warband.units.length < MATCH.maxUnits
}

/**
 * Raises the rank of a class and strengthens every unit of it, keeping their wounds.
 * @param warband - Warband whose class gains a rank.
 * @param classId - The class to upgrade.
 */
export function rankUp(warband: Warband, classId: ClassId): void {
  warband.ranks[classId] += 1
  for (const unit of warband.units) {
    if (unit.classId !== classId) continue
    const maxHp = statsFor(classId, warband.ranks[classId], unit.knight).hp
    unit.hp += maxHp - unit.maxHp
    unit.maxHp = maxHp
  }
}

/** Classes in the warband that can still gain a rank. */
export function rankableClasses(warband: Warband): ClassId[] {
  return CLASS_IDS.filter(
    (id) => warband.ranks[id] < MATCH.maxRank && warband.units.some((u) => u.classId === id && !u.knight),
  )
}

/**
 * Merges every three base units of one class into a Knight.
 * @param state - Match state; a 'knighted' event is emitted per Knight.
 * @param warband - Warband to check.
 */
export function applyKnighting(state: GameState, warband: Warband): void {
  for (const classId of CLASS_IDS) {
    for (;;) {
      const base = warband.units.filter((u) => u.classId === classId && !u.knight)
      if (base.length < MATCH.knightingCount) break
      const merged = base.slice(0, MATCH.knightingCount)
      const at = {
        x: merged.reduce((sum, u) => sum + u.pos.x, 0) / merged.length,
        z: merged.reduce((sum, u) => sum + u.pos.z, 0) / merged.length,
      }
      warband.units = warband.units.filter((u) => !merged.includes(u))
      warband.units.push(makeUnit(state, warband, classId, true, at))
      state.events.push({ type: 'knighted', warbandId: warband.id, classId, at: { ...at } })
    }
  }
}

/**
 * Where a unit stands in the loose formation around the leader point.
 * @param index - Position of the unit in the warband list.
 * @param count - Number of units in the warband.
 * @param leader - The leader point.
 */
export function formationSlot(index: number, count: number, leader: Vec2): Vec2 {
  if (count === 1) return leader
  const angle = (index / count) * Math.PI * 2
  const radius = 0.9 + 0.15 * count
  return { x: leader.x + Math.cos(angle) * radius, z: leader.z + Math.sin(angle) * radius }
}
