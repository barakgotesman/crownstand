import { Quaternion, type InstancedMesh } from 'three'
import { describe, expect, it } from 'vitest'
import { BIOME_IDS } from '../config/biomes'
import { layerCount, particleState, WEATHER, WEATHER_HALF, WeatherRig, wrapAround } from './weatherRig'

const focus = { x: 5, z: -8 }

describe('wrapAround', () => {
  it('maps any value into the box, and leaves values inside it alone', () => {
    expect(wrapAround(3, 10)).toBe(3)
    expect(wrapAround(11, 10)).toBeCloseTo(-9)
    expect(wrapAround(-31, 10)).toBeCloseTo(9)
    expect(wrapAround(10, 10)).toBeCloseTo(-10)
  })
})

describe('particleState', () => {
  const snow = WEATHER.wyrmpass[0]
  const embers = WEATHER.ashenKeep[0]

  it('is a pure function of the particle, the time and the focus', () => {
    expect(particleState(snow, 12, 3.3, focus)).toEqual(particleState(snow, 12, 3.3, focus))
  })

  it('stays inside the box around the focus and inside its height range', () => {
    for (let i = 0; i < snow.count; i++) {
      for (const time of [0, 7.7, 123.4]) {
        const p = particleState(snow, i, time, focus)
        expect(Math.abs(p.x - focus.x)).toBeLessThanOrEqual(WEATHER_HALF + 1e-6)
        expect(Math.abs(p.z - focus.z)).toBeLessThanOrEqual(WEATHER_HALF + 1e-6)
        expect(p.y).toBeGreaterThanOrEqual(snow.height[0] - 1e-6)
        expect(p.y).toBeLessThanOrEqual(snow.height[1] + 1e-6)
      }
    }
  })

  it('makes snow sink and embers rise over time, wrapping instead of leaving', () => {
    const before = particleState(snow, 3, 10, focus).y
    const after = particleState(snow, 3, 10.2, focus).y
    // A small step moves it down, unless it just wrapped to the top.
    expect(after < before || after > snow.height[1] - 1).toBe(true)

    const e0 = particleState(embers, 5, 10, focus).y
    const e1 = particleState(embers, 5, 10.2, focus).y
    expect(e1 > e0 || e1 < embers.height[0] + 1).toBe(true)
  })

  it('follows the focus without popping: moving it shifts the box, not the particles', () => {
    const a = particleState(snow, 9, 4, focus)
    const b = particleState(snow, 9, 4, { x: focus.x + 3, z: focus.z })
    // Unless it crossed the box edge it is in the same place in the world.
    expect(Math.abs(a.x - b.x) < 1e-6 || Math.abs(Math.abs(a.x - b.x) - WEATHER_HALF * 2) < 1e-6).toBe(true)
  })

  it('shrinks to nothing at the edge of the box, so nothing pops in or out', () => {
    const sizes = Array.from({ length: snow.count }, (_, i) => {
      const p = particleState(snow, i, 2, focus)
      return { edge: Math.max(Math.abs(p.x - focus.x), Math.abs(p.z - focus.z)) / WEATHER_HALF, size: p.size }
    })
    const nearEdge = sizes.filter((s) => s.edge > 0.97)
    const middle = sizes.filter((s) => s.edge < 0.5)
    if (nearEdge.length > 0) expect(Math.max(...nearEdge.map((s) => s.size))).toBeLessThan(0.05)
    expect(Math.max(...middle.map((s) => s.size))).toBeGreaterThan(0.07)
  })

  it('blinks: a firefly changes size over time', () => {
    const firefly = WEATHER.drownedAbbey[0]
    const sizes = new Set(Array.from({ length: 40 }, (_, k) => particleState(firefly, 2, k * 0.2, focus).size.toFixed(2)))
    expect(sizes.size).toBeGreaterThan(5)
  })
})

describe('layerCount', () => {
  const layer = WEATHER.kingsmead[0]
  it('draws fewer particles on low quality and fewer still when motion is reduced', () => {
    const high = layerCount(layer, { quality: 'high', reducedMotion: false })
    const low = layerCount(layer, { quality: 'low', reducedMotion: false })
    const reduced = layerCount(layer, { quality: 'high', reducedMotion: true })
    expect(low).toBeLessThan(high)
    expect(reduced).toBeLessThan(high)
    expect(high).toBe(layer.count)
  })
})

describe.each(BIOME_IDS)('WeatherRig in %s', (biome) => {
  const view = new Quaternion()

  it('is two draw calls, one for each layer', () => {
    const rig = new WeatherRig(biome, { quality: 'high', reducedMotion: false })
    expect(rig.group.children).toHaveLength(2)
    rig.dispose()
  })

  it('places every particle inside the box around the focus', () => {
    const rig = new WeatherRig(biome, { quality: 'high', reducedMotion: false })
    rig.draw(focus, 12.5, view)
    for (const mesh of rig.group.children as InstancedMesh[]) {
      const m = mesh.instanceMatrix.array
      for (let i = 0; i < mesh.count; i++) {
        expect(Math.abs((m[i * 16 + 12] ?? 0) - focus.x)).toBeLessThanOrEqual(WEATHER_HALF + 1e-3)
        expect(Number.isFinite(m[i * 16 + 13])).toBe(true)
      }
    }
    rig.dispose()
  })

  it('uses fewer particles on low quality', () => {
    const high = new WeatherRig(biome, { quality: 'high', reducedMotion: false })
    const low = new WeatherRig(biome, { quality: 'low', reducedMotion: false })
    const total = (rig: WeatherRig): number => (rig.group.children as InstancedMesh[]).reduce((sum, m) => sum + m.count, 0)
    expect(total(low)).toBeLessThan(total(high))
    high.dispose()
    low.dispose()
  })
})
