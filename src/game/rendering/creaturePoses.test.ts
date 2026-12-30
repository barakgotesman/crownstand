import { describe, expect, it } from 'vitest'
import { CREATURES, type CreatureKind } from '../config/match'
import { CREATURE_PARTS, creatureBody, creaturePartPose, type CreatureBody, type CreatureContext, type CreaturePose } from './creaturePoses'

const KINDS = Object.keys(CREATURES) as CreatureKind[]
const calm: CreatureContext = { t: 1.7, run: 0, attack: -1, hurt: 0, alert: 0 }
const body = (): CreatureBody => ({ y: 0, z: 0, rx: 0, rz: 0, sy: 1 })
const pose = (): CreaturePose => ({ y: 0, z: 0, rx: 0, ry: 0, rz: 0 })

describe('creatureBody', () => {
  it.each(KINDS)('%s bounds and leans while running, and only breathes when calm', (kind) => {
    const still = creatureBody(kind, calm, body())
    expect(Math.abs(still.y)).toBeLessThan(0.08)
    expect(still.rx).toBe(0)

    const heights = Array.from({ length: 40 }, (_, i) => creatureBody(kind, { ...calm, t: i * 0.05, run: 1 }, body()).y)
    expect(Math.max(...heights)).toBeGreaterThan(0.04)
    expect(creatureBody(kind, { ...calm, run: 1 }, body()).rx).toBeGreaterThan(0)
  })

  it.each(KINDS)('%s squashes and stretches as it runs', (kind) => {
    const scales = Array.from({ length: 40 }, (_, i) => creatureBody(kind, { ...calm, t: i * 0.05, run: 1 }, body()).sy)
    expect(Math.min(...scales)).toBeLessThan(1)
    expect(Math.max(...scales)).toBeGreaterThan(1)
  })

  it.each(KINDS)('%s winds up, lunges forward and settles back to rest in an attack', (kind) => {
    const at = (attack: number): CreatureBody => creatureBody(kind, { ...calm, attack }, body())
    expect(at(0.3).z).toBeLessThan(0)
    expect(at(0.5).z).toBeGreaterThan(0.2)
    expect(at(1).z).toBeCloseTo(0, 5)
    expect(at(1).rx).toBeCloseTo(0, 5)
    expect(at(1).sy).toBeCloseTo(1, 5)
  })

  it('snaps back and squashes when hurt, and recovers as the flinch fades', () => {
    const fresh = creatureBody('boar', { ...calm, hurt: 1 }, body())
    const healed = creatureBody('boar', { ...calm, hurt: 0 }, body())
    expect(fresh.rx).toBeLessThan(healed.rx)
    expect(fresh.sy).toBeLessThan(healed.sy)
  })
})

describe('creaturePartPose', () => {
  it('steps the two leg pairs against each other', () => {
    const run = { ...calm, run: 1, t: 0.05 }
    const front = creaturePartPose('fieldWolf', 'legsF', run, pose()).rx
    const rear = creaturePartPose('fieldWolf', 'legsR', run, pose()).rx
    expect(front).not.toBe(0)
    expect(front).toBeCloseTo(-rear, 5)
    expect(creaturePartPose('frostTroll', 'legL', run, pose()).rx).toBeCloseTo(-creaturePartPose('frostTroll', 'legR', run, pose()).rx, 5)
  })

  it('keeps its legs still when calm', () => {
    expect(creaturePartPose('fieldWolf', 'legsF', calm, pose()).rx).toBe(0)
  })

  it('raises both arms overhead then slams them down in an attack', () => {
    const arm = (attack: number, part: 'armL' | 'armR'): number => creaturePartPose('frostTroll', part, { ...calm, attack }, pose()).rx
    expect(arm(0.3, 'armL')).toBeLessThan(-1.5)
    expect(arm(0.5, 'armL')).toBeGreaterThan(0.3)
    expect(arm(1, 'armL')).toBeCloseTo(0, 5)
    // The second arm follows a hair behind the first, so it has risen less at the same moment.
    expect(arm(0.2, 'armR')).toBeGreaterThan(arm(0.2, 'armL'))
  })

  it('scans with the head when calm but looks straight ahead when alert or running', () => {
    const scan = (ctx: Partial<CreatureContext>): number => creaturePartPose('fieldWolf', 'head', { ...calm, t: 1.2, ...ctx }, pose()).ry
    expect(scan({})).not.toBe(0)
    expect(scan({ alert: 1 })).toBeCloseTo(0, 5)
    expect(scan({ run: 1 })).toBeCloseTo(0, 5)
  })

  it('snaps the head forward to bite and back when hit', () => {
    const head = (ctx: Partial<CreatureContext>): CreaturePose => creaturePartPose('fieldWolf', 'head', { ...calm, ...ctx }, pose())
    expect(head({ attack: 0.5 }).z).toBeGreaterThan(0.3)
    expect(head({ hurt: 1 }).rx).toBeLessThan(head({ hurt: 0 }).rx)
  })

  it('wags the tail when calm and streams it back when running', () => {
    const wag = Array.from({ length: 30 }, (_, i) => creaturePartPose('fieldWolf', 'tail', { ...calm, t: i * 0.1 }, pose()).rz)
    expect(Math.max(...wag)).toBeGreaterThan(0.2)
    expect(Math.min(...wag)).toBeLessThan(-0.2)
    expect(creaturePartPose('fieldWolf', 'tail', { ...calm, run: 1 }, pose()).rx).toBeLessThan(-0.3)
  })

  it('flaps the imp ears while it hops', () => {
    const flaps = Array.from({ length: 40 }, (_, i) => creaturePartPose('imp', 'ears', { ...calm, t: i * 0.03, run: 1 }, pose()).rz)
    expect(Math.max(...flaps)).toBeGreaterThan(0.15)
  })

  it.each(KINDS)('%s gives finite numbers for every part in every state', (kind) => {
    const states: CreatureContext[] = [calm, { ...calm, run: 1 }, { ...calm, attack: 0.4 }, { ...calm, hurt: 1, alert: 1 }]
    for (const ctx of states) {
      for (const part of CREATURE_PARTS) {
        for (const value of Object.values(creaturePartPose(kind, part, ctx, pose()))) expect(Number.isFinite(value)).toBe(true)
      }
      for (const value of Object.values(creatureBody(kind, ctx, body()))) expect(Number.isFinite(value)).toBe(true)
    }
  })
})
