import type { ClassId } from '../config/classes'
import type { PartName } from './models/types'

/** Seconds an attack animation lasts. Shorter than every class cooldown. */
export const ATTACK_DURATION = 0.45

/** What a unit is doing, as far as animation cares. */
export interface PoseContext {
  /** Seconds, offset per unit so a crowd does not move in lockstep. */
  t: number
  moving: boolean
  marching: boolean
  /** Progress through an attack from 0 to 1, or -1 when not attacking. */
  attack: number
}

/** Movement of the whole figure: a bob, a lunge and a lean. */
export interface Motion {
  y: number
  z: number
  rx: number
  rz: number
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

/** Whole-figure attack motion per class: how far it lunges, and how it leans. */
const ATTACK_BODY: Record<ClassId, { z: Keys; rx: Keys }> = {
  shieldman: { z: [[0, 0], [0.4, 0.35], [1, 0]], rx: [[0, 0], [0.4, 0.3], [1, 0]] },
  longbowman: { z: [[0, 0], [1, 0]], rx: [[0, 0], [0.55, 0.05], [0.65, -0.16], [1, 0]] },
  alchemist: { z: [[0, 0], [1, 0]], rx: [[0, 0], [0.4, -0.18], [0.6, 0.28], [1, 0]] },
  herbalist: { z: [[0, 0], [1, 0]], rx: [[0, 0], [0.4, -0.08], [1, 0]] },
  peddler: { z: [[0, 0], [0.15, 0.3], [0.3, 0], [0.5, 0.3], [0.7, 0], [1, 0]], rx: [[0, 0], [0.15, 0.1], [0.3, 0], [0.5, 0.1], [0.7, 0], [1, 0]] },
}

/**
 * Computes the movement of the whole figure: a toy waddle while walking, a forward lean
 * while marching, a slow breath when still, plus the class's attack lunge.
 * @param classId - Class being animated.
 * @param ctx - What the unit is doing.
 * @param out - Receives the result; reused to avoid allocating every frame.
 * @returns `out`.
 */
export function bodyMotion(classId: ClassId, ctx: PoseContext, out: Motion): Motion {
  const swing = Math.sin(ctx.t * (ctx.marching ? 16 : 10))
  out.y = ctx.moving ? Math.abs(swing) * 0.14 : Math.sin(ctx.t * 2.2) * 0.02
  out.rz = ctx.moving ? swing * 0.08 : 0
  out.rx = ctx.moving ? (ctx.marching ? 0.22 : 0.08) : 0
  out.z = 0
  if (ctx.attack >= 0) {
    const attack = ATTACK_BODY[classId]
    out.z = track(ctx.attack, attack.z)
    out.rx += track(ctx.attack, attack.rx)
  }
  return out
}

/** Attack keyframes of the part that does the striking, per class. */
const ATTACK_WEAPON: Record<ClassId, { rx?: Keys; z?: Keys }> = {
  shieldman: { rx: [[0, 0], [0.35, -1.4], [0.6, 0.5], [1, 0]] },
  longbowman: { z: [[0, 0], [0.55, -0.18], [0.62, 0.06], [1, 0]] },
  alchemist: { rx: [[0, 0], [0.4, -2.7], [0.6, 0.5], [1, 0]] },
  herbalist: { rx: [[0, 0], [0.4, -0.6], [1, 0]] },
  peddler: { z: [[0, 0], [0.15, 0.55], [0.3, 0], [0.5, 0.55], [0.7, 0], [1, 0]] },
}

/**
 * Computes how one part moves relative to the figure: the idle behaviour each class is known
 * for (shield settling, hood scanning, bottles clinking, lantern swaying, sack shifting) and
 * the class's attack (slam, draw and release, overhead lob, staff lift, double jab).
 * @param classId - Class being animated.
 * @param part - Part to pose.
 * @param ctx - What the unit is doing.
 * @param out - Receives the result; reused to avoid allocating every frame.
 * @returns `out`.
 */
export function partPose(classId: ClassId, part: AnimatedPart, ctx: PoseContext, out: Pose): Pose {
  rest(out)
  const { t, attack } = ctx
  const attacking = attack >= 0
  const idle = !ctx.moving && !attacking

  if (part === 'weapon' && attacking) {
    const keys = ATTACK_WEAPON[classId]
    if (keys.rx) out.rx = track(attack, keys.rx)
    if (keys.z) out.z = track(attack, keys.z)
  }

  switch (classId) {
    case 'shieldman':
      if (part === 'offhand') {
        out.y = idle ? (0.5 + 0.5 * Math.sin(t * 1.7)) * 0.06 : 0
        if (attacking) out.z = track(attack, [[0, 0], [0.4, 0.5], [1, 0]])
      }
      break
    case 'longbowman':
      if (part === 'head' && idle) out.ry = Math.sin(t * 0.8) * 0.55
      break
    case 'alchemist':
      if (part === 'offhand') out.rz = Math.sin(t * 4.1) * 0.025 + Math.sin(t * 7.3) * 0.015
      break
    case 'herbalist':
      if (part === 'weapon' && !attacking) out.rz = Math.sin(t * 1.6) * 0.05
      if (part === 'offhand' && attacking) out.rx = track(attack, [[0, 0], [0.4, -1.2], [1, 0]])
      break
    case 'peddler':
      if (part === 'offhand') {
        out.rz = Math.sin(t * 1.3) * 0.06
        out.y = Math.sin(t * 2) * 0.02
      }
      break
  }
  return out
}
