import { Group, InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three'
import { biomeCreatureKinds, type BiomeId } from '../config/biomes'
import { MATCH } from '../config/match'
import type { GameEvent, GameState, Vec2 } from '../engine/types'
import { CreatureRig } from './creatureRig'
import {
  CHEST_HINGE,
  buildChestLid,
  buildChestBase,
  buildCoin,
} from './models/props'
import { cyl, merge } from './models/kit'
import { aboutPivot } from './pivot'
import { createToonMaterial, disposeToon } from './toon'
import { MODEL_COLORS, TOON } from '@/styles/tokens'

/** Most of each prop the engine can have at once. */
export const PROP_CAPACITY = { coins: 320, chests: 24 } as const

/** Chests that can stand open at once after being opened, on top of the ones still closed. */
const OPENING_LIMIT = 8
/** Seconds the lid takes to fly open, how long the chest stays open, and its whole life. */
const LID_SECONDS = 0.3
const OPEN_LIFE = 0.9
/** How far the lid swings, in radians: well past upright, like a flipped lid. */
const LID_ANGLE = 1.9
/** Coins stand on edge this high above the ground, and bob around it. */
const COIN_HEIGHT = 0.95
/** Coins are drawn larger than their model so loot reads from the gameplay camera, and bob more. */
const COIN_SCALE = 1.4
const COIN_BOB = 0.2

/** The chest's body on a low stone plinth, so it reads as a prize and not as clutter. */
function buildChestOnPlinth(): BufferGeometry {
  // The chest's foot sinks into the plinth top; the plinth is wider than the chest's corners, so nothing pokes out.
  return merge([
    buildChestBase(),
    cyl(1.25, 1.4, 0.12, 8, MODEL_COLORS.stoneDark, { at: [0, 0.06, 0] }),
    cyl(1.05, 1.2, 0.08, 8, MODEL_COLORS.stone, { at: [0, 0.16, 0] }),
  ])
}

const matrix = new Matrix4()
const posed = new Matrix4()
const position = new Vector3()
const scale = new Vector3()
const turn = new Quaternion()
const UP = new Vector3(0, 1, 0)
const noShift = { y: 0, z: 0 }

/** A chest that has just been opened: the engine removed it, the view lets the lid finish flipping. */
interface OpeningChest {
  pos: Vec2
  age: number
}

/** Eases from 0 to 1 and a little past it, so the lid snaps open and settles back. */
function easeOutBack(x: number): number {
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2
}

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
 * Draws the things lying around the arena: coins, royal chests and the wild creatures of the
 * biome (see `CreatureRig`). Like `UnitRig` it uses instanced meshes and owns its geometry.
 */
export class PropRig {
  readonly group = new Group()

  private readonly material = createToonMaterial({ rimStrength: TOON.worldRim })
  private readonly geometries: BufferGeometry[] = []
  private readonly coins = this.mesh(buildCoin(), PROP_CAPACITY.coins)
  private readonly chestBases = this.mesh(buildChestOnPlinth(), PROP_CAPACITY.chests + OPENING_LIMIT)
  private readonly chestLids = this.mesh(buildChestLid(), PROP_CAPACITY.chests + OPENING_LIMIT)
  private creatures: CreatureRig | null = null
  private opening: OpeningChest[] = []

  /**
   * @param biome - The biome being played, so only its creatures' meshes are built. Left out, they are
   * built from the first match state drawn.
   */
  constructor(biome?: BiomeId) {
    if (biome) this.creatures = new CreatureRig(biomeCreatureKinds(biome), this.group)
  }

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
   * Starts the lid-flip for every chest opened this frame, and the topple of every creature that died. Call it before `draw`: the engine has
   * already removed the chest, so this is the only place its position is still known.
   * @param events - Events the engine emitted.
   */
  observe(events: readonly GameEvent[]): void {
    for (const event of events) {
      if (event.type === 'chestOpened' && this.opening.length < OPENING_LIMIT) this.opening.push({ pos: event.at, age: 0 })
    }
    this.creatures?.observe(events)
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
    this.drawChests(state, time, delta)
    this.creatures ??= new CreatureRig(biomeCreatureKinds(state.map.biome), this.group)
    this.creatures.draw(state, alpha, delta, time)
  }

  /** Coins spin on their edge and bob, each out of step with the others. */
  private drawCoins(state: GameState, time: number): void {
    state.coins.forEach((coin, i) => {
      const bob = Math.sin(time * 3.4 + coin.id) * COIN_BOB
      matrix.compose(position.set(coin.pos.x, COIN_HEIGHT + bob, coin.pos.z), turn.setFromAxisAngle(UP, time * 3 + coin.id), scale.set(COIN_SCALE, COIN_SCALE, COIN_SCALE))
      this.coins.setMatrixAt(i, matrix)
    })
    commit(this.coins, state.coins.length)
  }

  /** Chests sit facing the middle; the lid rattles now and then, and flips open when the chest is opened. */
  private drawChests(state: GameState, time: number, delta: number): void {
    state.chests.forEach((chest, i) => {
      matrix.compose(position.set(chest.pos.x, 0, chest.pos.z), turn.setFromAxisAngle(UP, towardCenter(chest.pos)), scale.set(1, 1, 1))
      this.chestBases.setMatrixAt(i, matrix)
      const rattle = Math.max(0, Math.sin(time * 5 + chest.id)) ** 10 * 0.14
      aboutPivot(posed, CHEST_HINGE, noShift, -rattle, 0, 0)
      posed.premultiply(matrix)
      this.chestLids.setMatrixAt(i, posed)
    })
    let count = state.chests.length
    this.opening = this.opening.filter((chest) => (chest.age += delta) < OPEN_LIFE)
    for (const chest of this.opening) {
      // The lid flips up fast and settles; at the end the whole chest sinks away.
      const open = Math.min(1, chest.age / LID_SECONDS)
      const sink = 1 - MathUtils.smoothstep(chest.age, LID_SECONDS + 0.3, OPEN_LIFE)
      matrix.compose(position.set(chest.pos.x, 0, chest.pos.z), turn.setFromAxisAngle(UP, towardCenter(chest.pos)), scale.set(sink, sink, sink))
      this.chestBases.setMatrixAt(count, matrix)
      aboutPivot(posed, CHEST_HINGE, noShift, -easeOutBack(open) * LID_ANGLE, 0, 0)
      posed.premultiply(matrix)
      this.chestLids.setMatrixAt(count++, posed)
    }
    commit(this.chestBases, count)
    commit(this.chestLids, count)
  }

  /** Frees every geometry and material the rig created. */
  dispose(): void {
    this.creatures?.dispose()
    for (const geometry of this.geometries) geometry.dispose()
    disposeToon(this.material)
    for (const child of this.group.children) (child as InstancedMesh).dispose()
  }
}
