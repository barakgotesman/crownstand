import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  MathUtils,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from 'three'
import { CLASS_IDS, statsFor, type ClassId } from '../config/classes'
import { MATCH } from '../config/match'
import type { GameEvent, GameState, Unit, Vec2, Warband } from '../engine/types'
import { buildUnitModel } from './models'
import {
  BANNER_AT,
  BANNER_EMBLEMS,
  BANNER_SHAPES,
  BASE_HEIGHT,
  buildBannerCloth,
  buildBase,
  buildCrown,
  buildEmblem,
  buildMantle,
  buildPauldron,
  buildStud,
} from './models/heraldry'
import type { Vec3 } from './models/kit'
import type { ModelPart, UnitModel } from './models/types'
import { OUTLINE, WARBAND_COLORS } from '@/styles/tokens'
import { aboutPivot, aboutPivotSquashed } from './pivot'
import { attachOutline, createOutlineMaterial, createToonMaterial, disposeToon } from './toon'
import { ATTACK_DURATION, NOT_STOPPED, bodyMotion, partPose, type Motion, type Pose, type PoseContext } from './poses'

/** Most units the engine allows on the field at once. */
export const UNIT_CAPACITY = 96
/** Fallen figures that can lie toppling at once, on top of the living. */
const GHOST_LIMIT = 12
/** Seconds a fallen figure takes to tip over, and the moment it starts to shrink away. */
const TOPPLE_SECONDS = 0.45
const GHOST_LIFE = 1
/** Class meshes have room for the living and the toppling. */
const CLASS_CAPACITY = UNIT_CAPACITY + GHOST_LIMIT

/** Scale of a Knight relative to a plain unit. */
const KNIGHT_SCALE = 1.4
/** How quickly a unit turns toward where it walks; higher is snappier. */
const TURN_RATE = 12
/** How quickly a unit turns to face the foe it is fighting; faster than walking, so a blow lands where it points. */
const FACE_RATE = 22
/** Seconds a unit reels from a blow, how far it is knocked back and how far it leans back. */
const HIT_SECONDS = 0.28
const HIT_KNOCKBACK = 0.3
const HIT_LEAN = 0.4
/** Point the whole figure leans, twists and squashes around: low, near the feet, so the base stays put. */
const WAIST: Vec3 = [0, 0.3, 0]
/** Speed in units per second above which a unit counts as walking. */
const WALK_SPEED = 0.6
/** How fast the measured speed is smoothed, so a unit that hesitates for a step does not flicker. */
const SPEED_SMOOTHING = 12
/** How fast the walk blend eases in when a unit sets off and out when it stops. */
const WALK_EASE_IN = 10
const WALK_EASE_OUT = 7
const MARCH_EASE = 8
/** Radians of stride per unit of speed, and the slowest and fastest strides. Marching raises the top end. */
const CADENCE_PER_SPEED = 3.5
const CADENCE_MIN = 6
const CADENCE_MAX = 14
const CADENCE_MARCH_BONUS = 6
/** The landing bounce only plays if the unit had reached this much of a full walk. */
const LANDING_MIN_WALK = 0.6
/** Gold studs on the base rim: this many for every rank above 1. */
const STUDS_PER_RANK = 3
/** Rank at which a unit gains a gold shoulder plate. */
const PAULDRON_RANK = 3
const STUD_RADIUS = 0.8

const PART_NAMES = ['torso', 'head', 'weapon', 'offhand', 'legL', 'legR'] as const
type PartKey = (typeof PART_NAMES)[number]

/** A unit that has just fallen, shown tipping over like a toy figure before it vanishes. */
interface Ghost {
  classId: ClassId
  knight: boolean
  x: number
  z: number
  heading: number
  color: string
  age: number
}

/** Smoothed animation state of one unit: how it is walking now, and where in the stride it is. */
interface UnitAnim {
  /** Speed in units per second, smoothed over a few frames. */
  speed: number
  walk: number
  march: number
  phase: number
  stopped: number
  /** Whether the unit was walking last frame, to notice the moment it stops. */
  walking: boolean
}

