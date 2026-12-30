import { AdditiveBlending, Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Vector3, type BufferGeometry } from 'three'
import { BRIDGE_MODEL_LENGTH } from './models/world'
import { chestPrice } from '../engine/chests'
import type { GameState, Vec2 } from '../engine/types'
import type { GameMap } from '../mapgen/types'
import { FX_COLORS, TIDE_LOOK } from '@/styles/tokens'
import { billboardFacing } from './billboard'
import { glowTexture, type GlowKind } from './glowTexture'
import { flameCount, flicker, hash } from './tideRig'

/** Only things this close to the camera's focus glow, which keeps the cost steady however big the map is. */
export const GLOW_RADIUS = 34
/** The Tide's flames only glow this close to the camera focus, about as far as the screen shows. */
export const TIDE_GLOW_RADIUS = 30
/** Most soft glows and most glints alive at once; further ones are dropped, since they are only light. */
const SOFT_CAPACITY = 420
const STAR_CAPACITY = 220
/** Height a coin floats at, matching the coin rig, so its glow sits on it. */
const COIN_HEIGHT = 0.75

/** How much to cut the glow back. */
export interface GlowOptions {
  /** The low graphics setting: no glints and fewer flame glows. */
  lowGraphics?: boolean
  /** Reduced motion: steady glows, no flicker, pulse or twinkle. */
  reducedMotion?: boolean
}

/** A torch or lantern that stays where it is: where it glows and how strongly. */
interface Fixed {
  x: number
  y: number
  z: number
  /** Own offset into the flicker so lights do not beat together. */
  phase: number
  size: number
  color: Color
  strength: number
}

const matrix = new Matrix4()
const spinMatrix = new Matrix4()
const position = new Vector3()
const scale = new Vector3()
const tint = new Color()

const COLORS = {
  gold: new Color(FX_COLORS.gold),
  goldPale: new Color(FX_COLORS.goldPale),
  warm: new Color(FX_COLORS.ember),
  hot: new Color(FX_COLORS.hit),
  dim: new Color(0x8a7a5a),
  flameDeep: new Color(TIDE_LOOK.flameOuter),
  flameMid: new Color(TIDE_LOOK.flameMid),
  flameCore: new Color(TIDE_LOOK.flameCore),
}

/**
 * Where a point in a bridge model's own space ends up in the world: the bridge is turned about the
 * vertical axis and stretched along its length to fit the water it crosses.
 * @param bridge - The bridge.
 * @param localX - Across the deck.
 * @param localZ - Along the deck, in model units.
 * @returns The ground position.
 */
export function bridgePoint(bridge: GameMap['bridges'][number], localX: number, localZ: number): Vec2 {
  const along = (localZ * bridge.length) / BRIDGE_MODEL_LENGTH
  const cos = Math.cos(bridge.rotation)
  const sin = Math.sin(bridge.rotation)
  return { x: bridge.pos.x + localX * cos + along * sin, z: bridge.pos.z - localX * sin + along * cos }
}

/**
 * Finds every light that never moves on a map: braziers, the landmark's torches and embers, the
 * lanterns on wooden and stone bridges, and points along a moat of fire.
 * @param map - The generated map.
 * @returns The fixed lights, with where each shines.
 */
export function fixedLights(map: GameMap): Fixed[] {
  const lights: Fixed[] = []
  const add = (x: number, y: number, z: number, size: number, color: Color, strength: number, phase: number): void => {
    lights.push({ x, y, z, size, color, strength, phase })
  }
  map.obstacles.forEach((o, i) => {
    if (o.kind === 'brazier') add(o.pos.x, 1.75, o.pos.z, 3.4, COLORS.warm, 0.85, i * 1.3)
  })

  const { pos: at, kind } = map.landmark
  if (kind === 'bellTower') {
    for (const x of [-1.2, 1.2]) add(at.x + x, 1.85, at.z + 1.5, 2.6, COLORS.warm, 0.8, x * 3)
  } else if (kind === 'burntGate') {
    for (const x of [-1, 1]) add(at.x + x, 1.75, at.z + 1.1, 2.6, COLORS.warm, 0.8, x * 3)
    add(at.x - 2, 2.2, at.z + 0.9, 2.2, COLORS.flameMid, 0.7, 1)
    add(at.x + 2, 1.4, at.z + 0.9, 2.2, COLORS.flameMid, 0.7, 2)
  }

  map.bridges.forEach((bridge, i) => {
    const spots = bridge.kind === 'plank' ? [[-1.7, 2.6], [1.7, -2.6]] : bridge.kind === 'stone' ? [[-1.6, 2.9], [1.6, -2.9]] : []
    for (const [lx, lz] of spots) {
      const p = bridgePoint(bridge, lx ?? 0, lz ?? 0)
      add(p.x, 1.55, p.z, 1.9, COLORS.hot, 0.7, i * 2.1 + (lx ?? 0))
    }
  })

  for (const water of map.water) {
    if (water.kind !== 'lavaMoat') continue
    water.points.forEach((p, i) => {
      if (i % 3 === 0) add(p.x, 0.6, p.z, 6, COLORS.flameDeep, 0.55, i * 0.9)
    })
  }
  return lights
}

