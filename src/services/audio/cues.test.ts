import { describe, expect, it } from 'vitest'
import type { GameEvent } from '@/game/engine/types'
import { gameEventToSound, musicPhaseFor } from './cues'

const PLAYER = 0
const here = { x: 3, z: -4 }
const there = { x: 9, z: 2 }

describe('gameEventToSound', () => {
  it('rings a rank-up for the player and a plain chest opening for everyone else', () => {
    const rank = (warbandId: number): GameEvent => ({ type: 'chestOpened', warbandId, chestId: 1, result: 'rank', classId: 'peddler', at: here })
    expect(gameEventToSound(rank(PLAYER), PLAYER)).toEqual({ name: 'unit.rankUp', position: here })
    expect(gameEventToSound(rank(4), PLAYER)).toEqual({ name: 'chest.open', position: here })
    expect(gameEventToSound({ type: 'chestOpened', warbandId: PLAYER, chestId: 1, result: 'unit', classId: 'peddler', at: here }, PLAYER)).toEqual({
      name: 'chest.open',
      position: here,
    })
  })

  it('gives each attacker its own sound, placed where it is heard', () => {
    const attack = (classId: 'longbowman' | 'alchemist' | 'shieldman' | 'boar'): GameEvent => ({ type: 'attack', warbandId: 2, classId, from: here, to: there })
    expect(gameEventToSound(attack('longbowman'), PLAYER)).toEqual({ name: 'bow.loose', position: here })
    expect(gameEventToSound(attack('alchemist'), PLAYER)).toEqual({ name: 'flask.burst', position: there })
    expect(gameEventToSound(attack('shieldman'), PLAYER)).toEqual({ name: 'unit.hit', position: there })
    expect(gameEventToSound(attack('boar'), PLAYER)).toEqual({ name: 'unit.hit', position: there })
  })

  it('plays personal sounds only for the player', () => {
    expect(gameEventToSound({ type: 'knighted', warbandId: PLAYER, classId: 'shieldman', at: { x: 0, z: 0 } }, PLAYER)).toEqual({ name: 'unit.knight' })
    expect(gameEventToSound({ type: 'knighted', warbandId: 3, classId: 'shieldman', at: { x: 0, z: 0 } }, PLAYER)).toBeNull()
    expect(gameEventToSound({ type: 'coinCollected', warbandId: PLAYER, value: 1, at: { x: 0, z: 0 } }, PLAYER)).toEqual({ name: 'coin.pickup' })
    expect(gameEventToSound({ type: 'coinCollected', warbandId: 3, value: 1, at: { x: 0, z: 0 } }, PLAYER)).toBeNull()
  })

  it('covers healing, falls, the Tide and the end of the match', () => {
    expect(gameEventToSound({ type: 'heal', warbandId: 1, from: here, to: there }, PLAYER)).toEqual({ name: 'heal.chime', position: here })
    expect(gameEventToSound({ type: 'unitDied', warbandId: 1, unitId: 7, classId: 'alchemist', knight: false, at: here }, PLAYER)).toEqual({ name: 'unit.die', position: here })
    expect(gameEventToSound({ type: 'creatureDied', creatureId: 1, kind: 'imp', at: there }, PLAYER)).toEqual({ name: 'unit.die', position: there })
    expect(gameEventToSound({ type: 'tideStarted' }, PLAYER)).toEqual({ name: 'tide.start' })
    expect(gameEventToSound({ type: 'suddenDeath' }, PLAYER)).toEqual({ name: 'sudden.death' })
    expect(gameEventToSound({ type: 'matchEnded', winnerId: PLAYER }, PLAYER)).toEqual({ name: 'match.win' })
    expect(gameEventToSound({ type: 'matchEnded', winnerId: 5 }, PLAYER)).toEqual({ name: 'match.lose' })
  })

  it('stays quiet for a routed warband, which already made its fall sounds', () => {
    expect(gameEventToSound({ type: 'warbandRouted', warbandId: 2, placement: 5 }, PLAYER)).toBeNull()
  })
})

describe('musicPhaseFor', () => {
  const tide = (active: boolean, radius: number, suddenDeath = false): Parameters<typeof musicPhaseFor>[0] => ({
    arenaRadius: 40,
    tide: { center: { x: 0, z: 0 }, radius, finalCenter: { x: 0, z: 0 }, active, suddenDeath },
  })

  it('is calm before the Tide, tense while it shrinks and final in the last circle', () => {
    expect(musicPhaseFor(tide(false, 40))).toBe('calm')
    expect(musicPhaseFor(tide(true, 30))).toBe('tension')
    expect(musicPhaseFor(tide(true, 11))).toBe('final')
  })

  it('is final in sudden death whatever the radius', () => {
    expect(musicPhaseFor(tide(true, 30, true))).toBe('final')
  })
})
