import { describe, expect, it } from 'vitest'
import { MATCH } from '@/game/config/match'
import { MatchController } from './matchController'

/** A fresh match on a small known seed. */
const make = (): MatchController => new MatchController(4, 'shieldman', 'kingsmead')

describe('MatchController pausing', () => {
  it('stands still while paused and runs again when released', () => {
    const match = make()
    match.setPaused('menu', true)
    match.advance(0.5)
    expect(match.state.tick).toBe(0)

    match.setPaused('menu', false)
    match.advance(0.5)
    expect(match.state.tick).toBeGreaterThan(0)
  })

  it('stays paused until every reason is released, in any order', () => {
    const match = make()
    match.setPaused('intro', true)
    match.setPaused('rotate', true)
    match.setPaused('intro', false)
    expect(match.isPaused).toBe(true)
    match.advance(0.5)
    expect(match.state.tick).toBe(0)

    match.setPaused('rotate', false)
    expect(match.isPaused).toBe(false)
  })

  it('treats a repeated reason as one', () => {
    const match = make()
    match.setPaused('menu', true)
    match.setPaused('menu', true)
    match.setPaused('menu', false)
    expect(match.isPaused).toBe(false)
  })

  it('does not build up time while paused, so there is no rush of steps afterwards', () => {
    const match = make()
    match.setPaused('menu', true)
    for (let i = 0; i < 50; i++) match.advance(0.1)
    match.setPaused('menu', false)
    match.advance(MATCH.dt)
    expect(match.state.tick).toBeLessThanOrEqual(2)
  })
})
