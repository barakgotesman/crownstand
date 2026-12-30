import {
  CircleGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  RingGeometry,
  Vector3,
  type BufferGeometry,
} from 'three'
import type { GameState, Vec2 } from '../engine/types'
import { PLAYER_RING_COLOR, WARBAND_COLORS } from '@/styles/tokens'

/** A circle on the ground. */
export interface Circle {
  x: number
  z: number
  r: number
}

/** The smallest the circle gets, so a lone unit still has a clear mark under it. */
const MIN_RADIUS = 2.4
/** Room left between the outermost unit and the edge of the circle. */
const PADDING = 1.6
/** How quickly the circle follows its warband; higher is snappier. */
const FOLLOW_RATE = 8
/** Height above the ground: over map patches and paths, under the figures' bases. */
const HEIGHT = 0.08
/** Most circles at once: ten warbands and the player's extra ring. */
const CAPACITY = 12

const matrix = new Matrix4()
const position = new Vector3()
const scale = new Vector3()
const turn = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2)
const tint = new Color()

/**
 * Finds the circle that holds a warband: centered on its units, just big enough for the one
 * that stands furthest out.
 * @param points - Where the warband's units stand.
 * @param padding - Extra radius beyond the outermost unit.
 * @param minRadius - Smallest radius, so one unit still gets a clear circle.
 * @returns The center and radius.
 */
export function fitCircle(points: readonly Vec2[], padding: number = PADDING, minRadius: number = MIN_RADIUS): Circle {
  if (points.length === 0) return { x: 0, z: 0, r: minRadius }
  const x = points.reduce((sum, p) => sum + p.x, 0) / points.length
  const z = points.reduce((sum, p) => sum + p.z, 0) / points.length
  const far = points.reduce((best, p) => Math.max(best, Math.hypot(p.x - x, p.z - z)), 0)
  return { x, z, r: Math.max(minRadius, far + padding) }
}

/**
 * Moves a circle toward a target, independent of frame rate. The first time a warband is seen
 * it appears exactly where it should instead of sliding in.
 * @param from - Current circle, or undefined the first time.
 * @param to - Where it should be.
 * @param delta - Frame time in seconds.
 */
export function followCircle(from: Circle | undefined, to: Circle, delta: number): Circle {
  if (!from) return { ...to }
  const k = 1 - Math.exp(-delta * FOLLOW_RATE)
  return { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k, r: from.r + (to.r - from.r) * k }
}

/**
 * Draws one circle on the floor under each warband, in the team's color: a soft tinted disc with a
 * clear edge. The player's warband also gets a brighter outer ring that breathes. One circle per
 * warband, not per figure, so it is easy to see which units belong together.
 * It owns its geometry and must be disposed.
 */
export class WarbandRings {
  readonly group = new Group()

  private readonly geometries: BufferGeometry[] = []
  private readonly materials: MeshBasicMaterial[] = []
  private readonly discs = this.mesh(new CircleGeometry(1, 40), 0.2)
  private readonly edges = this.mesh(new RingGeometry(0.93, 1, 48), 0.95)
  private readonly halo = this.mesh(new RingGeometry(1.04, 1.16, 48), 0.9)
  private readonly circles = new Map<number, Circle>()

  /** Takes ownership of a geometry and draws it as an instanced, see-through, unlit mesh. */
  private mesh(geometry: BufferGeometry, opacity: number): InstancedMesh {
    const material = new MeshBasicMaterial({ transparent: true, opacity, depthWrite: false })
    this.geometries.push(geometry)
    this.materials.push(material)
    const mesh = new InstancedMesh(geometry, material, CAPACITY)
    mesh.frustumCulled = false
    mesh.count = 0
    mesh.renderOrder = 1
    this.group.add(mesh)
    return mesh
  }

  /**
   * Places a circle under every warband still standing.
   * @param state - Match state.
   * @param delta - Frame time in seconds.
   * @param time - Seconds since the match began, for the player's breathing ring.
   */
  draw(state: GameState, delta: number, time: number): void {
    let count = 0
    let halos = 0
    for (const warband of state.warbands) {
      if (warband.routed || warband.units.length === 0) {
        this.circles.delete(warband.id)
        continue
      }
      const target = fitCircle(warband.units.map((u) => u.pos))
      const circle = followCircle(this.circles.get(warband.id), target, delta)
      this.circles.set(warband.id, circle)

      const color = tint.set(WARBAND_COLORS[warband.id % WARBAND_COLORS.length] ?? '#ffffff')
      this.place(this.discs, count, circle, 1)
      this.place(this.edges, count, circle, 1)
      this.discs.setColorAt(count, color)
      this.edges.setColorAt(count, color)
      count++

      if (warband.isPlayer) {
        this.place(this.halo, halos, circle, 1 + Math.sin(time * 3) * 0.03)
        this.halo.setColorAt(halos++, tint.set(PLAYER_RING_COLOR))
      }
    }
    this.commit(this.discs, count)
    this.commit(this.edges, count)
    this.commit(this.halo, halos)
  }

  /** Writes a circle's transform: lying flat, at its spot, as wide as its radius. */
  private place(mesh: InstancedMesh, index: number, circle: Circle, breathe: number): void {
    const r = circle.r * breathe
    matrix.compose(position.set(circle.x, HEIGHT, circle.z), turn, scale.set(r, r, 1))
    mesh.setMatrixAt(index, matrix)
  }

  private commit(mesh: InstancedMesh, count: number): void {
    mesh.count = count
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }

  /** Frees every geometry and material the rings created. */
  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose()
    for (const material of this.materials) material.dispose()
    for (const child of this.group.children) (child as InstancedMesh).dispose()
  }
}
