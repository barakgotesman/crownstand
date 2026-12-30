import { AdditiveBlending, Color, Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3, type BufferGeometry, type Texture } from 'three'
import { billboardFacing } from './billboard'
import { glowTexture, type GlowKind } from './glowTexture'

/** Everything one particle needs when it is born. Colors are hex numbers such as 0xffe08a. */
export interface ParticleSpec {
  /** Where it starts. */
  x: number
  y: number
  z: number
  /** How fast it starts, in units per second. */
  vx: number
  vy: number
  vz: number
  /** Downward pull in units per second squared; negative makes it float up. */
  gravity: number
  /** Share of its speed it keeps per second; 1 means no drag, 0.2 slows it quickly. */
  drag: number
  /** Seconds it lives. */
  life: number
  /** Scale at birth and at the end of its life. */
  size0: number
  size1: number
  /** Color at birth and at the end of its life. */
  color0: number
  color1: number
  /** Turn around the vertical axis in radians per second. */
  spin: number
  /** Most opaque it gets, from 0 to 1, for pools that fade by alpha (soft sprites). Default 1. */
  alpha?: number
}

/** How a pool draws its particles. */
export interface ParticlePoolOptions {
  /** Most particles alive at once; spawns beyond it are dropped, since particles are only decoration. */
  capacity: number
  /** Blend bright colors together so sparks and embers glow. Needs bright colors to look right. */
  additive?: boolean
  /** Shrink each particle to nothing by the end of its life, which stands in for fading out. Default true. */
  shrink?: boolean
  /** Only turn around the vertical axis instead of tumbling, so flat shapes such as rings stay flat. Default false. */
  upright?: boolean
  /** Multiplies every particle's size, so a pool can be made bolder in one place. Default 1. */
  sizeScale?: number
  /**
   * Draws the particles as soft textured quads that fade by alpha (in and then out) instead of shrinking away,
   * which is what makes sparks, fire and smoke look like light and haze rather than little solids.
   */
  map?: Texture
  /** For soft sprites: turn every quad to face the camera (the default), instead of lying however the geometry is set. */
  billboard?: boolean
  /** For soft sprites: multiplies every particle's alpha, so a whole pool (smoke, dust) can be made fainter in one place. Default 1. */
  alphaScale?: number
}

const Z_AXIS = new Vector3(0, 0, 1)
const roll = new Quaternion()

/** How visible a soft particle is at a share `t` of its life: a quick fade in, then a long smooth fade out. */
export function softEnvelope(t: number): number {
  return Math.min(1, t * 9) * Math.pow(Math.max(0, 1 - t), 1.4)
}

/**
 * Makes a pool of soft sprites: camera-facing quads wearing a generated glow texture, drawn additively so
 * overlapping ones add up to a bright core, or with normal blending for smoke and dust.
 * @param kind - Which glow shape to draw.
 * @param options - Capacity and look; `additive` picks light over haze, and `upright` lays the quads flat on the ground
 *   (for rings) instead of facing the camera.
 */
export function spritePool(kind: GlowKind, options: Omit<ParticlePoolOptions, 'map'>): ParticlePool {
  const geometry = new PlaneGeometry(1, 1)
  if (options.upright) geometry.rotateX(-Math.PI / 2)
  return new ParticlePool(geometry, { ...options, map: glowTexture(kind) })
}

const matrix = new Matrix4()
const position = new Vector3()
const scale = new Vector3()
const turn = new Quaternion()
const euler = new Euler()
const color = new Color()

/**
 * A pool of short-lived particles drawn as one instanced mesh. Particles live in flat typed arrays and
 * dead ones are swapped out, so spawning and updating allocate nothing and cost one draw call, which
 * keeps dust, sparks, embers and leaves cheap on a phone. Everything here is cosmetic: it never reads
 * or changes game state, and it uses no randomness of its own (callers pass in the velocities).
 */
export class ParticlePool {
  /** The mesh to add to a scene. */
  readonly mesh: InstancedMesh

  private readonly capacity: number
  private readonly shrink: boolean
  private readonly upright: boolean
  private readonly sizeScale: number
  private readonly billboard: boolean
  private readonly alphaScale: number
  private readonly soft: boolean
  private readonly alphas: InstancedBufferAttribute | null
  private readonly peak: Float32Array
  private readonly map: Texture | null
  private alive = 0

