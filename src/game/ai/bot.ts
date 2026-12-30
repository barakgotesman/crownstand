import { statsFor } from '../config/classes'
import { isWeakCreature, MATCH } from '../config/match'
import { chestPrice } from '../engine/chests'
import { directionAround, isOpenGround } from '../engine/navigation'
import { createRng, type Rng } from '../engine/rng'
import type { Command, GameState, Personality, Vec2, Warband } from '../engine/types'
import { dist } from '../engine/vec'

export type BotMode = 'gather' | 'hunt' | 'openChest' | 'fight' | 'flee' | 'escapeTide'

/** How far a bot can see from its leader point. Bots never look beyond what a player could. */
const VISION = 20
/** Bots leave rival warbands alone for this long, so every match opens calm. */
const PEACE_SECONDS = 15
/** Stay this far inside the circle edge before the bot starts to worry. */
const TIDE_MARGIN = 3

interface Persona {
  /** Hunts rival warbands within this distance. */
  huntRange: number
  /** Flees when rival power times this factor beats its own. */
  fleeFactor: number
  /** Hunts only when its own power times this factor beats the rival's. */
  engageFactor: number
}

const PERSONAS: Record<Personality, Persona> = {
  bold: { huntRange: 18, fleeFactor: 0.5, engageFactor: 0.8 },
  greedy: { huntRange: 8, fleeFactor: 0.7, engageFactor: 1 },
  cautious: { huntRange: 6, fleeFactor: 1.2, engageFactor: 1.3 },
}

interface Memory {
  mode: BotMode
  waypoint: Vec2 | null
}

export interface Bots {
  /** Decides a command for every bot-controlled warband still in the match. */
  think: (state: GameState) => Map<number, Command>
  /** The mode a bot chose on its last decision, for debugging and tests. */
  modeOf: (warbandId: number) => BotMode | undefined
}

/** A vector of length 1 pointing from one point to another (zero if they coincide). */
function direction(from: Vec2, to: Vec2): Vec2 {
  const d = dist(from, to)
  return d === 0 ? { x: 0, z: 0 } : { x: (to.x - from.x) / d, z: (to.z - from.z) / d }
}

/**
 * The direction to walk to reach a point, going over the nearest bridge or through the nearest
 * pass when water or a wall is in the way. A player can see the river and the bridges too.
 */
function route(state: GameState, from: Vec2, to: Vec2): Vec2 {
  return directionAround(state.map, from, to)
}

/** Rough strength of a warband: its total health. */
function power(warband: Warband): number {
  return warband.units.reduce((sum, u) => sum + u.hp, 0)
}

/** Average attack range of a warband's units, the distance at which it likes to stand and fight. */
function engageDistance(warband: Warband): number {
  const total = warband.units.reduce(
    (sum, u) => sum + statsFor(u.classId, warband.ranks[u.classId], u.knight).range,
    0,
  )
  return Math.min(8, Math.max(3, total / warband.units.length))
}

interface Sighting<T> {
  thing: T
  pos: Vec2
  distance: number
}

/** Nearest rival warband unit within sight, with its owner. */
function nearestRival(state: GameState, me: Warband): Sighting<Warband> | null {
  let best: Sighting<Warband> | null = null
  for (const other of state.warbands) {
    if (other.id === me.id || other.routed) continue
    for (const unit of other.units) {
      const distance = dist(me.leader, unit.pos)
      if (distance <= VISION && (!best || distance < best.distance)) best = { thing: other, pos: unit.pos, distance }
    }
  }
  return best
}

/** Nearest item of a list within sight. */
function nearestSeen<T extends { pos: Vec2 }>(me: Warband, items: readonly T[], reach: number): Sighting<T> | null {
  let best: Sighting<T> | null = null
  for (const thing of items) {
    const distance = dist(me.leader, thing.pos)
    if (distance <= reach && (!best || distance < best.distance)) best = { thing, pos: thing.pos, distance }
  }
  return best
}

