import { AdditiveBlending, BoxGeometry, Color, CylinderGeometry, Euler, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3, type BufferGeometry } from 'three'
import type { GameEvent, Vec2 } from '../engine/types'
import { CONFETTI_COLORS, FX_COLORS, UI_COLORS } from '@/styles/tokens'
import { billboardFacing } from './billboard'
import { CombatFx } from './combatFx'
import { createFxRandom } from './fxRandom'
import { glowTexture } from './glowTexture'
import { buildArrow, buildFlask } from './models/props'
import { ParticlePool, spritePool, type ParticleSpec } from './particlePool'

/** Most live effects of each kind; further ones are dropped, since they are only decoration. */
export const EFFECT_CAPACITY = 64

type Kind = 'arrow' | 'flask' | 'spark'

interface Effect {
  kind: Kind
  from: Vec2
  to: Vec2
  /** Seconds since it began. Negative means it is waiting for something else to land. */
  age: number
  life: number
  /** Peak scale for a spark. */
  size: number
  color: string
  /** What bursts out the moment a waiting effect starts, because the shot that carried it has landed. */
  lands?: 'arrow' | 'flask'
}

/** How long each ranged shot flies. */
const ARROW_FLIGHT = 0.22
const FLASK_FLIGHT = 0.55
const SPARK_LIFE = 0.2
const MOTE_LIFE = 0.5

const COLORS = { hit: '#ffe08a', splash: '#ff7a2e', heal: '#7bd88f', coin: UI_COLORS.gold } as const
/** Gold sparks that fly out of an opened chest, and how far and how long they travel. */
const CHEST_BURST = { count: 8, reach: 2.8, life: 0.6 } as const

/** How far from the shooter's feet a shot starts: at the end of the weapon arm, not under it. */
const MUZZLE = 0.9
/** Height at which blows land and sparks fly, about the middle of a figure. */
const BODY = 1.1
/** Floor height for rings so they sit just above the ground. */
const FLOOR = 0.15

/** How many particles each kind of effect may have alive. */
const POOLS = { sparks: 320, puffs: 192, rings: 32, coins: 48, glints: 96, flashes: 64, confetti: 96 } as const

const TAU = Math.PI * 2

const matrix = new Matrix4()
const position = new Vector3()
const scale = new Vector3()
const aim = new Quaternion()
const euler = new Euler(0, 0, 0, 'YXZ')
const tint = new Color()

/** Marks an instanced mesh as changed and sets how many instances to draw. */
function commit(mesh: InstancedMesh, count: number): void {
  mesh.count = count
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
}

/** How much to cut effects back. */
export interface EffectsOptions {
  /** The low graphics setting: about half the particles. */
  lowGraphics?: boolean
  /** Reduced motion: fewer, shorter effects. */
  reducedMotion?: boolean
}

/** Fills in the parts of a particle most effects leave the same. */
function spec(parts: Partial<ParticleSpec> & Pick<ParticleSpec, 'x' | 'y' | 'z' | 'life' | 'color0' | 'color1'>): ParticleSpec {
  return { vx: 0, vy: 0, vz: 0, gravity: 0, drag: 1, size0: 1, size1: 1, spin: 0, ...parts }
}

/**
 * Cosmetic effects that show who hits whom and make every event land with weight: arrows from
 * Longbowmen with a glowing trail, lobbed flasks that burst in fire and smoke, healing swirls, sparks
 * and debris on every blow, coin sparkles, bursting chests, a golden Knighting celebration and
 * little poofs where units and creatures fall. Everything is pooled and instanced, and none of it
 * reads or changes game state.
 */
export class EffectsRig {
  readonly group = new Group()

  private readonly material = new MeshBasicMaterial({ vertexColors: true })
  private readonly geometries: BufferGeometry[] = []
  private readonly arrows = this.mesh(buildArrow())
  private readonly flasks = this.mesh(buildFlask())
  /** Marks such as the flash of a blow or a heal mote: soft four-point stars that face the camera. */
  private readonly starTexture = glowTexture('star')
  private readonly starMaterial = new MeshBasicMaterial({ map: this.starTexture, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending })
  private readonly sparks = this.starMesh()
  private live: Effect[] = []

