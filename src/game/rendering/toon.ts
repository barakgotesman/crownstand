import {
  BackSide,
  BufferGeometry,
  Color,
  DataTexture,
  Float32BufferAttribute,
  InstancedMesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  NearestFilter,
  RedFormat,
  UnsignedByteType,
  type WebGLProgramParametersWithUniforms,
} from 'three'
import { OUTLINE, TOON } from '@/styles/tokens'

/** How a toon material is drawn. */
export interface ToonOptions {
  /** How strongly the edge of a shape is darkened toward ink, 0 for none to 1 for solid ink. */
  rimStrength?: number
  /** Where along the edge (0 facing you, 1 edge on) the ink begins to show. Higher starts later. */
  rimStart?: number
  /** Color of the ink at the edge. */
  ink?: string
}

/**
 * Makes the stepped light ramp of a toon material: a tiny strip of a few brightness levels that is read
 * with no blending, so light falls in clear bands instead of a smooth gradient.
 * @param bands - Brightness of each band from shadow to light, 0 to 1.
 */
export function gradientTexture(bands: readonly number[]): DataTexture {
  const texture = new DataTexture(new Uint8Array(bands.map((b) => Math.round(b * 255))), bands.length, 1, RedFormat, UnsignedByteType)
  texture.minFilter = NearestFilter
  texture.magFilter = NearestFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return texture
}

/**
 * Darkens a shape toward ink along the edge that turns away from the camera, which draws a dark
 * outline around figures without a second draw call. Meant for `onBeforeCompile`.
 */
export function addInkEdge(shader: WebGLProgramParametersWithUniforms, options: Required<ToonOptions>): void {
  shader.uniforms.uInk = { value: new Color(options.ink) }
  shader.uniforms.uRimStart = { value: options.rimStart }
  shader.uniforms.uRimStrength = { value: options.rimStrength }
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec3 uInk;\nuniform float uRimStart;\nuniform float uRimStrength;')
    .replace(
      '#include <opaque_fragment>',
      [
        '// How far this point turns away from the camera: 0 facing it, 1 edge on.',
        'float inkTurn = 1.0 - saturate( dot( normalize( normal ), normalize( vViewPosition ) ) );',
        'float inkEdge = smoothstep( uRimStart, 1.0, inkTurn ) * uRimStrength;',
        'outgoingLight = mix( outgoingLight, uInk, inkEdge );',
        '#include <opaque_fragment>',
      ].join('\n'),
    )
}

/**
 * Creates the toon material every solid thing in the scene shares in spirit: faceted, lit in a few
 * clear bands, colored by vertex and instance colors, with an ink edge so shapes pop off the ground.
 * It owns a small gradient texture, so free it with `disposeToon`.
 * @param options - Edge strength and color; defaults suit figures.
 * @returns A material for instanced or plain meshes with vertex colors.
 */
export function createToonMaterial(options: ToonOptions = {}): MeshToonMaterial {
  const resolved: Required<ToonOptions> = {
    rimStrength: options.rimStrength ?? TOON.figureRim,
    rimStart: options.rimStart ?? TOON.rimStart,
    ink: options.ink ?? TOON.ink,
  }
  const material = new MeshToonMaterial({ vertexColors: true, gradientMap: gradientTexture(TOON.bands) })
  // Facets stay visible: every triangle is lit as a flat plane.
  Object.assign(material, { flatShading: true })
  material.onBeforeCompile = (shader) => addInkEdge(shader, resolved)
  // Materials that differ only in edge strength must not share one compiled program.
  material.customProgramCacheKey = () => `toon-${resolved.rimStrength}-${resolved.rimStart}-${resolved.ink}`
  return material
}

/**
 * Frees a toon material and the gradient texture it owns.
 * @param material - A material from `createToonMaterial`.
 */
export function disposeToon(material: MeshToonMaterial): void {
  material.gradientMap?.dispose()
  material.dispose()
}

/** Name of the per-vertex direction an outline shell grows along. */
const SHELL_NORMAL = 'shellNormal'

/** Positions closer than this count as the same corner when smoothing. */
const WELD = 1e3

