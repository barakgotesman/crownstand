import { describe, expect, it } from 'vitest'
import type { GameEvent } from '@/game/engine/types'
import { advanceHint, HINT_TIMEOUT, HINTS, MOVE_DISTANCE, newProgress, noteEvents, noteMovement } from './hintProgress'

const at = { x: 0, z: 0 }

describe('noteMovement', () => {
  it('counts as moved only after walking far enough', () => {
    const progress = newProgress()
    noteMovement(progress, at, { x: MOVE_DISTANCE - 0.5, z: 0 })
    expect(progress.moved).toBe(false)
    noteMovement(progress, at, { x: 0, z: MOVE_DISTANCE })
    expect(progress.moved).toBe(true)
  })

  it('stays moved after walking back', () => {
    const progress = newProgress()
    noteMovement(progress, at, { x: 10, z: 0 })
    noteMovement(progress, at, at)
    expect(progress.moved).toBe(true)
  })
})

describe('noteEvents', () => {
  const attack = (warbandId: number | null): GameEvent => ({ type: 'attack', warbandId, classId: 'shieldman', from: at, to: at })
  const chest = (warbandId: number): GameEvent => ({ type: 'chestOpened', warbandId, chestId: 1, result: 'unit', classId: 'peddler', at })

  it('notes the player\'s own blows and chests', () => {
    const progress = newProgress()
    noteEvents(progress, [attack(0), chest(0)], 0)
    expect(progress).toEqual({ moved: false, fought: true, openedChest: true })
  })

  it('ignores what rivals and wild creatures do', () => {
    const progress = newProgress()
    noteEvents(progress, [attack(3), attack(null), chest(5)], 0)
    expect(progress).toEqual(newProgress())
  })
})

describe('advanceHint', () => {
  it('shows move, then fight, then chest, as each is done', () => {
    const progress = newProgress()
    expect(HINTS[advanceHint(0, 1, progress)]).toBe('move')

    progress.moved = true
    expect(HINTS[advanceHint(0, 1, progress)]).toBe('fight')
    progress.fought = true
    expect(HINTS[advanceHint(1, 1, progress)]).toBe('chest')
    progress.openedChest = true
    expect(advanceHint(2, 1, progress)).toBe(HINTS.length)
  })

  it('gives way to the next hint when one is ignored for too long', () => {
    const progress = newProgress()
    expect(advanceHint(0, HINT_TIMEOUT - 1, progress)).toBe(0)
    expect(advanceHint(0, HINT_TIMEOUT, progress)).toBe(1)
  })

  it('stays finished once all hints are done', () => {
    expect(advanceHint(HINTS.length, 0, newProgress())).toBe(HINTS.length)
  })
})
