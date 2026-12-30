import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** A point, offset or rotation in model space (x right, y up, z forward). */
export type Vec3 = readonly [number, number, number]

/** Where a primitive sits inside its model: offset, rotation in radians and scale. */
export interface Placement {
  at?: Vec3
  rot?: Vec3
  scale?: Vec3
}

const matrix = new Matrix4()
const quaternion = new Quaternion()
const euler = new Euler()
const tint = new Color()

/**
 * Bakes a placement and a flat color into a primitive and consumes it. Models are built from
 * these facets so a whole part becomes one geometry with vertex colors.
 * @param primitive - A three.js primitive; it is disposed after copying.
 * @param color - CSS color for every facet.
 * @param placement - Offset, rotation and scale inside the model.
 * @returns A non-indexed geometry with position, normal and color attributes.
 */
function bake(primitive: BufferGeometry, color: string, placement: Placement): BufferGeometry {
  const geometry = primitive.index ? primitive.toNonIndexed() : primitive.clone()
  primitive.dispose()
  geometry.deleteAttribute('uv')
  const [x, y, z] = placement.at ?? [0, 0, 0]
  const [rx, ry, rz] = placement.rot ?? [0, 0, 0]
  const [sx, sy, sz] = placement.scale ?? [1, 1, 1]
  matrix.compose(new Vector3(x, y, z), quaternion.setFromEuler(euler.set(rx, ry, rz)), new Vector3(sx, sy, sz))
  geometry.applyMatrix4(matrix)

  tint.set(color)
  const count = geometry.getAttribute('position').count
  const colors = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) tint.toArray(colors, i * 3)
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geometry
}

/** A box of the given size. */
export function box(w: number, h: number, d: number, color: string, placement: Placement = {}): BufferGeometry {
  return bake(new BoxGeometry(w, h, d), color, placement)
}

/** A cylinder or truncated cone with few sides so its facets stay visible. */
export function cyl(top: number, bottom: number, h: number, sides: number, color: string, placement: Placement = {}): BufferGeometry {
  return bake(new CylinderGeometry(top, bottom, h, sides, 1), color, placement)
}

/** A cone with its tip pointing up. */
export function cone(r: number, h: number, sides: number, color: string, placement: Placement = {}): BufferGeometry {
  return bake(new ConeGeometry(r, h, sides, 1), color, placement)
}

/** A rounded blob (a low-poly sphere); scale it for eggs and sacks. */
export function ball(r: number, color: string, placement: Placement = {}, wide = 6, high = 4): BufferGeometry {
  return bake(new SphereGeometry(r, wide, high), color, placement)
}

/** A chunky faceted nugget, good for spikes, knobs and gems. */
export function gem(r: number, color: string, placement: Placement = {}): BufferGeometry {
  return bake(new DodecahedronGeometry(r, 0), color, placement)
}

/**
 * Merges baked pieces into one geometry and disposes the pieces.
 * @param pieces - Geometries made by the builders above; must not be empty.
 * @returns One geometry that draws as a single batch.
 */
export function merge(pieces: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(pieces)
  for (const piece of pieces) piece.dispose()
  if (!merged) throw new Error('Model pieces have mismatched attributes')
  return merged
}

/** Number of triangles in a baked (non-indexed) geometry. */
export function triangleCount(geometry: BufferGeometry): number {
  return geometry.getAttribute('position').count / 3
}
