import { Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3, type BufferGeometry } from 'three'
import type { ObstacleKind } from '../config/biomes'
import { MAP } from '../config/mapgen'
import type { GameMap, MapObstacle } from '../mapgen/types'
import { sampleWater } from '../mapgen/blockers'
import {
  BRIDGE_MODEL_LENGTH,
  buildBridge,
  buildCover,
  buildFeature,
  buildLandmark,
  buildObstacle,
  buildShoreProp,
  buildWaterRibbon,
  buildWheat,
} from './models/world'
import { WATER_LOOK } from '@/styles/tokens'
import { hash } from './noise'
import { planScenery, type SceneryItem } from './sceneryPlan'

/** Wheat clumps drawn per square unit of a wheat patch. */
const WHEAT_DENSITY = 0.35
/** Distance between the spots where reeds and crystals may grow along a bank. */
const SHORE_SPACING = 1.6
/** Turn between successive points of a sunflower spiral, which spreads points evenly. */
const GOLDEN_ANGLE = 2.399963

const matrix = new Matrix4()
const position = new Vector3()
const scale = new Vector3()
const turn = new Quaternion()
const UP = new Vector3(0, 1, 0)
const tint = new Color()

/** A small stable size variation from an obstacle's own rotation, so repeats do not look stamped. */
function sizeVariation(obstacle: MapObstacle): number {
  return 0.92 + 0.16 * Math.abs(Math.sin(obstacle.rotation * 12.9898))
}

/**
 * Draws what stands on a generated map: the landmark, obstacles, wheat, water, bridges and scenery.
 * The ground itself, with its paths and special ground, is painted by `GroundRig`.
 * Everything is static, so it is written once and costs one draw call per kind. It owns its
 * geometry and must be disposed.
 */
export class MapRig {
  readonly group = new Group()

  private readonly material = new MeshStandardMaterial({ vertexColors: true, flatShading: true })
  private readonly geometries: BufferGeometry[] = []

  /**
   * @param map - The map to draw.
   * @param density - 1 for all the scenery; less (for low graphics) draws only that share of it.
   */
  constructor(map: GameMap, density: number = 1) {
    this.addLandmark(map)
    this.addObstacles(map)
    this.addWheat(map)
    this.addWater(map)
    this.addBridges(map)
    this.addShore(map)
    this.addScenery(map, density)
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
        // A slight brightness change per piece, so a row of hedges is not a row of copies.
        mesh.setColorAt(i, tint.setScalar(0.9 + hash(Math.round(o.pos.x * 10), Math.round(o.pos.z * 10), 5) * 0.22))
      })
    }
  }

  /** Tall wheat standing on the wheat patches; the colored earth under it is painted into the ground. */
  private addWheat(map: GameMap): void {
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

  /** Rivers and moats as flat ribbons with a bank, one draw call each. */
  private addWater(map: GameMap): void {
    const look = WATER_LOOK[map.biome]
    for (const water of map.water) {
      const geometry = buildWaterRibbon(water, look.surface, look.shore)
      this.geometries.push(geometry)
      const mesh = new Mesh(geometry, this.material)
      mesh.frustumCulled = false
      this.group.add(mesh)
    }
  }

  /** Decks over the gaps in the water, stretched to the width of the water they cross. */
  private addBridges(map: GameMap): void {
    for (const kind of new Set(map.bridges.map((b) => b.kind))) {
      const bridges = map.bridges.filter((b) => b.kind === kind)
      const mesh = this.instanced(buildBridge(kind), bridges.length)
      bridges.forEach((b, i) => {
        matrix.compose(position.set(b.pos.x, 0, b.pos.z), turn.setFromAxisAngle(UP, b.rotation), scale.set(1, 1, b.length / BRIDGE_MODEL_LENGTH))
        mesh.setMatrixAt(i, matrix)
      })
    }
  }

  /** Reeds, ice crystals or embers along both banks, left out where a bridge crosses. */
  private addShore(map: GameMap): void {
    const spots: { x: number; z: number; turn: number }[] = []
    for (const water of map.water) {
      sampleWater(water, SHORE_SPACING).forEach((p, i, all) => {
        const next = all[(i + 1) % all.length] ?? p
        const heading = Math.atan2(next.x - p.x, next.z - p.z)
        if (map.bridges.some((b) => Math.hypot(p.x - b.pos.x, p.z - b.pos.z) < MAP.bridgeGap + 1.5)) return
        for (const side of [-1, 1]) {
          // Alternate sides and wobble the distance so the bank looks grown, not planted.
          if ((i + (side === 1 ? 1 : 0)) % 2 === 0) continue
          const away = water.width / 2 + 0.45 + 0.3 * Math.abs(Math.sin(i * 12.9898 + side))
          spots.push({ x: p.x + Math.cos(heading) * side * away, z: p.z - Math.sin(heading) * side * away, turn: i * 2.399 })
        }
      })
    }
    const mesh = this.instanced(buildShoreProp(map.biome), spots.length)
    spots.forEach((spot, i) => {
      matrix.compose(position.set(spot.x, 0, spot.z), turn.setFromAxisAngle(UP, spot.turn), scale.set(1, 1, 1))
      mesh.setMatrixAt(i, matrix)
    })
  }

  /** Ground cover and rarer feature clumps, planned from the map's decoration spots. */
  private addScenery(map: GameMap, density: number): void {
    const plan = planScenery(map, density)
    this.drawScenery(buildCover(map.biome), plan.cover)
    this.drawScenery(buildFeature(map.biome), plan.feature)
  }

  /** Draws one model at every item, each a little different in turn, size and brightness. */
  private drawScenery(geometry: BufferGeometry, items: SceneryItem[]): void {
    const mesh = this.instanced(geometry, items.length)
    items.forEach((item, i) => {
      matrix.compose(position.set(item.x, 0, item.z), turn.setFromAxisAngle(UP, item.rotation), scale.set(item.scale, item.scale, item.scale))
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, tint.setScalar(item.tint))
    })
  }

  /** Frees every geometry and material the rig created. */
  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose()
    this.material.dispose()
    for (const child of this.group.children) if (child instanceof InstancedMesh) child.dispose()
  }
}
