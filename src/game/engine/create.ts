import type { BiomeId } from '../config/biomes'
import { CLASS_IDS, type ClassId } from '../config/classes'
import { MATCH, TIDE, WARBAND_NAMES, CREATURES } from '../config/match'
import { generateMap } from '../mapgen'
import { createRng } from './rng'
import type { Creature, GameState, Personality, Vec2, Warband } from './types'
import { makeUnit } from './units'

const PERSONALITIES: readonly Personality[] = ['bold', 'greedy', 'cautious']

export interface MatchOptions {
  seed: number
  /** Class the player starts with, or null for a bot-only match. */
  playerClass: ClassId | null
  /** Biome of the arena, or omitted to pick one from the seed. */
  biome?: BiomeId | null
}

/** A wild creature at full health, standing at its den. */
function wildCreature(state: GameState, kind: Creature['kind'], pos: Vec2): Creature {
  const hp = CREATURES[kind].hp
  return { id: state.nextId++, kind, hp, maxHp: hp, pos: { ...pos }, prev: { ...pos }, cooldown: 0 }
}

/**
 * Builds a new match on a generated map: ten warbands at its spawns, with chests, coin and
 * creatures where the map puts them. The same seed and biome always give the same match.
 * @param options - Seed and the player's class.
 * @returns A fresh game state at time zero.
 */
export function createMatch(options: MatchOptions): GameState {
  const rng = createRng(options.seed)
  const map = generateMap(options.seed, options.biome ?? null)
  const arenaRadius = map.arenaRadius

  const finalAngle = rng.range(0, Math.PI * 2)
  const finalDistance = rng.range(0, arenaRadius * TIDE.finalCenterMaxFraction)
  const state: GameState = {
    seed: options.seed,
    rng,
    tick: 0,
    time: 0,
    nextId: 1,
    arenaRadius,
    map,
    warbands: [],
    chests: [],
    coins: [],
    creatures: [],
    tide: {
      center: { x: 0, z: 0 },
      radius: arenaRadius,
      finalCenter: { x: Math.cos(finalAngle) * finalDistance, z: Math.sin(finalAngle) * finalDistance },
      active: false,
      suddenDeath: false,
    },
    events: [],
    ended: false,
    winnerId: null,
  }

  for (let i = 0; i < MATCH.warbandCount; i++) {
    const isPlayer = i === 0 && options.playerClass !== null
    const classId = isPlayer && options.playerClass ? options.playerClass : rng.pick(CLASS_IDS)
    const spawn = map.spawns[i]
    if (!spawn) throw new Error(`Map has no spawn ${i}`)
    const leader = { ...spawn }
    const warband: Warband = {
      id: i,
      name: WARBAND_NAMES[i] ?? `Warband ${i + 1}`,
      isPlayer,
      personality: rng.pick(PERSONALITIES),
      units: [],
      ranks: { shieldman: 1, longbowman: 1, alchemist: 1, herbalist: 1, peddler: 1 },
      leader,
      prevLeader: { ...leader },
      coin: MATCH.startCoin,
      march: 1,
      moving: false,
      marching: false,
      burning: false,
      routed: false,
      placement: 0,
    }
    warband.units.push(makeUnit(state, warband, classId, false, leader))
    state.warbands.push(warband)
  }

  for (const pos of map.chests) state.chests.push({ id: state.nextId++, pos: { ...pos } })
  for (const pos of map.coins) state.coins.push({ id: state.nextId++, pos: { ...pos }, value: 1 })
  for (const pos of map.imps) state.creatures.push(wildCreature(state, 'imp', pos))
  for (const pos of map.boars) state.creatures.push(wildCreature(state, 'boar', pos))
  return state
}
