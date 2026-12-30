import { describe, expect, it } from 'vitest'
import type { GameEvent } from '@/game/engine/types'
import { createHaptics, type HapticsDevice } from './index'
import { PATTERNS, hapticForEvent, type HapticName } from './patterns'

const PLAYER = 0
const leader = { x: 0, z: 0 }

describe('PATTERNS', () => {
  it.each(Object.keys(PATTERNS) as HapticName[])('keeps %s short, positive and starting with a buzz', (name) => {
    const pattern = PATTERNS[name]
    expect(pattern.length).toBeGreaterThan(0)
    // Buzz, pause, buzz ...: a pattern always ends on a buzz, so its length is odd.
    expect(pattern.length % 2).toBe(1)
    expect(pattern.every((ms) => ms > 0 && ms <= 300)).toBe(true)
    expect(pattern.reduce((sum, ms) => sum + ms, 0)).toBeLessThanOrEqual(700)
  })
})

describe('hapticForEvent', () => {
  const attack = (warbandId: number | null, to: { x: number; z: number }): GameEvent => ({ type: 'attack', warbandId, classId: 'shieldman', from: { x: 9, z: 9 }, to })

  it('buzzes when a blow lands on the player, not when the player strikes or the blow is far away', () => {
    expect(hapticForEvent(attack(3, { x: 2, z: 1 }), PLAYER, leader)).toBe('hit')
    expect(hapticForEvent(attack(PLAYER, { x: 2, z: 1 }), PLAYER, leader)).toBeNull()
    expect(hapticForEvent(attack(3, { x: 30, z: 0 }), PLAYER, leader)).toBeNull()
    expect(hapticForEvent(attack(3, { x: 2, z: 1 }), PLAYER, null)).toBeNull()
  })

  it('marks the player\'s own falls, chests and knightings only', () => {
    expect(hapticForEvent({ type: 'unitDied', warbandId: PLAYER, unitId: 1, classId: 'peddler', knight: false, at: leader }, PLAYER, leader)).toBe('fall')
    expect(hapticForEvent({ type: 'unitDied', warbandId: 2, unitId: 1, classId: 'peddler', knight: false, at: leader }, PLAYER, leader)).toBeNull()
    expect(hapticForEvent({ type: 'chestOpened', warbandId: PLAYER, chestId: 1, result: 'unit', classId: 'peddler', at: leader }, PLAYER, leader)).toBe('chest')
    expect(hapticForEvent({ type: 'chestOpened', warbandId: 4, chestId: 1, result: 'unit', classId: 'peddler', at: leader }, PLAYER, leader)).toBeNull()
    expect(hapticForEvent({ type: 'knighted', warbandId: PLAYER, classId: 'peddler', at: { x: 0, z: 0 } }, PLAYER, leader)).toBe('knight')
  })

  it('warns at sudden death and closes the match with a win or a loss', () => {
    expect(hapticForEvent({ type: 'suddenDeath' }, PLAYER, leader)).toBe('alert')
    expect(hapticForEvent({ type: 'matchEnded', winnerId: PLAYER }, PLAYER, leader)).toBe('win')
    expect(hapticForEvent({ type: 'matchEnded', winnerId: 3 }, PLAYER, leader)).toBe('lose')
    expect(hapticForEvent({ type: 'tideStarted' }, PLAYER, leader)).toBeNull()
  })
})

describe('createHaptics', () => {
  /** A device that records every vibration asked of it. */
  function device(supported = true): HapticsDevice & { buzzes: (number | readonly number[])[]; clock: { now: number } } {
    const buzzes: (number | readonly number[])[] = []
    const clock = { now: 0 }
    return { buzzes, clock, now: () => clock.now, vibrate: supported ? (pattern) => (buzzes.push(pattern), true) : undefined }
  }

  it('vibrates with the pattern of the name', () => {
    const d = device()
    createHaptics(d).play('chest')
    expect(d.buzzes).toEqual([PATTERNS.chest])
  })

  it('does nothing, without an error, where vibration is not supported', () => {
    const d = device(false)
    const haptics = createHaptics(d)
    expect(() => {
      haptics.play('hit')
      haptics.cancel()
      haptics.setEnabled(false)
    }).not.toThrow()
  })

  it('stops when switched off, and stays quiet until switched on again', () => {
    const d = device()
    const haptics = createHaptics(d)
    haptics.setEnabled(false)
    expect(d.buzzes).toEqual([0])
    haptics.play('hit')
    expect(d.buzzes).toEqual([0])
    haptics.setEnabled(true)
    haptics.play('hit')
    expect(d.buzzes).toEqual([0, PATTERNS.hit])
  })

  it('does not repeat the same vibration in quick succession, but lets another one through', () => {
    const d = device()
    const haptics = createHaptics(d)
    haptics.play('hit')
    d.clock.now = 50
    haptics.play('hit')
    haptics.play('chest')
    d.clock.now = 400
    haptics.play('hit')
    expect(d.buzzes).toEqual([PATTERNS.hit, PATTERNS.chest, PATTERNS.hit])
  })

  it('survives a browser that refuses to vibrate', () => {
    const haptics = createHaptics({ now: () => 0, vibrate: () => { throw new Error('blocked') } })
    expect(() => haptics.play('hit')).not.toThrow()
  })
})
