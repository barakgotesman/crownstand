import { describe, expect, it } from 'vitest'
import type { GameEvent } from '@/game/engine/types'
import { bannerForEvent, BANNER_TIMING } from './bannerContent'

const at = { x: 0, z: 0 }

describe('bannerForEvent', () => {
  it('announces the player\'s own knighting with the Knight title and what changed', () => {
    const banner = bannerForEvent({ type: 'knighted', warbandId: 0, classId: 'shieldman', at }, 0)
    expect(banner).toEqual({
      classId: 'shieldman',
      title: 'Knight of the Gate',
      effect: 'Carries a tower shield and knocks foes back.',
    })
  })

  it('ignores rival warbands and other events', () => {
    expect(bannerForEvent({ type: 'knighted', warbandId: 3, classId: 'peddler', at }, 0)).toBeNull()
    const chest: GameEvent = { type: 'chestOpened', warbandId: 0, chestId: 1, result: 'unit', classId: 'peddler', at }
    expect(bannerForEvent(chest, 0)).toBeNull()
  })
})

describe('BANNER_TIMING', () => {
  it('slides in within 400 ms and leaves quickly, so it never lingers over the fight', () => {
    expect(BANNER_TIMING.in).toBeGreaterThanOrEqual(200)
    expect(BANNER_TIMING.in).toBeLessThanOrEqual(400)
    expect(BANNER_TIMING.out).toBeLessThanOrEqual(BANNER_TIMING.in)
  })
})
