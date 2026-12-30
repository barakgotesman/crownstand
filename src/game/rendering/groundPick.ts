import { Plane, Raycaster, Vector2, Vector3, type Camera } from 'three'
import type { Vec2 } from '../engine/types'

const raycaster = new Raycaster()
const pointer = new Vector2()
const ground = new Plane(new Vector3(0, 1, 0), 0)
const hit = new Vector3()

/**
 * Finds the point on the ground that a spot on the screen looks at, so a tap can be matched to the
 * units standing there. The interface hands over plain screen numbers and never touches camera
 * objects itself.
 * @param camera - The camera the match is drawn with.
 * @param ndcX - Horizontal position in normalized screen space, -1 at the left edge to 1 at the right.
 * @param ndcY - Vertical position, -1 at the bottom edge to 1 at the top.
 * @returns The ground point, or null when that spot looks at the sky.
 */
export function groundPoint(camera: Camera, ndcX: number, ndcY: number): Vec2 | null {
  camera.updateMatrixWorld()
  raycaster.setFromCamera(pointer.set(ndcX, ndcY), camera)
  return raycaster.ray.intersectPlane(ground, hit) ? { x: hit.x, z: hit.z } : null
}