  /** Sparks and embers: soft glowing dots that add up to a bright core where they overlap. */
  private readonly sparkPool = spritePool('soft', { capacity: POOLS.sparks, additive: true, sizeScale: 2.2 })
  /** Four-point glints: bright flashes on a blow, a coin or a Knighting. */
  private readonly glintPool = spritePool('star', { capacity: POOLS.glints, additive: true })
  /** Big short flashes of light that make a blast or a chest burst feel hot. */
  private readonly flashPool = spritePool('soft', { capacity: POOLS.flashes, additive: true })
  /** Smoke and dust: soft dark haze that grows and fades, drawn normally rather than as light. */
  private readonly puffPool = spritePool('soft', { capacity: POOLS.puffs, sizeScale: 2.6, alphaScale: 0.6 })
  /** Rings of light that open on the floor. */
  private readonly ringPool = spritePool('ring', { capacity: POOLS.rings, additive: true, upright: true, sizeScale: 2 })
  private readonly coinPool = new ParticlePool(new CylinderGeometry(0.3, 0.3, 0.07, 8), { capacity: POOLS.coins, sizeScale: 1.4 })
  /** Paper scraps that flutter out of a bursting chest; flat slips that tumble as they fall. */
  private readonly confettiPool = new ParticlePool(new BoxGeometry(0.34, 0.03, 0.2), { capacity: POOLS.confetti })
  private readonly random = createFxRandom(7)
  /** Share of the full number of particles to spawn, and how long they last. */
  private readonly density: number
  private readonly lifeScale: number
  /** Per-class impact marks, swing and arrow streaks, flask puddles and the dissolve of fallen units. */
  private readonly combat: CombatFx

  /**
   * @param options - Cut effects back for low graphics or reduced motion.
   */
  constructor(options: EffectsOptions = {}) {
    this.density = (options.lowGraphics ? 0.5 : 1) * (options.reducedMotion ? 0.5 : 1)
    this.lifeScale = options.reducedMotion ? 0.7 : 1
    this.combat = new CombatFx(
      { sparks: this.sparkPool, puffs: this.puffPool, rings: this.ringPool, glints: this.glintPool },
      { density: this.density, lifeScale: this.lifeScale, random: this.random },
    )
    for (const pool of this.pools) this.group.add(pool.mesh)
  }

  /** Every particle pool: sparks, smoke, rings and coins first, then the flashes and glints of light. */
  private get pools(): ParticlePool[] {
    return [this.sparkPool, this.puffPool, this.ringPool, this.coinPool, this.flashPool, this.glintPool, this.confettiPool]
  }

  /** The mesh that draws the soft star marks, one instance each. */
  private starMesh(): InstancedMesh {
    const geometry = new PlaneGeometry(1, 1)
    this.geometries.push(geometry)
    const mesh = new InstancedMesh(geometry, this.starMaterial, EFFECT_CAPACITY)
    mesh.frustumCulled = false
    mesh.count = 0
    mesh.renderOrder = 5
    this.group.add(mesh)
    return mesh
  }

  /** Takes ownership of a geometry so `dispose` frees it, and draws it as an instanced mesh. */
  private mesh(geometry: BufferGeometry): InstancedMesh {
    this.geometries.push(geometry)
    const mesh = new InstancedMesh(geometry, this.material, EFFECT_CAPACITY)
    mesh.frustumCulled = false
    mesh.count = 0
    this.group.add(mesh)
    return mesh
  }

  /** The point a shot leaves from: a step from the shooter toward the target, where the weapon is. */
  private muzzle(from: Vec2, to: Vec2): Vec2 {
    const length = Math.hypot(to.x - from.x, to.z - from.z)
    if (length < 1e-6) return from
    const reach = Math.min(MUZZLE, length) / length
    return { x: from.x + (to.x - from.x) * reach, z: from.z + (to.z - from.z) * reach }
  }