/** The instanced meshes that draw one part for every unit of a class. */
interface PartMeshes {
  solid: InstancedMesh
  team?: InstancedMesh
  /** Dark outline shell around the solid layer, on the parts that define a figure's silhouette. */
  outline?: InstancedMesh
}

interface ClassMeshes {
  model: UnitModel
  parts: Record<PartKey, PartMeshes>
  /** Knight-only signature gear. */
  gear: PartMeshes
  /** Knight-only heraldic mantle. */
  mantle: PartMeshes
}

/** How many instances each mesh has received this frame. */
interface Tally {
  classes: Record<ClassId, { all: number; knights: number }>
  bases: number
  studs: number
  pauldrons: number
  crowns: number
  cloths: number[]
  emblems: number[]
}

const matrix = new Matrix4()
const rootMatrix = new Matrix4()
const unitMatrix = new Matrix4()
const posed = new Matrix4()
const baseMatrix = new Matrix4()
const tint = new Color()
const position = new Vector3()
const scale = new Vector3()
const turn = new Quaternion()
const noTurn = new Quaternion()
const UP = new Vector3(0, 1, 0)
const motion: Motion = { y: 0, z: 0, rx: 0, ry: 0, rz: 0, sy: 1 }
const pose: Pose = { y: 0, z: 0, rx: 0, rz: 0, ry: 0 }
const noShift = { y: 0, z: 0 }
const context: PoseContext = { t: 0, walk: 0, march: 0, phase: 0, stopped: NOT_STOPPED, attack: -1 }

/** Marks an instanced mesh as changed and sets how many instances to draw. */
function commit(mesh: InstancedMesh, count: number): void {
  mesh.count = count
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
}

/** Commits both layers of a part, and its outline, which shares the solid layer's matrices. */
function commitPart(part: PartMeshes, count: number): void {
  commit(part.solid, count)
  if (part.team) commit(part.team, count)
  if (part.outline) part.outline.count = count
}

/**
 * Draws every unit as a kit of named parts on a wooden base with a team banner, using instanced
 * meshes: one per part per class, so a full field costs well under a hundred draw calls.
 * It owns its geometry and must be disposed.
 */
export class UnitRig {
  readonly group = new Group()
  /** What the last `draw` put on screen; handy for tests and for a debug overlay. */
  readonly drawn = { units: 0, knights: 0, studs: 0, pauldrons: 0 }

  private readonly material = createToonMaterial()
  private readonly outlineMaterial = createOutlineMaterial(OUTLINE.unit)
  private readonly geometries: BufferGeometry[] = []
  private readonly classes = {} as Record<ClassId, ClassMeshes>
  private readonly base: InstancedMesh
  private readonly studs: InstancedMesh
  private readonly pauldrons: InstancedMesh
  private readonly crowns: InstancedMesh
  private readonly cloths: InstancedMesh[]
  private readonly emblems: InstancedMesh[]
  private readonly headings = new Map<number, number>()
  /** Units that were just hit, with the way the blow pushed them. */
  private readonly hits = new Map<number, { age: number; dx: number; dz: number }>()
  private readonly anims = new Map<number, UnitAnim>()
  private ghosts: Ghost[] = []

  constructor() {
    for (const classId of CLASS_IDS) {
      const model = buildUnitModel(classId)
      const [shoulderX, shoulderY] = model.shoulder
      const mantle = buildMantle(shoulderY, shoulderX + 0.3)
      this.classes[classId] = {
        model,
        parts: {
          torso: this.part(model.parts.torso, true),
          head: this.part(model.parts.head, true),
          weapon: this.part(model.parts.weapon),
          offhand: this.part(model.parts.offhand),
          legL: this.part(model.parts.legL),
          legR: this.part(model.parts.legR),
        },
        gear: this.part(model.knight),
        mantle: this.part({ solid: mantle.clasp, team: mantle.cloth, pivot: model.parts.torso.pivot }),
      }
    }
    this.base = this.mesh(buildBase())
    this.studs = this.mesh(buildStud(), UNIT_CAPACITY * STUDS_PER_RANK * 2)
    this.pauldrons = this.mesh(buildPauldron())
    this.crowns = this.mesh(buildCrown())
    this.cloths = Array.from({ length: BANNER_SHAPES }, (_, shape) => this.mesh(buildBannerCloth(shape)))
    this.emblems = Array.from({ length: BANNER_EMBLEMS }, (_, kind) => this.mesh(buildEmblem(kind)))
  }

