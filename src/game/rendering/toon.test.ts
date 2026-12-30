import { describe, expect, it, vi } from 'vitest'
import { InstancedMesh, MeshBasicMaterial, MeshToonMaterial, NearestFilter, type WebGLProgramParametersWithUniforms } from 'three'
import { createMatch } from '../engine/create'
import { PropRig } from './propRig'
import { UnitRig } from './unitRig'
import { addInkEdge, createToonMaterial, disposeToon, gradientTexture } from './toon'
import { TOON } from '@/styles/tokens'

/** A stand-in for the shader three.js hands to onBeforeCompile, with the two chunks we hook into. */
function fakeShader(): WebGLProgramParametersWithUniforms {
  return {
    uniforms: {},
    vertexShader: '',
    fragmentShader: '#include <common>\nvoid main() {\n  vec3 outgoingLight = vec3(1.0);\n  #include <opaque_fragment>\n}',
  } as unknown as WebGLProgramParametersWithUniforms
}

describe('gradientTexture', () => {
  it('makes one pixel per band, read with no blending so light falls in clear steps', () => {
    const texture = gradientTexture([0.5, 0.8, 1])
    expect(texture.image.width).toBe(3)
    expect(Array.from(texture.image.data as Uint8Array)).toEqual([128, 204, 255])
    expect(texture.magFilter).toBe(NearestFilter)
    expect(texture.minFilter).toBe(NearestFilter)
    texture.dispose()
  })
})

describe('createToonMaterial', () => {
  it('is a faceted toon material that takes vertex colors and the shared light bands', () => {
    const material = createToonMaterial()
    expect(material).toBeInstanceOf(MeshToonMaterial)
    expect(material.vertexColors).toBe(true)
    expect((material as unknown as { flatShading: boolean }).flatShading).toBe(true)
    expect((material.gradientMap?.image as { width: number }).width).toBe(TOON.bands.length)
    disposeToon(material)
  })

  it('draws an ink edge by hooking the shader, without adding a second pass', () => {
    const material = createToonMaterial({ rimStrength: 0.6 })
    const shader = fakeShader()
    material.onBeforeCompile(shader, null as never)
    expect(shader.fragmentShader).toContain('uniform vec3 uInk')
    expect(shader.fragmentShader).toContain('outgoingLight = mix( outgoingLight, uInk, inkEdge )')
    // The ink mixes in before the opaque output chunk, so it colors the final pixel.
    expect(shader.fragmentShader.indexOf('uInk, inkEdge')).toBeLessThan(shader.fragmentShader.indexOf('#include <opaque_fragment>'))
    expect(shader.uniforms.uRimStrength?.value).toBe(0.6)
    disposeToon(material)
  })

  it('compiles separately for different edge strengths, so figures and props can differ', () => {
    const figure = createToonMaterial()
    const world = createToonMaterial({ rimStrength: TOON.worldRim })
    expect(figure.customProgramCacheKey()).not.toBe(world.customProgramCacheKey())
    disposeToon(figure)
    disposeToon(world)
  })

  it('frees its gradient texture along with itself', () => {
    const material = createToonMaterial()
    const free = vi.spyOn(material.gradientMap as NonNullable<typeof material.gradientMap>, 'dispose')
    disposeToon(material)
    expect(free).toHaveBeenCalledOnce()
  })
})

describe('addInkEdge', () => {
  it('leaves a shader alone that has nothing to hook into', () => {
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: 'void main() {}' } as unknown as WebGLProgramParametersWithUniforms
    addInkEdge(shader, { rimStrength: 1, rimStart: 0.5, ink: '#000000' })
    expect(shader.fragmentShader).toBe('void main() {}')
  })
})

describe('the rigs use the toon look', () => {
  /** The materials a rig's meshes use, leaving out outline shells (flat ink drawn from the inside). */
  const solidMaterials = (group: { children: unknown[] }): unknown[] =>
    (group.children as InstancedMesh[]).map((mesh) => mesh.material).filter((m) => !(m instanceof MeshBasicMaterial))

  it('draws units, props and the creatures that live among the props with toon materials', () => {
    const units = new UnitRig()
    // The creature rig draws into the prop rig's group, so one check covers chests, coins and creatures.
    const props = new PropRig('ashenKeep')
    for (const group of [units.group, props.group]) {
      expect(solidMaterials(group).every((m) => m instanceof MeshToonMaterial)).toBe(true)
    }
    expect(props.group.children.length).toBeGreaterThan(8)
    units.dispose()
    props.dispose()
  })

  it('still draws a whole match without errors', () => {
    const state = createMatch({ seed: 5, playerClass: 'shieldman' })
    const units = new UnitRig()
    expect(() => units.draw(state, 0, 1 / 60)).not.toThrow()
    units.dispose()
  })
})
