import {
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Euler,
  Matrix4,
  MathUtils,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from 'three'
import { CLASS_IDS, statsFor, type ClassId } from '../config/classes'
import { MATCH } from '../config/match'
import type { GameState, Unit, Warband } from '../engine/types'
import { buildUnitModel } from './models'
import type { Vec3 } from './models/kit'
import type { ModelPart, UnitModel } from './models/types'
import { PLAYER_RING_COLOR, WARBAND_COLORS } from './palette'
import { ATTACK_DURATION, bodyMotion, partPose, type Motion, type Pose, type PoseContext } from './poses'

/** Most units the engine allows on the field at once; every instanced mesh is sized for it. */
export const UNIT_CAPACITY = 96

/** Height of the top of the wooden base, where the figure's feet stand. */
const BASE_TOP = 0.2
/** Scale of a Knight relative to a plain unit. */
const KNIGHT_SCALE = 1.4
/** How quickly a unit turns toward where it walks; higher is snappier. */
const TURN_RATE = 12

/** The instanced meshes that draw one part for every unit of a class. */
interface PartMeshes {
  solid: InstancedMesh
  team?: InstancedMesh
}

interface ClassMeshes {
  model: UnitModel
  torso: PartMeshes
  head: PartMeshes
  weapon: PartMeshes
  offhand: PartMeshes
  knight: PartMeshes
}

const root = new Matrix4()
const partMatrix = new Matrix4()
const tint = new Color()
const position = new Vector3()
const scale = new Vector3()
const turn = new Quaternion()
const UP = new Vector3(0, 1, 0)
const unitMatrix = new Matrix4()
const posed = new Matrix4()
const PART_ORDER = ['torso', 'head', 'weapon', 'offhand'] as const
const spin = new Euler()
const pivoted = new Vector3()
const motion: Motion = { y: 0, z: 0, rx: 0, rz: 0 }
const pose: Pose = { y: 0, z: 0, rx: 0, rz: 0, ry: 0 }
const context: PoseContext = { t: 0, moving: false, marching: false, attack: -1 }

/** Waist height the whole figure leans around. */
const WAIST: Vec3 = [0, 0.4, 0]
/** Speed in units per second above which a unit counts as walking. */
const WALK_SPEED = 0.6

/**
 * Sets `out` to a rotation about `pivot` followed by a shift, so a part swings from its joint.
 * @param out - Matrix to write.
 * @param pivot - Point the rotation turns around.
 * @param shift - Extra offset along y and z.
 * @param rx - Rotation about x in radians.
 * @param ry - Rotation about y in radians.
 * @param rz - Rotation about z in radians.
 */
function aboutPivot(out: Matrix4, pivot: Vec3, shift: { y: number; z: number }, rx: number, ry: number, rz: number): Matrix4 {
  out.makeRotationFromEuler(spin.set(rx, ry, rz))
  pivoted.set(pivot[0], pivot[1], pivot[2]).applyMatrix4(out)
  return out.setPosition(pivot[0] - pivoted.x, pivot[1] - pivoted.y + shift.y, pivot[2] - pivoted.z + shift.z)
}

/**
 * Creates an instanced mesh for a geometry, sized for a full field.
 * @param geometry - Baked geometry with vertex colors.
 * @param material - Shared material.
 * @param group - Group to add the mesh to.
 */
function instanced(geometry: BufferGeometry, material: MeshStandardMaterial, group: Group): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, UNIT_CAPACITY)
  mesh.frustumCulled = false
  mesh.count = 0
  group.add(mesh)
  return mesh
}

/** Builds the solid and team meshes of a part. */
function partMeshes(part: ModelPart, material: MeshStandardMaterial, group: Group): PartMeshes {
  return {
    solid: instanced(part.solid, material, group),
    team: part.team ? instanced(part.team, material, group) : undefined,
  }
}

/** Marks an instanced mesh as changed and sets how many instances to draw. */
function commit(mesh: InstancedMesh, count: number): void {
  mesh.count = count
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
}

/**
 * Draws every unit as a kit of named parts using instanced meshes: one mesh per part per class,
 * so a full field costs a few dozen draw calls. It owns its geometry and must be disposed.
 */
export class UnitRig {
  readonly group = new Group()

  private readonly material = new MeshStandardMaterial({ vertexColors: true, flatShading: true })
  private readonly classes = {} as Record<ClassId, ClassMeshes>
  private readonly bases: InstancedMesh
  private readonly baseGeometry = new CylinderGeometry(0.95, 1.05, BASE_TOP, 14)
  private readonly baseMaterial = new MeshStandardMaterial({ flatShading: true })
  private readonly headings = new Map<number, number>()

  constructor() {
    for (const classId of CLASS_IDS) {
      const model = buildUnitModel(classId)
      this.classes[classId] = {
        model,
        torso: partMeshes(model.parts.torso, this.material, this.group),
        head: partMeshes(model.parts.head, this.material, this.group),
        weapon: partMeshes(model.parts.weapon, this.material, this.group),
        offhand: partMeshes(model.parts.offhand, this.material, this.group),
        knight: partMeshes(model.knight, this.material, this.group),
      }
    }
    this.bases = new InstancedMesh(this.baseGeometry, this.baseMaterial, UNIT_CAPACITY)
    this.bases.frustumCulled = false
    this.bases.count = 0
    this.group.add(this.bases)
  }

