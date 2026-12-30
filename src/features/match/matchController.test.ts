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

describe('MatchController intro', () => {
  it('holds the match while the intro runs, then lets it start', () => {
    const match = make()
    match.beginIntro(false)
    expect(match.introActive).toBe(true)
    match.advance(0.5)
    expect(match.state.tick).toBe(0)

    for (let i = 0; i < 80; i++) match.tickIntro(0.1)
    expect(match.introActive).toBe(false)
    expect(match.isPaused).toBe(false)
    match.advance(0.5)
    expect(match.state.tick).toBeGreaterThan(0)
  })

  it('ends at once when skipped, and shows the camera in place afterwards', () => {
    const match = make()
    match.beginIntro(false)
    expect(match.intro.amount).toBe(0)
    match.skipIntro()
    expect(match.introActive).toBe(false)
    expect(match.intro).toEqual({ amount: 1, count: null, done: true })
  })

  it('stays paused after the intro if the phone is still upright', () => {
    const match = make()
    match.setPaused('rotate', true)
    match.beginIntro(true)
    match.skipIntro()
    expect(match.isPaused).toBe(true)
  })
})

describe('MatchController hint progress', () => {
  it('starts with nothing done and notices the player walking', () => {
    const match = make()
    expect(match.hintProgress).toEqual({ moved: false, fought: false, openedChest: false })
    match.steer(1, 0)
    for (let i = 0; i < 60; i++) match.advance(MATCH.dt)
    expect(match.hintProgress.moved).toBe(true)
  })
})