  /** Takes ownership of a geometry so `dispose` frees it, and draws it as an instanced mesh. */
  private mesh(geometry: BufferGeometry, capacity = UNIT_CAPACITY): InstancedMesh {
    this.geometries.push(geometry)
    const mesh = new InstancedMesh(geometry, this.material, capacity)
    mesh.frustumCulled = false
    mesh.count = 0
    this.group.add(mesh)
    return mesh
  }

  /**
   * Builds the meshes of a model part.
   * @param part - The part's geometry layers.
   * @param outlined - Whether to draw a dark outline shell around it; the biggest parts, torso and head,
   *   carry the figure's silhouette, and outlining only them keeps the draw calls few.
   */
  private part(part: ModelPart, outlined = false): PartMeshes {
    const solid = this.mesh(part.solid, CLASS_CAPACITY)
    return {
      solid,
      team: part.team ? this.mesh(part.team, CLASS_CAPACITY) : undefined,
      outline: outlined ? this.shell(solid) : undefined,
    }
  }

  /** Adds the outline shell of a mesh to the scene and takes ownership of its geometry. */
  private shell(mesh: InstancedMesh): InstancedMesh {
    const hull = attachOutline(mesh, this.outlineMaterial)
    this.geometries.push(hull.geometry)
    this.group.add(hull)
    return hull
  }

  /** Remembers that a unit was struck, and which way the blow pushed it: away from the attacker. */
  private recordHit(unitId: number, from: Vec2, to: Vec2): void {
    const length = Math.hypot(to.x - from.x, to.z - from.z)
    if (length < 1e-6) return
    this.hits.set(unitId, { age: 0, dx: (to.x - from.x) / length, dz: (to.z - from.z) / length })
  }

  /**
   * Starts a topple for every unit that fell this frame. Call it before `draw`, while the
   * unit's heading is still remembered.
   * @param events - Events the engine emitted.
   */
  observe(events: readonly GameEvent[]): void {
    for (const event of events) {
      if (event.type === 'attack' && event.targetUnitId !== undefined) this.recordHit(event.targetUnitId, event.from, event.to)
      if (event.type !== 'unitDied' || this.ghosts.length >= GHOST_LIMIT) continue
      this.ghosts.push({
        classId: event.classId,
        knight: event.knight,
        x: event.at.x,
        z: event.at.z,
        heading: this.headings.get(event.unitId) ?? 0,
        color: WARBAND_COLORS[event.warbandId % WARBAND_COLORS.length] ?? '#ffffff',
        age: 0,
      })
    }
  }