  /**
   * Copies the units of a match onto the meshes, interpolating between simulation steps.
   * @param state - Match state to draw.
   * @param alpha - Progress between the last two steps (0 to 1).
   * @param delta - Frame time in seconds, for turning.
   */
  draw(state: GameState, alpha: number, delta: number): void {
    const seen = new Set<number>()
    const counts = {} as Record<ClassId, { all: number; knights: number }>
    for (const classId of CLASS_IDS) counts[classId] = { all: 0, knights: 0 }
    let bases = 0

    for (const warband of state.warbands) {
      if (warband.routed) continue
      const color = WARBAND_COLORS[warband.id % WARBAND_COLORS.length] ?? '#ffffff'
      for (const unit of warband.units) {
        const x = MathUtils.lerp(unit.prev.x, unit.pos.x, alpha)
        const z = MathUtils.lerp(unit.prev.z, unit.pos.z, alpha)
        seen.add(unit.id)
        const heading = this.headingOf(unit, delta)
        const size = unit.knight ? KNIGHT_SCALE : 1
        root.compose(position.set(x, BASE_TOP, z), turn.setFromAxisAngle(UP, heading), scale.set(size, size, size))
        this.describe(state, alpha, warband, unit)
        this.drawUnit(unit, root, color, counts[unit.classId])

        partMatrix.makeScale(size * 1.1, 1, size * 1.1).setPosition(x, BASE_TOP / 2, z)
        this.bases.setMatrixAt(bases, partMatrix)
        this.bases.setColorAt(bases, tint.set(warband.isPlayer ? PLAYER_RING_COLOR : color).multiplyScalar(0.55))
        bases++
      }
    }

    for (const classId of CLASS_IDS) {
      const meshes = this.classes[classId]
      for (const part of [meshes.torso, meshes.head, meshes.weapon, meshes.offhand]) {
        commit(part.solid, counts[classId].all)
        if (part.team) commit(part.team, counts[classId].all)
      }
      commit(meshes.knight.solid, counts[classId].knights)
    }
    commit(this.bases, bases)
    for (const id of this.headings.keys()) if (!seen.has(id)) this.headings.delete(id)
  }

  /** Fills the shared pose context: how fast the unit walks and how far into an attack it is. */
  private describe(state: GameState, alpha: number, warband: Warband, unit: Unit): void {
    const speed = Math.hypot(unit.pos.x - unit.prev.x, unit.pos.z - unit.prev.z) / MATCH.dt
    context.t = state.time + alpha * MATCH.dt + unit.id * 1.7
    context.moving = speed > WALK_SPEED
    context.marching = context.moving && warband.marching
    context.attack = -1
    if (context.moving) return
    // The cooldown restarts at its full length on every attack, so the time since the last one is its complement.
    const age = statsFor(unit.classId, warband.ranks[unit.classId], unit.knight).cooldown - unit.cooldown + alpha * MATCH.dt
    if (age >= 0 && age < ATTACK_DURATION) context.attack = age / ATTACK_DURATION
  }

  /** Writes every part of one unit into the next free instance of its class meshes. */
  private drawUnit(unit: Unit, unitRoot: Matrix4, color: string, count: { all: number; knights: number }): void {
    const meshes = this.classes[unit.classId]
    const { classId } = unit
    const i = count.all++
    bodyMotion(classId, context, motion)
    aboutPivot(partMatrix, WAIST, motion, motion.rx, 0, motion.rz)
    unitMatrix.multiplyMatrices(unitRoot, partMatrix)

    const parts = { torso: meshes.torso, head: meshes.head, weapon: meshes.weapon, offhand: meshes.offhand }
    for (const name of PART_ORDER) {
      const part = parts[name]
      this.place(classId, name, unitMatrix, i, part, color)
    }
    if (unit.knight) {
      const { follows } = meshes.model.knight
      this.place(classId, follows, unitMatrix, count.knights++, meshes.knight, color, meshes.model.knight.pivot)
    }
  }

  /** Poses one part about its pivot and writes it, with its team color, to an instance slot. */
  private place(
    classId: ClassId,
    name: (typeof PART_ORDER)[number],
    base: Matrix4,
    index: number,
    meshes: PartMeshes,
    color: string,
    pivot: Vec3 = this.classes[classId].model.parts[name].pivot,
  ): void {
    partPose(classId, name, context, pose)
    aboutPivot(posed, pivot, pose, pose.rx, pose.ry, pose.rz)
    posed.premultiply(base)
    meshes.solid.setMatrixAt(index, posed)
    if (meshes.team) {
      meshes.team.setMatrixAt(index, posed)
      meshes.team.setColorAt(index, tint.set(color))
    }
  }

  /** Turns a unit toward where it is walking and returns its heading in radians. */
  private headingOf(unit: Unit, delta: number): number {
    const dx = unit.pos.x - unit.prev.x
    const dz = unit.pos.z - unit.prev.z
    let heading = this.headings.get(unit.id) ?? Math.atan2(-unit.pos.x, -unit.pos.z)
    if (Math.hypot(dx, dz) > 1e-4) {
      const target = Math.atan2(dx, dz)
      const diff = Math.atan2(Math.sin(target - heading), Math.cos(target - heading))
      heading += diff * (1 - Math.exp(-delta * TURN_RATE))
    }
    this.headings.set(unit.id, heading)
    return heading
  }

  /** Frees every geometry and material the rig created. */
  dispose(): void {
    for (const classId of CLASS_IDS) {
      const { model } = this.classes[classId]
      for (const part of [...Object.values(model.parts), model.knight]) {
        part.solid.dispose()
        part.team?.dispose()
      }
    }
    this.material.dispose()
    this.baseGeometry.dispose()
    this.baseMaterial.dispose()
    for (const mesh of this.group.children) (mesh as InstancedMesh).dispose()
  }
}
