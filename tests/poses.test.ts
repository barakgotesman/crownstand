import { describe, expect, it } from 'vitest'
import { CLASS_IDS } from '@/game/config/classes'
import { bodyMotion, partPose, track, type Motion, type Pose, type PoseContext } from '@/game/rendering/poses'

const still: PoseContext = { t: 1.3, moving: false, marching: false, attack: -1 }
const motion: Motion = { y: 0, z: 0, rx: 0, rz: 0 }
const pose: Pose = { y: 0, z: 0, rx: 0, rz: 0, ry: 0 }

describe('track', () => {
  it('hits the keyframe values and eases between them', () => {
    const keys = [[0, 0], [0.5, 2], [1, 0]] as const
    expect(track(0, keys)).toBe(0)
    expect(track(0.5, keys)).toBeCloseTo(2)
    expect(track(1, keys)).toBe(0)
    expect(track(0.25, keys)).toBeGreaterThan(0)
    expect(track(0.25, keys)).toBeLessThan(2)
  })
})

describe('bodyMotion', () => {
  it('waddles while walking and leans harder while marching', () => {
    const walk = bodyMotion('peddler', { ...still, moving: true }, { ...motion })
    const march = bodyMotion('peddler', { ...still, moving: true, marching: true }, { ...motion })
    expect(walk.rx).toBeGreaterThan(0)
    expect(march.rx).toBeGreaterThan(walk.rx)
  })

  it('stays almost level when standing still', () => {
    const idle = bodyMotion('shieldman', still, { ...motion })
    expect(Math.abs(idle.y)).toBeLessThan(0.05)
    expect(idle.rx).toBe(0)
  })
})

describe('attack poses', () => {
  it.each(CLASS_IDS)('%s moves something during an attack and returns to rest', (classId) => {
    const moved = (attack: number): number => {
      const ctx = { ...still, attack }
      const body = bodyMotion(classId, ctx, { ...motion })
      let sum = Math.abs(body.z) + Math.abs(body.rx)
      for (const part of ['torso', 'head', 'weapon', 'offhand'] as const) {
        const p = partPose(classId, part, ctx, { ...pose })
        sum += Math.abs(p.z) + Math.abs(p.rx)
      }
      return sum
    }
    const peak = Math.max(...[0.15, 0.3, 0.4, 0.5, 0.6].map(moved))
    expect(peak).toBeGreaterThan(0.1)
    expect(moved(1)).toBeCloseTo(0, 5)
  })

  it('has the Longbowman scan with the head only while idle', () => {
    const idle = partPose('longbowman', 'head', { ...still, t: 2 }, { ...pose })
    const walking = partPose('longbowman', 'head', { ...still, t: 2, moving: true }, { ...pose })
    expect(idle.ry).not.toBe(0)
    expect(walking.ry).toBe(0)
  })
})
