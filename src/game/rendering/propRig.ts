import { Group, InstancedMesh, MathUtils, Matrix4, MeshStandardMaterial, Quaternion, Vector3, type BufferGeometry } from 'three'
import { MATCH } from '../config/match'
import type { Creature, GameState, Vec2 } from '../engine/types'
import {
  BOAR_NECK,
  CHEST_HINGE,
  buildBoarBody,
  buildBoarHead,
  buildChestBase,
  buildChestLid,
  buildCoin,
  buildImp,
} from './models/props'
import { aboutPivot } from './pivot'

/** Most of each prop the engine can have at once. */
export const PROP_CAPACITY = { coins: 320, chests: 24, imps: 24, boars: 4 } as const

/** Speed in units per second above which a creature counts as moving. */
const MOVE_SPEED = 0.6
/** How quickly a creature turns toward where it walks. */
const TURN_RATE = 10
/** Coins stand on edge this high above the ground, and bob around it. */
const COIN_HEIGHT = 0.75

const matrix = new Matrix4()
const posed = new Matrix4()
const position = new Vector3()
const scale = new Vector3()
const turn = new Quaternion()
const UP = new Vector3(0, 1, 0)
const noShift = { y: 0, z: 0 }

/** Marks an instanced mesh as changed and sets how many instances to draw. */
function commit(mesh: InstancedMesh, count: number): void {
  mesh.count = count
  mesh.instanceMatrix.needsUpdate = true
}

/** The heading that faces the middle of the arena from a spot. */
function towardCenter(pos: Vec2): number {
  return Math.atan2(-pos.x, -pos.z)
}

/**
 * Draws the things lying around the arena: coins, royal chests, Bog Imps and the Cinder Boar.
 * Like `UnitRig` it uses instanced meshes and owns its geometry.
 */
export class PropRig {
  readonly group = new Group()

  private readonly material = new MeshStandardMaterial({ vertexColors: true, flatShading: true })
  private readonly geometries: BufferGeometry[] = []
  private readonly coins = this.mesh(buildCoin(), PROP_CAPACITY.coins)
  private readonly chestBases = this.mesh(buildChestBase(), PROP_CAPACITY.chests)
  private readonly chestLids = this.mesh(buildChestLid(), PROP_CAPACITY.chests)
  private readonly imps = this.mesh(buildImp(), PROP_CAPACITY.imps)
  private readonly boarBodies = this.mesh(buildBoarBody(), PROP_CAPACITY.boars)
  private readonly boarHeads = this.mesh(buildBoarHead(), PROP_CAPACITY.boars)
  private readonly headings = new Map<number, number>()

  /** Takes ownership of a geometry so `dispose` frees it, and draws it as an instanced mesh. */
  private mesh(geometry: BufferGeometry, capacity: number): InstancedMesh {
    this.geometries.push(geometry)
    const mesh = new InstancedMesh(geometry, this.material, capacity)
    mesh.frustumCulled = false
    mesh.count = 0
    this.group.add(mesh)
    return mesh
  }

  /**
   * Copies coins, chests and creatures onto the meshes, interpolating between steps.
   * @param state - Match state to draw.
   * @param alpha - Progress between the last two steps (0 to 1).
   * @param delta - Frame time in seconds, for turning.
   */
  draw(state: GameState, alpha: number, delta: number): void {
    const time = state.time + alpha * MATCH.dt
    this.drawCoins(state, time)
    this.drawChests(state, time)
    this.drawCreatures(state, alpha, delta, time)
  }

  /** Coins spin on their edge and bob, each out of step with the others. */
  private drawCoins(state: GameState, time: number): void {
    state.coins.forEach((coin, i) => {
      const bob = Math.sin(time * 3 + coin.id) * 0.1
      matrix.compose(position.set(coin.pos.x, COIN_HEIGHT + bob, coin.pos.z), turn.setFromAxisAngle(UP, time * 3 + coin.id), scale.set(1, 1, 1))
      this.coins.setMatrixAt(i, matrix)
    })
    commit(this.coins, state.coins.length)
  }

  /** Chests sit facing the middle; the lid gives a faint rattle now and then. */
  private drawChests(state: GameState, time: number): void {
    state.chests.forEach((chest, i) => {
      matrix.compose(position.set(chest.pos.x, 0, chest.pos.z), turn.setFromAxisAngle(UP, towardCenter(chest.pos)), scale.set(1, 1, 1))
      this.chestBases.setMatrixAt(i, matrix)
      const rattle = Math.max(0, Math.sin(time * 5 + chest.id)) ** 10 * 0.14
      aboutPivot(posed, CHEST_HINGE, noShift, -rattle, 0, 0)
      posed.premultiply(matrix)
      this.chestLids.setMatrixAt(i, posed)
    })
    commit(this.chestBases, state.chests.length)
    commit(this.chestLids, state.chests.length)
  }

  /** Imps breathe and hop when they run; the boar snorts, and drops its head to charge. */
  private drawCreatures(state: GameState, alpha: number, delta: number, time: number): void {
    let imps = 0
    let boars = 0
    const seen = new Set<number>()
    for (const creature of state.creatures) {
      seen.add(creature.id)
      const x = MathUtils.lerp(creature.prev.x, creature.pos.x, alpha)
      const z = MathUtils.lerp(creature.prev.z, creature.pos.z, alpha)
      const moving = Math.hypot(creature.pos.x - creature.prev.x, creature.pos.z - creature.prev.z) / MATCH.dt > MOVE_SPEED
      const heading = this.headingOf(creature, delta)
      const t = time + creature.id * 1.3

      if (creature.kind === 'imp') {
        const hop = moving ? Math.abs(Math.sin(t * 9)) * 0.35 : 0
        const squash = 1 + Math.sin(t * 4) * 0.04
        matrix.compose(position.set(x, hop, z), turn.setFromAxisAngle(UP, heading), scale.set(1, squash, 1))
        this.imps.setMatrixAt(imps++, matrix)
        continue
      }
      const bob = moving ? Math.abs(Math.sin(t * 7)) * 0.08 : Math.sin(t * 2) * 0.02
      matrix.compose(position.set(x, bob, z), turn.setFromAxisAngle(UP, heading), scale.set(1, 1, 1))
      this.boarBodies.setMatrixAt(boars, matrix)
      const lower = moving ? 0.3 : Math.max(0, Math.sin(t * 1.3)) ** 6 * 0.12
      aboutPivot(posed, BOAR_NECK, noShift, lower, 0, 0)
      posed.premultiply(matrix)
      this.boarHeads.setMatrixAt(boars++, posed)
    }
    commit(this.imps, imps)
    commit(this.boarBodies, boars)
    commit(this.boarHeads, boars)
    for (const id of this.headings.keys()) if (!seen.has(id)) this.headings.delete(id)
  }

  /** Turns a creature toward where it is walking and returns its heading in radians. */
  private headingOf(creature: Creature, delta: number): number {
    const dx = creature.pos.x - creature.prev.x
    const dz = creature.pos.z - creature.prev.z
    let heading = this.headings.get(creature.id) ?? towardCenter(creature.pos)
    if (Math.hypot(dx, dz) > 1e-4) {
      const target = Math.atan2(dx, dz)
      heading += Math.atan2(Math.sin(target - heading), Math.cos(target - heading)) * (1 - Math.exp(-delta * TURN_RATE))
    }
    this.headings.set(creature.id, heading)
    return heading
  }

  /** Frees every geometry and material the rig created. */
  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose()
    this.material.dispose()
    for (const child of this.group.children) (child as InstancedMesh).dispose()
  }
}