  /**
   * Starts effects for the events of a frame: blows, shots, heals, chests, Knightings, falling units
   * and creatures, and coins picked up.
   * @param events - Events the engine emitted.
   * @param playerId - The player's warband, whose coin sparkles are full size.
   */
  spawn(events: readonly GameEvent[], playerId: number = 0): void {
    for (const event of events) {
      if (event.type === 'heal') {
        this.add({ kind: 'spark', from: event.from, to: event.to, age: 0, life: MOTE_LIFE, size: 0.7, color: COLORS.heal })
        this.healSwirl(event.to)
      } else if (event.type === 'chestOpened') {
        this.burst(event.at)
        this.chestShow(event.at, event.result === 'rank')
      } else if (event.type === 'knighted') {
        this.knighting(event.at)
      } else if (event.type === 'unitDied') {
        this.poof(event.at, event.knight ? 1.5 : 1, 0)
        this.combat.dissolve(event.at, event.knight)
      } else if (event.type === 'creatureDied') {
        this.poof(event.at, 1.8, 3)
      } else if (event.type === 'coinCollected') {
        this.coinSparkle(event.at, event.warbandId === playerId)
      } else if (event.type === 'attack' && event.classId === 'longbowman') {
        this.add({ kind: 'arrow', from: this.muzzle(event.from, event.to), to: event.to, age: 0, life: ARROW_FLIGHT, size: 1, color: COLORS.hit })
        this.combat.streak(this.muzzle(event.from, event.to), event.to, 6)
        this.add({ kind: 'spark', from: event.to, to: event.to, age: -ARROW_FLIGHT, life: SPARK_LIFE, size: 0.9, color: COLORS.hit, lands: 'arrow' })
      } else if (event.type === 'attack' && event.classId === 'alchemist') {
        this.add({ kind: 'flask', from: this.muzzle(event.from, event.to), to: event.to, age: 0, life: FLASK_FLIGHT, size: 1, color: COLORS.hit })
        this.combat.streak(this.muzzle(event.from, event.to), event.to, 5, 3.2)
        this.add({ kind: 'spark', from: event.to, to: event.to, age: -FLASK_FLIGHT, life: SPARK_LIFE * 2, size: 2.4, color: COLORS.splash, lands: 'flask' })
      } else if (event.type === 'attack') {
        this.add({ kind: 'spark', from: event.to, to: event.to, age: 0, life: SPARK_LIFE, size: 1, color: COLORS.hit })
        this.hit(event.to)
        this.combat.swing(event.from, event.to)
        this.combat.impact(event.classId, event.to)
      }
    }
  }

  /** A flash where a chest burst open and gold sparks flying out of it in every direction. */
  private burst(at: Vec2): void {
    this.add({ kind: 'spark', from: at, to: at, age: 0, life: SPARK_LIFE * 2, size: 2.2, color: COLORS.coin })
    for (let i = 0; i < CHEST_BURST.count; i++) {
      const angle = (i / CHEST_BURST.count) * Math.PI * 2
      const to = { x: at.x + Math.cos(angle) * CHEST_BURST.reach, z: at.z + Math.sin(angle) * CHEST_BURST.reach }
      this.add({ kind: 'spark', from: at, to, age: 0, life: CHEST_BURST.life, size: 0.8, color: COLORS.coin })
    }
  }

  private add(effect: Effect): void {
    if (this.live.length < EFFECT_CAPACITY * 3) this.live.push(effect)
  }

  /** How many particles to spawn out of `n` at full detail. */
  private amount(n: number): number {
    return Math.max(1, Math.round(n * this.density))
  }

  /** A float in [low, high) from the effects' own generator. */
  private between(low: number, high: number): number {
    return low + (high - low) * this.random()
  }

  /** Spawns `n` particles from a maker that is handed an angle spread evenly around a circle. */
  private around(pool: ParticlePool, n: number, make: (angle: number, i: number) => ParticleSpec): void {
    const count = this.amount(n)
    const start = this.random() * TAU
    for (let i = 0; i < count; i++) pool.spawn(make(start + (i / count) * TAU, i))
  }

  /** A big, brief flash of soft light, white-hot at first and cooling to a color as it fades. */
  private flash(at: Vec2, y: number, size: number, life: number, from: number, to: number): void {
    this.flashPool.spawn(spec({ x: at.x, y, z: at.z, life: life * this.lifeScale, size0: size * 0.55, size1: size, color0: from, color1: to }))
  }

