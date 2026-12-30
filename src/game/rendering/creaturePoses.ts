import type { CreatureKind } from '../config/match'
import { track } from './poses'

/** Named parts a creature model can have. The pose code moves them independently. */
export const CREATURE_PARTS = ['body', 'head', 'tail', 'ears', 'legsF', 'legsR', 'legL', 'legR', 'armL', 'armR'] as const
export type CreaturePart = (typeof CREATURE_PARTS)[number]

/** Seconds an attack animation lasts. Shorter than every creature cooldown. */
export const CREATURE_ATTACK_SECONDS = 0.45
/** Seconds a creature flinches after being hit. */
export const HURT_SECONDS = 0.3

/** What a creature is doing, as far as animation cares. */
export interface CreatureContext {
  /** Seconds, offset per creature so a pack does not move in lockstep. */
  t: number
  /** How much it is running, 0 (standing) to 1 (full speed), already eased by the rig. */
  run: number
  /** Progress through an attack from 0 to 1, or -1 when not attacking. */
  attack: number
  /** How fresh a hit is, 1 right after it lands, fading to 0. */
  hurt: number
  /** 1 while prey is within its aggro range, 0 when calm; eased by the rig. */
  alert: number
}

/** Movement of the whole creature: a bob, a lunge, a lean and a squash. */
export interface CreatureBody {
  y: number
  z: number
  rx: number
  rz: number
  /** Height scale about the feet: below 1 squashes, above 1 stretches. */
  sy: number
}

/** Extra movement of one part, applied around the part's pivot. */
export interface CreaturePose {
  y: number
  z: number
  rx: number
  ry: number
  rz: number
}

/** How each kind moves. Numbers are tuned by eye against the model's size. */
interface Gait {
  /** Radians per second of the stride at full run. */
  cadence: number
  /** Height of the bob each step, in model units. */
  bob: number
  /** Forward lean while running, in radians. */
  lean: number
  /** Side-to-side roll while running. */
  sway: number
  /** How far the legs swing. */
  stride: number
  /** How far the arms swing, for creatures that have them. */
  arm: number
  /** How far the body lunges forward in an attack. */
  lunge: number
  /** Idle breathing, as a height change. */
  breathe: number
  /** How far the head scans left and right when calm. */
  scan: number
  /** How fast the tail wags. */
  wag: number
}

const GAITS: Record<CreatureKind, Gait> = {
  imp: { cadence: 18, bob: 0.38, lean: 0.12, sway: 0.1, stride: 0, arm: 0, lunge: 0.4, breathe: 0.03, scan: 0.5, wag: 0 },
  fieldWolf: { cadence: 20, bob: 0.1, lean: 0.12, sway: 0.04, stride: 0.75, arm: 0, lunge: 0.7, breathe: 0.02, scan: 0.7, wag: 4 },
  rimeWolf: { cadence: 19, bob: 0.1, lean: 0.12, sway: 0.04, stride: 0.7, arm: 0, lunge: 0.7, breathe: 0.025, scan: 0.7, wag: 3 },
  cinderHound: { cadence: 21, bob: 0.1, lean: 0.14, sway: 0.04, stride: 0.8, arm: 0, lunge: 0.75, breathe: 0.02, scan: 0.8, wag: 6 },
  boar: { cadence: 14, bob: 0.08, lean: 0.1, sway: 0.03, stride: 0.55, arm: 0, lunge: 0.9, breathe: 0.03, scan: 0.35, wag: 5 },
  mireWight: { cadence: 6, bob: 0.06, lean: 0.14, sway: 0.1, stride: 0, arm: 0.5, lunge: 0.35, breathe: 0.04, scan: 0.4, wag: 0 },
  frostTroll: { cadence: 7, bob: 0.1, lean: 0.12, sway: 0.08, stride: 0.5, arm: 0.6, lunge: 0.7, breathe: 0.05, scan: 0.3, wag: 0 },
}

/**
 * Computes the movement of the whole creature: breathing when still, a bounding bob with a squash
 * and stretch at each footfall when running, a wind-up and lunge in an attack, and a snap back
 * when hurt.
 * @param kind - Creature kind.
 * @param ctx - What the creature is doing.
 * @param out - Receives the result; reused to avoid allocating every frame.
 * @returns `out`.
 */
