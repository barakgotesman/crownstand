import { PerspectiveCamera } from 'three'
import { describe, expect, it } from 'vitest'
import { groundPoint } from './groundPick'

/** A camera high above the origin looking straight down, like a tilted-down match camera. */
function overhead(): PerspectiveCamera {
  const camera = new PerspectiveCamera(40, 2, 0.5, 100)
  camera.position.set(3, 20, -4)
  camera.lookAt(3, 0, -4)
  return camera
}

describe('groundPoint', () => {
  it('maps the middle of the screen to the spot the camera looks at', () => {
    const point = groundPoint(overhead(), 0, 0)
    expect(point?.x).toBeCloseTo(3, 1)
    expect(point?.z).toBeCloseTo(-4, 1)
  })

  it('moves along the ground as the tap moves across the screen', () => {
    const left = groundPoint(overhead(), -0.5, 0)
    const right = groundPoint(overhead(), 0.5, 0)
    expect(left && right && right.x - left.x).toBeGreaterThan(1)
  })

  it('gives nothing for a spot that looks at the sky', () => {
    const camera = new PerspectiveCamera(40, 2, 0.5, 100)
    camera.position.set(0, 5, 0)
    camera.lookAt(0, 20, 40)
    expect(groundPoint(camera, 0, 0)).toBeNull()
  })
})
