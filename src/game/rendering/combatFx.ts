import type { ClassId } from '../config/classes'
import type { CreatureKind } from '../config/match'
import type { Vec2 } from '../engine/types'
import { FX_COLORS } from '@/styles/tokens'
import type { ParticlePool, ParticleSpec } from './particlePool'

/** The shared pools combat effects draw into, so they add no draw calls of their own. */
export interface CombatPools {
  sparks: ParticlePool
  puffs: ParticlePool
  rings: ParticlePool
  glints: ParticlePool
}

/** Cutbacks and the effects' own random source. */
export interface CombatFxOptions {
  /** Share of the full particle count to spawn: 0.5 on low graphics. */
  density: number
  /** Multiplier on how long particles live: below 1 for reduced motion. */
  lifeScale: number
  /** A float in [0, 1) from the effects' own generator. */
  random: () => number
}

/** Height at which blows land, about the middle of a figure. */
const BODY = 1.1
/** Floor height for rings. */
const FLOOR = 0.15
const TAU = Math.PI * 2

/** How the weapon of a class lands a blow. */
export type Strike = 'bash' | 'spark' | 'arrow' | 'flask'

/** What each class strikes with; anything not listed (creatures) strikes with a plain spark. */
const STRIKES: Partial<Record<ClassId | CreatureKind, Strike>> = {
  shieldman: 'bash',
  peddler: 'spark',
  herbalist: 'spark',
  longbowman: 'arrow',
  alchemist: 'flask',
}

/** Fills in the parts of a particle most effects leave the same. */
function spec(parts: Partial<ParticleSpec> & Pick<ParticleSpec, 'x' | 'y' | 'z' | 'life' | 'color0' | 'color1'>): ParticleSpec {
  return { vx: 0, vy: 0, vz: 0, gravity: 0, drag: 1, size0: 1, size1: 1, spin: 0, ...parts }
}

/**
 * Which kind of blow a class or creature deals.
 * @param classId - The attacker's class or creature kind.
 * @returns The strike style; `spark` for creatures.
 */
export function strikeOf(classId: ClassId | CreatureKind): Strike {
  return STRIKES[classId] ?? 'spark'
}

/**
 * The point a share `t` of the way along the line from `from` to `to`.
 * @param from - Start.
 * @param to - End.
 * @param t - 0 at the start, 1 at the end.
 * @returns The point on the ground.
 */
export function along(from: Vec2, to: Vec2, t: number): Vec2 {
  return { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t }
}

/**
 * Combat flourishes layered on the shared particle pools: per-class impact marks, weapon and arrow
 * streaks, the burning puddle of a flask and the coin-colored dissolve of a fallen unit. Purely
 * cosmetic; it reads events and never touches game state.
 */
export class CombatFx {
  /**
   * @param pools - The pools to spawn into.
   * @param options - Density, life scale and random source.
   */
  constructor(private readonly pools: CombatPools, private readonly options: CombatFxOptions) {}

  /** How many particles to spawn out of `n` at full detail; never fewer than one. */
  private amount(n: number): number {
    return Math.max(1, Math.round(n * this.options.density))
  }

  /** A float in [low, high) from the effects' own generator. */
  private between(low: number, high: number): number {
    return low + (high - low) * this.options.random()
  }

  /** Seconds a particle lives, after the reduced-motion cut. */
  private life(seconds: number): number {
    return seconds * this.options.lifeScale
  }

  /**
   * Marks where a blow landed in the style of the attacker's weapon: a dust ring for a shield bash,
   * a spark burst for a mace or stick, a sharp strike spark for an arrow.
   * @param classId - Who struck.
   * @param to - Where the blow lands.
   */
  impact(classId: ClassId | CreatureKind, to: Vec2): void {
    const strike = strikeOf(classId)
    if (strike === 'bash') this.bash(to)
    else if (strike === 'arrow') this.arrowStrike(to)
    else if (strike === 'spark') this.maceSpark(to)
  }

  /** A low ring of dust thrown out by a shield slam, with a flat ring on the floor. */
  private bash(at: Vec2): void {
    this.pools.rings.spawn(spec({ x: at.x, y: FLOOR, z: at.z, life: this.life(0.3), size0: 0.5, size1: 2.1, color0: FX_COLORS.dust, color1: FX_COLORS.smoke }))
    this.around(this.pools.puffs, 6, (angle) => {
      const speed = this.between(2.2, 3.4)
      return spec({
        x: at.x, y: 0.35, z: at.z, vx: Math.cos(angle) * speed, vy: this.between(0.2, 0.6), vz: Math.sin(angle) * speed,
        drag: 0.12, life: this.life(0.45), size0: 0.4, size1: 0.9, color0: FX_COLORS.dust, color1: FX_COLORS.smoke,
      })
    })
  }

  /** Hot sparks that skip off iron or wood where a mace or a stick lands. */
  private maceSpark(at: Vec2): void {
    this.pools.glints.spawn(spec({ x: at.x, y: BODY, z: at.z, life: this.life(0.16), size0: 0.8, size1: 1.8, color0: FX_COLORS.flash, color1: FX_COLORS.hit, spin: 3 }))
    this.around(this.pools.sparks, 5, (angle) => {
      const speed = this.between(3.5, 6.5)
      return spec({
        x: at.x, y: BODY, z: at.z, vx: Math.cos(angle) * speed, vy: this.between(1, 3), vz: Math.sin(angle) * speed,
        gravity: 14, drag: 0.3, life: this.life(this.between(0.2, 0.32)), size0: 0.55, size1: 0.1, color0: FX_COLORS.flash, color1: FX_COLORS.ember, spin: 10,
      })
    })
  }

