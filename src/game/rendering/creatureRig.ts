import { Group, InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three'
import { CREATURES, MATCH, type CreatureKind } from '../config/match'
import type { GameEvent, GameState, Vec2 } from '../engine/types'
import {
  CREATURE_ATTACK_SECONDS,
  CREATURE_PARTS,
  HURT_SECONDS,
  creatureBody,
  creaturePartPose,
  type CreatureBody,
  type CreatureContext,
  type CreaturePart,
  type CreaturePose,
} from './creaturePoses'
import { CREATURE_LOOK, buildCreatureModel, type CreatureModel } from './models/creatures'
import { aboutPivot, aboutPivotSquashed } from './pivot'
import { attachOutline, createOutlineMaterial, createToonMaterial, disposeToon } from './toon'
import { OUTLINE } from '@/styles/tokens'

/** Most creatures of one kind drawn at once, counting those still toppling over. */
export const CREATURE_CAPACITY = 32
/** Fallen creatures that can topple at once per kind. */
const GHOST_LIMIT = 6
/** Speed in units per second above which a creature counts as running. */
const RUN_SPEED = 0.6
/** How quickly a creature turns, and how quickly its run and alert states ease in and out. */
const TURN_RATE = 10
const RUN_EASE = 10
const ALERT_EASE = 6
/** Seconds a fallen creature takes to tip over, and its whole life before it is gone. */
const TOPPLE_SECONDS = 0.4
const GHOST_LIFE = 0.9

const matrix = new Matrix4()
const creatureMatrix = new Matrix4()
const posed = new Matrix4()
const fall = new Matrix4()
const position = new Vector3()
const scale = new Vector3()
const turn = new Quaternion()
const UP = new Vector3(0, 1, 0)
const motion: CreatureBody = { y: 0, z: 0, rx: 0, rz: 0, sy: 1 }
const pose: CreaturePose = { y: 0, z: 0, rx: 0, ry: 0, rz: 0 }

/** What the rig remembers about each living creature between frames. */
interface Tracked {
  heading: number
  run: number
  alert: number
  hp: number
  hurt: number
}

/** A creature that has just died, tipping over before it is gone. */
interface Ghost {
  kind: CreatureKind
  pos: Vec2
  heading: number
  age: number
}

/** The meshes and model of one kind. */
interface KindRig {
  model: CreatureModel
  meshes: Partial<Record<CreaturePart, InstancedMesh>>
  /** Dark outline shells around the body, which carries the creature's silhouette. */
  outlines: InstancedMesh[]
  count: number
}

/** The heading that faces the middle of the arena from a spot. */
function towardCenter(pos: Vec2): number {
  return Math.atan2(-pos.x, -pos.z)
}

/** Turns an angle toward a target by the shortest way. */
function turnToward(heading: number, target: number, delta: number): number {
  return heading + Math.atan2(Math.sin(target - heading), Math.cos(target - heading)) * (1 - Math.exp(-delta * TURN_RATE))
}

/**
 * Draws the wild creatures of a biome as animated figures: each kind is a few named parts (body,
 * head, tail, legs, arms, ears) on instanced meshes, so a whole den costs a handful of draw
 * calls. Creatures breathe and scan when calm, turn alert toward prey, run with a bounding gait,
 * wind up and lunge to bite, flinch when hit and topple over when they fall.
 * It owns its geometry and must be disposed.
 */
export class CreatureRig {
  private readonly material = createToonMaterial()
  private readonly outlineMaterial = createOutlineMaterial(OUTLINE.creature)
  private readonly geometries: BufferGeometry[] = []
  private readonly kinds = new Map<CreatureKind, KindRig>()
  private readonly tracked = new Map<number, Tracked>()
  private ghosts: Ghost[] = []

  /**
   * @param kinds - The kinds of creature this map can hold; only their meshes are built.
   * @param parent - The group the meshes are added to.
   */
  constructor(kinds: readonly CreatureKind[], private readonly parent: Group) {
    for (const kind of kinds) {
      const model = buildCreatureModel(kind)
      const meshes: Partial<Record<CreaturePart, InstancedMesh>> = {}
      for (const name of CREATURE_PARTS) {
        const part = model.parts[name]
        if (!part) continue
        this.geometries.push(part.geometry)
        const mesh = new InstancedMesh(part.geometry, this.material, CREATURE_CAPACITY)
        mesh.frustumCulled = false
        mesh.count = 0
        parent.add(mesh)
        meshes[name] = mesh
      }
      const outlines: InstancedMesh[] = []
      const body = meshes.body
      if (body) {
        const hull = attachOutline(body, this.outlineMaterial)
        this.geometries.push(hull.geometry)
        parent.add(hull)
        outlines.push(hull)
      }
      this.kinds.set(kind, { model, meshes, outlines, count: 0 })
    }
  }

  /**
   * Starts a topple for every creature that died this frame. Call it before `draw`, while the
   * creature's heading is still remembered.
   * @param events - Events the engine emitted.
   */
  observe(events: readonly GameEvent[]): void {
    for (const event of events) {
      if (event.type !== 'creatureDied' || this.ghosts.length >= GHOST_LIMIT * this.kinds.size) continue
      const heading = this.tracked.get(event.creatureId)?.heading ?? towardCenter(event.at)
      this.ghosts.push({ kind: event.kind, pos: event.at, heading, age: 0 })
    }
  }

  /**
   * Copies the creatures of a match onto the meshes, interpolating between steps.
   * @param state - Match state to draw.
   * @param alpha - Progress between the last two steps (0 to 1).
   * @param delta - Frame time in seconds.
   * @param time - Seconds since the match began.
   */
  draw(state: GameState, alpha: number, delta: number, time: number): void {
    for (const rig of this.kinds.values()) rig.count = 0
    const seen = new Set<number>()

    for (const creature of state.creatures) {
      const rig = this.kinds.get(creature.kind)
      if (!rig || rig.count >= CREATURE_CAPACITY) continue
      seen.add(creature.id)
      const stats = CREATURES[creature.kind]
      const x = MathUtils.lerp(creature.prev.x, creature.pos.x, alpha)
      const z = MathUtils.lerp(creature.prev.z, creature.pos.z, alpha)
      const dx = creature.pos.x - creature.prev.x
      const dz = creature.pos.z - creature.prev.z
      const running = Math.hypot(dx, dz) / MATCH.dt > RUN_SPEED

      const track = this.trackOf(creature.id, creature.hp, towardCenter(creature.pos))
      const prey = nearestUnit(state, creature.pos, stats.aggro)
      track.run += ((running ? 1 : 0) - track.run) * (1 - Math.exp(-delta * RUN_EASE))
      track.alert += ((prey ? 1 : 0) - track.alert) * (1 - Math.exp(-delta * ALERT_EASE))
      if (creature.hp < track.hp) track.hurt = 1
      track.hp = creature.hp
      track.hurt = Math.max(0, track.hurt - delta / HURT_SECONDS)
      // Face where it runs; when it stands, face the prey it has noticed.
      if (running) track.heading = turnToward(track.heading, Math.atan2(dx, dz), delta)
      else if (prey) track.heading = turnToward(track.heading, Math.atan2(prey.x - creature.pos.x, prey.z - creature.pos.z), delta)

      // The cooldown restarts at its full length on every bite, so the time since the last one is its complement.
      const age = stats.cooldown - creature.cooldown + alpha * MATCH.dt
      const attack = creature.cooldown > 0 && age >= 0 && age < CREATURE_ATTACK_SECONDS ? age / CREATURE_ATTACK_SECONDS : -1
      const ctx: CreatureContext = { t: time + creature.id * 1.3, run: track.run, attack, hurt: track.hurt, alert: track.alert }
      this.place(rig, creature.kind, ctx, x, z, track.heading, 1, 0)
    }

    this.drawGhosts(delta)
    for (const rig of this.kinds.values()) {
      for (const mesh of Object.values(rig.meshes)) {
        mesh.count = rig.count
        mesh.instanceMatrix.needsUpdate = true
      }
      // An outline shares its shape's matrices, so it only needs the same count.
      for (const hull of rig.outlines) hull.count = rig.count
    }
    for (const id of this.tracked.keys()) if (!seen.has(id)) this.tracked.delete(id)
  }

  /** What the rig remembers about a creature, started when it is first seen. */
  private trackOf(id: number, hp: number, heading: number): Tracked {
    let track = this.tracked.get(id)
    if (!track) {
      track = { heading, run: 0, alert: 0, hp, hurt: 0 }
      this.tracked.set(id, track)
    }
    return track
  }

  /** Tips each fallen creature over onto its side, then shrinks it away in a puff. */
  private drawGhosts(delta: number): void {
    this.ghosts = this.ghosts.filter((ghost) => (ghost.age += delta) < GHOST_LIFE)
    for (const ghost of this.ghosts) {
      const rig = this.kinds.get(ghost.kind)
      if (!rig || rig.count >= CREATURE_CAPACITY) continue
      const tip = MathUtils.smoothstep(ghost.age / TOPPLE_SECONDS, 0, 1) * (Math.PI / 2)
      const shrink = 1 - MathUtils.smoothstep(ghost.age, TOPPLE_SECONDS + 0.1, GHOST_LIFE)
      const ctx: CreatureContext = { t: ghost.age, run: 0, attack: -1, hurt: 1 - ghost.age / GHOST_LIFE, alert: 0 }
      this.place(rig, ghost.kind, ctx, ghost.pos.x, ghost.pos.z, ghost.heading, Math.max(shrink, 0.01), tip)
    }
  }

  /**
   * Poses one creature and writes every part into the next free instance of its kind.
   * @param tilt - Roll onto its side about the feet, for a fallen creature.
   */
  private place(rig: KindRig, kind: CreatureKind, ctx: CreatureContext, x: number, z: number, heading: number, shrink: number, tilt: number): void {
    const size = CREATURE_LOOK[kind].size * shrink
    creatureBody(kind, ctx, motion)
    turn.setFromAxisAngle(UP, heading)
    creatureMatrix.compose(position.set(x, motion.y * size, z), turn, scale.set(size, size, size))
    if (tilt > 0) creatureMatrix.multiply(fall.makeRotationZ(tilt))
    aboutPivotSquashed(matrix, rig.model.bodyPivot, { y: 0, z: motion.z }, motion.rx, 0, motion.rz, motion.sy)
    creatureMatrix.multiply(matrix)

    for (const name of CREATURE_PARTS) {
      const part = rig.model.parts[name]
      const mesh = rig.meshes[name]
      if (!part || !mesh) continue
      creaturePartPose(kind, name, ctx, pose)
      aboutPivot(posed, part.pivot, pose, pose.rx, pose.ry, pose.rz)
      posed.premultiply(creatureMatrix)
      mesh.setMatrixAt(rig.count, posed)
    }
    rig.count++
  }

  /** Frees every geometry and material the rig created and removes its meshes. */
  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose()
    disposeToon(this.material)
    this.outlineMaterial.dispose()
    for (const rig of this.kinds.values()) {
      for (const hull of rig.outlines) {
        hull.dispose()
        this.parent.remove(hull)
      }
      for (const mesh of Object.values(rig.meshes)) {
        mesh.dispose()
        this.parent.remove(mesh)
      }
    }
  }
}

/** The closest living unit within `range` of a point, or null. */
function nearestUnit(state: GameState, from: Vec2, range: number): Vec2 | null {
  let best: Vec2 | null = null
  let bestDist = range
  for (const warband of state.warbands) {
    if (warband.routed) continue
    for (const unit of warband.units) {
      const d = Math.hypot(unit.pos.x - from.x, unit.pos.z - from.z)
      if (d <= bestDist) {
        bestDist = d
        best = unit.pos
      }
    }
  }
  return best
}
