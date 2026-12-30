import { Color, DataTexture, MeshToonMaterial, NearestFilter, RedFormat, UnsignedByteType, type WebGLProgramParametersWithUniforms } from 'three'
import { TOON } from '@/styles/tokens'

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
