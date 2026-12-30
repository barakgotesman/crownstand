import { Color, Object3D, type InstancedMesh } from 'three'
import type { GameEvent, Vec2 } from '../engine/types'

/** Capacity of the bolt mesh; the pool never spawns more. */
export const CAPACITY = { projectiles: 64 } as const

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
