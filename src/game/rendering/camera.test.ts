import { describe, expect, it } from 'vitest'
import {
  CAMERA,
  cameraPose,
  damp,
  initShake,
  kickShake,
  SHAKE,
  shakeForEvent,
  stepShake,
  frameDistance,
  initCamera,
  introPose,
  lookAhead,
  stepCamera,
  type CameraInput,
} from '@/game/rendering/camera'

/** The distance the old, too-far camera sat at (height 22, back 15). */
const OLD_DISTANCE = Math.hypot(22, 15)

const base: CameraInput = {
  leader: { x: 4, z: -3 },
  velocity: { x: 0, z: 0 },
  units: 1,
  spread: 0,
  fighting: false,
  aspect: 2.1,
  reducedMotion: false,
}

describe('frameDistance', () => {
  it('sits much closer than the old camera, so units read larger', () => {
    expect(frameDistance(base)).toBeLessThan(OLD_DISTANCE * 0.6)
    expect(frameDistance({ ...base, units: 8 })).toBeLessThan(OLD_DISTANCE * 0.85)
  })

  it('grows with the warband, in a fight and with spread, but never past the maximum', () => {
    expect(frameDistance({ ...base, units: 5 })).toBeGreaterThan(frameDistance(base))
    expect(frameDistance({ ...base, fighting: true })).toBeGreaterThan(frameDistance(base))
    expect(frameDistance({ ...base, spread: 4 })).toBeGreaterThan(frameDistance(base))
    expect(frameDistance({ ...base, units: 99, fighting: true, spread: 99, aspect: 0.5 })).toBe(CAMERA.maxDistance)
  })

  it('pulls back on a narrow screen and not on a wide one', () => {
    expect(frameDistance({ ...base, aspect: 1.2 })).toBeGreaterThan(frameDistance(base))
    expect(frameDistance({ ...base, aspect: 2.4 })).toBe(frameDistance({ ...base, aspect: 2.1 }))
  })

  it('does not widen for fights or spread when motion is reduced', () => {
    const calm = frameDistance({ ...base, reducedMotion: true })
    expect(frameDistance({ ...base, reducedMotion: true, fighting: true, spread: 6 })).toBe(calm)
  })
})

describe('lookAhead', () => {
  it('looks along the walking direction in proportion to speed', () => {
    const slow = lookAhead({ x: 1, z: 0 })
    const quick = lookAhead({ x: 3, z: 0 })
    expect(slow.x).toBeGreaterThan(0)
    expect(quick.x).toBeGreaterThan(slow.x)
    expect(lookAhead({ x: 0, z: -2 }).z).toBeLessThan(0)
  })

  it('never looks further ahead than the maximum', () => {
    const far = lookAhead({ x: 40, z: 30 })
    expect(Math.hypot(far.x, far.z)).toBeCloseTo(CAMERA.lookAheadMax)
    expect(lookAhead({ x: 0, z: 0 })).toEqual({ x: 0, z: 0 })
  })
})

describe('damp', () => {
  it('blends by the same amount at any frame rate', () => {
    const oneStep = damp(7, 1 / 30)
    const twoSteps = 1 - (1 - damp(7, 1 / 60)) ** 2
    expect(twoSteps).toBeCloseTo(oneStep)
  })

  it('stays between 0 and 1 and does nothing at zero time', () => {
    expect(damp(7, 0)).toBe(0)
    expect(damp(7, 100)).toBeLessThanOrEqual(1)
    expect(damp(7, -1)).toBe(0)
  })
})

describe('stepCamera', () => {
  it('starts exactly on the warband', () => {
    const state = initCamera(base)
    expect(state.x).toBe(base.leader.x)
    expect(state.z).toBe(base.leader.z)
    expect(state.distance).toBe(frameDistance(base))
  })

  it('catches up with a moving warband without overshooting it', () => {
    const state = initCamera(base)
    const moved = { ...base, leader: { x: 20, z: -3 } }
    let last = state.x
    for (let i = 0; i < 240; i++) {
      stepCamera(state, moved, 1 / 60)
      expect(state.x).toBeGreaterThanOrEqual(last)
      expect(state.x).toBeLessThanOrEqual(20 + 1e-9)
      last = state.x
    }
    expect(state.x).toBeCloseTo(20, 0)
  })

  it('leads a walking warband and settles back when it stops', () => {
    const state = initCamera(base)
    for (let i = 0; i < 180; i++) stepCamera(state, { ...base, velocity: { x: 4, z: 0 } }, 1 / 60)
    expect(state.x).toBeGreaterThan(base.leader.x + 1)
    for (let i = 0; i < 600; i++) stepCamera(state, base, 1 / 60)
    expect(state.x).toBeCloseTo(base.leader.x, 1)
  })

  it('does not lead when motion is reduced', () => {
    const state = initCamera({ ...base, reducedMotion: true })
    for (let i = 0; i < 180; i++) stepCamera(state, { ...base, reducedMotion: true, velocity: { x: 4, z: 0 } }, 1 / 60)
    expect(state.x).toBeCloseTo(base.leader.x, 5)
  })

  it('reaches the same place at 30 and at 120 frames per second', () => {
    const run = (fps: number): number => {
      const state = initCamera(base)
      const moved = { ...base, leader: { x: 12, z: 6 } }
      for (let i = 0; i < fps; i++) stepCamera(state, moved, 1 / fps)
      return state.x
    }
    expect(run(30)).toBeCloseTo(run(120), 5)
  })

  it('eases the distance when the framing changes', () => {
    const state = initCamera(base)
    const crowded = { ...base, units: 8 }
    stepCamera(state, crowded, 1 / 60)
    expect(state.distance).toBeGreaterThan(frameDistance(base))
    expect(state.distance).toBeLessThan(frameDistance(crowded))
  })
})

