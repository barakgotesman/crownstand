import { Group } from 'three'
import type { GameEvent, Vec2 } from '../engine/types'
import { HEAL_FX } from '@/styles/tokens'
import { createFxRandom } from './fxRandom'
import { spritePool, type ParticleSpec } from './particlePool'

/** Most leaves alive at once; more are dropped, since they are only decoration. */
export const HEAL_CAPACITY = 160

/** Leaves that drift from a Herbalist to the one healed. */
const MOTES = { count: 5, life: 0.65, size: 0.55, gravity: 7 } as const
/** The soft ring of leaves that rises around the healed unit. */
const WARD = { count: 8, radius: 0.85, life: 0.7, size: 0.5, rise: 1.1 } as const
/** A Knight of the Grove heals in an area: a wide ring of leaves opens from the Knight. */
const GROVE = { count: 16, speed: 4.2, life: 0.75, size: 0.65 } as const
/** Height the leaves leave the healer at, about its staff. */
const HAND = 1.2
const TAU = Math.PI * 2

/** How much to cut effects back. */
export interface HealRigOptions {
  /** The low graphics setting: half the leaves. */
  lowGraphics?: boolean
  /** Reduced motion: fewer, shorter-lived leaves. */
  reducedMotion?: boolean
}

/** Fills in the parts of a particle most leaves leave the same. */
function leaf(parts: Partial<ParticleSpec> & Pick<ParticleSpec, 'x' | 'y' | 'z' | 'life'>): ParticleSpec {
  return { vx: 0, vy: 0, vz: 0, gravity: 0, drag: 1, size0: 1, size1: 0.3, color0: HEAL_FX.shoot, color1: HEAL_FX.leafEnd, spin: 0, alpha: 0.9, ...parts }
}

/**
 * Healing visuals: leaf-and-herb motes that drift from a Herbalist to the ally it healed, a soft ring
 * of leaves rising around that ally, and a wide ring of leaves when a Knight of the Grove heals.
 * Everything is one pooled instanced mesh (one draw call) of soft teardrop sprites, and none of it
 * reads or changes game state.
 */
export class HealRig {
  readonly group = new Group()

  /** Teardrop sprites stand in for leaves; tinted green and drawn as light so they read at phone size. */
  private readonly pool = spritePool('flame', { capacity: HEAL_CAPACITY, additive: true, sizeScale: 1.6 })
  private readonly random = createFxRandom(23)
  private readonly density: number
  private readonly lifeScale: number

  /**
   * @param options - Cut effects back for low graphics or reduced motion.
   */
  constructor(options: HealRigOptions = {}) {
    this.density = (options.lowGraphics ? 0.5 : 1) * (options.reducedMotion ? 0.6 : 1)
    this.lifeScale = options.reducedMotion ? 0.7 : 1
    this.group.add(this.pool.mesh)
  }

  /** How many leaves are alive right now. */
  get alive(): number {
    return this.pool.count
  }

  /**
   * Starts healing visuals for the heal events of a frame; other events are ignored.
   * @param events - Events the engine emitted.
   */
  spawn(events: readonly GameEvent[]): void {
    for (const event of events) {
      if (event.type !== 'heal') continue
      this.motes(event.from, event.to)
      this.ward(event.to)
      if (event.knight) this.grove(event.from)
    }
  }

  /** How many leaves to spawn out of `n` at full detail; at least one so the effect never vanishes. */
  private amount(n: number): number {
    return Math.max(1, Math.round(n * this.density))
  }

  /** A float in [low, high) from the rig's own generator. */
  private between(low: number, high: number): number {
    return low + (high - low) * this.random()
  }

  /** Leaves that leave the healer and arc over to the healed unit, each wobbling a little to the side. */
  private motes(from: Vec2, to: Vec2): void {
    const life = MOTES.life * this.lifeScale
    const dx = (to.x - from.x) / life
    const dz = (to.z - from.z) / life
    const count = this.amount(MOTES.count)
    for (let i = 0; i < count; i++) {
      const side = this.between(-0.8, 0.8)
      this.pool.spawn(leaf({
        x: from.x, y: HAND + this.between(-0.2, 0.2), z: from.z,
        // Sideways drift is perpendicular to the flight, so the leaves fan out instead of stacking in one line.
        vx: dx - dz * side * 0.2, vz: dz + dx * side * 0.2,
        // Rise, then fall back, so the leaf lands at about the height it started from.
        vy: MOTES.gravity * 0.5 * life * this.between(0.7, 1.2), gravity: MOTES.gravity,
        life: life * this.between(0.85, 1.15), size0: MOTES.size * this.between(0.7, 1.1), size1: MOTES.size * 0.3,
        color0: HEAL_FX.shoot, color1: HEAL_FX.leaf, spin: this.between(-6, 6),
      }))
    }
  }

  /** A soft ring of leaves that circles the healed unit's feet and rises as it fades. */
  private ward(at: Vec2): void {
    const count = this.amount(WARD.count)
    const start = this.random() * TAU
    for (let i = 0; i < count; i++) {
      const angle = start + (i / count) * TAU
      this.pool.spawn(leaf({
        x: at.x + Math.cos(angle) * WARD.radius, y: 0.25, z: at.z + Math.sin(angle) * WARD.radius,
        // Move along the circle's tangent while rising, so the ring turns as it lifts.
        vx: -Math.sin(angle) * 1.3, vz: Math.cos(angle) * 1.3, vy: WARD.rise, drag: 0.7,
        life: WARD.life * this.lifeScale, size0: WARD.size, size1: WARD.size * 0.25, color0: HEAL_FX.leaf, color1: HEAL_FX.leafEnd, spin: 4,
      }))
    }
  }

  /** The Knight of the Grove's area heal: leaves fly outward from the Knight in a wide ring, near the ground. */
  private grove(at: Vec2): void {
    const count = this.amount(GROVE.count)
    const start = this.random() * TAU
    for (let i = 0; i < count; i++) {
      const angle = start + (i / count) * TAU
      this.pool.spawn(leaf({
        x: at.x, y: 0.35, z: at.z,
        vx: Math.cos(angle) * GROVE.speed, vz: Math.sin(angle) * GROVE.speed, vy: 0.4, drag: 0.35,
        life: GROVE.life * this.lifeScale, size0: GROVE.size, size1: GROVE.size * 0.3, color0: HEAL_FX.shoot, color1: HEAL_FX.leafEnd, spin: 5,
      }))
    }
  }

  /**
   * Moves and draws the leaves.
   * @param dt - Frame time in seconds.
   */
  update(dt: number): void {
    this.pool.update(dt)
  }

  /** Frees the geometry, material and texture. */
  dispose(): void {
    this.pool.dispose()
  }
}
