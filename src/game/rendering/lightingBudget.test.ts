import { describe, expect, it } from 'vitest'
import { BIOME_IDS } from '../config/biomes'
import { generateMap } from '../mapgen'
import { ShadowRig } from './shadowRig'
import { SkyRig } from './skyRig'

describe('sky and shadow draw calls', () => {
  it.each(BIOME_IDS)('cost one draw call each in %s', (biome) => {
    const sky = new SkyRig()
    const shadows = new ShadowRig(generateMap(5, biome))
    expect(sky.group.children).toHaveLength(1)
    expect(shadows.group.children).toHaveLength(1)
    sky.dispose()
    shadows.dispose()
  })
})
