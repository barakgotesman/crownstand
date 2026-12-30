import type { IUniform, Material, WebGLProgramParametersWithUniforms } from 'three'

/**
 * Time and strength that every swaying or shimmering material reads. The match advances `uWindTime`
 * once a frame; a view that never does (a menu preview) simply shows one still frame. Strength 0
 * freezes everything, which is how reduced motion works.
 */
export const windUniforms = {
  uWindTime: { value: 0 } satisfies IUniform<number>,
  uWindStrength: { value: 1 } satisfies IUniform<number>,
}

/**
 * Advances the shared wind clock.
 * @param time - Seconds from a steady clock (real time, so the grass keeps swaying while the match is paused).
 * @param reducedMotion - True to freeze the sway and the water shimmer.
 */
export function advanceWind(time: number, reducedMotion: boolean): void {
  windUniforms.uWindTime.value = time
  windUniforms.uWindStrength.value = reducedMotion ? 0 : 1
}

/** How a material's vertices are given their share of the sway. */
export type WindMode = 'height' | 'attribute'

export interface WindOptions {
  /**
   * `height`: the higher a vertex is above the model's base, the more it moves, so roots stay put.
   * `attribute`: each vertex says how much it moves in its `aSway` attribute (0 rigid, 1 full), which
   * lets a flag move at its free end while the pole beside it stays still.
   */
  mode: WindMode
  /** Furthest a vertex moves at full sway, in model units (before the instance's own scale). */
  amplitude: number
  /** How fast it sways; about 1 is a slow breath, 5 a flutter. */
  speed: number
  /** `height` mode only: the height at which the sway is full. */
  reach?: number
}

/**
 * The sway of one vertex, as the shader computes it, so tests can check the motion without a GPU.
 * @param time - Wind clock in seconds.
 * @param phase - Per-instance offset, so neighbours do not move in step.
 * @param weight - 0 for rigid up to 1 for full sway.
 * @param options - Amplitude and speed.
 * @returns Offset along x and z.
 */
export function swayOffset(time: number, phase: number, weight: number, options: Pick<WindOptions, 'amplitude' | 'speed'>): { x: number; z: number } {
  const t = time * options.speed
  const gust = Math.sin(t + phase) + 0.5 * Math.sin(t * 2.3 + phase * 1.7)
  return { x: gust * options.amplitude * weight, z: Math.cos(t * 0.8 + phase) * options.amplitude * 0.6 * weight }
}

/** The vertex shader snippet that moves a vertex; `WEIGHT` is replaced by the mode's weight expression. */
const SWAY_VERTEX = /* glsl */ `
vec3 transformed = vec3( position );
{
  #ifdef USE_INSTANCING
    vec2 windAnchor = vec2( instanceMatrix[3].x, instanceMatrix[3].z );
  #else
    vec2 windAnchor = vec2( modelMatrix[3].x, modelMatrix[3].z );
  #endif
  float windPhase = windAnchor.x * 0.55 + windAnchor.y * 0.83;
  float windWeight = WEIGHT;
  float windT = uWindTime * uWindSpeed;
  float gust = sin( windT + windPhase ) + 0.5 * sin( windT * 2.3 + windPhase * 1.7 );
  transformed.x += gust * uWindAmp * windWeight * uWindStrength;
  transformed.z += cos( windT * 0.8 + windPhase ) * uWindAmp * 0.6 * windWeight * uWindStrength;
}
`

/**
 * Makes a material sway in the wind, by editing its vertex shader, so instancing, flat shading and
 * lighting keep working. The sway is a pair of sine waves that lean the vertices, each instance on its
 * own phase from where it stands. Any shader edits the material already has (a toon outline, say) are kept.
 * @param material - The material to patch (changed in place).
 * @param options - Mode, amplitude, speed and reach.
 * @returns The same material.
 */