/**
 * Persistent light that makes the scene glow without any post-processing: soft additive sprites
 * that always face the camera. Every coin has a golden halo that twinkles, chests the player can
 * afford glow and pulse (so they read as loot), braziers, torches, lanterns and lava shine in
 * warm light, Knights carry a golden halo, and the wall of flame is backed by glow so the Tide looks
 * like real fire. Two instanced meshes, so it costs two draw calls; it only reads game state.
 */
export class GlowRig {
  readonly group = new Group()

  private readonly geometry: BufferGeometry = new PlaneGeometry(1, 1)
  private readonly halos: InstancedMesh
  private readonly glints: InstancedMesh
  private readonly fixed: Fixed[]
  private readonly lowGraphics: boolean
  private readonly reducedMotion: boolean
  private readonly disposables: { dispose: () => void }[] = []
  private soft = 0
  private stars = 0
  private previousRadius: number | null = null
  private surge = 0

  /**
   * @param map - The map, for the lights that stay in place.
   * @param options - Cut the glow back for low graphics or reduced motion.
   */
  constructor(map: GameMap, options: GlowOptions = {}) {
    this.lowGraphics = options.lowGraphics ?? false
    this.reducedMotion = options.reducedMotion ?? false
    this.fixed = fixedLights(map)
    this.halos = this.sprites('soft', SOFT_CAPACITY)
    this.glints = this.sprites('star', STAR_CAPACITY)
    this.group.add(this.halos, this.glints)
  }