  /**
   * Copies the units of a match onto the meshes, interpolating between simulation steps.
   * @param state - Match state to draw.
   * @param alpha - Progress between the last two steps (0 to 1).
   * @param delta - Frame time in seconds, for turning.
   */
  draw(state: GameState, alpha: number, delta: number): void {
    const tally: Tally = {
      classes: {
        shieldman: { all: 0, knights: 0 },
        longbowman: { all: 0, knights: 0 },
        alchemist: { all: 0, knights: 0 },
        herbalist: { all: 0, knights: 0 },
        peddler: { all: 0, knights: 0 },
      },
      bases: 0,
      studs: 0,
      pauldrons: 0,
      crowns: 0,
      cloths: new Array<number>(BANNER_SHAPES).fill(0),
      emblems: new Array<number>(BANNER_EMBLEMS).fill(0),
    }
    const seen = new Set<number>()

    for (const warband of state.warbands) {
      if (warband.routed) continue
      const color = WARBAND_COLORS[warband.id % WARBAND_COLORS.length] ?? '#ffffff'
      for (const unit of warband.units) {
        seen.add(unit.id)
        const x = MathUtils.lerp(unit.prev.x, unit.pos.x, alpha)
        const z = MathUtils.lerp(unit.prev.z, unit.pos.z, alpha)
        const size = unit.knight ? KNIGHT_SCALE : 1
        this.describe(state, alpha, warband, unit, delta)
        const reel = this.reelOf(unit.id, delta)
        const root = rootMatrix.compose(
          position.set(x + (this.hits.get(unit.id)?.dx ?? 0) * reel * HIT_KNOCKBACK, BASE_HEIGHT * size, z + (this.hits.get(unit.id)?.dz ?? 0) * reel * HIT_KNOCKBACK),
          turn.setFromAxisAngle(UP, this.headingOf(unit, delta)),
          scale.set(size, size, size),
        )
        this.drawFigure(unit.classId, unit.knight, warband.ranks[unit.classId], root, color, tally, reel)
        this.drawBase(unit, warband, x, z, size, color, tally)
        if (unit.knight) this.drawCrown(x, z, size, tally)
      }
    }

    this.drawGhosts(delta, tally)

    for (const classId of CLASS_IDS) {
      const meshes = this.classes[classId]
      const counts = tally.classes[classId]
      for (const name of PART_NAMES) commitPart(meshes.parts[name], counts.all)
      commitPart(meshes.gear, counts.knights)
      commitPart(meshes.mantle, counts.knights)
    }
    this.drawn.units = tally.bases
    this.drawn.knights = tally.crowns
    this.drawn.studs = tally.studs
    this.drawn.pauldrons = tally.pauldrons
    commit(this.base, tally.bases)
    commit(this.studs, tally.studs)
    commit(this.pauldrons, tally.pauldrons)
    commit(this.crowns, tally.crowns)
    this.cloths.forEach((mesh, i) => commit(mesh, tally.cloths[i] ?? 0))
    this.emblems.forEach((mesh, i) => commit(mesh, tally.emblems[i] ?? 0))
    for (const id of this.headings.keys()) if (!seen.has(id)) this.headings.delete(id)
    for (const id of this.anims.keys()) if (!seen.has(id)) this.anims.delete(id)
  }

  /** The unit's smoothed animation state, created the first time it is seen. */
  private animOf(unit: Unit): UnitAnim {
    let anim = this.anims.get(unit.id)
    if (!anim) {
      // Start each unit at a different point in its stride so a crowd does not step in unison.
      anim = { speed: 0, walk: 0, march: 0, phase: (unit.id * 0.9) % (Math.PI * 2), stopped: NOT_STOPPED, walking: false }
      this.anims.set(unit.id, anim)
    }
    return anim
  }

  /**
   * Fills the shared pose context. The walk and march amounts ease in and out instead of snapping,
   * the stride advances with the distance walked, and a unit that stops after a real walk gets a
   * short landing bounce. Standing, the attack progress comes from the unit's cooldown.
   */
  private describe(state: GameState, alpha: number, warband: Warband, unit: Unit, delta: number): void {
    const anim = this.animOf(unit)
    const stepSpeed = Math.hypot(unit.pos.x - unit.prev.x, unit.pos.z - unit.prev.z) / MATCH.dt
    anim.speed += (stepSpeed - anim.speed) * (1 - Math.exp(-delta * SPEED_SMOOTHING))
    const moving = anim.speed > WALK_SPEED
    const marching = moving && warband.marching
    anim.walk += ((moving ? 1 : 0) - anim.walk) * (1 - Math.exp(-delta * (moving ? WALK_EASE_IN : WALK_EASE_OUT)))
    anim.march += ((marching ? 1 : 0) - anim.march) * (1 - Math.exp(-delta * MARCH_EASE))
    if (anim.walk > 0.02) {
      const cadence = MathUtils.clamp(anim.speed * CADENCE_PER_SPEED, CADENCE_MIN, CADENCE_MAX + CADENCE_MARCH_BONUS * anim.march)
      anim.phase = (anim.phase + cadence * delta) % (Math.PI * 2)
    }
    if (moving) anim.stopped = NOT_STOPPED
    else if (anim.walking) anim.stopped = anim.walk > LANDING_MIN_WALK ? 0 : NOT_STOPPED
    else if (anim.stopped < NOT_STOPPED) anim.stopped += delta
    anim.walking = moving

    context.t = state.time + alpha * MATCH.dt + unit.id * 1.7
    context.walk = anim.walk
    context.march = anim.march
    context.phase = anim.phase
    context.stopped = anim.stopped
    context.attack = -1
    if (moving) return
    // The cooldown restarts at its full length on every attack, so the time since the last one is its complement.
    const age = statsFor(unit.classId, warband.ranks[unit.classId], unit.knight).cooldown - unit.cooldown + alpha * MATCH.dt
    if (age >= 0 && age < ATTACK_DURATION) context.attack = age / ATTACK_DURATION
  }

