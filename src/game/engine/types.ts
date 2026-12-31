import type { ClassId } from '../config/classes'
import type { CreatureKind } from '../config/match'
import type { GameMap } from '../mapgen/types'
import type { Rng } from './rng'

/** A point or direction on the ground plane (x to the right, z toward the viewer). */
export interface Vec2 {
  x: number
  z: number
}

export type Personality = 'bold' | 'greedy' | 'cautious'

export interface Unit {
  id: number
  classId: ClassId
  knight: boolean
  hp: number
  maxHp: number
  pos: Vec2
  /** Position one step ago, for render interpolation. */
  prev: Vec2
  cooldown: number
  /** Where the foe this unit is fighting stands, while its warband stands still; null otherwise. The view turns the unit toward it. */
  target: Vec2 | null
}

export interface Warband {
  id: number
  name: string
  isPlayer: boolean
  personality: Personality
  units: Unit[]
  /** Rank of each class within this warband (1 to 3). */
  ranks: Record<ClassId, number>
  /** The point the player steers; units hold a loose formation around it. */
  leader: Vec2
  prevLeader: Vec2
  coin: number
  /** March meter, 0 to 1. */
  march: number
  moving: boolean
  marching: boolean
  /** True while any unit stands outside the safe circle. */
  burning: boolean
  routed: boolean
  /** 1 is the winner. 0 while still in the match. */
  placement: number
  /** Enemy warband the units fight first when they can, picked by a tap; null for none. */
  focus: number | null
}

export interface Chest {
  id: number
  pos: Vec2
}

export interface Coin {
  id: number
  pos: Vec2
  value: number
}

export type { CreatureKind }

export interface Creature {
  id: number
  kind: CreatureKind
  hp: number
  maxHp: number
  pos: Vec2
  prev: Vec2
  cooldown: number
}

export interface Tide {
  center: Vec2
  radius: number
  finalCenter: Vec2
  /** True once the circle has started to shrink. */
  active: boolean
  suddenDeath: boolean
}

export type ChestResult = 'unit' | 'rank'

/** Things that happened during a step. Rendering, audio, haptics and UI react to them. */
export type GameEvent =
  | { type: 'chestOpened'; warbandId: number; chestId: number; result: ChestResult; classId: ClassId; at: Vec2 }
  | { type: 'knighted'; warbandId: number; classId: ClassId; at: Vec2 }
  | { type: 'attack'; warbandId: number | null; classId: ClassId | CreatureKind; from: Vec2; to: Vec2; targetUnitId?: number }
  | { type: 'heal'; warbandId: number; from: Vec2; to: Vec2; /** True when a Knight of the Grove healed, which the view shows as an area ring. */ knight?: boolean }
  | { type: 'unitDied'; warbandId: number; unitId: number; classId: ClassId; knight: boolean; at: Vec2 }
  | { type: 'creatureDied'; creatureId: number; kind: CreatureKind; at: Vec2 }
  | { type: 'coinCollected'; warbandId: number; value: number; at: Vec2 }
  | { type: 'warbandRouted'; warbandId: number; placement: number }
  | { type: 'tideStarted' }
  | { type: 'suddenDeath' }
  | { type: 'matchEnded'; winnerId: number }

/** What a warband asks for in one step. The player and every bot use the same commands. */
export interface Command {
  /** Steering direction; length is clamped to 1 and a tiny value counts as standing still. */
  move: Vec2
  march: boolean
  /** Open the nearest chest in reach if the warband can afford it. */
  openChest: boolean
  /** Enemy warband to fight first, null to drop the focus; left out to keep it as it is. */
  focus?: number | null
}

export type Commands = ReadonlyMap<number, Command>

export interface GameState {
  seed: number
  rng: Rng
  tick: number
  time: number
  nextId: number
  arenaRadius: number
  /** The generated arena: obstacles, special ground and where everything starts. */
  map: GameMap
  warbands: Warband[]
  chests: Chest[]
  coins: Coin[]
  creatures: Creature[]
  tide: Tide
  events: GameEvent[]
  ended: boolean
  winnerId: number | null
}