/**
 * Works out, for every vertex, the direction an outline shell should grow along: the average of the
 * faces that meet at that corner. Faceted geometry has a different normal per face, which would tear
 * the shell open at every edge, so corners that share a position share one direction.
 * @param geometry - Non-indexed geometry with position and normal attributes.
 * @returns Three numbers per vertex, unit length.
 */
export function smoothShellNormals(geometry: BufferGeometry): Float32Array {
  const position = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  const key = (i: number): string => `${Math.round(position.getX(i) * WELD)},${Math.round(position.getY(i) * WELD)},${Math.round(position.getZ(i) * WELD)}`
  const sums = new Map<string, [number, number, number]>()
  for (let i = 0; i < position.count; i++) {
    const sum = sums.get(key(i)) ?? [0, 0, 0]
    sum[0] += normal.getX(i)
    sum[1] += normal.getY(i)
    sum[2] += normal.getZ(i)
    sums.set(key(i), sum)
  }
  const out = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = sums.get(key(i)) ?? [0, 1, 0]
    const length = Math.hypot(x, y, z) || 1
    out[i * 3] = x / length
    out[i * 3 + 1] = y / length
    out[i * 3 + 2] = z / length
  }
  return out
}

/**
 * How much to widen an outline shell at a camera distance so its line keeps the same width on screen:
 * a shape twice as far away is half as big in pixels, so its shell must stand off twice as far. The
 * vertex shader of `createOutlineMaterial` applies the same rule.
 * @param distance - Distance from the camera to the shape.
 * @returns A multiplier for the shell thickness, kept between the token limits.
 */
export function outlineScale(distance: number): number {
  return Math.min(OUTLINE.maxScale, Math.max(OUTLINE.minScale, distance / OUTLINE.referenceDistance))
}

/**
 * Makes the material that draws an outline shell: the shape pushed outward along its smoothed corner
 * directions, painted solid ink, and drawn from the inside only, so what shows around a figure is a thin
 * dark rim, the way a drawn outline looks. The push grows with camera distance (see `outlineScale`), so
 * the line keeps its pixel width when the camera pulls back for a bigger warband.
 * @param thickness - How far the shell stands off the shape at the reference camera distance, in model units.
 * @param ink - Outline color.
 */
export function createOutlineMaterial(thickness: number, ink: string = TOON.ink): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ color: ink, side: BackSide })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uThickness = { value: thickness }
    shader.uniforms.uReference = { value: OUTLINE.referenceDistance }
    shader.uniforms.uMinScale = { value: OUTLINE.minScale }
    shader.uniforms.uMaxScale = { value: OUTLINE.maxScale }
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nattribute vec3 ${SHELL_NORMAL};\nuniform float uThickness;\nuniform float uReference;\nuniform float uMinScale;\nuniform float uMaxScale;`,
      )
      .replace(
        '#include <begin_vertex>',
        [
          '// Distance of this corner from the camera, through the instance placement.',
          'float shellDistance = -( modelViewMatrix * instanceMatrix * vec4( position, 1.0 ) ).z;',
          'float outlineScale = clamp( shellDistance / uReference, uMinScale, uMaxScale );',
          `vec3 transformed = position + normalize( ${SHELL_NORMAL} ) * uThickness * outlineScale;`,
        ].join('\n'),
      )
  }
  material.customProgramCacheKey = () => `outline-${thickness}`
  return material
}

/**
 * Adds an outline shell to an instanced mesh. The shell reuses the mesh's vertex positions and its
 * instance matrices, so it follows every instance for free and costs one more draw call, not more
 * memory or per-frame work. Set its `count` to match the mesh's.
 * @param mesh - The shape to outline.
 * @param material - From `createOutlineMaterial`.
 * @returns The shell mesh; add it to the scene and free its geometry with the rest of the rig's.
 */
export function attachOutline(mesh: InstancedMesh, material: MeshBasicMaterial): InstancedMesh {
  const shell = new BufferGeometry()
  shell.setAttribute('position', mesh.geometry.getAttribute('position'))
  shell.setAttribute(SHELL_NORMAL, new Float32BufferAttribute(smoothShellNormals(mesh.geometry), 3))
  const hull = new InstancedMesh(shell, material, mesh.instanceMatrix.count)
  // One shared matrix buffer: whatever places the shape also places its outline.
  hull.instanceMatrix = mesh.instanceMatrix
  hull.frustumCulled = false
  hull.count = 0
  return hull
}