export function patchWind<T extends Material>(material: T, options: WindOptions): T {
  const weight = options.mode === 'attribute' ? 'aSway' : 'pow( clamp( position.y / uWindReach, 0.0, 1.0 ), 2.0 )'
  const before = material.onBeforeCompile
  const cacheKey = material.customProgramCacheKey
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, renderer) => {
    before.call(material, shader, renderer)
    shader.uniforms.uWindTime = windUniforms.uWindTime
    shader.uniforms.uWindStrength = windUniforms.uWindStrength
    shader.uniforms.uWindAmp = { value: options.amplitude }
    shader.uniforms.uWindSpeed = { value: options.speed }
    shader.uniforms.uWindReach = { value: options.reach ?? 1 }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;\nuniform float uWindAmp;\nuniform float uWindSpeed;\nuniform float uWindReach;\nattribute float aSway;')
      .replace('#include <begin_vertex>', SWAY_VERTEX.replace('WEIGHT', weight))
  }
  // The two modes compile to different programs; amplitude, speed and reach are uniforms and share one.
  material.customProgramCacheKey = () => `${cacheKey.call(material)}-wind-${options.mode}`
  return material
}

/** Settings of the water look: how much the surface glows and pulses (lava) rather than just shimmers. */
export interface WaterOptions {
  glow: number
}

/** The fragment shader snippet that animates the water: scrolling bands, sparkles, pulsing foam, lava glow. */
const WATER_FRAGMENT = /* glsl */ `
#include <color_fragment>
{
  float wt = uWindTime;
  float live = uWindStrength;
  float flow = sin( vWaterPos.x * 0.9 + vWaterPos.z * 0.55 - wt * 1.4 ) * 0.5 + 0.5;
  float ripple = sin( vWaterPos.x * 2.3 - vWaterPos.z * 1.9 + wt * 2.1 ) * 0.5 + 0.5;
  float open = 1.0 - vWaterFoam;
  diffuseColor.rgb *= 1.0 + ( ( flow - 0.5 ) * 0.3 + ( ripple - 0.5 ) * 0.12 ) * open * live;
  float sparkle = sin( vWaterPos.x * 7.1 + wt * 1.3 ) * sin( vWaterPos.z * 6.3 - wt * 1.7 );
  diffuseColor.rgb += step( 0.9, sparkle ) * 0.35 * open * live;
  float foam = vWaterFoam * ( 0.55 + 0.45 * sin( vWaterPos.x * 1.7 + vWaterPos.z * 1.3 + wt * 2.0 ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 1.0 ), foam * 0.4 * live + vWaterFoam * 0.2 );
  diffuseColor.rgb *= 1.0 + uWaterGlow * ( 0.5 + 0.5 * sin( wt * 1.6 + vWaterPos.x * 0.3 ) ) * live;
}
`

/**
 * Brings a water ribbon to life: the surface bands scroll, ripples and sparkles run across it, the
 * foam at the banks shimmers and pulses, and a lava moat glows and breathes. It needs the ribbon's
 * `aFoam` attribute (1 on the foam bands, 0 elsewhere). Positions come from the world, so every
 * water mesh in a map moves in step. Shader edits the material already has are kept.
 * @param material - The ribbon's material (changed in place).
 * @param options - Glow strength.
 * @returns The same material.
 */
export function patchWater<T extends Material>(material: T, options: WaterOptions): T {
  const before = material.onBeforeCompile
  const cacheKey = material.customProgramCacheKey
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, renderer) => {
    before.call(material, shader, renderer)
    shader.uniforms.uWindTime = windUniforms.uWindTime
    shader.uniforms.uWindStrength = windUniforms.uWindStrength
    shader.uniforms.uWaterGlow = { value: options.glow }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFoam;\nvarying vec3 vWaterPos;\nvarying float vWaterFoam;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvWaterPos = ( modelMatrix * instanceMatrix * vec4( position, 1.0 ) ).xyz;\n#else\nvWaterPos = ( modelMatrix * vec4( position, 1.0 ) ).xyz;\n#endif\nvWaterFoam = aFoam;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;\nuniform float uWaterGlow;\nvarying vec3 vWaterPos;\nvarying float vWaterFoam;')
      .replace('#include <color_fragment>', WATER_FRAGMENT)
  }
  material.customProgramCacheKey = () => `${cacheKey.call(material)}-water`
  return material
}
