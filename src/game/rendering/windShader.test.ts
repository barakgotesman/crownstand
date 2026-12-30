import { MeshStandardMaterial, type WebGLProgramParametersWithUniforms } from 'three'
import { describe, expect, it } from 'vitest'
import { BIOME_IDS } from '../config/biomes'
import { generateMap } from '../mapgen'
import { WATER_LOOK } from '@/styles/tokens'
import { buildFoamRing, buildLandmark, buildWaterRibbon } from './models/world'
import { advanceWind, patchWater, patchWind, swayOffset, windUniforms } from './windShader'

const options = { amplitude: 0.2, speed: 2 }

/** A stand-in for the shader object three.js hands to onBeforeCompile. */
function fakeShader(): WebGLProgramParametersWithUniforms {
  return {
    uniforms: {},
    vertexShader: '#include <common>\nvoid main() {\n#include <begin_vertex>\n}',
    fragmentShader: '#include <common>\nvoid main() {\n#include <color_fragment>\n}',
  } as unknown as WebGLProgramParametersWithUniforms
}

describe('swayOffset', () => {
  it('keeps a rigid vertex still and moves a free one', () => {
    const still = swayOffset(1.3, 0.4, 0, options)
    expect(Math.abs(still.x) + Math.abs(still.z)).toBe(0)
    const moved = swayOffset(1.3, 0.4, 1, options)
    expect(Math.abs(moved.x) + Math.abs(moved.z)).toBeGreaterThan(0.01)
  })

  it('never moves further than the amplitude allows, and moves more where the weight is bigger', () => {
    let widest = 0
    for (let t = 0; t < 20; t += 0.1) {
      const { x, z } = swayOffset(t, 1, 1, options)
      widest = Math.max(widest, Math.abs(x), Math.abs(z))
      expect(Math.abs(x)).toBeLessThanOrEqual(options.amplitude * 1.5 + 1e-9)
    }
    expect(widest).toBeGreaterThan(options.amplitude * 0.5)
    expect(Math.abs(swayOffset(2, 1, 1, options).x)).toBeGreaterThan(Math.abs(swayOffset(2, 1, 0.3, options).x))
  })

  it('puts neighbours out of step through the phase', () => {
    expect(swayOffset(1, 0, 1, options).x).not.toBeCloseTo(swayOffset(1, 2.5, 1, options).x, 3)
  })
})

describe('advanceWind', () => {
  it('sets the shared clock and freezes the sway when motion is reduced', () => {
    advanceWind(12.5, false)
    expect(windUniforms.uWindTime.value).toBe(12.5)
    expect(windUniforms.uWindStrength.value).toBe(1)
    advanceWind(13, true)
    expect(windUniforms.uWindStrength.value).toBe(0)
    advanceWind(0, false)
  })
})

describe('patchWind', () => {
  it('injects the sway into the vertex shader and shares the clock uniforms', () => {
    const material = patchWind(new MeshStandardMaterial(), { mode: 'height', amplitude: 0.1, speed: 2, reach: 0.6 })
    const shader = fakeShader()
    material.onBeforeCompile(shader, null as never)
    expect(shader.vertexShader).toContain('uWindTime')
    expect(shader.vertexShader).toContain('position.y / uWindReach')
    expect(shader.uniforms.uWindTime).toBe(windUniforms.uWindTime)
    expect(shader.uniforms.uWindReach?.value).toBe(0.6)
  })

  it('reads the per-vertex weight in attribute mode', () => {
    const material = patchWind(new MeshStandardMaterial(), { mode: 'attribute', amplitude: 0.3, speed: 4 })
    const shader = fakeShader()
    material.onBeforeCompile(shader, null as never)
    expect(shader.vertexShader).toContain('float windWeight = aSway;')
  })

  it('keeps the shader edits the material already had and tells the programs apart', () => {
    const material = new MeshStandardMaterial()
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader += '// ink'
    }
    material.customProgramCacheKey = () => 'toon'
    const heights = patchWind(material, { mode: 'height', amplitude: 0.1, speed: 2, reach: 1 })
    const shader = fakeShader()
    heights.onBeforeCompile(shader, null as never)
    expect(shader.fragmentShader).toContain('// ink')
    expect(heights.customProgramCacheKey()).toBe('toon-wind-height')
    expect(patchWind(new MeshStandardMaterial(), { mode: 'attribute', amplitude: 1, speed: 1 }).customProgramCacheKey()).toContain('wind-attribute')
  })
})

describe('patchWater', () => {
  it('animates the surface, the foam and the lava glow', () => {
    const material = patchWater(new MeshStandardMaterial(), { glow: 0.35 })
    const shader = fakeShader()
    material.onBeforeCompile(shader, null as never)
    expect(shader.vertexShader).toContain('attribute float aFoam')
    expect(shader.vertexShader).toContain('instanceMatrix')
    expect(shader.fragmentShader).toContain('uWaterGlow')
    expect(shader.fragmentShader).not.toContain('#include <color_fragment>\n#include <color_fragment>')
    expect(shader.uniforms.uWaterGlow?.value).toBe(0.35)
  })
})

describe('water and landmark geometry', () => {
  it.each(BIOME_IDS)('gives the %s water ribbon a foam attribute that is set on the banks only', (biome) => {
    const map = generateMap(5, biome)
    const water = map.water[0]
    if (!water) throw new Error('no water')
    const ribbon = buildWaterRibbon(water, WATER_LOOK[biome])
    const foam = ribbon.getAttribute('aFoam')
    expect(foam.count).toBe(ribbon.getAttribute('position').count)
    const values = new Set(Array.from({ length: foam.count }, (_, i) => foam.getX(i)))
    expect(values.has(0)).toBe(true)
    expect(values.has(1)).toBe(true)
  })

  it.each(BIOME_IDS)('lets only part of the %s landmark sway, with a banner or lantern free and the building still', (biome) => {
    const map = generateMap(5, biome)
    const landmark = buildLandmark(map.landmark.kind)
    const sway = landmark.getAttribute('aSway')
    const weights = Array.from({ length: sway.count }, (_, i) => sway.getX(i))
    expect(weights.some((w) => w === 0)).toBe(true)
    // A banner flutters fully at its free end; a lantern, which only has a little swing, tops out lower.
    expect(Math.max(...weights)).toBeGreaterThan(0.2)
    expect(Math.max(...weights)).toBeLessThanOrEqual(1)
    expect(Math.min(...weights)).toBeGreaterThanOrEqual(0)
    // Most of a tower or a mill is wall, so most of it is rigid.
    expect(weights.filter((w) => w === 0).length / weights.length).toBeGreaterThan(0.8)
  })

  it('draws a foam ring that is all foam and cheap', () => {
    const ring = buildFoamRing()
    expect(ring.getAttribute('position').count / 3).toBeLessThan(150)
    const foam = ring.getAttribute('aFoam')
    expect(Array.from({ length: foam.count }, (_, i) => foam.getX(i)).every((v) => v === 1)).toBe(true)
  })
})
