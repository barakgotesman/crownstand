import { Group, InstancedMesh, MathUtils, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3, Color, type BufferGeometry } from 'three'
import type { CreatureKind } from '../config/match'
import type { GameState } from '../engine/types'
import { UI_COLORS } from '@/styles/tokens'

/** Enemy units show a health bar only when the player's warband is this close to them. */
export const NEAR_ENEMY = 14
/** Width of a bar over a plain unit; a Knight's is scaled up with it. */
const BAR_WIDTH = 1.9
/** Thin fill, framed in a dark border of this thickness on every side so it reads on any ground. */
const BAR_HEIGHT = 0.12
const FRAME = 0.05
/** Height of the bar above the ground over a plain unit, clear of hoods, hats and banners. */
const BAR_LIFT = 2.9
/** A Knight stands 1.4 times taller and wears a floating crown, so its bar rides higher. */
const KNIGHT_SCALE = 1.4
const KNIGHT_LIFT = 3.4
/** Bar width and height above the ground for each wild creature, matched to how big it stands. */
const CREATURE_BAR: Record<CreatureKind, { width: number; lift: number }> = {
  imp: { width: 1.1, lift: 1.9 },
  fieldWolf: { width: 1.3, lift: 2.0 },
  rimeWolf: { width: 1.3, lift: 2.0 },
  cinderHound: { width: 1.3, lift: 2.0 },
  mireWight: { width: 1.7, lift: 3.4 },
  boar: { width: 2.0, lift: 3.1 },
  frostTroll: { width: 2.4, lift: 4.6 },
}
/** Most bars at once; one per unit the engine allows. */
const CAPACITY = 96

const matrix = new Matrix4()
const position = new Vector3()
const scale = new Vector3()
const right = new Vector3()
const tint = new Color()

/**
 * Decides whether a unit gets a health bar. The player's own units show one only once they are
 * hurt, so a healthy warband stays clean. Enemies show one only when the player is near them.
 * @param own - Whether the unit belongs to the player's warband.
 * @param ratio - Health as a fraction of its maximum.
 * @param distance - Distance from the player's warband.
 * @returns True when a bar should be drawn.
 */
export function barVisible(own: boolean, ratio: number, distance: number): boolean {
  return own ? ratio < 1 : distance <= NEAR_ENEMY
}

/**
 * Picks the fill color of a bar: the player's units go from green through gold to red as they
 * weaken, enemies are always Tide-orange so friend and foe never look alike.
 * @param own - Whether the unit belongs to the player's warband.
 * @param ratio - Health as a fraction of its maximum.
 */
export function barColor(own: boolean, ratio: number): string {
  if (!own) return UI_COLORS.fire
  if (ratio > 0.6) return UI_COLORS.safe
  return ratio > 0.3 ? UI_COLORS.gold : UI_COLORS.seal
}

/**
 * Draws health bars above units, always facing the camera and on top of everything else:
 * the player's hurt units, and enemies the player's warband is close to. Rank is read from the
 * models and health from these bars, so the HUD needs no per-unit cards.
 * It owns its geometry and must be disposed.
 */
export class HealthBars {
  readonly group = new Group()

  private readonly geometry: BufferGeometry = new PlaneGeometry(1, 1)
  private readonly materials: MeshBasicMaterial[] = []
  private readonly backs = this.mesh(UI_COLORS.wood, 1)
  private readonly fills = this.mesh('#ffffff', 1)

  /** An unlit, see-through-nothing instanced quad that ignores depth so it is never hidden by a figure. */
  private mesh(color: string, opacity: number): InstancedMesh {
    const material = new MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthTest: false, depthWrite: false })
    this.materials.push(material)
    const mesh = new InstancedMesh(this.geometry, material, CAPACITY)
    mesh.frustumCulled = false
    mesh.count = 0
    mesh.renderOrder = 10
    this.group.add(mesh)
    return mesh
  }

  /**
   * Places a bar over each unit and wild creature that should show one.
   * @param state - Match state.
   * @param alpha - Progress between the last two steps (0 to 1).
   * @param facing - The camera's orientation, so the bars turn to face it.
   */
  draw(state: GameState, alpha: number, facing: Quaternion): void {
    const player = state.warbands.find((w) => w.isPlayer)
    let count = 0
    if (player && !player.routed) {
      right.set(1, 0, 0).applyQuaternion(facing)
      for (const warband of state.warbands) {
        if (warband.routed) continue
        for (const unit of warband.units) {
          if (count >= CAPACITY) break
          const ratio = MathUtils.clamp(unit.hp / unit.maxHp, 0, 1)
          const distance = Math.hypot(unit.pos.x - player.leader.x, unit.pos.z - player.leader.z)
          if (!barVisible(warband.isPlayer, ratio, distance)) continue

          const size = unit.knight ? KNIGHT_SCALE : 1
          const width = BAR_WIDTH * size
          const x = MathUtils.lerp(unit.prev.x, unit.pos.x, alpha)
          const z = MathUtils.lerp(unit.prev.z, unit.pos.z, alpha)
          const y = unit.knight ? KNIGHT_LIFT * size : BAR_LIFT

          this.place(count, x, y, z, width, ratio, facing, warband.isPlayer)
          count++
        }
      }
      // Wild creatures are enemies too: their bar shows only while the player is near them.
      for (const creature of state.creatures) {
        if (count >= CAPACITY) break
        const ratio = MathUtils.clamp(creature.hp / creature.maxHp, 0, 1)
        if (!barVisible(false, ratio, Math.hypot(creature.pos.x - player.leader.x, creature.pos.z - player.leader.z))) continue
        const { width, lift } = CREATURE_BAR[creature.kind]
        const x = MathUtils.lerp(creature.prev.x, creature.pos.x, alpha)
        const z = MathUtils.lerp(creature.prev.z, creature.pos.z, alpha)
        this.place(count, x, lift, z, width, ratio, facing, false)
        count++
      }
    }
    for (const mesh of [this.backs, this.fills]) {
      mesh.count = count
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }

  /**
   * Writes one bar: a dark frame with a fill that shrinks toward the left as health drops.
   * @param index - Instance slot.
   * @param x - Ground x of the thing the bar floats over.
   * @param y - Height of the bar.
   * @param z - Ground z.
   * @param width - Full width of the bar.
   * @param ratio - Health as a fraction of its maximum.
   * @param facing - The camera's orientation.
   * @param own - Whether it belongs to the player, which picks the color.
   */
  private place(index: number, x: number, y: number, z: number, width: number, ratio: number, facing: Quaternion, own: boolean): void {
    position.set(x, y, z)
    this.backs.setMatrixAt(index, matrix.compose(position, facing, scale.set(width + FRAME * 2, BAR_HEIGHT + FRAME * 2, 1)))
    const filled = Math.max(width * ratio, 0.02)
    position.set(x, y, z).addScaledVector(right, -(width - filled) / 2)
    this.fills.setMatrixAt(index, matrix.compose(position, facing, scale.set(filled, BAR_HEIGHT, 1)))
    this.fills.setColorAt(index, tint.set(barColor(own, ratio)))
  }

  /** Frees the geometry and materials the bars created. */
  dispose(): void {
    this.geometry.dispose()
    for (const material of this.materials) material.dispose()
    for (const child of this.group.children) (child as InstancedMesh).dispose()
  }
}