describe('cameraPose', () => {
  it('sits behind and above the aim point at the set distance', () => {
    const state = initCamera(base)
    const { position, target } = cameraPose(state)
    expect(target).toEqual({ x: state.x, y: 0, z: state.z })
    expect(position.x).toBe(state.x)
    expect(position.y).toBeGreaterThan(0)
    expect(position.z).toBeGreaterThan(state.z)
    const dist = Math.hypot(position.y - target.y, position.z - target.z)
    expect(dist).toBeCloseTo(state.distance)
  })
})

describe('introPose', () => {
  const state = { x: 3, z: -4, distance: 15, ahead: { x: 0, z: 0 } }

  it('ends exactly on the follow view', () => {
    const intro = introPose(state, 1)
    const follow = cameraPose(state)
    expect(intro.position.x).toBeCloseTo(follow.position.x)
    expect(intro.position.y).toBeCloseTo(follow.position.y)
    expect(intro.position.z).toBeCloseTo(follow.position.z)
    expect(intro.target).toEqual(follow.target)
  })

  it('starts much higher and farther away, looking at the same spot', () => {
    const start = introPose(state, 0)
    const follow = cameraPose(state)
    expect(start.position.y).toBeGreaterThan(follow.position.y * 2)
    expect(start.target).toEqual(follow.target)
  })

  it('comes down steadily as the amount grows, and clamps outside 0 to 1', () => {
    let last = Infinity
    for (let a = 0; a <= 1.0001; a += 0.1) {
      const y = introPose(state, a).position.y
      expect(y).toBeLessThan(last + 1e-9)
      last = y
    }
    expect(introPose(state, -3).position.y).toBeCloseTo(introPose(state, 0).position.y)
    expect(introPose(state, 9).position.y).toBeCloseTo(introPose(state, 1).position.y)
  })
})

describe('camera shake', () => {
  const eye = { x: 0, z: 0 }

  it('kicks on the followed warband chest, Knighting and a near Knight falling, and on the Tide', () => {
    expect(shakeForEvent({ type: 'chestOpened', warbandId: 0, chestId: 1, result: 'unit', classId: 'shieldman', at: eye }, 0, eye)).toBe(SHAKE.chest)
    expect(shakeForEvent({ type: 'chestOpened', warbandId: 3, chestId: 1, result: 'unit', classId: 'shieldman', at: eye }, 0, eye)).toBe(0)
    expect(shakeForEvent({ type: 'knighted', warbandId: 0, classId: 'shieldman', at: eye }, 0, eye)).toBe(SHAKE.knighting)
    expect(shakeForEvent({ type: 'tideStarted' }, 0, eye)).toBe(SHAKE.tide)
    expect(shakeForEvent({ type: 'suddenDeath' }, 0, eye)).toBe(SHAKE.suddenDeath)
  })

  it('feels a Knight fall by distance and ignores plain units', () => {
    const fall = (knight: boolean, x: number) => shakeForEvent({ type: 'unitDied', warbandId: 2, unitId: 1, classId: 'peddler', knight, at: { x, z: 0 } }, 0, eye)
    expect(fall(true, 0)).toBe(SHAKE.knightFall)
    expect(fall(true, SHAKE.rivalReach / 2)).toBeCloseTo(SHAKE.knightFall / 2)
    expect(fall(true, SHAKE.rivalReach + 1)).toBe(0)
    expect(fall(false, 0)).toBe(0)
  })

  it('moves the camera briefly, then settles to nothing', () => {
    const shake = initShake()
    kickShake(shake, 1, false)
    const first = stepShake(shake, 1 / 60, false)
    expect(Math.hypot(first.x, first.y)).toBeGreaterThan(0)
    expect(Math.hypot(first.x, first.y)).toBeLessThanOrEqual(SHAKE.maxOffset * Math.SQRT2)
    for (let i = 0; i < 60; i++) stepShake(shake, 1 / 60, false)
    expect(stepShake(shake, 1 / 60, false)).toEqual({ x: 0, y: 0 })
  })

  it('caps trauma at 1', () => {
    const shake = initShake()
    kickShake(shake, 0.8, false)
    kickShake(shake, 0.8, false)
    expect(shake.trauma).toBe(1)
  })

  it('never moves under reduced motion', () => {
    const shake = initShake()
    kickShake(shake, 1, true)
    expect(shake.trauma).toBe(0)
    shake.trauma = 1
    expect(stepShake(shake, 1 / 60, true)).toEqual({ x: 0, y: 0 })
    expect(shake.trauma).toBe(0)
  })
})
