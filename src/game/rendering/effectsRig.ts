import { Color, Euler, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3, type BufferGeometry } from 'three'
import type { GameEvent, Vec2 } from '../engine/types'
import { UI_COLORS } from '@/styles/tokens'
import { buildArrow, buildFlask, buildSpark } from './models/props'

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

/**
 * Short-lived, purely cosmetic effects that show who hits whom: arrows from Longbowmen, lobbed
 * flasks that burst in fire, healing motes, and a spark for every melee blow.
 */
export class EffectsRig {
  readonly group = new Group()

  private readonly material = new MeshBasicMaterial({ vertexColors: true })
  private readonly geometries: BufferGeometry[] = []
  private readonly arrows = this.mesh(buildArrow())
  private readonly flasks = this.mesh(buildFlask())
  private readonly sparks = this.mesh(buildSpark())
  private live: Effect[] = []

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
   * Starts effects for the attack and heal events of a frame.
   * @param events - Events the engine emitted.
   */
  spawn(events: readonly GameEvent[]): void {
    for (const event of events) {
      if (event.type === 'heal') {
        this.add({ kind: 'spark', from: event.from, to: event.to, age: 0, life: MOTE_LIFE, size: 0.7, color: COLORS.heal })
      } else if (event.type === 'chestOpened') {
        this.burst(event.at)
      } else if (event.type === 'attack' && event.classId === 'longbowman') {
        this.add({ kind: 'arrow', from: this.muzzle(event.from, event.to), to: event.to, age: 0, life: ARROW_FLIGHT, size: 1, color: COLORS.hit })
        this.add({ kind: 'spark', from: event.to, to: event.to, age: -ARROW_FLIGHT, life: SPARK_LIFE, size: 0.9, color: COLORS.hit })
      } else if (event.type === 'attack' && event.classId === 'alchemist') {
        this.add({ kind: 'flask', from: this.muzzle(event.from, event.to), to: event.to, age: 0, life: FLASK_FLIGHT, size: 1, color: COLORS.hit })
        this.add({ kind: 'spark', from: event.to, to: event.to, age: -FLASK_FLIGHT, life: SPARK_LIFE * 2, size: 2.4, color: COLORS.splash })
      } else if (event.type === 'attack') {
        this.add({ kind: 'spark', from: event.to, to: event.to, age: 0, life: SPARK_LIFE, size: 1, color: COLORS.hit })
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

  /**
   * Ages the effects and draws them.
   * @param dt - Frame time in seconds.
   */
  update(dt: number): void {
    let arrows = 0
    let flasks = 0
    let sparks = 0
    this.live = this.live.filter((effect) => {
      effect.age += dt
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
        aim.setFromEuler(euler.set(-Math.atan2(rise, Math.max(reach, 0.1)), Math.atan2(dx, dz), 0))
        matrix.compose(position.set(x, 1.3 + Math.sin(t * Math.PI) * 0.5, z), aim, scale.set(1, 1, 1))
        this.arrows.setMatrixAt(arrows++, matrix)
      } else if (effect.kind === 'flask' && flasks < EFFECT_CAPACITY) {
        aim.setFromEuler(euler.set(t * 14, Math.atan2(dx, dz), 0))
        matrix.compose(position.set(x, 1.3 + Math.sin(t * Math.PI) * 3.2, z), aim, scale.set(1, 1, 1))
        this.flasks.setMatrixAt(flasks++, matrix)
      } else if (effect.kind === 'spark' && sparks < EFFECT_CAPACITY) {
        // A burst grows fast and fades; a heal mote drifts upward along the way.
        const pop = Math.sin(t * Math.PI) * effect.size
        const lift = effect.from === effect.to ? 1.2 : 1.4 + t * 0.8
        aim.setFromEuler(euler.set(t * 4, t * 6, 0))
        matrix.compose(position.set(x, lift, z), aim, scale.set(pop, pop, pop))
        this.sparks.setMatrixAt(sparks, matrix)
        this.sparks.setColorAt(sparks++, tint.set(effect.color))
      }
    }
    commit(this.arrows, arrows)
    commit(this.flasks, flasks)
    commit(this.sparks, sparks)
  }

  /** Frees every geometry and material the rig created. */
  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose()
    this.material.dispose()
    for (const child of this.group.children) (child as InstancedMesh).dispose()
  }
}