  /** Tips each fallen figure over backward, then shrinks it away. */
  private drawGhosts(delta: number, tally: Tally): void {
    this.ghosts = this.ghosts.filter((ghost) => (ghost.age += delta) < GHOST_LIFE)
    context.walk = 0
    context.march = 0
    context.phase = 0
    context.stopped = NOT_STOPPED
    context.attack = -1
    for (const ghost of this.ghosts) {
      const fall = MathUtils.smoothstep(ghost.age / TOPPLE_SECONDS, 0, 1) * (Math.PI / 2)
      const shrink = 1 - MathUtils.smoothstep(ghost.age, TOPPLE_SECONDS + 0.2, GHOST_LIFE)
      const size = (ghost.knight ? KNIGHT_SCALE : 1) * Math.max(shrink, 0.01)
      context.t = ghost.age
      // Tip about the feet: turn to the figure's heading, then lean back.
      turn.setFromAxisAngle(UP, ghost.heading)
      rootMatrix.compose(position.set(ghost.x, 0, ghost.z), turn, scale.set(size, size, size))
      matrix.makeRotationX(-fall)
      rootMatrix.multiply(matrix)
      this.drawFigure(ghost.classId, ghost.knight, 1, rootMatrix, ghost.color, tally)
    }
  }

  /** Writes every part of one figure, and its rank and Knight extras, into the next free instances. */
  private drawFigure(classId: ClassId, knight: boolean, rank: number, root: Matrix4, color: string, tally: Tally, reel = 0): void {
    const meshes = this.classes[classId]
    const counts = tally.classes[classId]
    const index = counts.all++

    bodyMotion(classId, context, motion)
    // A blow rocks the figure back on its heels; it settles as the reel fades.
    motion.rx -= HIT_LEAN * reel
    aboutPivotSquashed(matrix, WAIST, motion, motion.rx, motion.ry, motion.rz, motion.sy)
    unitMatrix.multiplyMatrices(root, matrix)

    for (const name of PART_NAMES) this.place(classId, name, index, meshes.parts[name], color)
    if (knight) {
      const knightIndex = counts.knights++
      this.place(classId, meshes.model.knight.follows, knightIndex, meshes.gear, color)
      this.place(classId, 'torso', knightIndex, meshes.mantle, color)
    }
    if (rank >= PAULDRON_RANK) {
      const [x, y, z] = meshes.model.shoulder
      matrix.makeTranslation(x, y, z).premultiply(unitMatrix)
      this.pauldrons.setMatrixAt(tally.pauldrons++, matrix)
    }
  }

  /** Poses one part about its pivot and writes it, with its team color, to an instance slot. */
  private place(classId: ClassId, name: PartKey, index: number, meshes: PartMeshes, color: string): void {
    partPose(classId, name, context, pose)
    aboutPivot(posed, this.classes[classId].model.parts[name].pivot, pose, pose.rx, pose.ry, pose.rz)
    posed.premultiply(unitMatrix)
    meshes.solid.setMatrixAt(index, posed)
    if (meshes.team) {
      meshes.team.setMatrixAt(index, posed)
      meshes.team.setColorAt(index, tint.set(color))
    }
  }

