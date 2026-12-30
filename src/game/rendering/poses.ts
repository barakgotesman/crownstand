import type { ClassId } from '../config/classes'
import type { PartName } from './models/types'

/** Seconds an attack animation lasts. Shorter than every class cooldown. */
export const ATTACK_DURATION = 0.45

/** Value of `PoseContext.stopped` meaning "has not just stopped": no landing bounce plays. */
export const NOT_STOPPED = 99

/** What a unit is doing, as far as animation cares. */
export interface PoseContext {
  /** Seconds, offset per unit so a crowd does not move in lockstep. Drives the idle sway. */
  t: number
  /** How much the unit is walking, eased from 0 (standing) to 1 (full stride). */
  walk: number
  /** How much of the walk is a forced march, eased from 0 to 1: faster, leaning harder. */
  march: number
  /** Stride phase in radians. One full turn is two steps; the left leg leads while its sine is positive. */
  phase: number
  /** Seconds since the unit stopped after a real walk, or `NOT_STOPPED`. Drives the landing bounce. */
  stopped: number
  /** Progress through an attack from 0 to 1, or -1 when not attacking. */
  attack: number
}

/** Movement of the whole figure: a bob, a lunge, a lean, a hip twist and a squash. */
export interface Motion {
  y: number
  z: number
  rx: number
  ry: number
  rz: number
  /** Height scale; width and depth scale the other way so the figure keeps its volume. */
  sy: number
}

/** Extra movement of one part, applied around the part's pivot. */
export interface Pose {
  y: number
  z: number
  rx: number
  rz: number
  ry: number
}

type AnimatedPart = Exclude<PartName, 'knight'>

/** Keyframes of a single value: pairs of [progress, value], progress ascending from 0 to 1. */
type Keys = readonly (readonly [number, number])[]

/**
 * Reads a value from keyframes with a smooth ease between them.
 * @param progress - Position along the animation, 0 to 1.
 * @param keys - Keyframes as [progress, value] pairs.
 * @returns The eased value at `progress`.
 */
export function track(progress: number, keys: Keys): number {
  const last = keys[keys.length - 1]
  if (!last || progress <= 0) return keys[0]?.[1] ?? 0
  if (progress >= last[0]) return last[1]
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i] as readonly [number, number]
    if (progress > t1) continue
    const [t0, v0] = keys[i - 1] as readonly [number, number]
    const k = (progress - t0) / (t1 - t0)
    return v0 + (v1 - v0) * (k * k * (3 - 2 * k))
  }
  return last[1]
}

/** Clears a pose to rest. */
function rest(out: Pose): Pose {
  out.y = 0
  out.z = 0
  out.rx = 0
  out.rz = 0
  out.ry = 0
  return out
}

/** Whole-figure attack motion per class: a small wind-up the opposite way, then the lunge and lean. */
const ATTACK_BODY: Record<ClassId, { z: Keys; rx: Keys }> = {
  shieldman: { z: [[0, 0], [0.15, -0.12], [0.4, 0.35], [1, 0]], rx: [[0, 0], [0.15, -0.12], [0.4, 0.3], [1, 0]] },
  longbowman: { z: [[0, 0], [1, 0]], rx: [[0, 0], [0.55, 0.05], [0.65, -0.16], [1, 0]] },
  alchemist: { z: [[0, 0], [0.15, -0.08], [0.55, 0.1], [1, 0]], rx: [[0, 0], [0.4, -0.18], [0.6, 0.28], [1, 0]] },
  herbalist: { z: [[0, 0], [1, 0]], rx: [[0, 0], [0.4, -0.08], [1, 0]] },
  peddler: { z: [[0, 0], [0.05, -0.1], [0.15, 0.3], [0.3, 0], [0.5, 0.3], [0.7, 0], [1, 0]], rx: [[0, 0], [0.05, -0.08], [0.15, 0.1], [0.3, 0], [0.5, 0.1], [0.7, 0], [1, 0]] },
}

/**
 * Computes the movement of the whole figure. Walking is a toy waddle: the body bobs twice per
 * stride and is lowest as a foot lands, sways and twists with the hips, and stretches in the air
 * and squashes on contact. Marching leans harder. Standing is a slow breath; stopping plays a
 * little landing bounce; each class adds its attack lunge.
 * @param classId - Class being animated.
 * @param ctx - What the unit is doing.
 * @param out - Receives the result; reused to avoid allocating every frame.
 * @returns `out`.
 */
export function bodyMotion(classId: ClassId, ctx: PoseContext, out: Motion): Motion {
  const stride = Math.sin(ctx.phase)
  const bounce = Math.abs(stride)
  const amp = ctx.walk * (1 + 0.45 * ctx.march)
  const breath = Math.sin(ctx.t * 2.2) * (1 - ctx.walk)

  out.y = bounce * 0.15 * amp + breath * 0.02
  out.z = 0
  out.rx = ctx.walk * (0.07 + 0.17 * ctx.march)
  out.ry = stride * 0.14 * amp
  out.rz = stride * 0.09 * amp
  out.sy = 1 + (bounce - 0.5) * 0.08 * amp + breath * 0.01

  // Landing: squash flat as the figure settles, spring back past rest, then calm down.
  const settle = Math.exp(-9 * ctx.stopped)
  out.sy -= 0.13 * settle * Math.cos(22 * ctx.stopped)
  out.rx += 0.1 * settle * Math.cos(14 * ctx.stopped)

  if (ctx.attack >= 0) {
    const attack = ATTACK_BODY[classId]
    out.z = track(ctx.attack, attack.z)
    out.rx += track(ctx.attack, attack.rx)
  }
  return out
}