/**
 * Creates the brains for all bot warbands. Each bot sees only what a player could see and
 * answers with the same commands a player gives. States: gather, hunt, open chest, fight,
 * flee and escape the Tide.
 * @param seed - Seed for the bots' own random choices (kept apart from the engine's).
 */
export function createBots(seed: number): Bots {
  const rng: Rng = createRng(seed ^ 0x9e3779b9)
  const memories = new Map<number, Memory>()

  /** Picks a wandering target near the safe circle so idle bots drift toward safety, on dry ground. */
  const newWaypoint = (state: GameState): Vec2 => {
    let point = state.tide.center
    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = rng.range(0, Math.PI * 2)
      const r = Math.sqrt(rng.next()) * state.tide.radius * 0.7
      point = { x: state.tide.center.x + Math.cos(angle) * r, z: state.tide.center.z + Math.sin(angle) * r }
      if (isOpenGround(state.map, point)) break
    }
    return point
  }

  const decide = (state: GameState, me: Warband, memory: Memory): Command => {
    const persona = PERSONAS[me.personality]
    const still: Vec2 = { x: 0, z: 0 }
    const canOpen = me.coin >= chestPrice(me.units.length)
    const go = (mode: BotMode, move: Vec2, march = false): Command => {
      memory.mode = mode
      return { move, march, openChest: canOpen }
    }

    // 1. The Tide beats everything: get back onto safe ground.
    const fromCenter = dist(me.leader, state.tide.center)
    if (fromCenter > state.tide.radius - TIDE_MARGIN) {
      return go('escapeTide', route(state, me.leader, state.tide.center), fromCenter > state.tide.radius)
    }

    // During the opening peace, bots ignore rivals unless one is right on top of them.
    const seen = nearestRival(state, me)
    const rival = seen && (state.time > PEACE_SECONDS || seen.distance < 6) ? seen : null
    const creature = nearestSeen(me, state.creatures, VISION)
    const myPower = power(me)

    // 2. Run from a stronger rival, drifting toward the middle of the circle.
    if (rival && rival.distance < 14 && power(rival.thing) * persona.fleeFactor > myPower) {
      const away = direction(rival.pos, me.leader)
      const home = route(state, me.leader, state.tide.center)
      return go('flee', { x: away.x + home.x * 0.5, z: away.z + home.z * 0.5 }, true)
    }

    // 3. Stand still and fight when a foe is within the warband's usual reach.
    const stand = engageDistance(me) + 1.5
    if ((rival && rival.distance <= stand) || (creature && creature.distance <= stand)) return go('fight', still)

    // 4. Go and open a chest we can afford.
    if (canOpen) {
      const chest = nearestSeen(me, state.chests, VISION)
      if (chest) {
        const near = chest.distance <= MATCH.chestReachRadius - 0.5
        return go('openChest', near ? still : route(state, me.leader, chest.pos))
      }
    }

    // 5. Hunt a weaker rival, or a creature for the coin it carries.
    if (rival && rival.distance <= persona.huntRange && myPower * persona.engageFactor >= power(rival.thing)) {
      return go('hunt', route(state, me.leader, rival.pos))
    }
    if (creature && (me.personality === 'greedy' || isWeakCreature(creature.thing.kind)) && creature.distance <= 12) {
      return go('hunt', route(state, me.leader, creature.pos))
    }

    // 6. Gather coin, otherwise wander toward safe ground.
    const coin = nearestSeen(me, state.coins, VISION)
    if (coin) return go('gather', route(state, me.leader, coin.pos))
    if (!memory.waypoint || dist(me.leader, memory.waypoint) < 3) memory.waypoint = newWaypoint(state)
    return go('gather', route(state, me.leader, memory.waypoint))
  }

  return {
    think(state) {
      const commands = new Map<number, Command>()
      for (const warband of state.warbands) {
        if (warband.isPlayer || warband.routed) continue
        let memory = memories.get(warband.id)
        if (!memory) {
          memory = { mode: 'gather', waypoint: null }
          memories.set(warband.id, memory)
        }
        commands.set(warband.id, decide(state, warband, memory))
      }
      return commands
    },
    modeOf: (warbandId) => memories.get(warbandId)?.mode,
  }
}
