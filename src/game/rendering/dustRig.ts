import { Group } from 'three'
import type { BiomeId } from '../config/biomes'
import { MATCH } from '../config/match'
import type { GameState, Vec2 } from '../engine/types'
import type { GameMap } from '../mapgen/types'
import { FX_COLORS } from '@/styles/tokens'
import { createFxRandom } from './fxRandom'
import { spritePool, type ParticlePool, type ParticleSpec } from './particlePool'

/** What the ground kicks up in each biome: the dust itself, and a glint or fleck that flies with it. */
interface DustLook {
  dust0: number
  dust1: number
  fleck0: number
  fleck1: number
}

/** Dry earth and leaf bits, grey mist, powder snow, and ash with a stray ember. */
export const DUST_LOOK: Record<BiomeId, DustLook> = {
  kingsmead: { dust0: 0xd8c898, dust1: 0x8d7b52, fleck0: 0xc8f08a, fleck1: 0x6fa04a },
  drownedAbbey: { dust0: 0xb4beb8, dust1: 0x6d7a72, fleck0: FX_COLORS.water, fleck1: 0x6fa8c8 },
  wyrmpass: { dust0: 0xfafdff, dust1: 0xbfd6e4, fleck0: 0xffffff, fleck1: 0xcfe9f6 },
  ashenKeep: { dust0: 0x8a7a72, dust1: 0x3a2f2b, fleck0: FX_COLORS.ember, fleck1: FX_COLORS.emberEnd },
}

/** Only units this close to the camera's focus raise dust, which keeps the cost steady on a crowded field. */
export const DUST_RADIUS = 28
/** A unit moving faster than this, in units per second, is walking. */
const WALK_SPEED = 0.6
/** Seconds between puffs for a walking unit and for a marching one. */
const WALK_GAP = 0.22
const MARCH_GAP = 0.1
/** Every this many puffs, a fleck (a leaf bit, a glint, an ember) flies with it. */
const FLECK_EVERY = 3
const POOLS = { puffs: 160, flecks: 128 } as const

/** How much to cut dust back. */
export interface DustOptions {
  /** The low graphics setting: half the puffs. */
  lowGraphics?: boolean
  /** Reduced motion: half the puffs, and shorter lived. */
  reducedMotion?: boolean
}

/**
 * Footstep dust: units that walk leave small puffs behind them, units that march leave bigger,
 * quicker ones, tinted for the biome. A bit of grit, a leaf or an ember flies with some, and
 * units crossing a bridge kick up droplets. It reads the same step-to-step movement the unit rig
 * uses, only for units near the camera, and never touches game state.
 */
export class DustRig {
  readonly group = new Group()

  /** Dust: soft haze that grows and thins out, tinted for the biome. */
  private readonly puffs: ParticlePool = spritePool('soft', { capacity: POOLS.puffs, sizeScale: 2.6, alphaScale: 0.55 })
  /** Flecks: a leaf bit, a glint or an ember that flies with the dust, drawn as a small spot of light. */
  private readonly flecks: ParticlePool = spritePool('soft', { capacity: POOLS.flecks, additive: true, sizeScale: 2.2 })
  private readonly look: DustLook
  private readonly bridges: GameMap['bridges']
  private readonly random = createFxRandom(11)
  /** Time each moving unit has gathered toward its next puff. */
  private readonly clocks = new Map<number, number>()
  private readonly slow: number
  private readonly lifeScale: number
  private count = 0

  /**
   * @param map - The map, for its biome and the bridges that make splashes.
   * @param options - Cut dust back for low graphics or reduced motion.
   */
  constructor(map: GameMap, options: DustOptions = {}) {
    this.look = DUST_LOOK[map.biome]
    this.bridges = map.bridges
    this.slow = (options.lowGraphics ? 2 : 1) * (options.reducedMotion ? 2 : 1)
    this.lifeScale = options.reducedMotion ? 0.7 : 1
    this.group.add(this.puffs.mesh, this.flecks.mesh)
  }