  private readonly px: Float32Array
  private readonly py: Float32Array
  private readonly pz: Float32Array
  private readonly vx: Float32Array
  private readonly vy: Float32Array
  private readonly vz: Float32Array
  private readonly gravity: Float32Array
  private readonly drag: Float32Array
  private readonly age: Float32Array
  private readonly life: Float32Array
  private readonly size0: Float32Array
  private readonly size1: Float32Array
  private readonly spin: Float32Array
  private readonly angle: Float32Array
  private readonly rgb0: Float32Array
  private readonly rgb1: Float32Array
  private readonly fields: Float32Array[]
  private readonly material: MeshBasicMaterial
  private readonly geometry: BufferGeometry

  /**
   * @param geometry - The particle's shape, drawn white and tinted per particle. The pool owns it and frees it on dispose.
   * @param options - Capacity and look.
   */
  constructor(geometry: BufferGeometry, options: ParticlePoolOptions) {
    const n = options.capacity
    this.capacity = n
    this.soft = options.map !== undefined
    this.alphaScale = options.alphaScale ?? 1
    this.map = options.map ?? null
    // Soft sprites fade by alpha; solid shapes shrink away instead.
    this.shrink = options.shrink ?? !this.soft
    this.upright = options.upright ?? false
    this.billboard = (options.billboard ?? true) && this.soft && !this.upright
    this.sizeScale = options.sizeScale ?? 1
    this.geometry = geometry
    this.peak = new Float32Array(n)
    if (this.soft) {
      this.alphas = new InstancedBufferAttribute(new Float32Array(n), 1)
      geometry.setAttribute('instanceAlpha', this.alphas)
      this.material = new MeshBasicMaterial({
        map: this.map,
        transparent: true,
        depthWrite: false,
        blending: options.additive ? AdditiveBlending : undefined,
        // Light is not blocked by the ground: a camera-facing glow dips below the floor at a steep camera angle
        // and would be cut off flat. Flat ground rings and ordinary smoke still hide behind what stands in front.
        depthTest: !(options.additive && !options.upright),
      })
      // Read each particle's own alpha, which the instance attribute carries.
      this.material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nattribute float instanceAlpha;\nvarying float vInstanceAlpha;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInstanceAlpha = instanceAlpha;')
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vInstanceAlpha;')
          .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vInstanceAlpha;')
      }
    } else {
      this.alphas = null
      this.material = new MeshBasicMaterial(
        options.additive ? { transparent: true, depthWrite: false, blending: AdditiveBlending } : {},
      )
    }
    this.mesh = new InstancedMesh(geometry, this.material, n)
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(n * 3), 3)
    this.mesh.frustumCulled = false
    this.mesh.count = 0
    if (options.additive) this.mesh.renderOrder = 5

    this.px = new Float32Array(n)
    this.py = new Float32Array(n)
    this.pz = new Float32Array(n)
    this.vx = new Float32Array(n)
    this.vy = new Float32Array(n)
    this.vz = new Float32Array(n)
    this.gravity = new Float32Array(n)
    this.drag = new Float32Array(n)
    this.age = new Float32Array(n)
    this.life = new Float32Array(n)
    this.size0 = new Float32Array(n)
    this.size1 = new Float32Array(n)
    this.spin = new Float32Array(n)
    this.angle = new Float32Array(n)
    this.rgb0 = new Float32Array(n * 3)
    this.rgb1 = new Float32Array(n * 3)
    this.fields = [this.px, this.py, this.pz, this.vx, this.vy, this.vz, this.gravity, this.drag, this.age, this.life, this.size0, this.size1, this.spin, this.angle, this.peak]
  }

  /** How many particles are alive right now. */
  get count(): number {
    return this.alive
  }

  /**
   * Starts one particle.
   * @param spec - Where it starts, how it moves and how it looks over its life.
   * @returns False when the pool is full and the particle was dropped.
   */
  spawn(spec: ParticleSpec): boolean {
    const i = this.alive
    if (i >= this.capacity || spec.life <= 0) return false
    this.px[i] = spec.x
    this.py[i] = spec.y
    this.pz[i] = spec.z
    this.vx[i] = spec.vx
    this.vy[i] = spec.vy
    this.vz[i] = spec.vz
    this.gravity[i] = spec.gravity
    this.drag[i] = spec.drag
    this.age[i] = 0
    this.life[i] = spec.life
    this.size0[i] = spec.size0
    this.size1[i] = spec.size1
    this.spin[i] = spec.spin
    this.peak[i] = spec.alpha ?? 1
    // Start each particle at a different angle, derived from where it starts, so they do not look stamped.
    this.angle[i] = (spec.x * 12.9898 + spec.z * 78.233) % (Math.PI * 2)
    color.setHex(spec.color0).toArray(this.rgb0, i * 3)
    color.setHex(spec.color1).toArray(this.rgb1, i * 3)
    this.alive++
    return true
  }

  /**
   * Moves, ages and draws the particles; the ones whose time is up are removed.
   * @param dt - Frame time in seconds.
   */
  update(dt: number): void {
    for (let i = 0; i < this.alive; ) {
      this.age[i] = (this.age[i] ?? 0) + dt
      if ((this.age[i] ?? 0) >= (this.life[i] ?? 0)) {
        this.removeAt(i)
        continue
      }
      // Drag is a share of the speed kept each second, so it works the same at any frame rate.
      const keep = Math.pow(this.drag[i] ?? 1, dt)
      this.vx[i] = (this.vx[i] ?? 0) * keep
      this.vz[i] = (this.vz[i] ?? 0) * keep
      this.vy[i] = ((this.vy[i] ?? 0) - (this.gravity[i] ?? 0) * dt) * keep
      this.px[i] = (this.px[i] ?? 0) + (this.vx[i] ?? 0) * dt
      this.py[i] = (this.py[i] ?? 0) + (this.vy[i] ?? 0) * dt
      this.pz[i] = (this.pz[i] ?? 0) + (this.vz[i] ?? 0) * dt
      this.angle[i] = (this.angle[i] ?? 0) + (this.spin[i] ?? 0) * dt
      i++
    }
    this.write()
  }

  /** Removes every particle at once. */
  clear(): void {
    this.alive = 0
    this.mesh.count = 0
  }

  /** Frees the geometry, material and instance data. */
  dispose(): void {
    this.geometry.dispose()
    this.material.dispose()
    this.map?.dispose()
    this.mesh.dispose()
  }

  /** Fills the instance matrices and colors for the particles that are alive. */
  private write(): void {
    for (let i = 0; i < this.alive; i++) {
      const t = (this.age[i] ?? 0) / (this.life[i] ?? 1)
      const size0 = this.size0[i] ?? 1
      const size = (size0 + ((this.size1[i] ?? size0) - size0) * t) * (this.shrink ? 1 - t * t : 1) * this.sizeScale
      const angle = this.angle[i] ?? 0
      if (this.billboard) turn.copy(billboardFacing()).multiply(roll.setFromAxisAngle(Z_AXIS, angle))
      else turn.setFromEuler(euler.set(this.upright ? 0 : angle * 0.6, angle, 0))
      matrix.compose(position.set(this.px[i] ?? 0, this.py[i] ?? 0, this.pz[i] ?? 0), turn, scale.set(size, size, size))
      this.mesh.setMatrixAt(i, matrix)
      this.alphas?.setX(i, (this.peak[i] ?? 1) * this.alphaScale * softEnvelope(t))
      const c = this.mesh.instanceColor
      if (c) {
        const o = i * 3
        c.setXYZ(
          i,
          (this.rgb0[o] ?? 0) + ((this.rgb1[o] ?? 0) - (this.rgb0[o] ?? 0)) * t,
          (this.rgb0[o + 1] ?? 0) + ((this.rgb1[o + 1] ?? 0) - (this.rgb0[o + 1] ?? 0)) * t,
          (this.rgb0[o + 2] ?? 0) + ((this.rgb1[o + 2] ?? 0) - (this.rgb0[o + 2] ?? 0)) * t,
        )
      }
    }
    this.mesh.count = this.alive
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
    if (this.alphas) this.alphas.needsUpdate = true
  }

  /** Swaps the last live particle into slot `i`, so removal is constant time and leaves no gaps. */
  private removeAt(i: number): void {
    const last = this.alive - 1
    if (i !== last) {
      for (const field of this.fields) field[i] = field[last] ?? 0
      for (let k = 0; k < 3; k++) {
        this.rgb0[i * 3 + k] = this.rgb0[last * 3 + k] ?? 0
        this.rgb1[i * 3 + k] = this.rgb1[last * 3 + k] ?? 0
      }
    }
    this.alive = last
  }
}