  /** An additive instanced mesh of glow sprites with its own texture. */
  private sprites(kind: GlowKind, capacity: number): InstancedMesh {
    const texture = glowTexture(kind)
    const material = new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending })
    const mesh = new InstancedMesh(this.geometry, material, capacity)
    mesh.frustumCulled = false
    mesh.count = 0
    mesh.renderOrder = 4
    this.disposables.push(texture, material)
    return mesh
  }

  /** How hard the wall of flame is surging right now: 0 while the circle holds still, up to 1.5 when it collapses. */
  get tideSurge(): number {
    return this.surge
  }

  /** How many soft halos and glints were drawn last update, for tests and debugging. */
  get drawn(): { halos: number; glints: number } {
    return { halos: this.soft, glints: this.stars }
  }

  /**
   * Places every glow for this frame.
   * @param state - Match state.
   * @param time - Seconds since the match began, for twinkle and flicker.
   * @param delta - Frame time in seconds, for the Tide's surge.
   * @param focus - The point the camera follows; only glows near it are drawn.
   * @param playerId - The player's warband, for which chests are affordable.
   */
  update(state: GameState, time: number, delta: number, focus: Vec2, playerId: number = 0): void {
    this.soft = 0
    this.stars = 0
    const clock = this.reducedMotion ? 0 : time
    const near = (x: number, z: number, extra = 0): boolean => Math.hypot(x - focus.x, z - focus.z) <= GLOW_RADIUS + extra

    this.coins(state, clock, near)
    this.chests(state, clock, playerId, near)
    this.knights(state, clock, near)
    for (const light of this.fixed) {
      if (near(light.x, light.z, 4)) this.halo(light.x, light.y, light.z, light.size, light.color, light.strength * (this.reducedMotion ? 0.9 : flicker(clock * 0.8, light.phase)))
    }
    this.tide(state, clock, delta, focus)

    for (const mesh of [this.halos, this.glints]) {
      mesh.count = mesh === this.halos ? this.soft : this.stars
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }

  /** A golden halo around every coin, and now and then a four-point glint on it. */
  private coins(state: GameState, clock: number, near: (x: number, z: number) => boolean): void {
    for (const coin of state.coins) {
      if (!near(coin.pos.x, coin.pos.z)) continue
      const y = COIN_HEIGHT + Math.sin(clock * 3 + coin.id) * 0.1
      this.halo(coin.pos.x, y, coin.pos.z, 1.7, COLORS.gold, 0.55)
      if (this.lowGraphics) continue
      const twinkle = this.reducedMotion ? 0.4 : Math.pow(Math.max(0, Math.sin(clock * 2.2 + coin.id * 1.7)), 8)
      if (twinkle > 0.02) this.glint(coin.pos.x, y + 0.15, coin.pos.z, 0.8 + 1.1 * twinkle, COLORS.goldPale, 0.4 + 0.9 * twinkle, clock * 0.6 + coin.id)
    }
  }

  /** Chests the player can pay for pulse with warm light; the ones out of reach barely glow. */
  private chests(state: GameState, clock: number, playerId: number, near: (x: number, z: number) => boolean): void {
    const player = state.warbands.find((w) => w.id === playerId)
    const afford = player !== undefined && !player.routed && player.coin >= chestPrice(player.units.length)
    for (const chest of state.chests) {
      if (!near(chest.pos.x, chest.pos.z)) continue
      if (afford) {
        const pulse = this.reducedMotion ? 0.7 : 0.55 + 0.45 * Math.sin(clock * 3.2 + chest.id)
        this.halo(chest.pos.x, 0.7, chest.pos.z, 4.2, COLORS.gold, 0.45 + 0.55 * pulse)
        if (!this.lowGraphics) this.glint(chest.pos.x, 1.4, chest.pos.z, 1.6 + 0.6 * pulse, COLORS.goldPale, 0.5 + 0.5 * pulse, clock * 0.4)
      } else {
        this.halo(chest.pos.x, 0.6, chest.pos.z, 2.4, COLORS.dim, 0.35)
      }
    }
  }

  /** A golden halo at the feet of every Knight, so the strongest units stand out at a glance. */
  private knights(state: GameState, clock: number, near: (x: number, z: number) => boolean): void {
    for (const warband of state.warbands) {
      if (warband.routed) continue
      for (const unit of warband.units) {
        if (!unit.knight || !near(unit.pos.x, unit.pos.z)) continue
        const pulse = this.reducedMotion ? 0.8 : 0.7 + 0.3 * Math.sin(clock * 3 + unit.id)
        this.halo(unit.pos.x, 1.2, unit.pos.z, 3.4, COLORS.gold, 0.55 * pulse)
      }
    }
  }

  /**
   * Light behind the wall of flame: a deep red-orange glow low down and a brighter core above it, on
   * every flame near the camera, stronger when the circle is closing in fast.
   */
  private tide(state: GameState, clock: number, delta: number, focus: Vec2): void {
    const { tide } = state
    const rate = this.previousRadius === null || delta <= 0 ? 0 : (this.previousRadius - tide.radius) / delta
    this.previousRadius = tide.radius
    // Ease the surge so a single frame's change in radius does not make the fire jump.
    this.surge += (Math.min(1.5, Math.max(0, rate / 0.6)) - this.surge) * Math.min(1, delta * 3)

    const flames = flameCount(tide.radius)
    // One flame in two (one in four in low graphics) gets glow: neighbours blend into one fire anyway.
    const step = this.lowGraphics ? 4 : 2
    for (let i = 0; i < flames; i += step) {
      const angle = (i / flames) * Math.PI * 2
      const x = tide.center.x + Math.cos(angle) * tide.radius
      const z = tide.center.z + Math.sin(angle) * tide.radius
      if (Math.hypot(x - focus.x, z - focus.z) > TIDE_GLOW_RADIUS) continue
      const life = this.reducedMotion ? 1 : flicker(clock, hash(i, 1) * 6.28)
      const boost = 1 + this.surge * 0.5
      this.halo(x, 1.2, z, 6 * boost, COLORS.flameDeep, 0.6 * life)
      this.halo(x, 2.1, z, 3.2 * boost, COLORS.flameMid, 0.55 * life)
      if (!this.lowGraphics) this.halo(x, 2.8, z, 1.8, COLORS.flameCore, 0.6 * life)
    }
  }

  /** Writes one soft halo; skipped when the mesh is full. */
  private halo(x: number, y: number, z: number, size: number, color: Color, strength: number): void {
    if (this.soft >= SOFT_CAPACITY) return
    matrix.compose(position.set(x, y, z), billboardFacing(), scale.set(size, size, size))
    this.halos.setMatrixAt(this.soft, matrix)
    this.halos.setColorAt(this.soft, tint.copy(color).multiplyScalar(strength))
    this.soft++
  }

  /** Writes one four-point glint, turned by `spin` so each one catches the light differently. */
  private glint(x: number, y: number, z: number, size: number, color: Color, strength: number, spin: number): void {
    if (this.stars >= STAR_CAPACITY) return
    matrix.compose(position.set(x, y, z), billboardFacing(), scale.set(size, size, size))
    matrix.multiply(spinMatrix.makeRotationZ(spin))
    this.glints.setMatrixAt(this.stars, matrix)
    this.glints.setColorAt(this.stars, tint.copy(color).multiplyScalar(strength))
    this.stars++
  }

  /** Frees the geometry, textures and materials. */
  dispose(): void {
    this.geometry.dispose()
    for (const item of this.disposables) item.dispose()
    this.halos.dispose()
    this.glints.dispose()
  }
}