  /**
   * Raises dust behind every moving unit near the focus, then moves and draws the particles.
   * @param state - Match state.
   * @param delta - Frame time in seconds.
   * @param focus - The point the camera follows.
   */
  update(state: GameState, delta: number, focus: Vec2): void {
    const seen = new Set<number>()
    for (const warband of state.warbands) {
      if (warband.routed) continue
      for (const unit of warband.units) {
        const dx = unit.pos.x - unit.prev.x
        const dz = unit.pos.z - unit.prev.z
        const speed = Math.hypot(dx, dz) / MATCH.dt
        if (speed < WALK_SPEED || Math.hypot(unit.pos.x - focus.x, unit.pos.z - focus.z) > DUST_RADIUS) continue
        seen.add(unit.id)
        const gap = (warband.marching ? MARCH_GAP : WALK_GAP) * this.slow
        const gathered = (this.clocks.get(unit.id) ?? this.random() * gap) + delta
        if (gathered >= gap) {
          // One puff per frame at most, so a long frame does not bunch them into a burst.
          this.step(unit.pos, dx / (speed * MATCH.dt), dz / (speed * MATCH.dt), warband.marching)
          this.clocks.set(unit.id, gathered % gap)
        } else {
          this.clocks.set(unit.id, gathered)
        }
      }
    }
    // Forget units that stopped, left the focus area or fell, so the table never grows.
    for (const id of this.clocks.keys()) if (!seen.has(id)) this.clocks.delete(id)
    this.puffs.update(delta)
    this.flecks.update(delta)
  }

  /** One footstep behind a unit: a puff of dust, now and then a fleck, and droplets on a bridge. */
  private step(pos: Vec2, dirX: number, dirZ: number, marching: boolean): void {
    const big = marching ? 1.6 : 1
    const behind = 0.35
    const x = pos.x - dirX * behind
    const z = pos.z - dirZ * behind
    this.puffs.spawn(this.make(x, 0.15, z, -dirX * 0.6, 0.55, -dirZ * 0.6, 0.5 * this.lifeScale, 0.36 * big, 1.05 * big, this.look.dust0, this.look.dust1, -0.3, 0.5))
    this.count++

    if (this.count % FLECK_EVERY === 0) {
      this.flecks.spawn(this.make(x, 0.2, z, this.between(-0.8, 0.8), this.between(1.5, 2.6), this.between(-0.8, 0.8), 0.4 * this.lifeScale, 0.45 * big, 0.1, this.look.fleck0, this.look.fleck1, 9, 0.6, 7))
    }
    if (this.onBridge(pos)) {
      for (let i = 0; i < (marching ? 3 : 2); i++) {
        this.flecks.spawn(this.make(x, 0.2, z, this.between(-1.2, 1.2), this.between(2.5, 3.8), this.between(-1.2, 1.2), 0.45 * this.lifeScale, 0.4, 0.08, FX_COLORS.water, FX_COLORS.water, 14, 0.7))
      }
    }
  }

  /** True when a unit stands on a bridge, close enough to splash. */
  private onBridge(pos: Vec2): boolean {
    return this.bridges.some((bridge) => Math.hypot(pos.x - bridge.pos.x, pos.z - bridge.pos.z) <= Math.hypot(bridge.length, bridge.width) / 2)
  }

  private between(low: number, high: number): number {
    return low + (high - low) * this.random()
  }

  /** Builds a particle; kept in one place so every kind is described the same way. */
  private make(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size0: number, size1: number, color0: number, color1: number, gravity: number, drag: number, spin: number = 0): ParticleSpec {
    return { x, y, z, vx, vy, vz, gravity, drag, life, size0, size1, color0, color1, spin }
  }

  /** How many dust puffs and flecks are alive, for tests and debugging. */
  get alive(): { puffs: number; flecks: number } {
    return { puffs: this.puffs.count, flecks: this.flecks.count }
  }

  /** How many units are being tracked for their next puff. */
  get tracked(): number {
    return this.clocks.size
  }

  /** Frees the geometry and materials the rig created. */
  dispose(): void {
    this.puffs.dispose()
    this.flecks.dispose()
  }
}