  /** A sharp, narrow flash with a small ring where an arrow bites. */
  private arrowStrike(at: Vec2): void {
    this.pools.glints.spawn(spec({ x: at.x, y: BODY, z: at.z, life: this.life(0.2), size0: 1, size1: 2.4, color0: FX_COLORS.goldPale, color1: FX_COLORS.hit, spin: 5 }))
    this.pools.rings.spawn(spec({ x: at.x, y: FLOOR, z: at.z, life: this.life(0.22), size0: 0.4, size1: 1.2, color0: FX_COLORS.goldPale, color1: FX_COLORS.hitEnd }))
    this.around(this.pools.sparks, 3, (angle) => {
      const speed = this.between(2, 4)
      return spec({
        x: at.x, y: BODY, z: at.z, vx: Math.cos(angle) * speed, vy: this.between(0.5, 2), vz: Math.sin(angle) * speed,
        gravity: 10, drag: 0.35, life: this.life(0.25), size0: 0.45, size1: 0.1, color0: FX_COLORS.goldPale, color1: FX_COLORS.hit,
      })
    })
  }

  /**
   * A short streak of fading glints along a swing or a shot's path: the tail fades first and the head
   * lingers, which reads as motion.
   * @param from - Where the weapon starts.
   * @param to - Where it ends.
   * @param dots - Glints at full detail.
   * @param arc - Extra height in the middle of the path, for a lob.
   */
  streak(from: Vec2, to: Vec2, dots: number, arc: number = 0): void {
    const count = this.amount(dots)
    for (let i = 0; i < count; i++) {
      const t = (i + 1) / (count + 1)
      const at = along(from, to, t)
      this.pools.sparks.spawn(spec({
        x: at.x, y: 1.3 + Math.sin(t * Math.PI) * arc, z: at.z, life: this.life(0.1 + 0.18 * t),
        size0: 0.45, size1: 0.1, color0: FX_COLORS.goldPale, color1: FX_COLORS.hit,
      }))
    }
  }

  /**
   * A melee swing trail: a short arc of glints from the weapon toward the target.
   * @param from - The attacker.
   * @param to - The target.
   */
  swing(from: Vec2, to: Vec2): void {
    const length = Math.hypot(to.x - from.x, to.z - from.z)
    if (length < 1e-6) return
    this.streak(along(from, to, Math.min(0.4 / length, 1)), to, 4)
  }

  /**
   * The burning puddle a flask leaves: a slow ring on the floor and a few embers that flicker up.
   * @param at - Where the flask landed.
   */
  puddle(at: Vec2): void {
    this.pools.rings.spawn(spec({ x: at.x, y: 0.08, z: at.z, life: this.life(1.1), size0: 1.2, size1: 1.6, color0: FX_COLORS.ember, color1: FX_COLORS.emberEnd, alpha: 0.8 }))
    this.around(this.pools.sparks, 5, (angle) => {
      const radius = this.between(0.2, 1.1)
      return spec({
        x: at.x + Math.cos(angle) * radius, y: 0.2, z: at.z + Math.sin(angle) * radius, vy: this.between(0.6, 1.4),
        gravity: -0.5, drag: 0.8, life: this.life(this.between(0.6, 1)), size0: 0.45, size1: 0.1, color0: FX_COLORS.ember, color1: FX_COLORS.emberEnd,
      })
    })
  }

  /**
   * A fallen unit dissolves into coin-colored sparks that drift up; no gore. Knights give more.
   * @param at - Where the unit fell.
   * @param knight - Whether it was a Knight.
   */
  dissolve(at: Vec2, knight: boolean): void {
    this.pools.glints.spawn(spec({ x: at.x, y: 1.1, z: at.z, life: this.life(0.4), size0: 1.2, size1: 2.2, color0: FX_COLORS.goldPale, color1: FX_COLORS.gold, spin: 2 }))
    this.around(this.pools.sparks, knight ? 14 : 9, (angle) => {
      const radius = this.between(0.1, 0.6)
      return spec({
        x: at.x + Math.cos(angle) * radius, y: this.between(0.3, 1.3), z: at.z + Math.sin(angle) * radius,
        vx: Math.cos(angle) * 0.4, vy: this.between(1.2, 2.6), vz: Math.sin(angle) * 0.4,
        gravity: -0.6, drag: 0.7, life: this.life(this.between(0.5, 0.85)), size0: 0.6, size1: 0.1, color0: FX_COLORS.goldPale, color1: FX_COLORS.gold, spin: 6,
      })
    })
  }

  /** Spawns `n` (cut by density) particles evenly around a circle from a random start angle. */
  private around(pool: ParticlePool, n: number, make: (angle: number) => ParticleSpec): void {
    const count = this.amount(n)
    const start = this.options.random() * TAU
    for (let i = 0; i < count; i++) pool.spawn(make(start + (i / count) * TAU))
  }
}
