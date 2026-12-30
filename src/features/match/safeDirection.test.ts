import { describe, expect, it } from 'vitest'
import { createMatch } from '@/game/engine/create'
import { directionToSafety, MAX_RIVAL_ARROWS, nearbyRivals, placeAtEdge, RIVAL_RANGE } from './arrowPlacement'

const wide = 2
const limits = { x: 0.9, y: 0.85 }
const place = (x: number, y: number, behind = false) => placeAtEdge(x, y, behind, wide, limits.x, limits.y)

describe('placeAtEdge', () => {
  it('shows no arrow for something already on screen', () => {
    expect(place(0, 0)).toBeNull()
    expect(place(0.8, -0.8)).toBeNull()
  })

  it('puts the arrow on the right edge for a target off to the right', () => {
    const arrow = place(3, 0)
    expect(arrow).not.toBeNull()
    expect(arrow?.x).toBeCloseTo((limits.x + 1) / 2)
    expect(arrow?.y).toBeCloseTo(0.5)
    expect(arrow?.angle).toBeCloseTo(0)
  })

  it('points up for a target above the screen and down for one below', () => {
    expect(place(0, 4)?.angle).toBeCloseTo(-Math.PI / 2)
    expect(place(0, 4)?.y).toBeCloseTo((1 - limits.y) / 2)
    expect(place(0, -4)?.angle).toBeCloseTo(Math.PI / 2)
  })

  it('keeps diagonal targets inside the margins', () => {
    const arrow = place(5, 5)
    expect(arrow).not.toBeNull()
    expect(arrow?.x).toBeLessThanOrEqual((limits.x + 1) / 2 + 1e-9)
    expect(arrow?.y).toBeGreaterThanOrEqual((1 - limits.y) / 2 - 1e-9)
  })

  it('flips a target behind the camera so the arrow points the way to turn', () => {
    // Mirrored to the left of center and behind: the real direction is to the right.
    const arrow = place(-0.5, 0, true)
    expect(arrow?.angle).toBeCloseTo(0)
    expect(arrow?.x).toBeGreaterThan(0.5)
  })

  it('still gives a direction for a target straight behind', () => {
    const arrow = place(0, 0, true)
    expect(arrow).not.toBeNull()
    expect(Number.isFinite(arrow?.angle)).toBe(true)
  })
})

describe('nearbyRivals', () => {
  it('lists the closest standing rivals within range, nearest first, up to the limit', () => {
    const state = createMatch({ seed: 4, playerClass: 'shieldman' })
    const player = state.warbands[0]
    if (!player) throw new Error('no player')
    state.warbands.forEach((w, i) => {
      if (i > 0) w.leader = { x: player.leader.x + i * 5, z: player.leader.z }
    })
    const rivals = nearbyRivals(state, 0)
    expect(rivals.length).toBeLessThanOrEqual(MAX_RIVAL_ARROWS)
    expect(rivals.every((r) => r.distance <= RIVAL_RANGE)).toBe(true)
    expect(rivals.map((r) => r.distance)).toEqual([...rivals.map((r) => r.distance)].sort((a, b) => a - b))
    expect(rivals[0]?.warbandId).toBe(1)
  })

  it('skips routed warbands and gives nothing once the player is routed', () => {
    const state = createMatch({ seed: 4, playerClass: 'shieldman' })
    const player = state.warbands[0]
    const other = state.warbands[1]
    if (!player || !other) throw new Error('missing warbands')
    other.leader = { x: player.leader.x + 3, z: player.leader.z }
    other.routed = true
    expect(nearbyRivals(state, 0).some((r) => r.warbandId === 1)).toBe(false)
    player.routed = true
    expect(nearbyRivals(state, 0)).toEqual([])
  })
})

describe('directionToSafety', () => {
  it('is null while the warband stands on safe ground', () => {
    const state = createMatch({ seed: 4, playerClass: 'shieldman' })
    expect(directionToSafety(state, 0)).toBeNull()
  })

  it('points at the middle of the circle once the warband is outside it', () => {
    const state = createMatch({ seed: 4, playerClass: 'shieldman' })
    const player = state.warbands[0]
    if (!player) throw new Error('no player')
    state.tide.center = { x: 0, z: 0 }
    state.tide.radius = 10
    player.leader = { x: 20, z: 0 }
    const direction = directionToSafety(state, 0)
    expect(direction?.x).toBeCloseTo(-1)
    expect(direction?.z).toBeCloseTo(0)
  })
})
