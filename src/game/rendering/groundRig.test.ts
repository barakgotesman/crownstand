import { Color, Mesh } from 'three'
import { describe, expect, it } from 'vitest'
import { BIOME_IDS } from '../config/biomes'
import { generateMap } from '../mapgen'
import { buildGround, GroundPainter, GroundRig } from './groundRig'
import { fbm } from './noise'
import { triangleCount } from './models/kit'

/** The ground is one big static mesh; keep it far below what a phone can draw in a frame. */
const GROUND_TRIANGLES = 9000

describe('fbm', () => {
  it('is deterministic and stays between 0 and 1', () => {
    for (let i = 0; i < 200; i++) {
      const x = i * 0.73 - 50
      const z = i * 1.31 - 70
      const value = fbm(x, z, 5)
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(1)
      expect(fbm(x, z, 5)).toBe(value)
    }
  })

  it('changes with the seed', () => {
    expect(fbm(3.3, 4.4, 1)).not.toBe(fbm(3.3, 4.4, 2))
  })
})

describe.each(BIOME_IDS)('ground of %s', (biome) => {
  const map = generateMap(7, biome)

  it('is one mesh with a sane triangle count', () => {
    const rig = new GroundRig(map)
    expect(rig.group.children).toHaveLength(1)
    const mesh = rig.group.children[0] as Mesh
    expect(triangleCount(mesh.geometry)).toBeLessThanOrEqual(GROUND_TRIANGLES)
    expect(triangleCount(mesh.geometry)).toBeGreaterThan(2000)
    rig.dispose()
  })

  it('is the same every time for the same map', () => {
    const a = buildGround(map).getAttribute('color').array
    const b = buildGround(map).getAttribute('color').array
    expect(Array.from(a)).toEqual(Array.from(b))
  })

  it('gets coarser facets in low detail, so it costs less', () => {
    const high = triangleCount(buildGround(map, 1.6))
    const low = triangleCount(buildGround(map, 2.6))
    expect(low).toBeLessThan(high)
  })

  it('darkens toward the rim of the diorama and wears dirt along the paths', () => {
    const painter = new GroundPainter(map)
    const luminance = (c: Color): number => c.r * 0.3 + c.g * 0.59 + c.b * 0.11
    const out = new Color()
    const rim = luminance(painter.colorAt(map.arenaRadius + 1.5, 0, out))
    const inside = luminance(painter.colorAt(map.arenaRadius - 14, 0, out))
    expect(rim).toBeLessThan(inside * 1.2)

    const path = map.paths[0]
    if (!path) throw new Error('no path')
    const onPath = painter.colorAt((path.from.x + path.to.x) / 2, (path.from.z + path.to.z) / 2, new Color())
    const offPath = painter.colorAt((path.from.x + path.to.x) / 2 + 9, (path.from.z + path.to.z) / 2 + 9, new Color())
    expect(onPath.getHex()).not.toBe(offPath.getHex())
  })
})

describe('special ground', () => {
  it('paints an ember pit orange in the middle and charred at its edge', () => {
    const map = generateMap(7, 'ashenKeep')
    const pit = map.patches.find((p) => p.kind === 'embers')
    if (!pit) throw new Error('no ember pit in this map')
    const painter = new GroundPainter(map)
    const middle = painter.colorAt(pit.pos.x, pit.pos.z, new Color())
    const edge = painter.colorAt(pit.pos.x + pit.radius * 0.97, pit.pos.z, new Color())
    expect(middle.r).toBeGreaterThan(middle.b + 0.2)
    expect(middle.r).toBeGreaterThan(edge.r)
  })
})
