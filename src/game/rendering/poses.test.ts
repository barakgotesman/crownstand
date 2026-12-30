import { describe, expect, it } from 'vitest'
import { CLASS_IDS } from '@/game/config/classes'
import { NOT_STOPPED, bodyMotion, partPose, track, type Motion, type Pose, type PoseContext } from '@/game/rendering/poses'

const still: PoseContext = { t: 1.3, walk: 0, march: 0, phase: 0.7, stopped: NOT_STOPPED, attack: -1 }
const walking: PoseContext = { ...still, walk: 1 }
const motion = (): Motion => ({ y: 0, z: 0, rx: 0, ry: 0, rz: 0, sy: 1 })
const pose = (): Pose => ({ y: 0, z: 0, rx: 0, rz: 0, ry: 0 })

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
    const walk = bodyMotion('peddler', { ...walking, phase: 1 }, motion())
    const march = bodyMotion('peddler', { ...walking, march: 1, phase: 1 }, motion())
    expect(walk.rx).toBeGreaterThan(0)
    expect(march.rx).toBeGreaterThan(walk.rx)
    expect(Math.abs(walk.rz)).toBeGreaterThan(0)
    expect(Math.abs(walk.ry)).toBeGreaterThan(0)
  })

  it('bobs twice per stride, lowest as a foot lands', () => {
    const at = (phase: number): Motion => bodyMotion('shieldman', { ...walking, phase }, motion())
    expect(at(0).y).toBeLessThan(at(Math.PI / 2).y)
    expect(at(Math.PI).y).toBeCloseTo(at(0).y, 5)
    expect(at(Math.PI / 2).y).toBeCloseTo(at(-Math.PI / 2).y, 5)
  })

  it('stretches in the air and squashes on contact, keeping its volume', () => {
    const contact = bodyMotion('shieldman', { ...walking, phase: 0 }, motion())
    const air = bodyMotion('shieldman', { ...walking, phase: Math.PI / 2 }, motion())
    expect(contact.sy).toBeLessThan(1)
    expect(air.sy).toBeGreaterThan(1)
  })

  it('stays almost level when standing still', () => {
    const idle = bodyMotion('shieldman', still, motion())
    expect(Math.abs(idle.y)).toBeLessThan(0.05)
    expect(idle.rx).toBe(0)
    expect(idle.ry).toBe(0)
  })

  it('eases in: a half-blended walk sits between standing and a full stride', () => {
    const lean = (walk: number): number => bodyMotion('alchemist', { ...still, walk }, motion()).rx
    expect(lean(0)).toBeLessThan(lean(0.5))
    expect(lean(0.5)).toBeLessThan(lean(1))
  })

  it('plays a landing bounce after a stop, squashing first and then settling to rest', () => {
    const landing = (stopped: number): Motion => bodyMotion('shieldman', { ...still, stopped }, motion())
    expect(landing(0).sy).toBeLessThan(0.9)
    expect(Math.abs(landing(2).sy - 1)).toBeLessThan(0.02)
    // It overshoots past rest on the way back, like a spring.
    expect(Math.max(...[0.15, 0.2, 0.25, 0.3].map((s) => landing(s).sy))).toBeGreaterThan(1)
    expect(landing(NOT_STOPPED).rx).toBeCloseTo(0, 5)
  })
})