  /** A four-point glint that blooms and fades, turning a little as it goes. */
  private glint(at: Vec2, y: number, size: number, life: number, from: number, to: number): void {
    this.glintPool.spawn(spec({ x: at.x, y, z: at.z, life: life * this.lifeScale, size0: size * 0.5, size1: size, color0: from, color1: to, spin: 2.4 }))
  }

  /** A ring of light that opens on the floor and fades as it grows. */
  private ring(at: Vec2, radius: number, life: number, from: number, to: number, y: number = FLOOR): void {
    this.ringPool.spawn(spec({ x: at.x, y, z: at.z, life: life * this.lifeScale, size0: radius * 0.3, size1: radius * 1.5, color0: from, color1: to }))
  }

  /** Sparks, debris and a quick shock ring where a blow lands. */
  private hit(at: Vec2): void {
    this.around(this.sparkPool, 6, (angle) => {
      const speed = this.between(3, 6)
      return spec({
        x: at.x, y: BODY, z: at.z, vx: Math.cos(angle) * speed, vy: this.between(1.5, 4.5), vz: Math.sin(angle) * speed,
        gravity: 12, drag: 0.35, life: this.between(0.25, 0.4) * this.lifeScale, size0: 0.7, size1: 0.2, color0: FX_COLORS.flash, color1: FX_COLORS.hitEnd, spin: 12,
      })
    })
    this.around(this.puffPool, 3, (angle) => {
      const speed = this.between(1, 2)
      return spec({
        x: at.x, y: BODY - 0.3, z: at.z, vx: Math.cos(angle) * speed, vy: this.between(0.8, 2), vz: Math.sin(angle) * speed,
        gravity: 6, drag: 0.4, life: 0.5 * this.lifeScale, size0: 0.35, size1: 0.18, color0: FX_COLORS.smoke, color1: FX_COLORS.smokeDark,
      })
    })
    this.ring(at, 1.3, 0.2, FX_COLORS.flash, FX_COLORS.hitEnd)
    this.flash(at, BODY, 2.4, 0.16, FX_COLORS.flash, FX_COLORS.hitEnd)
    this.glint(at, BODY, 2.2, 0.2, FX_COLORS.flash, FX_COLORS.hit)
  }

  /** The burst where a flask lands: a ring of fire, flying embers and a column of smoke. */
  private blast(at: Vec2): void {
    this.ring(at, 3.6, 0.45, FX_COLORS.goldPale, FX_COLORS.emberEnd)
    this.flash(at, 1, 7.5, 0.34, FX_COLORS.goldPale, FX_COLORS.emberEnd)
    this.flash(at, 0.8, 4, 0.22, FX_COLORS.flash, FX_COLORS.ember)
    this.glint(at, 1.2, 4.5, 0.26, FX_COLORS.flash, FX_COLORS.goldPale)
    this.ring(at, 2.2, 0.3, FX_COLORS.flash, FX_COLORS.ember)
    this.around(this.sparkPool, 14, (angle) => {
      const speed = this.between(4, 8)
      return spec({
        x: at.x, y: 0.5, z: at.z, vx: Math.cos(angle) * speed, vy: this.between(3, 7), vz: Math.sin(angle) * speed,
        gravity: 9, drag: 0.4, life: this.between(0.45, 0.8) * this.lifeScale, size0: 0.9, size1: 0.2, color0: FX_COLORS.goldPale, color1: FX_COLORS.emberEnd, spin: 10,
      })
    })
    this.around(this.puffPool, 8, (angle) => {
      const speed = this.between(0.6, 1.8)
      return spec({
        x: at.x, y: 0.6, z: at.z, vx: Math.cos(angle) * speed, vy: this.between(1, 2.4), vz: Math.sin(angle) * speed,
        gravity: -1, drag: 0.5, life: this.between(0.7, 1) * this.lifeScale, size0: 0.8, size1: 2, color0: FX_COLORS.smoke, color1: FX_COLORS.smokeDark,
      })
    })
  }

