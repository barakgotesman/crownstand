import { describe, expect, it } from 'vitest'
import { InstancedMesh, Mesh } from 'three'
import { BIOME_IDS, BIOMES, type ObstacleKind } from '@/game/config/biomes'
import { generateMap } from '@/game/mapgen'
import { triangleCount } from '@/game/rendering/models/kit'
import { buildDecoration, buildLandmark, buildObstacle } from '@/game/rendering/models/world'
import { MapRig } from '@/game/rendering/mapRig'

/** Budget for one prop; landmarks are single large pieces and get more room. */
const PROP_TRIANGLES = 300
const LANDMARK_TRIANGLES = 800

describe('world models', () => {
  const kinds = BIOME_IDS.flatMap((id) => BIOMES[id].obstacles.map((o) => o.kind)) as ObstacleKind[]

  it.each(kinds)('keeps the %s obstacle inside the prop budget', (kind) => {
    expect(triangleCount(buildObstacle(kind))).toBeLessThanOrEqual(PROP_TRIANGLES)
  })

  it.each(BIOME_IDS)('keeps the %s landmark and scenery inside budget', (id) => {
    expect(triangleCount(buildLandmark(BIOMES[id].landmark))).toBeLessThanOrEqual(LANDMARK_TRIANGLES)
    expect(triangleCount(buildDecoration(id))).toBeLessThanOrEqual(PROP_TRIANGLES)
  })
})

describe.each(BIOME_IDS)('MapRig in %s', (biome) => {
  const map = generateMap(17, biome)
  const rig = new MapRig(map)

  it('draws every obstacle, once, in a few draw calls', () => {
    const meshes = rig.group.children.filter((c): c is InstancedMesh => c instanceof InstancedMesh)
    const kinds = new Set(map.obstacles.map((o) => o.kind))
    const total = meshes.reduce((sum, m) => sum + m.count, 0)
    expect(total).toBeGreaterThanOrEqual(map.obstacles.length + map.paths.length + map.patches.length + map.decorations.length)
    expect(rig.group.children.length).toBeLessThan(kinds.size + 8)
  })

  it('stands the landmark at the middle of the arena', () => {
    const landmark = rig.group.children.find((c) => c instanceof Mesh && !(c instanceof InstancedMesh))
    expect(landmark?.position.x).toBeCloseTo(map.landmark.pos.x)
    expect(landmark?.position.z).toBeCloseTo(map.landmark.pos.z)
  })

  it('frees its resources', () => {
    expect(() => rig.dispose()).not.toThrow()
  })
})
