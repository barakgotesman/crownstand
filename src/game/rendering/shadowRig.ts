import {
  BufferGeometry,
  CircleGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from 'three'
import type { CreatureKind } from '../config/match'
import type { GameState } from '../engine/types'
import type { GameMap } from '../mapgen/types'

/** Soft shadows under figures, creatures, chests and obstacles: one flat disc each. */
const CAPACITY = 320
/** Height above the ground: over the ground and map patches, under the team circles. */
const HEIGHT = 0.07
/** The key light stands high to one side, so every shadow slides a little away from it, in ground units per unit of radius. */
const SLIDE = { x: -0.2, z: -0.12 } as const
/** How dark the middle of a shadow is. */
const DARKNESS = 0.66

/** Shadow radius for a plain unit's base, a Knight's scales with its size. */
const UNIT_RADIUS = 1.65
const KNIGHT_SCALE = 1.4
const CHEST_RADIUS = 1.3
/** An obstacle's shadow reaches a little beyond the circle that blocks movement. */
const OBSTACLE_SPREAD = 1.4
const CREATURE_RADIUS: Record<CreatureKind, number> = {
  imp: 0.95,
  fieldWolf: 1.15,
  rimeWolf: 1.15,
  cinderHound: 1.15,
  mireWight: 1.4,
  boar: 1.9,
  frostTroll: 2.4,
}

const matrix = new Matrix4()
const position = new Vector3()
const scale = new Vector3()
const noTurn = new Quaternion()

/**
 * A flat disc whose vertex alpha fades from a dark middle to nothing at the rim, so each shadow
 * has a soft edge without a texture.
 */
function softDisc(): BufferGeometry {
  const disc = new CircleGeometry(1, 24)
  disc.rotateX(-Math.PI / 2)
  const positions = disc.getAttribute('position')
  const colors: number[] = []
  for (let i = 0; i < positions.count; i++) {
    const distance = Math.hypot(positions.getX(i), positions.getZ(i))
    const alpha = DARKNESS * Math.pow(1 - Math.min(1, distance), 1.3)
    colors.push(0.07, 0.04, 0.1, alpha)
  }
  disc.setAttribute('color', new Float32BufferAttribute(colors, 4))
  return disc
}

/**
 * Soft blob shadows: one instanced mesh of dark, soft-edged discs under every figure, wild creature
 * and chest, plus the obstacles and the landmark, which never move and are written once. It gives
 * the miniatures weight on the table for one draw call. It owns its geometry and material, so it
 * must be disposed.
 */
export class ShadowRig {
  readonly group = new Group()

  private readonly geometry = softDisc()
  private readonly material = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
  private readonly mesh = new InstancedMesh(this.geometry, this.material, CAPACITY)
  private readonly fixed: number

  /**
   * @param map - The map whose obstacles and landmark cast the fixed shadows.
   */
  constructor(map: GameMap) {
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 0.5
    this.group.add(this.mesh)

    let count = 0
    for (const obstacle of map.obstacles) {
      if (count >= CAPACITY) break
      this.write(count++, obstacle.pos.x, obstacle.pos.z, obstacle.radius * OBSTACLE_SPREAD)
    }
    this.write(count++, map.landmark.pos.x, map.landmark.pos.z, map.landmark.radius * 1.5)
    this.fixed = count
    this.mesh.count = count
  }

  /** Writes one shadow, slid away from the light. */
  private write(index: number, x: number, z: number, radius: number): void {
    matrix.compose(position.set(x + SLIDE.x * radius, HEIGHT, z + SLIDE.z * radius), noTurn, scale.set(radius, 1, radius))
    this.mesh.setMatrixAt(index, matrix)
  }

  /**
   * Places a shadow under everything that moves or can be opened: standing units, wild creatures and chests.
   * @param state - Match state.
   * @param alpha - Progress between the last two steps (0 to 1).
   */
  draw(state: GameState, alpha: number): void {
    let count = this.fixed
    for (const warband of state.warbands) {
      if (warband.routed) continue
      for (const unit of warband.units) {
        if (count >= CAPACITY) break
        this.write(
          count++,
          MathUtils.lerp(unit.prev.x, unit.pos.x, alpha),
          MathUtils.lerp(unit.prev.z, unit.pos.z, alpha),
          UNIT_RADIUS * (unit.knight ? KNIGHT_SCALE : 1),
        )
      }
    }
    for (const creature of state.creatures) {
      if (count >= CAPACITY) break
      this.write(count++, MathUtils.lerp(creature.prev.x, creature.pos.x, alpha), MathUtils.lerp(creature.prev.z, creature.pos.z, alpha), CREATURE_RADIUS[creature.kind])
    }
    for (const chest of state.chests) {
      if (count >= CAPACITY) break
      this.write(count++, chest.pos.x, chest.pos.z, CHEST_RADIUS)
    }
    this.mesh.count = count
    this.mesh.instanceMatrix.needsUpdate = true
  }

  /** Frees the shadow disc's geometry and material. */
  dispose(): void {
    this.geometry.dispose()
    this.material.dispose()
    this.mesh.dispose()
  }
}
