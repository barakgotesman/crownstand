import { describe, expect, it, vi } from 'vitest'
import { BackSide, BufferGeometry, Float32BufferAttribute, InstancedMesh, MeshBasicMaterial, MeshToonMaterial, NearestFilter, type WebGLProgramParametersWithUniforms } from 'three'
import { createMatch } from '../engine/create'
import { PropRig } from './propRig'
import { UnitRig } from './unitRig'
import { addInkEdge, attachOutline, createOutlineMaterial, createToonMaterial, disposeToon, gradientTexture, outlineScale, smoothShellNormals } from './toon'
import { OUTLINE, TOON } from '@/styles/tokens'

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

describe('outline shells', () => {
  /** One triangle, non-indexed, with a face normal, like the carved models. */
  function triangle(): BufferGeometry {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3))
    geometry.setAttribute('normal', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3))
    return geometry
  }

  it('averages the faces that meet at a corner so the shell does not tear open at edges', () => {
    // Two faces meeting at a right angle share a corner; its shell direction points between them.
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1], 3))
    geometry.setAttribute('normal', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 0], 3))
    const shared = smoothShellNormals(geometry)
    expect(shared[0]).toBeCloseTo(Math.SQRT1_2, 4)
    expect(shared[2]).toBeCloseTo(Math.SQRT1_2, 4)
    // The same corner in the other face gets the same direction.
    expect(shared[9]).toBeCloseTo(shared[0] ?? 0, 6)
    expect(shared[11]).toBeCloseTo(shared[2] ?? 0, 6)
  })

  it('gives every direction unit length', () => {
    const normals = smoothShellNormals(triangle())
    for (let i = 0; i < normals.length; i += 3) expect(Math.hypot(normals[i] ?? 0, normals[i + 1] ?? 0, normals[i + 2] ?? 0)).toBeCloseTo(1, 5)
  })

  it('draws from the inside only, in solid ink, hooking the vertex shader to grow the shape', () => {
    const material = createOutlineMaterial(0.07)
    expect(material.side).toBe(BackSide)
    const shader = {
      uniforms: {},
      vertexShader: '#include <common>\nvoid main() {\n  #include <begin_vertex>\n}',
      fragmentShader: '',
    } as unknown as WebGLProgramParametersWithUniforms
    material.onBeforeCompile(shader, null as never)
    expect(shader.vertexShader).toContain('attribute vec3 shellNormal')
    expect(shader.vertexShader).toContain('position + normalize( shellNormal ) * uThickness')
    expect(shader.uniforms.uThickness?.value).toBe(0.07)
    material.dispose()
  })

  it('widens the shell with camera distance so the line keeps its pixel width', () => {
    const material = createOutlineMaterial(0.07)
    const shader = {
      uniforms: {},
      vertexShader: '#include <common>\nvoid main() {\n  #include <begin_vertex>\n}',
      fragmentShader: '',
    } as unknown as WebGLProgramParametersWithUniforms
    material.onBeforeCompile(shader, null as never)
    expect(shader.vertexShader).toContain('modelViewMatrix * instanceMatrix')
    expect(shader.vertexShader).toContain('uThickness * outlineScale')
    expect(shader.uniforms.uReference?.value).toBe(OUTLINE.referenceDistance)
    material.dispose()
  })

  it('scales thickness in proportion to distance, within the token limits', () => {
    expect(outlineScale(OUTLINE.referenceDistance)).toBe(1)
    expect(outlineScale(OUTLINE.referenceDistance * 1.5)).toBeCloseTo(1.5, 5)
    expect(outlineScale(0.1)).toBe(OUTLINE.minScale)
    expect(outlineScale(1000)).toBe(OUTLINE.maxScale)
  })

  it('shares the shape\'s positions and instance matrices, so it follows every instance for free', () => {
    const material = createOutlineMaterial(0.05)
    const mesh = new InstancedMesh(triangle(), new MeshToonMaterial(), 4)
    const hull = attachOutline(mesh, material)
    expect(hull.geometry.getAttribute('position')).toBe(mesh.geometry.getAttribute('position'))
    expect(hull.instanceMatrix).toBe(mesh.instanceMatrix)
    expect(hull.geometry.getAttribute('shellNormal').count).toBe(3)
    expect(hull.count).toBe(0)
    hull.geometry.dispose()
    material.dispose()
  })

  it('outlines the torso and head of every class and no other part', () => {
    const units = new UnitRig()
    const shells = units.group.children.filter((c) => (c as InstancedMesh).material instanceof MeshBasicMaterial)
    // Ten: the torso and head of the five classes.
    expect(shells).toHaveLength(10)
    units.dispose()
  })

  it('shows the shells exactly as often as the shapes they outline', () => {
    const state = createMatch({ seed: 5, playerClass: 'shieldman' })
    const units = new UnitRig()
    units.draw(state, 0, 1 / 60)
    const meshes = units.group.children as InstancedMesh[]
    const shells = meshes.filter((m) => m.material instanceof MeshBasicMaterial)
    expect(shells.some((m) => m.count > 0)).toBe(true)
    for (const shell of shells) {
      const shape = meshes.find((m) => m.instanceMatrix === shell.instanceMatrix && m !== shell)
      expect(shape?.count).toBe(shell.count)
    }
    units.dispose()
  })
})
