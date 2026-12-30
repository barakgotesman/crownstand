import { Quaternion } from 'three'

/** The orientation every glow sprite shares: the camera's, so flat quads always face the viewer. */
const facing = new Quaternion()

/**
 * Records which way the camera faces. The match calls this once a frame before the rigs update,
 * and every camera-facing sprite uses it, so no rig needs the camera itself.
 * @param orientation - The camera's quaternion.
 */
export function setBillboardFacing(orientation: Quaternion): void {
  facing.copy(orientation)
}

/** The shared camera-facing orientation. Treat it as read-only. */
export function billboardFacing(): Quaternion {
  return facing
}
