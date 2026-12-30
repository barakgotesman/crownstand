import { describe, expect, it } from 'vitest'
import type { GameEvent } from '@/game/engine/types'
import { format } from '@/i18n'
import { toastForEvent } from '@/features/match/toastMessages'

const RANKS = { shieldman: 1, longbowman: 1, alchemist: 1, herbalist: 1, peddler: 2 }
const PLAYER = 0
const AT = { x: 0, z: 0 }

describe('toastForEvent', () => {
  it('announces a new unit from a chest', () => {
    const event: GameEvent = { type: 'chestOpened', warbandId: PLAYER, chestId: 4, result: 'unit', classId: 'longbowman', at: AT }
    expect(toastForEvent(event, PLAYER, RANKS)).toEqual({ kind: 'unit', classId: 'longbowman', text: 'Longbowman joined your warband' })
  })

  it('announces a rank up with the new rank', () => {
    const event: GameEvent = { type: 'chestOpened', warbandId: PLAYER, chestId: 4, result: 'rank', classId: 'peddler', at: AT }
    expect(toastForEvent(event, PLAYER, RANKS)).toEqual({ kind: 'rank', classId: 'peddler', text: 'Peddler upgraded to rank 2' })
  })

  it('announces a Knight by its name', () => {
    const event: GameEvent = { type: 'knighted', warbandId: PLAYER, classId: 'shieldman', at: { x: 0, z: 0 } }
    expect(toastForEvent(event, PLAYER, RANKS)).toEqual({ kind: 'knighted', classId: 'shieldman', text: 'Knight of the Gate! Three units joined into one' })
  })

  it('ignores rival warbands and events that are not upgrades', () => {
    expect(toastForEvent({ type: 'chestOpened', warbandId: 3, chestId: 1, result: 'unit', classId: 'herbalist', at: AT }, PLAYER, RANKS)).toBeNull()
    expect(toastForEvent({ type: 'knighted', warbandId: 3, classId: 'herbalist', at: { x: 0, z: 0 } }, PLAYER, RANKS)).toBeNull()
    expect(toastForEvent({ type: 'tideStarted' }, PLAYER, RANKS)).toBeNull()
    expect(toastForEvent({ type: 'coinCollected', warbandId: PLAYER, value: 1, at: { x: 0, z: 0 } }, PLAYER, RANKS)).toBeNull()
  })
})

describe('format', () => {
  it('fills placeholders and leaves unknown ones as written', () => {
    expect(format('toast.rank', { unit: 'Herbalist', rank: 3 })).toBe('Herbalist upgraded to rank 3')
    expect(format('toast.rank', { unit: 'Herbalist' })).toBe('Herbalist upgraded to rank {rank}')
  })
})
