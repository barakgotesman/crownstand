import { Color, Object3D, type InstancedMesh } from 'three'
import { CLASS_IDS, type ClassId } from '../config/classes'
import { MATCH } from '../config/match'
import type { GameEvent, GameState, Vec2 } from '../engine/types'
import { PLAYER_RING_COLOR, WARBAND_COLORS } from './palette'
import { UNIT_SHAPES } from './shapes'

/** Capacity of each instanced mesh; the engine never exceeds these. */
export const CAPACITY = { units: 96, coins: 320, chests: 24, imps: 24, boars: 4, projectiles: 64 } as const

export interface ArenaMeshes {
  units: Record<ClassId, InstancedMesh>
  bases: InstancedMesh
  coins: InstancedMesh
  chests: InstancedMesh
  imps: InstancedMesh
  boars: InstancedMesh
  projectiles: InstancedMesh
}

const dummy = new Object3D()
const tint = new Color()

/** Blends two numbers; used to draw between the last two simulation steps. */
function blend(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/** Writes one instance's transform. */
function place(mesh: InstancedMesh, index: number, x: number, y: number, z: number, sx: number, sy = sx, ry = 0): void {
  dummy.position.set(x, y, z)
  dummy.scale.set(sx, sy, sx)
  dummy.rotation.set(0, ry, 0)
  dummy.updateMatrix()
  mesh.setMatrixAt(index, dummy.matrix)
}

/** Marks an instanced mesh as changed and sets how many instances to draw. */
function commit(mesh: InstancedMesh, count: number): void {
  mesh.count = count
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
}

/**
 * Copies the simulation state onto the instanced meshes, interpolating between steps.
 * Runs every frame and touches no React state.
 * @param state - Match state to draw.
 * @param alpha - Progress between the last two steps (0 to 1).
 * @param meshes - The instanced meshes to fill.
 */
export function syncArena(state: GameState, alpha: number, meshes: ArenaMeshes): void {
  const time = state.time + alpha * MATCH.dt

  const counts: Record<ClassId, number> = { shieldman: 0, longbowman: 0, alchemist: 0, herbalist: 0, peddler: 0 }
  let bases = 0
  for (const warband of state.warbands) {
    if (warband.routed) continue
    const color = WARBAND_COLORS[warband.id % WARBAND_COLORS.length] ?? '#ffffff'
    for (const unit of warband.units) {
      const x = blend(unit.prev.x, unit.pos.x, alpha)
      const z = blend(unit.prev.z, unit.pos.z, alpha)
      const size = unit.knight ? 1.4 : 1
      const health = 0.75 + 0.25 * Math.max(0, unit.hp / unit.maxHp)
      const shape = UNIT_SHAPES[unit.classId]
      const mesh = meshes.units[unit.classId]
      const i = counts[unit.classId]++
      place(mesh, i, x, shape.lift * size * health, z, size, size * health)
      mesh.setColorAt(i, tint.set(color))

      place(meshes.bases, bases, x, 0.1, z, size * 1.1, 1)
      meshes.bases.setColorAt(bases, tint.set(warband.isPlayer ? PLAYER_RING_COLOR : color).multiplyScalar(0.55))
      bases++
    }
  }
  for (const classId of CLASS_IDS) commit(meshes.units[classId], counts[classId])
  commit(meshes.bases, bases)

  state.coins.forEach((coin, i) => place(meshes.coins, i, coin.pos.x, 0.6 + Math.sin(time * 3 + coin.id) * 0.1, coin.pos.z, 1, 1, time * 3))
  commit(meshes.coins, state.coins.length)

  state.chests.forEach((chest, i) => place(meshes.chests, i, chest.pos.x, 0.45, chest.pos.z, 1))
  commit(meshes.chests, state.chests.length)

  let imps = 0
  let boars = 0
  for (const creature of state.creatures) {
    const x = blend(creature.prev.x, creature.pos.x, alpha)
    const z = blend(creature.prev.z, creature.pos.z, alpha)
    if (creature.kind === 'imp') place(meshes.imps, imps++, x, 0.5, z, 1)
    else place(meshes.boars, boars++, x, 0.8, z, 1)
  }
  commit(meshes.imps, imps)
  commit(meshes.boars, boars)
}

interface Projectile {
  from: Vec2
  to: Vec2
  age: number
  color: string
}

/** Short-lived bolts that show who is hitting whom. Purely cosmetic. */
export class ProjectilePool {
  private readonly live: Projectile[] = []
  private static readonly LIFETIME = 0.25

  /** Starts a bolt for each attack or heal event. */
  spawn(events: readonly GameEvent[]): void {
    for (const event of events) {
      if (event.type !== 'attack' && event.type !== 'heal') continue
      if (this.live.length >= CAPACITY.projectiles) return
      this.live.push({
        from: event.from,
        to: event.to,
        age: 0,
        color: event.type === 'heal' ? '#7bd88f' : '#ffe08a',
      })
    }
  }

  /**
   * Ages the bolts and draws them.
   * @param dt - Frame time in seconds.
   * @param mesh - The instanced mesh that draws the bolts.
   */
  update(dt: number, mesh: InstancedMesh): void {
    for (const p of this.live) p.age += dt
    const alive = this.live.filter((p) => p.age < ProjectilePool.LIFETIME)
    this.live.length = 0
    this.live.push(...alive)
    this.live.forEach((p, i) => {
      const t = p.age / ProjectilePool.LIFETIME
      place(mesh, i, blend(p.from.x, p.to.x, t), 1.2 + Math.sin(t * Math.PI) * 0.6, blend(p.from.z, p.to.z, t), 1)
      mesh.setColorAt(i, tint.set(p.color))
    })
    commit(mesh, this.live.length)
  }
}
