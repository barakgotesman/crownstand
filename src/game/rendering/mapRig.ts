import { Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3, type BufferGeometry } from 'three'
import type { ObstacleKind } from '../config/biomes'
import { MAP } from '../config/mapgen'
import type { GameMap, MapObstacle } from '../mapgen/types'
import {
  buildDecoration,
  buildLandmark,
  buildObstacle,
  buildPatch,
  buildPath,
  buildWheat,
} from './models/world'
import { BIOME_LOOK } from '@/styles/tokens'

/** Wheat clumps drawn per square unit of a wheat patch. */
const WHEAT_DENSITY = 0.35
/** Turn between successive points of a sunflower spiral, which spreads points evenly. */
const GOLDEN_ANGLE = 2.399963

const matrix = new Matrix4()
const position = new Vector3()
const scale = new Vector3()
const turn = new Quaternion()
const tint = new Color()
const UP = new Vector3(0, 1, 0)

/** A small stable size variation from an obstacle's own rotation, so repeats do not look stamped. */
function sizeVariation(obstacle: MapObstacle): number {
  return 0.92 + 0.16 * Math.abs(Math.sin(obstacle.rotation * 12.9898))
}

/**
 * Draws a generated map: the landmark, obstacles, special ground, trodden paths and scenery.
 * Everything is static, so it is written once and costs one draw call per kind. It owns its
 * geometry and must be disposed.
 */
export class MapRig {
  readonly group = new Group()

  private readonly material = new MeshStandardMaterial({ vertexColors: true, flatShading: true })
  private readonly geometries: BufferGeometry[] = []

  /**
   * @param map - The map to draw.
   */
  constructor(map: GameMap) {
    const look = BIOME_LOOK[map.biome]
    this.addLandmark(map)
    this.addObstacles(map)
    this.addStrips(map, look.path)
    this.addPatches(map, look.patch)
    this.addDecorations(map)
  }

  /** Registers a geometry for disposal and returns an instanced mesh for it. */
  private instanced(geometry: BufferGeometry, count: number): InstancedMesh {
    this.geometries.push(geometry)
    const mesh = new InstancedMesh(geometry, this.material, Math.max(count, 1))
    mesh.frustumCulled = false
    mesh.count = count
    this.group.add(mesh)
    return mesh
  }

  private addLandmark(map: GameMap): void {
    const geometry = buildLandmark(map.landmark.kind)
    this.geometries.push(geometry)
    const mesh = new Mesh(geometry, this.material)
    mesh.position.set(map.landmark.pos.x, 0, map.landmark.pos.z)
    this.group.add(mesh)
  }

  private addObstacles(map: GameMap): void {
    const byKind = new Map<ObstacleKind, MapObstacle[]>()
    for (const obstacle of map.obstacles) byKind.set(obstacle.kind, [...(byKind.get(obstacle.kind) ?? []), obstacle])
    for (const [kind, obstacles] of byKind) {
      const mesh = this.instanced(buildObstacle(kind), obstacles.length)
      obstacles.forEach((o, i) => {
        const size = sizeVariation(o)
        matrix.compose(position.set(o.pos.x, 0, o.pos.z), turn.setFromAxisAngle(UP, o.rotation), scale.set(size, size, size))
        mesh.setMatrixAt(i, matrix)
      })
    }
  }

  /** Trodden corridors from every spawn toward the middle, so the way in is easy to read. */
  private addStrips(map: GameMap, color: string): void {
    const mesh = this.instanced(buildPath(), map.paths.length)
    map.paths.forEach((path, i) => {
      const dx = path.to.x - path.from.x
      const dz = path.to.z - path.from.z
      matrix.compose(
        position.set((path.from.x + path.to.x) / 2, 0, (path.from.z + path.to.z) / 2),
        turn.setFromAxisAngle(UP, Math.atan2(dx, dz)),
        scale.set(MAP.pathHalfWidth, 1, Math.hypot(dx, dz)),
      )
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, tint.set(color))
    })
  }

  /** Special ground as colored discs, with tall wheat standing on wheat patches. */
  private addPatches(map: GameMap, colors: Record<string, string>): void {
    const discs = this.instanced(buildPatch(), map.patches.length)
    map.patches.forEach((patch, i) => {
      // Lift each disc a hair so overlapping patches never flicker against each other.
      matrix.compose(position.set(patch.pos.x, i * 0.004, patch.pos.z), turn.identity(), scale.set(patch.radius, 1, patch.radius))
      discs.setMatrixAt(i, matrix)
      discs.setColorAt(i, tint.set(colors[patch.kind] ?? '#ffffff'))
    })

    const wheat = map.patches.filter((p) => p.kind === 'wheat')
    const clumps = wheat.map((p) => Math.round(Math.PI * p.radius * p.radius * WHEAT_DENSITY))
    const stalks = this.instanced(buildWheat(), clumps.reduce((sum, n) => sum + n, 0))
    let index = 0
    wheat.forEach((patch, p) => {
      const total = clumps[p] ?? 0
      for (let k = 0; k < total; k++) {
        const r = Math.sqrt((k + 0.5) / total) * patch.radius * 0.92
        const angle = k * GOLDEN_ANGLE
        matrix.compose(position.set(patch.pos.x + Math.cos(angle) * r, 0, patch.pos.z + Math.sin(angle) * r), turn.setFromAxisAngle(UP, angle), scale.set(1, 1, 1))
        stalks.setMatrixAt(index++, matrix)
      }
    })
  }

  private addDecorations(map: GameMap): void {
    const mesh = this.instanced(buildDecoration(map.biome), map.decorations.length)
    map.decorations.forEach((d, i) => {
      matrix.compose(position.set(d.pos.x, 0, d.pos.z), turn.setFromAxisAngle(UP, d.rotation), scale.set(d.scale, d.scale, d.scale))
      mesh.setMatrixAt(i, matrix)
    })
  }

  /** Frees every geometry and material the rig created. */
  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose()
    this.material.dispose()
    for (const child of this.group.children) if (child instanceof InstancedMesh) child.dispose()
  }
}
