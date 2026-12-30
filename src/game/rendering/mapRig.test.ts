import { describe, expect, it } from 'vitest'
import { InstancedMesh, Mesh, type Material } from 'three'
import { BIOME_IDS, BIOMES, type ObstacleKind } from '@/game/config/biomes'
import { generateMap } from '@/game/mapgen'
import { triangleCount } from '@/game/rendering/models/kit'
import { buildBridge, buildCover, buildFeature, buildLandmark, buildObstacle, buildWaterRibbon } from '@/game/rendering/models/world'
import { WATER_LOOK } from '@/styles/tokens'
import { MapRig } from '@/game/rendering/mapRig'

/** Budget for one prop; landmarks are single large pieces and get more room. */
const PROP_TRIANGLES = 300
const LANDMARK_TRIANGLES = 1200

describe('world models', () => {
  const kinds = BIOME_IDS.flatMap((id) => BIOMES[id].obstacles.map((o) => o.kind)) as ObstacleKind[]

  it.each(kinds)('keeps the %s obstacle inside the prop budget', (kind) => {
    expect(triangleCount(buildObstacle(kind))).toBeLessThanOrEqual(PROP_TRIANGLES)
  })

  it.each(BIOME_IDS)('keeps the %s landmark and scenery inside budget', (id) => {
    expect(triangleCount(buildLandmark(BIOMES[id].landmark))).toBeLessThanOrEqual(LANDMARK_TRIANGLES)
    expect(triangleCount(buildCover(id))).toBeLessThanOrEqual(PROP_TRIANGLES)
    expect(triangleCount(buildFeature(id))).toBeLessThanOrEqual(PROP_TRIANGLES)
  })
})

describe.each(BIOME_IDS)('MapRig in %s', (biome) => {
  const map = generateMap(17, biome)
  const rig = new MapRig(map)

  it('draws every obstacle, once, in a few draw calls', () => {
    const meshes = rig.group.children.filter((c): c is InstancedMesh => c instanceof InstancedMesh)
    const kinds = new Set(map.obstacles.map((o) => o.kind))
    const total = meshes.reduce((sum, m) => sum + m.count, 0)
    expect(total).toBeGreaterThanOrEqual(map.obstacles.length + map.bridges.length + map.decorations.length)
    // One call per obstacle kind, plus the landmark, wheat, water, bridges, shore and scenery.
    expect(rig.group.children.length).toBeLessThanOrEqual(kinds.size + 12)
  })

  it('draws the water as one mesh per river and a deck for every bridge', () => {
    const water = rig.group.children.filter((c) => c instanceof Mesh && !(c instanceof InstancedMesh) && c.position.x === 0 && c.position.z === 0)
    expect(water).toHaveLength(map.water.length)
    const decks = (rig.group.children.filter((c) => c instanceof InstancedMesh) as InstancedMesh[]).filter((m) => m.count === map.bridges.length)
    expect(decks.length).toBeGreaterThanOrEqual(1)
  })

  it('stands the landmark at the middle of the arena', () => {
    const landmark = rig.group.children.find((c) => c instanceof Mesh && !(c instanceof InstancedMesh) && c.position.x !== 0)
    expect(landmark?.position.x).toBeCloseTo(map.landmark.pos.x)
    expect(landmark?.position.z).toBeCloseTo(map.landmark.pos.z)
  })

  it('frees its resources', () => {
    expect(() => rig.dispose()).not.toThrow()
  })
})

describe('water and bridges', () => {
  const bridgeKinds = ['plank', 'stone', 'ice', 'causeway'] as const

  it.each(bridgeKinds)('keeps the %s bridge inside the prop budget', (kind) => {
    expect(triangleCount(buildBridge(kind))).toBeLessThanOrEqual(PROP_TRIANGLES)
  })

  it.each(BIOME_IDS)('paints the water of %s in bands, the same way every time', (biome) => {
    const map = generateMap(17, biome)
    const water = map.water[0]
    if (!water) throw new Error('no water in this map')
    const a = buildWaterRibbon(water, WATER_LOOK[biome])
    const b = buildWaterRibbon(water, WATER_LOOK[biome])
    expect(Array.from(a.getAttribute('color').array)).toEqual(Array.from(b.getAttribute('color').array))
    // Bank, foam, shallows, surface, deep middle and glints: far more than the old two-layer ribbon (about 4).
    const perSegment = triangleCount(a) / water.points.length
    expect(perSegment).toBeGreaterThan(9)
    const distinctColors = new Set(Array.from(a.getAttribute('color').array).map((v) => v.toFixed(3)))
    expect(distinctColors.size).toBeGreaterThan(10)
    a.dispose()
    b.dispose()
  })
})

describe('MapRig living scenery', () => {
  /** The program keys of the materials the rig's meshes use. */
  const keys = (biome: 'kingsmead'): string[] => {
    const rig = new MapRig(generateMap(5, biome))
    const found = (rig.group.children as Mesh[]).map((mesh) => (mesh.material as Material).customProgramCacheKey())
    rig.dispose()
    return found
  }

  it('sways the plants and the landmark banners, and shimmers the water', () => {
    const found = keys('kingsmead')
    expect(found.some((key) => key.includes('wind-height'))).toBe(true)
    expect(found.some((key) => key.includes('wind-attribute'))).toBe(true)
    expect(found.some((key) => key.includes('water'))).toBe(true)
  })

  it('adds the foam rings of the bridge posts to the water without an extra draw call', () => {
    const map = generateMap(5, 'kingsmead')
    const rig = new MapRig(map)
    const waterMeshes = (rig.group.children as Mesh[]).filter((mesh) => (mesh.material as Material).customProgramCacheKey().includes('water') && !(mesh instanceof InstancedMesh))
    expect(waterMeshes).toHaveLength(map.water.length)
    // The first ribbon carries four rings (96 triangles each) for every bridge on top of its own bands.
    const first = waterMeshes[0]?.geometry.getAttribute('position').count ?? 0
    const alone = new MapRig({ ...map, bridges: [] }).group.children.find((c) => (c as Mesh).material && ((c as Mesh).material as Material).customProgramCacheKey().includes('water')) as Mesh
    expect(first).toBeGreaterThan(alone.geometry.getAttribute('position').count)
    rig.dispose()
  })
})