  /** Green sparks that spiral up around a healed unit, with a small ring at its feet. */
  private healSwirl(at: Vec2): void {
    this.ring(at, 1.4, 0.4, FX_COLORS.heal, FX_COLORS.healEnd)
    this.flash(at, 0.9, 2.6, 0.45, FX_COLORS.heal, FX_COLORS.healEnd)
    this.around(this.sparkPool, 8, (angle) => {
      const radius = 0.7
      return spec({
        x: at.x + Math.cos(angle) * radius, y: 0.3, z: at.z + Math.sin(angle) * radius,
        // Move along the circle's tangent while rising, which draws a spiral.
        vx: -Math.sin(angle) * 1.6, vy: 1.8, vz: Math.cos(angle) * 1.6, gravity: -0.4, drag: 0.7,
        life: 0.75 * this.lifeScale, size0: 0.6, size1: 0.1, color0: FX_COLORS.heal, color1: FX_COLORS.healEnd, spin: 8,
      })
    })
  }

  /** A sparkle where a coin was picked up; the player's own are bigger, others are a glint. */
  private coinSparkle(at: Vec2, mine: boolean): void {
    if (mine) this.ring(at, 1.2, 0.25, FX_COLORS.goldPale, FX_COLORS.gold, 0.6)
    this.glint(at, 0.8, mine ? 2.6 : 1.5, 0.3, FX_COLORS.goldPale, FX_COLORS.gold)
    this.around(this.sparkPool, mine ? 6 : 2, (angle) => {
      const speed = this.between(0.4, 1.2)
      return spec({
        x: at.x, y: 0.7, z: at.z, vx: Math.cos(angle) * speed, vy: this.between(1.5, 3.5), vz: Math.sin(angle) * speed,
        gravity: -1.5, drag: 0.5, life: this.between(0.4, 0.6) * this.lifeScale, size0: 0.6, size1: 0.1, color0: FX_COLORS.goldPale, color1: FX_COLORS.gold, spin: 9,
      })
    })
  }

  /** Coins arcing out of a chest, a golden ring and a puff of dust; a rank-up shimmers blue and white. */
  private chestShow(at: Vec2, rank: boolean): void {
    this.ring(at, 3, 0.5, rank ? FX_COLORS.rank : FX_COLORS.goldPale, rank ? FX_COLORS.rankEnd : FX_COLORS.gold, 0.1)
    // A second, wider pulse behind the first makes the floor ring read from a phone's distance.
    this.ring(at, 4.6, 0.7, FX_COLORS.flash, rank ? FX_COLORS.rankEnd : FX_COLORS.goldPale, 0.12)
    this.flash(at, 0.9, 6, 0.5, rank ? FX_COLORS.rank : FX_COLORS.goldPale, rank ? FX_COLORS.rankEnd : FX_COLORS.gold)
    this.confetti(at)
    this.glint(at, 1.3, 3.6, 0.4, rank ? FX_COLORS.rank : FX_COLORS.flash, rank ? FX_COLORS.rankEnd : FX_COLORS.gold)
    this.around(this.puffPool, 8, (angle) => {
      const speed = this.between(1.5, 2.6)
      return spec({
        x: at.x, y: 0.3, z: at.z, vx: Math.cos(angle) * speed, vy: this.between(0.4, 1), vz: Math.sin(angle) * speed,
        gravity: -0.3, drag: 0.3, life: 0.6 * this.lifeScale, size0: 0.5, size1: 1.3, color0: FX_COLORS.dust, color1: FX_COLORS.smoke,
      })
    })
    if (rank) {
      this.around(this.sparkPool, 12, (angle) => {
        const radius = this.between(0.4, 1.4)
        return spec({
          x: at.x + Math.cos(angle) * radius, y: 0.5, z: at.z + Math.sin(angle) * radius, vy: this.between(1.5, 3), gravity: -0.8, drag: 0.8,
          life: 0.9 * this.lifeScale, size0: 0.7, size1: 0.1, color0: FX_COLORS.rank, color1: FX_COLORS.rankEnd, spin: 6,
        })
      })
      return
    }
    this.around(this.coinPool, 6, (angle) => {
      const speed = this.between(1.5, 3.5)
      return spec({
        x: at.x, y: 0.8, z: at.z, vx: Math.cos(angle) * speed, vy: this.between(6, 9), vz: Math.sin(angle) * speed,
        gravity: 18, drag: 0.85, life: 0.9 * this.lifeScale, size0: 1, size1: 1, color0: FX_COLORS.gold, color1: FX_COLORS.goldPale, spin: 14,
      })
    })
    this.around(this.sparkPool, 10, (angle) => {
      const speed = this.between(2, 4)
      return spec({
        x: at.x, y: 0.9, z: at.z, vx: Math.cos(angle) * speed, vy: this.between(2, 5), vz: Math.sin(angle) * speed,
        gravity: 10, drag: 0.5, life: 0.55 * this.lifeScale, size0: 0.7, size1: 0.1, color0: FX_COLORS.goldPale, color1: FX_COLORS.gold, spin: 10,
      })
    })
  }