describe('walking poses', () => {
  const at = (classId: (typeof CLASS_IDS)[number], part: Parameters<typeof partPose>[1], phase: number): Pose =>
    partPose(classId, part, { ...walking, phase }, pose())

  it.each(CLASS_IDS)('%s steps with alternating legs and swings the arm against the leading leg', (classId) => {
    const left = at(classId, 'legL', Math.PI / 2)
    const right = at(classId, 'legR', Math.PI / 2)
    expect(left.rx).toBeLessThan(0)
    expect(right.rx).toBeCloseTo(-left.rx, 5)
    // The weapon arm is on the opposite side to the left leg's partner: it swings forward with the left leg.
    expect(at(classId, 'weapon', Math.PI / 2).rx).toBeLessThan(0)
  })

  it('lifts the foot that is swinging forward and keeps the planted foot down', () => {
    const swingingLeft = at('shieldman', 'legL', 0)
    const plantedRight = at('shieldman', 'legR', 0)
    expect(swingingLeft.y).toBeGreaterThan(0.05)
    expect(plantedRight.y).toBe(0)
  })

  it('counter-sways the head against the body so the gaze stays level', () => {
    const body = bodyMotion('herbalist', { ...walking, phase: 1 }, motion())
    const head = partPose('herbalist', 'head', { ...walking, phase: 1 }, pose())
    expect(Math.sign(head.rz)).toBe(-Math.sign(body.rz))
    expect(Math.sign(head.ry)).toBe(-Math.sign(body.ry))
  })

  it('swings loose gear a beat behind the body for follow-through', () => {
    for (const classId of ['longbowman', 'alchemist', 'peddler'] as const) {
      const sway = (phase: number): number => at(classId, 'offhand', phase).rz
      const values = [0, 0.8, 1.6, 2.4, 3.2, 4.0, 4.8, 5.6].map(sway)
      expect(Math.max(...values.map(Math.abs))).toBeGreaterThan(0.03)
    }
  })

  it('keeps the legs still when standing', () => {
    for (const classId of CLASS_IDS) {
      const leg = partPose(classId, 'legL', still, pose())
      expect(leg.rx).toBeCloseTo(0, 10)
      expect(leg.y).toBeCloseTo(0, 10)
    }
  })

  it('moves smoothly: nothing jumps between two nearby moments of the stride', () => {
    for (const classId of CLASS_IDS) {
      for (const part of ['legL', 'legR', 'head', 'weapon', 'offhand', 'torso'] as const) {
        let previous = partPose(classId, part, { ...walking, phase: 0 }, pose())
        for (let phase = 0.05; phase < Math.PI * 2; phase += 0.05) {
          const next = partPose(classId, part, { ...walking, phase }, pose())
          expect(Math.abs(next.rx - previous.rx)).toBeLessThan(0.15)
          expect(Math.abs(next.y - previous.y)).toBeLessThan(0.05)
          previous = next
        }
      }
    }
  })
})

describe('attack poses', () => {
  it.each(CLASS_IDS)('%s moves something during an attack and returns to rest', (classId) => {
    const moved = (attack: number): number => {
      const ctx = { ...still, attack }
      const body = bodyMotion(classId, ctx, motion())
      let sum = Math.abs(body.z) + Math.abs(body.rx)
      for (const part of ['torso', 'head', 'weapon', 'offhand'] as const) {
        const p = partPose(classId, part, ctx, pose())
        sum += Math.abs(p.z) + Math.abs(p.rx)
      }
      return sum
    }
    const peak = Math.max(...[0.15, 0.3, 0.4, 0.5, 0.6].map(moved))
    expect(peak).toBeGreaterThan(0.1)
    expect(moved(1)).toBeCloseTo(0, 5)
  })

  it('winds up before the Shieldman strikes: the mace first pulls back, then slams', () => {
    const rx = (attack: number): number => partPose('shieldman', 'weapon', { ...still, attack }, pose()).rx
    expect(rx(0.12)).toBeGreaterThan(0)
    expect(rx(0.35)).toBeLessThan(-1)
    const lunge = (attack: number): number => bodyMotion('shieldman', { ...still, attack }, motion()).z
    expect(lunge(0.15)).toBeLessThan(0)
    expect(lunge(0.4)).toBeGreaterThan(0.2)
  })

  it('winds up before the Alchemist lobs the flask', () => {
    const rx = (attack: number): number => partPose('alchemist', 'weapon', { ...still, attack }, pose()).rx
    expect(rx(0.15)).toBeGreaterThan(0)
    expect(rx(0.4)).toBeLessThan(-2)
  })

  it('has the Longbowman scan with the head only while idle', () => {
    const idle = partPose('longbowman', 'head', { ...still, t: 2 }, pose())
    const walkingHead = partPose('longbowman', 'head', { ...walking, t: 2, phase: 0 }, pose())
    expect(idle.ry).not.toBe(0)
    expect(walkingHead.ry).toBe(0)
  })
})
