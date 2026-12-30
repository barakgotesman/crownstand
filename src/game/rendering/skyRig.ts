import { BackSide, Color, Group, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three'
import type { Mood } from './lighting'

/** The dome stays inside the camera's far plane, and far outside the arena. */
const DOME_RADIUS = 120

const VERTEX = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

/**
 * A soft gradient from the horizon glow to the high sky, with a warm halo around the sun. Looking
 * down past the edge of the arena shows a deep ground haze instead, so the space beyond the board
 * is colored, not a flat void.
 */
const FRAGMENT = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uBelow;
  uniform vec3 uSun;
  uniform vec3 uSunColor;
  varying vec3 vDirection;
  void main() {
    vec3 d = normalize(vDirection);
    float up = clamp(d.y, 0.0, 1.0);
    float down = clamp(-d.y, 0.0, 1.0);
    vec3 sky = mix(uHorizon, uTop, pow(up, 0.55));
    vec3 ground = mix(uHorizon, uBelow, pow(down, 0.45));
    vec3 color = d.y >= 0.0 ? sky : ground;
    float halo = pow(max(dot(d, normalize(uSun)), 0.0), 18.0);
    color += uSunColor * halo * 0.55;
    gl_FragColor = vec4(color, 1.0);
  }
`

/**
 * Draws the sky as one big inside-out sphere that follows the camera. It costs one draw call, is
 * unlit and ignores fog, and it owns its geometry and material, so it must be disposed.
 */
export class SkyRig {
  readonly group = new Group()

  private readonly geometry = new SphereGeometry(DOME_RADIUS, 24, 14)
  private readonly material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new Color() },
      uHorizon: { value: new Color() },
      uBelow: { value: new Color() },
      uSun: { value: new Vector3(1, 1, 0.5) },
      uSunColor: { value: new Color() },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  })
  private readonly dome = new Mesh(this.geometry, this.material)

  constructor() {
    this.dome.frustumCulled = false
    this.dome.renderOrder = -10
    this.group.add(this.dome)
  }

  /**
   * Recolors the sky for the current mood.
   * @param mood - Colors for this moment of the match.
   */
  update(mood: Mood): void {
    const u = this.material.uniforms
    ;(u.uTop?.value as Color).set(mood.skyTop)
    ;(u.uHorizon?.value as Color).set(mood.skyHorizon)
    ;(u.uBelow?.value as Color).set(mood.skyBelow)
    ;(u.uSunColor?.value as Color).set(mood.key)
    ;(u.uSun?.value as Vector3).set(...mood.keyPosition)
  }

  /**
   * Keeps the dome centered on the camera, so the sky never seems to come closer.
   * @param camera - World position of the camera.
   */
  follow(camera: Vector3): void {
    this.dome.position.copy(camera)
  }

  /** Frees the dome's geometry and material. */
  dispose(): void {
    this.geometry.dispose()
    this.material.dispose()
  }
}