export function creatureBody(kind: CreatureKind, ctx: CreatureContext, out: CreatureBody): CreatureBody {
  const g = GAITS[kind]
  const phase = ctx.t * g.cadence
  const calm = 1 - ctx.run
  out.y = Math.abs(Math.sin(phase)) * g.bob * ctx.run + Math.sin(ctx.t * 2.2) * g.breathe * calm
  out.rz = Math.sin(phase) * g.sway * ctx.run
  out.rx = g.lean * ctx.run + ctx.alert * 0.06 * calm
  out.z = 0
  // Squash as a foot lands, stretch as it pushes off, like a toy figure.
  out.sy = 1 + Math.cos(phase * 2) * 0.05 * ctx.run

  if (ctx.attack >= 0) {
    out.z = track(ctx.attack, [[0, 0], [0.3, -g.lunge * 0.25], [0.5, g.lunge], [1, 0]])
    out.rx += track(ctx.attack, [[0, 0], [0.3, -0.18], [0.5, 0.28], [1, 0]])
    out.sy *= track(ctx.attack, [[0, 1], [0.3, 0.92], [0.5, 1.1], [1, 1]])
  }
  if (ctx.hurt > 0) {
    out.rx -= 0.25 * ctx.hurt
    out.z -= 0.25 * ctx.hurt
    out.sy *= 1 - 0.1 * ctx.hurt
  }
  return out
}

/**
 * Computes how one part moves relative to the creature: legs stepping in opposite pairs, arms
 * swinging against them and raising to strike, the head scanning when calm, lowering when
 * alert and snapping forward to bite, the tail wagging or streaming, ears twitching.
 * @param kind - Creature kind.
 * @param part - Part to pose.
 * @param ctx - What the creature is doing.
 * @param out - Receives the result; reused to avoid allocating every frame.
 * @returns `out`.
 */
export function creaturePartPose(kind: CreatureKind, part: CreaturePart, ctx: CreatureContext, out: CreaturePose): CreaturePose {
  out.y = 0
  out.z = 0
  out.rx = 0
  out.ry = 0
  out.rz = 0
  const g = GAITS[kind]
  const phase = ctx.t * g.cadence
  const swing = Math.sin(phase) * ctx.run
  const calm = 1 - ctx.run
  const attacking = ctx.attack >= 0

  switch (part) {
    case 'legsF':
    case 'legL':
      out.rx = swing * g.stride
      break
    case 'legsR':
    case 'legR':
      out.rx = -swing * g.stride
      break
    case 'armL':
    case 'armR': {
      const side = part === 'armL' ? 1 : -1
      out.rx = -swing * side * g.arm
      out.rz = side * 0.08 * Math.sin(ctx.t * 2.2) * calm
      if (attacking) {
        // Both arms rise overhead, then slam down; the second follows a hair behind.
        const late = part === 'armR' ? 0.08 : 0
        out.rx += track(Math.max(0, ctx.attack - late), [[0, 0], [0.3, -2.0], [0.5, 0.9], [1, 0]])
      }
      break
    }
    case 'head': {
      out.ry = Math.sin(ctx.t * 0.7) * g.scan * calm * (1 - ctx.alert)
      out.rx = ctx.alert * 0.18 * calm + ctx.run * 0.1 - Math.abs(Math.sin(phase)) * g.bob * 0.4 * ctx.run
      if (attacking) {
        out.z = track(ctx.attack, [[0, 0], [0.3, -0.12], [0.5, 0.5], [1, 0]])
        out.rx += track(ctx.attack, [[0, 0], [0.3, -0.25], [0.5, 0.5], [1, 0]])
      }
      out.rx -= ctx.hurt * 0.45
      break
    }
    case 'tail':
      out.rz = Math.sin(ctx.t * g.wag) * 0.55 * (1 - 0.6 * ctx.run)
      out.rx = -0.45 * ctx.run - ctx.alert * 0.2
      break
    case 'ears':
      // A constant flick when hopping, and a quick twitch now and then when calm.
      out.rz = Math.sin(ctx.t * 14) * 0.3 * ctx.run + Math.max(0, Math.sin(ctx.t * 3.1)) ** 12 * 0.5 * calm
      break
    case 'body':
      break
  }
  return out
}
