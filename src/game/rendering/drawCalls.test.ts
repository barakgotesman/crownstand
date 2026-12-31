import { describe, expect, it } from 'vitest'
import { Object3D } from 'three'
import { BIOME_IDS } from '../config/biomes'
import { generateMap } from '../mapgen'
import { DustRig } from './dustRig'
import { EffectsRig } from './effectsRig'
import { GlowRig } from './glowRig'
import { GroundRig } from './groundRig'
import { HealRig } from './healRig'
import { HealthBars } from './healthBars'
import { MapRig } from './mapRig'
import { PropRig } from './propRig'
import { ShadowRig } from './shadowRig'
import { SkyRig } from './skyRig'
import { TideRig } from './tideRig'
import { UnitRig } from './unitRig'
import { WeatherRig } from './weatherRig'
import { WarbandRings } from './warbandRing'

/**
 * Draw calls the whole 3D scene may cost. CLAUDE.md allows about 150 per match; the sky ground plane
 * and the price labels use a few more, so the instanced rigs together, the Tide, the weather and the
 * outline shells around figures stay under 135. (It was 120 before outlines: they cost one draw call each
 * for the torso and head of every class and the main body of every creature, about ten in all.)
 */
const RIG_BUDGET = 135

/** Counts the meshes a rig puts in the scene, one draw call each (they are all instanced or single). */
function drawCalls(group: Object3D): number {
  return group.children.length
}

describe('draw-call budget', () => {
  it.each(BIOME_IDS)('keeps every rig together under the budget in %s', (biome) => {
    const map = generateMap(5, biome)
    const options = { lowGraphics: false, reducedMotion: false }
    const rigs = [new UnitRig(), new PropRig(biome), new MapRig(map), new GroundRig(map), new EffectsRig(options), new HealRig(options), new DustRig(map, options), new GlowRig(map, options), new ShadowRig(map), new SkyRig(), new WarbandRings(), new HealthBars(), new TideRig(), new WeatherRig(biome, { quality: 'high', reducedMotion: false })]
    const total = rigs.reduce((sum, rig) => sum + drawCalls(rig.group), 0)
    expect(total).toBeLessThan(RIG_BUDGET)
    for (const rig of rigs) rig.dispose()
  })

  it('says where the calls go, so a regression is easy to place', () => {
    const units = new UnitRig()
    const props = new PropRig()
    // The unit rig is the biggest spender; each class has torso, legs, head, weapon and off-hand layers.
    expect(drawCalls(units.group)).toBeGreaterThan(drawCalls(props.group))
    units.dispose()
    props.dispose()
  })
})
