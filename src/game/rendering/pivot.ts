import { Euler, Matrix4, Vector3 } from 'three'
import type { Vec3 } from './models/kit'

const spin = new Euler()
const pivoted = new Vector3()
const stretch = new Vector3()

/**
 * Sets `out` to a rotation about `pivot` followed by a shift, so a part swings from its joint
 * instead of from the model origin.
 * @param out - Matrix to write.
 * @param pivot - Point the rotation turns around.
 * @param shift - Extra offset along y and z.
 * @param rx - Rotation about x in radians.
 * @param ry - Rotation about y in radians.
 * @param rz - Rotation about z in radians.
 * @returns `out`.
 */
export function aboutPivot(out: Matrix4, pivot: Vec3, shift: { y: number; z: number }, rx: number, ry: number, rz: number): Matrix4 {
  out.makeRotationFromEuler(spin.set(rx, ry, rz))
  pivoted.set(pivot[0], pivot[1], pivot[2]).applyMatrix4(out)
  return out.setPosition(pivot[0] - pivoted.x, pivot[1] - pivoted.y + shift.y, pivot[2] - pivoted.z + shift.z)
}

/**
 * Like `aboutPivot`, and also squashes or stretches about the pivot. Width and depth scale the
 * opposite way to height, so a squashed figure bulges and keeps its volume, like a toy.
 * @param out - Matrix to write.
 * @param pivot - Point the rotation and scale turn around.
 * @param shift - Extra offset along y and z.
 * @param rx - Rotation about x in radians.
 * @param ry - Rotation about y in radians.
 * @param rz - Rotation about z in radians.
 * @param sy - Height scale; 1 leaves the figure as it is.
 * @returns `out`.
 */
export function aboutPivotSquashed(
  out: Matrix4,
  pivot: Vec3,
  shift: { y: number; z: number },
  rx: number,
  ry: number,
  rz: number,
  sy: number,
): Matrix4 {
  const wide = 1 / Math.sqrt(sy)
  out.makeRotationFromEuler(spin.set(rx, ry, rz)).scale(stretch.set(wide, sy, wide))
  pivoted.set(pivot[0], pivot[1], pivot[2]).applyMatrix4(out)
  return out.setPosition(pivot[0] - pivoted.x, pivot[1] - pivoted.y + shift.y, pivot[2] - pivoted.z + shift.z)
}