  /**
   * Draws the wooden base with its banner and rank studs. The team circle on the floor is one
   * per warband, drawn by `WarbandRings`, not one per figure. The banner's shape and
   * emblem come from the warband, so teams differ by more than color.
   */
  private drawBase(unit: Unit, warband: Warband, x: number, z: number, size: number, color: string, tally: Tally): void {
    baseMatrix.compose(position.set(x, 0, z), noTurn, scale.set(size, size, size))
    const slot = tally.bases++
    this.base.setMatrixAt(slot, baseMatrix)


    const [poleX, , poleZ] = BANNER_AT
    aboutPivot(posed, [poleX, 0, poleZ], noShift, 0, Math.sin(context.t * 3) * 0.3, 0)
    posed.premultiply(baseMatrix)
    const shape = warband.id % BANNER_SHAPES
    const emblem = Math.floor(warband.id / BANNER_SHAPES) % BANNER_EMBLEMS
    const cloth = this.cloths[shape]
    if (cloth) {
      const i = tally.cloths[shape] ?? 0
      cloth.setMatrixAt(i, posed)
      cloth.setColorAt(i, tint.set(color))
      tally.cloths[shape] = i + 1
    }
    this.emblems[emblem]?.setMatrixAt(tally.emblems[emblem] ?? 0, posed)
    tally.emblems[emblem] = (tally.emblems[emblem] ?? 0) + 1

    const studs = (warband.ranks[unit.classId] - 1) * STUDS_PER_RANK
    for (let k = 0; k < studs; k++) {
      // Spread the studs along the front of the rim, where the camera sees them.
      const angle = Math.PI / 2 + (k - (studs - 1) / 2) * 0.42
      matrix.makeTranslation(Math.cos(angle) * STUD_RADIUS, BASE_HEIGHT, Math.sin(angle) * STUD_RADIUS).premultiply(baseMatrix)
      this.studs.setMatrixAt(tally.studs++, matrix)
    }
  }

  /** Draws the small crown that floats and turns above a Knight. */
  private drawCrown(x: number, z: number, size: number, tally: Tally): void {
    const bob = Math.sin(context.t * 3) * 0.1
    matrix.compose(position.set(x, (2.7 + bob) * size, z), turn.setFromAxisAngle(UP, context.t * 1.5), scale.set(1, 1, 1))
    this.crowns.setMatrixAt(tally.crowns++, matrix)
  }

  /**
   * Turns a unit and returns its heading in radians. While it fights it faces its foe, so shield
   * bashes, arrows and flasks visibly go where the unit points; otherwise it faces where it walks.
   */
  private headingOf(unit: Unit, delta: number): number {
    let heading = this.headings.get(unit.id) ?? Math.atan2(-unit.pos.x, -unit.pos.z)
    const foe = unit.target
    const dx = foe ? foe.x - unit.pos.x : unit.pos.x - unit.prev.x
    const dz = foe ? foe.z - unit.pos.z : unit.pos.z - unit.prev.z
    if (Math.hypot(dx, dz) > (foe ? 1e-3 : 1e-4)) {
      const aim = Math.atan2(dx, dz)
      const diff = Math.atan2(Math.sin(aim - heading), Math.cos(aim - heading))
      heading += diff * (1 - Math.exp(-delta * (foe ? FACE_RATE : TURN_RATE)))
    }
    this.headings.set(unit.id, heading)
    return heading
  }

  /**
   * Which way a unit faces right now, in radians (0 looks along +z, positive turns toward +x).
   * The stored heading keeps turning past a full circle, so it is wrapped into -pi to pi here.
   * @param unitId - Unit to ask about.
   * @returns The heading, or undefined for a unit that has not been drawn yet.
   */
  facingOf(unitId: number): number | undefined {
    const heading = this.headings.get(unitId)
    return heading === undefined ? undefined : Math.atan2(Math.sin(heading), Math.cos(heading))
  }

  /**
   * Ages the reel of a unit that was hit and says how much of it is left, from 1 right after the
   * blow to 0 when it has passed.
   */
  private reelOf(unitId: number, delta: number): number {
    const hit = this.hits.get(unitId)
    if (!hit) return 0
    hit.age += delta
    if (hit.age >= HIT_SECONDS) {
      this.hits.delete(unitId)
      return 0
    }
    const left = 1 - hit.age / HIT_SECONDS
    return left * left
  }

  /** Frees every geometry and material the rig created. */
  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose()
    disposeToon(this.material)
    this.outlineMaterial.dispose()
    for (const child of this.group.children) (child as InstancedMesh).dispose()
  }
}
