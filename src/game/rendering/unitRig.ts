import {
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  MathUtils,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from 'three'
import { CLASS_IDS, type ClassId } from '../config/classes'
import type { GameState, Unit } from '../engine/types'
import { buildUnitModel } from './models'
import type { ModelPart, UnitModel } from './models/types'
import { PLAYER_RING_COLOR, WARBAND_COLORS } from './palette'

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

  /** Writes every part of one unit into the next free instance of its class meshes. */
  private drawUnit(unit: Unit, unitRoot: Matrix4, color: string, count: { all: number; knights: number }): void {
    const meshes = this.classes[unit.classId]
    const i = count.all++
    for (const part of [meshes.torso, meshes.head, meshes.weapon, meshes.offhand]) {
      part.solid.setMatrixAt(i, unitRoot)
      if (part.team) {
        part.team.setMatrixAt(i, unitRoot)
        part.team.setColorAt(i, tint.set(color))
      }
    }
    if (unit.knight) meshes.knight.solid.setMatrixAt(count.knights++, unitRoot)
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
