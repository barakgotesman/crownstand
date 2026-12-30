import { CLASS_IDS, type ClassId } from '../config/classes'
import { MATCH, TIDE, WARBAND_NAMES, CREATURES } from '../config/match'
import { createRng, type Rng } from './rng'
import type { GameState, Personality, Vec2, Warband } from './types'
import { makeUnit } from './units'

const PERSONALITIES: readonly Personality[] = ['bold', 'greedy', 'cautious']

export interface MatchOptions {
  seed: number
  /** Class the player starts with, or null for a bot-only match. */
  playerClass: ClassId | null
}

/** A random point in a disc around the arena middle, evenly spread over the area. */
function pointInDisc(rng: Rng, radius: number): Vec2 {
  const angle = rng.range(0, Math.PI * 2)
  const r = Math.sqrt(rng.next()) * radius
  return { x: Math.cos(angle) * r, z: Math.sin(angle) * r }
}

/**
 * Builds a new match: ten warbands on a ring, with chests, coin and creatures scattered
 * around. The same seed always gives the same match.
 * @param options - Seed and the player's class.
 * @returns A fresh game state at time zero.
 */
export function createMatch(options: MatchOptions): GameState {
  const rng = createRng(options.seed)
  const arenaRadius = MATCH.arenaRadius

  const finalAngle = rng.range(0, Math.PI * 2)
  const finalDistance = rng.range(0, arenaRadius * TIDE.finalCenterMaxFraction)
  const state: GameState = {
    seed: options.seed,
    rng,
    tick: 0,
    time: 0,
    nextId: 1,
    arenaRadius,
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
    const angle = (i / MATCH.warbandCount) * Math.PI * 2 + rng.range(-0.1, 0.1)
    const ring = arenaRadius * MATCH.spawnRingFactor + rng.range(-1, 1)
    const isPlayer = i === 0 && options.playerClass !== null
    const classId = isPlayer && options.playerClass ? options.playerClass : rng.pick(CLASS_IDS)
    const leader = { x: Math.cos(angle) * ring, z: Math.sin(angle) * ring }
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

  for (let i = 0; i < MATCH.chestCount; i++) {
    state.chests.push({ id: state.nextId++, pos: pointInDisc(rng, arenaRadius * 0.65) })
  }
  for (let i = 0; i < MATCH.coinCount; i++) {
    state.coins.push({ id: state.nextId++, pos: pointInDisc(rng, arenaRadius * 0.85), value: 1 })
  }
  for (let i = 0; i < MATCH.impCount; i++) {
    const pos = pointInDisc(rng, arenaRadius * 0.6)
    state.creatures.push({ id: state.nextId++, kind: 'imp', hp: CREATURES.imp.hp, maxHp: CREATURES.imp.hp, pos, prev: { ...pos }, cooldown: 0 })
  }
  for (let i = 0; i < MATCH.boarCount; i++) {
    const pos = pointInDisc(rng, arenaRadius * 0.15)
    state.creatures.push({ id: state.nextId++, kind: 'boar', hp: CREATURES.boar.hp, maxHp: CREATURES.boar.hp, pos, prev: { ...pos }, cooldown: 0 })
  }
  return state
}