  /** Paper scraps in heraldic colors thrown up out of a chest; the count follows the density setting. */
  private confetti(at: Vec2): void {
    this.around(this.confettiPool, 16, (angle, i) => {
      const speed = this.between(1.5, 4)
      const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length] as number
      return spec({
        x: at.x, y: 0.9, z: at.z, vx: Math.cos(angle) * speed, vy: this.between(5, 8), vz: Math.sin(angle) * speed,
        // Strong drag and weak gravity make paper flutter down rather than drop like a stone.
        gravity: 9, drag: 0.5, life: this.between(0.9, 1.3) * this.lifeScale, size0: 1, size1: 1, color0: color, color1: color, spin: 10,
      })
    })
  }

  /** The Knighting celebration: golden rings of light, rising sparks and a crown-shaped flash overhead. */
  private knighting(at: Vec2): void {
    this.ring(at, 4.6, 0.75, FX_COLORS.goldPale, FX_COLORS.gold, 0.12)
    this.ring(at, 3, 0.5, FX_COLORS.flash, FX_COLORS.gold, 0.3)
    this.flash(at, 1.2, 9, 0.7, FX_COLORS.goldPale, FX_COLORS.gold)
    this.glint(at, 3.2, 5, 0.6, FX_COLORS.flash, FX_COLORS.gold)
    this.glint(at, 1.4, 3.2, 0.5, FX_COLORS.goldPale, FX_COLORS.gold)
    this.around(this.sparkPool, 18, (angle) => {
      const radius = this.between(0.6, 1.6)
      return spec({
        x: at.x + Math.cos(angle) * radius, y: 0.4, z: at.z + Math.sin(angle) * radius, vy: this.between(3, 5.5), gravity: -1, drag: 0.7,
        life: this.between(0.7, 1.1) * this.lifeScale, size0: 0.8, size1: 0.1, color0: FX_COLORS.flash, color1: FX_COLORS.gold, spin: 7,
      })
    })
  }

  /** A short trail of gold sparks rising where dropped coins pop out, so the loot catches the eye. */
  private coinTrail(at: Vec2): void {
    this.glint(at, 1, 2.4, 0.35, FX_COLORS.goldPale, FX_COLORS.gold)
    this.around(this.sparkPool, 5, (angle) => {
      const speed = this.between(0.3, 1)
      return spec({
        x: at.x, y: 0.8, z: at.z, vx: Math.cos(angle) * speed, vy: this.between(3, 5), vz: Math.sin(angle) * speed,
        gravity: -0.5, drag: 0.6, life: this.between(0.5, 0.8) * this.lifeScale, size0: 0.55, size1: 0.1, color0: FX_COLORS.goldPale, color1: FX_COLORS.gold, spin: 8,
      })
    })
  }

  /** A puff of dust where a unit or creature fell, and a few coins popping out for a creature. */
  private poof(at: Vec2, size: number, coins: number): void {
    this.around(this.puffPool, Math.round(6 * size), (angle) => {
      const speed = this.between(1.2, 2.6)
      return spec({
        x: at.x, y: 0.5, z: at.z, vx: Math.cos(angle) * speed, vy: this.between(0.6, 1.4), vz: Math.sin(angle) * speed,
        gravity: -0.5, drag: 0.35, life: 0.7 * this.lifeScale, size0: 0.6 * size, size1: 1.6 * size, color0: FX_COLORS.dust, color1: FX_COLORS.smoke,
      })
    })
    this.ring(at, 2.2 * size, 0.35, FX_COLORS.dust, FX_COLORS.smoke, 0.1)
    if (coins > 0) this.coinTrail(at)
    for (let i = 0; i < coins; i++) {
      const angle = this.random() * TAU
      const speed = this.between(1, 2.6)
      this.coinPool.spawn(spec({
        x: at.x, y: 0.8, z: at.z, vx: Math.cos(angle) * speed, vy: this.between(5, 8), vz: Math.sin(angle) * speed,
        gravity: 18, drag: 0.85, life: 0.8 * this.lifeScale, color0: FX_COLORS.gold, color1: FX_COLORS.goldPale, spin: 14,
      }))
    }
  }

  /**
   * Ages the effects, bursts the ones that just landed, and draws everything.
   * @param dt - Frame time in seconds.
   */
  update(dt: number): void {
    let arrows = 0
    let flasks = 0
    let sparks = 0
    this.live = this.live.filter((effect) => {
      const before = effect.age
      effect.age += dt
      // A waiting effect starts when its shot arrives: that is the moment to burst.
      if (effect.lands === 'flask' && before < 0 && effect.age >= 0) {
        this.blast(effect.to)
        this.combat.puddle(effect.to)
      }
      if (effect.lands === 'arrow' && before < 0 && effect.age >= 0) this.combat.impact('longbowman', effect.to)
      return effect.age < effect.life
    })
    for (const effect of this.live) {
      if (effect.age < 0) continue
      const t = effect.age / effect.life
      const dx = effect.to.x - effect.from.x
      const dz = effect.to.z - effect.from.z
      const reach = Math.hypot(dx, dz)
      const x = effect.from.x + dx * t
      const z = effect.from.z + dz * t
      if (effect.kind === 'arrow' && arrows < EFFECT_CAPACITY) {
        const rise = Math.PI * 0.5 * Math.cos(t * Math.PI)
        const y = 1.3 + Math.sin(t * Math.PI) * 0.5
        aim.setFromEuler(euler.set(-Math.atan2(rise, Math.max(reach, 0.1)), Math.atan2(dx, dz), 0))
        matrix.compose(position.set(x, y, z), aim, scale.set(1, 1, 1))
        this.arrows.setMatrixAt(arrows++, matrix)
        // A glowing trail: a pale spark left behind the arrow on most frames.
        if (this.random() < this.density) {
          this.sparkPool.spawn(spec({ x, y, z, life: 0.28 * this.lifeScale, size0: 0.5, size1: 0.1, color0: FX_COLORS.goldPale, color1: FX_COLORS.hit }))
        }
      } else if (effect.kind === 'flask' && flasks < EFFECT_CAPACITY) {
        const y = 1.3 + Math.sin(t * Math.PI) * 3.2
        aim.setFromEuler(euler.set(t * 14, Math.atan2(dx, dz), 0))
        matrix.compose(position.set(x, y, z), aim, scale.set(1, 1, 1))
        this.flasks.setMatrixAt(flasks++, matrix)
        if (this.random() < this.density) {
          this.sparkPool.spawn(spec({ x, y, z, vy: -0.5, life: 0.3 * this.lifeScale, size0: 0.55, size1: 0.1, color0: FX_COLORS.goldPale, color1: FX_COLORS.emberEnd }))
        }
      } else if (effect.kind === 'spark' && sparks < EFFECT_CAPACITY) {
        // A burst grows fast and fades; a heal mote drifts upward along the way.
        const pop = Math.sin(t * Math.PI) * effect.size
        const lift = effect.from === effect.to ? 1.2 : 1.4 + t * 0.8
        matrix.compose(position.set(x, lift, z), billboardFacing(), scale.set(pop * 1.8, pop * 1.8, 1))
        this.sparks.setMatrixAt(sparks, matrix)
        this.sparks.setColorAt(sparks++, tint.set(effect.color))
      }
    }
    commit(this.arrows, arrows)
    commit(this.flasks, flasks)
    commit(this.sparks, sparks)
    for (const pool of this.pools) pool.update(dt)
  }

  /** Frees every geometry and material the rig created. */
  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose()
    this.material.dispose()
    this.starMaterial.dispose()
    this.starTexture.dispose()
    for (const pool of this.pools) pool.dispose()
    for (const child of this.group.children) (child as InstancedMesh).dispose()
  }
}
