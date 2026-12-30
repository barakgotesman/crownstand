import { describe, expect, it } from 'vitest'
import { AdditiveBlending, InstancedMesh, Mesh, MeshBasicMaterial, Quaternion, ShaderMaterial, Vector3 } from 'three'
import { createMatch } from '../engine/create'
import { setBillboardFacing } from './billboard'
import { flameCount, flicker, hash, surgeAmount, TideRig } from './tideRig'

describe('hash', () => {
  it('is stable for an index and salt, and spread over 0 to 1', () => {
    expect(hash(7, 3)).toBe(hash(7, 3))
    const values = Array.from({ length: 200 }, (_, i) => hash(i, 1))
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...values)).toBeLessThan(1)
    expect(new Set(values.map((v) => v.toFixed(3))).size).toBeGreaterThan(150)
  })
})

describe('flameCount', () => {
  it('grows with the circle, with a floor and a ceiling', () => {
    expect(flameCount(40)).toBeGreaterThan(flameCount(20))
    expect(flameCount(0)).toBeGreaterThanOrEqual(24)
    expect(flameCount(500)).toBeLessThanOrEqual(240)
  })
})

describe('surgeAmount', () => {
  it('is zero while the circle holds or grows, rises with the pace and is capped', () => {
    expect(surgeAmount(0)).toBe(0)
    expect(surgeAmount(-3)).toBe(0)
    expect(surgeAmount(0.6)).toBeCloseTo(1)
    expect(surgeAmount(100)).toBe(1.5)
  })
})

describe('flicker', () => {
  it('wobbles around one and never goes out', () => {
    const values = Array.from({ length: 300 }, (_, i) => flicker(i * 0.05, 1.3))
    expect(Math.min(...values)).toBeGreaterThan(0.3)
    expect(Math.max(...values)).toBeLessThan(1.5)
    expect(new Set(values.map((v) => v.toFixed(2))).size).toBeGreaterThan(20)
  })
})

describe('TideRig', () => {
  const meshes = (rig: TideRig): InstancedMesh[] => rig.group.children.filter((c): c is InstancedMesh => c instanceof InstancedMesh)

  it('stands a wall of flames around the circle and keeps the draw calls few', () => {
    const state = createMatch({ seed: 4, playerClass: 'shieldman' })
    const rig = new TideRig()
    rig.draw(state, 1, 1 / 60)
    const [broad, thin, embers] = meshes(rig)
    expect((broad?.count ?? 0) + (thin?.count ?? 0)).toBe(flameCount(state.tide.radius))
    expect(embers?.count).toBeGreaterThan(10)
    expect(rig.group.children.length).toBeLessThanOrEqual(5)
    rig.dispose()
  })

  it('draws the embers as soft glowing sprites that face the camera and cool as they rise', () => {
    const turned = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.8)
    setBillboardFacing(turned)
    const state = createMatch({ seed: 4, playerClass: 'shieldman' })
    const rig = new TideRig()
    rig.draw(state, 1, 1 / 60)
    const embers = meshes(rig)[2]
    const material = embers?.material as MeshBasicMaterial
    expect(material.map).not.toBeNull()
    expect(material.blending).toBe(AdditiveBlending)
    expect(material.depthTest).toBe(false)
    // The quad's normal points the way the camera's own back does.
    const m = embers?.instanceMatrix.array ?? []
    const normal = new Vector3(m[8] ?? 0, m[9] ?? 0, m[10] ?? 0).normalize()
    expect(normal.distanceTo(new Vector3(0, 0, 1).applyQuaternion(turned))).toBeLessThan(1e-4)
    // An ember brightens its color while young and dims it as it ages, so the sparks fade instead of vanishing.
    const colors = embers?.instanceColor?.array ?? []
    expect(Math.max(...Array.from(colors))).toBeGreaterThan(0.5)
    setBillboardFacing(new Quaternion())
    expect(() => rig.dispose()).not.toThrow()
  })

  it('moves the scorched ground with the circle', () => {
    const state = createMatch({ seed: 4, playerClass: 'shieldman' })
    const rig = new TideRig()
    state.tide.radius = 17
    state.tide.center = { x: 3, z: -5 }
    rig.draw(state, 1, 1 / 60)
    const ground = rig.group.children.find((c): c is Mesh => c instanceof Mesh && !(c instanceof InstancedMesh))
    const uniforms = (ground?.material as ShaderMaterial).uniforms
    expect(uniforms.uRadius?.value).toBe(17)
    expect(uniforms.uCenter?.value).toEqual([3, -5])
    rig.dispose()
  })

  it('surges while the circle closes in fast and settles when it stops', () => {
    const state = createMatch({ seed: 4, playerClass: 'shieldman' })
    const rig = new TideRig()
    state.tide.radius = 40
    rig.draw(state, 0, 1 / 60)
    expect(rig.surgeLevel).toBe(0)

    for (let i = 1; i <= 30; i++) {
      state.tide.radius -= 0.5
      rig.draw(state, i / 60, 1 / 60)
    }
    expect(rig.surgeLevel).toBeGreaterThan(0.5)

    for (let i = 31; i <= 400; i++) rig.draw(state, i / 60, 1 / 60)
    expect(rig.surgeLevel).toBeLessThan(0.05)
    rig.dispose()
  })

  it('shows fewer flames on a small circle', () => {
    const state = createMatch({ seed: 4, playerClass: 'shieldman' })
    const rig = new TideRig()
    rig.draw(state, 0, 1 / 60)
    const big = meshes(rig).slice(0, 2).reduce((sum, m) => sum + m.count, 0)
    state.tide.radius = 8
    rig.draw(state, 0, 1 / 60)
    const small = meshes(rig).slice(0, 2).reduce((sum, m) => sum + m.count, 0)
    expect(small).toBeLessThan(big)
    rig.dispose()
  })
})