/** Attack keyframes of the part that does the striking, per class. Each starts with a small anticipation. */
const ATTACK_WEAPON: Record<ClassId, { rx?: Keys; z?: Keys }> = {
  shieldman: { rx: [[0, 0], [0.12, 0.3], [0.35, -1.4], [0.6, 0.5], [1, 0]] },
  longbowman: { z: [[0, 0], [0.55, -0.18], [0.62, 0.06], [1, 0]] },
  alchemist: { rx: [[0, 0], [0.15, 0.25], [0.4, -2.7], [0.6, 0.5], [1, 0]] },
  herbalist: { rx: [[0, 0], [0.1, 0.15], [0.4, -0.6], [1, 0]] },
  peddler: { z: [[0, 0], [0.05, -0.12], [0.15, 0.55], [0.3, 0], [0.5, 0.55], [0.7, 0], [1, 0]] },
}

/** How far the striking arm swings while walking, per class (a planted staff barely moves). */
const ARM_SWING: Record<ClassId, number> = { shieldman: 0.45, longbowman: 0.2, alchemist: 0.5, herbalist: 0.12, peddler: 0.55 }

/**
 * Computes how one part moves relative to the figure. While walking the legs step alternately
 * (the lifting foot rises as it passes under the body), the arms swing against them, and the head
 * counter-sways to stay level. Loose gear (quiver, bottle rack, lantern, sack) lags behind the
 * body for follow-through. Standing, each class keeps its idle (shield settling, hood scanning,
 * bottles clinking, lantern swaying, sack shifting); attacking, each class has its own strike.
 * @param classId - Class being animated.
 * @param part - Part to pose.
 * @param ctx - What the unit is doing.
 * @param out - Receives the result; reused to avoid allocating every frame.
 * @returns `out`.
 */
export function partPose(classId: ClassId, part: AnimatedPart, ctx: PoseContext, out: Pose): Pose {
  rest(out)
  const { t, attack, phase } = ctx
  const attacking = attack >= 0
  const amp = ctx.walk * (1 + 0.35 * ctx.march)
  const idle = attacking ? 0 : 1 - ctx.walk
  const stride = Math.sin(phase)
  const lead = Math.cos(phase)

  switch (part) {
    case 'legL':
      // Forward is a negative turn about x. The foot lifts while it swings forward past the body.
      out.rx = -stride * 0.85 * amp
      out.y = Math.max(0, lead) * 0.1 * amp
      break
    case 'legR':
      out.rx = stride * 0.85 * amp
      out.y = Math.max(0, -lead) * 0.1 * amp
      break
    case 'head':
      out.rz = -stride * 0.08 * amp
      out.ry = -stride * 0.1 * amp
      out.y = Math.abs(Math.sin(phase - 0.6)) * 0.04 * amp
      out.rx = -Math.cos(2 * phase) * 0.03 * amp
      break
    case 'torso':
      out.ry = -stride * 0.08 * amp
      break
    case 'weapon':
      out.rx = -stride * ARM_SWING[classId] * amp
      break
    case 'offhand':
      break
  }

  if (part === 'weapon' && attacking) {
    const keys = ATTACK_WEAPON[classId]
    if (keys.rx) out.rx += track(attack, keys.rx)
    if (keys.z) out.z += track(attack, keys.z)
  }

  switch (classId) {
    case 'shieldman':
      if (part === 'offhand') {
        out.y = (0.5 + 0.5 * Math.sin(t * 1.7)) * 0.06 * idle + Math.abs(Math.sin(phase - 0.4)) * 0.05 * amp
        out.rx = stride * 0.15 * amp
        if (attacking) out.z = track(attack, [[0, 0], [0.15, -0.1], [0.4, 0.5], [1, 0]])
      }
      break
    case 'longbowman':
      if (part === 'head') out.ry += Math.sin(t * 0.8) * 0.55 * idle
      // The quiver bounces on the back a beat behind the stride.
      if (part === 'offhand') {
        out.rz = Math.sin(phase - 0.5) * 0.12 * amp
        out.y = Math.abs(Math.sin(phase - 0.8)) * 0.05 * amp
      }
      break
    case 'alchemist':
      // The bottles always clink a little; walking shakes them hard.
      if (part === 'offhand') {
        out.rz = Math.sin(t * 4.1) * 0.025 + Math.sin(t * 7.3) * 0.015 + Math.sin(phase * 2 - 0.7) * 0.07 * amp
        out.y = Math.abs(Math.sin(phase - 0.9)) * 0.06 * amp
      }
      break
    case 'herbalist':
      if (part === 'weapon') {
        // The staff is planted: the lantern sways at rest and swings side to side on the move.
        out.rz = Math.sin(t * 1.6) * 0.05 * (attacking ? 0 : 1 - ctx.walk) + stride * 0.1 * amp
      }
      if (part === 'offhand') {
        out.rx = stride * 0.45 * amp
        if (attacking) out.rx += track(attack, [[0, 0], [0.1, 0.2], [0.4, -1.2], [1, 0]])
      }
      break
    case 'peddler':
      // The big sack lags the stride and bounces twice per cycle.
      if (part === 'offhand') {
        out.rz = Math.sin(t * 1.3) * 0.06 * idle + Math.sin(phase * 2 - 1) * 0.07 * amp
        out.y = Math.sin(t * 2) * 0.02 * idle + Math.abs(Math.sin(phase - 1)) * 0.07 * amp
        out.rx = Math.sin(phase * 2 - 1.2) * 0.1 * amp
      }
      break
  }
  return out
}
