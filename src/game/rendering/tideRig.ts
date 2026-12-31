import {
  AdditiveBlending,
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
  type BufferGeometry,
  type Texture,
} from 'three'
import type { GameState } from '../engine/types'
import { TIDE_LOOK } from '@/styles/tokens'
import { billboardFacing } from './billboard'
import { glowTexture } from './glowTexture'
import { cone, merge } from './models/kit'

/** Distance between flame tongues along the edge of the circle, in world units. */
const SPACING = 1.15
const MIN_FLAMES = 24
const MAX_FLAMES = 240
/** Embers rising off the wall: one for roughly this much edge length. */
const EMBER_SPACING = 0.9
const MAX_EMBERS = 200
/** The circle shrinks at about this many units a second in a normal match; sudden death is far faster. */
const SURGE_RATE = 0.6
/** Most animated fire sheets standing on the wall; they fill the gaps between the flame tongues. */
const MAX_SHEETS = 170
/** Most smoke plumes drifting up off the wall. */
const MAX_SMOKE = 70
/** The wasteland plane is this wide, enough to reach past the arena from any circle center. */
const WASTE_SIZE = 260
/** Height of the scorched plane: above the ground and patches, under the warband circles. */
const WASTE_HEIGHT = 0.045

const matrix = new Matrix4()
const position = new Vector3()
const scale = new Vector3()
const tilt = new Quaternion()
const axis = new Vector3()
const tint = new Color()
const hot = new Color(TIDE_LOOK.emberHot)
const cool = new Color(TIDE_LOOK.emberCool)

/**
 * A stable pseudo-random number in [0, 1) for an index and a salt, so every flame and ember keeps
 * its own look and timing from frame to frame without any stored state.
 * @param index - Which flame or ember.
 * @param salt - Which of its properties.
 */
export function hash(index: number, salt: number): number {
  const x = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453
  return x - Math.floor(x)
}

/**
 * How many flame tongues stand around a circle of this radius: enough to read as a wall at any
 * size, never so many that a big circle costs too much.
 * @param radius - Radius of the safe circle.
 */
export function flameCount(radius: number): number {
  return Math.min(MAX_FLAMES, Math.max(MIN_FLAMES, Math.ceil((2 * Math.PI * Math.max(radius, 0)) / SPACING)))
}

/**
 * How strongly the wall surges, from the speed the circle is closing in.
 * @param shrinkPerSecond - How fast the radius is dropping, in units a second (negative when it grows).
 * @returns 0 while the circle holds still, about 1 at a normal pace, up to 1.5 when it collapses.
 */
export function surgeAmount(shrinkPerSecond: number): number {
  return Math.min(1.5, Math.max(0, shrinkPerSecond / SURGE_RATE))
}

/**
 * The flicker of one flame at one moment: a quick wobble made of two out-of-step waves.
 * @param time - Seconds, already slowed when motion is reduced.
 * @param phase - This flame's own offset.
 * @returns A multiplier around 1 for its height.
 */
export function flicker(time: number, phase: number): number {
  return 0.82 + 0.24 * Math.sin(time * 6.5 + phase) + 0.12 * Math.sin(time * 11.3 + phase * 1.7)
}

/** Height of a flame before it is scaled; the colors run along it. */
const FLAME_HEIGHT = 3

/**
 * A flame made of nested tongues, colored along its height: dark red at the root, orange in the
 * middle and pale gold at the tip. The steep match camera mostly sees the tips, so the gold is what
 * makes the wall glow rather than look like red shards.
 */
function flameGeometry(width: number): BufferGeometry {
  const geometry = merge([
    cone(0.55 * width, FLAME_HEIGHT, 6, '#ffffff', { at: [0, FLAME_HEIGHT / 2, 0] }),
    cone(0.4 * width, 2.3, 5, '#ffffff', { at: [0.05, 1.15, 0.05] }),
    cone(0.22 * width, 1.55, 4, '#ffffff', { at: [0, 0.78, 0] }),
  ])
  const positions = geometry.getAttribute('position')
  const colors = geometry.getAttribute('color')
  const root = new Color(TIDE_LOOK.flameOuter)
  const middle = new Color(TIDE_LOOK.flameMid)
  const core = new Color(TIDE_LOOK.flameCore)
  const tip = new Color(TIDE_LOOK.flameTip)
  const blend = new Color()
  for (let i = 0; i < positions.count; i++) {
    const t = Math.min(1, Math.max(0, positions.getY(i) / FLAME_HEIGHT))
    if (t < 0.4) blend.copy(root).lerp(middle, t / 0.4)
    else if (t < 0.8) blend.copy(middle).lerp(core, (t - 0.4) / 0.4)
    else blend.copy(core).lerp(tip, (t - 0.8) / 0.2)
    colors.setXYZ(i, blend.r, blend.g, blend.b)
  }
  return geometry
}

/** The values the scorched-ground shader reads; the rig updates them every frame. */
interface GroundUniforms {
  [name: string]: { value: unknown }
  uCenter: { value: [number, number] }
  uRadius: { value: number }
  uTime: { value: number }
  uSurge: { value: number }
}

/** Scorched ground drawn in one shader: ash outside the circle, a charred band inside its edge, glowing cracks. */
function wastelandMaterial(live: GroundUniforms): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      ...live,
      uAsh: { value: new Color(TIDE_LOOK.ash) },
      uAshLight: { value: new Color(TIDE_LOOK.ashLight) },
      uCrack: { value: new Color(TIDE_LOOK.crack) },
      uGlow: { value: new Color(TIDE_LOOK.flameMid).multiplyScalar(0.8) },
    },
    vertexShader: `
      varying vec2 vXZ;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vXZ = world.xz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform vec2 uCenter;
      uniform float uRadius;
      uniform float uTime;
      uniform float uSurge;
      uniform vec3 uAsh;
      uniform vec3 uAshLight;
      uniform vec3 uCrack;
      uniform vec3 uGlow;
      varying vec2 vXZ;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float d = distance(vXZ, uCenter);
        float outside = smoothstep(uRadius - 0.4, uRadius + 0.4, d);
        // The charred band just inside the edge, widening a little as the wall surges.
        float band = (1.0 - smoothstep(0.0, 5.0 + 3.0 * uSurge, uRadius - d)) * (1.0 - outside);
        float n = noise(vXZ * 0.45) * 0.6 + noise(vXZ * 1.3) * 0.4;
        vec3 base = mix(uAsh, uAshLight, n);
        // Cracks are the thin ridges where a noise field crosses its middle value; they pulse like embers.
        float ridge = abs(noise(vXZ * 0.9 + uTime * 0.04) - 0.5);
        float crack = 1.0 - smoothstep(0.0, 0.04, ridge);
        float pulse = 0.65 + 0.35 * sin(uTime * 2.2 + n * 6.0);
        vec3 glow = uCrack * crack * pulse * (outside * 0.95 + band * (0.6 + 0.6 * uSurge));
        // Hellglow: red light spilling from the wall far across the ground on both sides, strongest at the edge.
        float rim = exp(-abs(d - uRadius) * 0.28);
        float inner = exp(-max(uRadius - d, 0.0) * 0.18);
        vec3 color = base + glow + uGlow * rim * (0.5 + 0.25 * uSurge) + uCrack * inner * 0.12 * (1.0 - outside);
        float alpha = max(outside * 0.95, max(band * 0.65, rim * 0.18));
        gl_FragColor = vec4(color, alpha);
      }`,
  })
}


/** The values the animated fire shader reads; the rig updates them every frame. */
interface FireUniforms {
  [name: string]: { value: unknown }
  uTime: { value: number }
  uIntensity: { value: number }
}

/**
 * Animated fire sheets: upright quads whose fragment shader draws a licking flame from scrolling
 * noise, narrowing to a tip and shading from deep red through orange and gold to a pale core. Every
 * sheet has its own seed, so no two burn alike. Additive, so overlapping sheets glow brighter.
 */
function fireMaterial(live: FireUniforms): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    fog: false,
    uniforms: {
      ...live,
      uDeep: { value: new Color(TIDE_LOOK.flameOuter) },
      uMid: { value: new Color(TIDE_LOOK.flameMid) },
      uCore: { value: new Color(TIDE_LOOK.flameCore) },
      uTip: { value: new Color(TIDE_LOOK.flameTip) },
    },
    vertexShader: `
      attribute float aSeed;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = aSeed;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uDeep;
      uniform vec3 uMid;
      uniform vec3 uCore;
      uniform vec3 uTip;
      varying vec2 vUv;
      varying float vSeed;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      // Three octaves: big licks, medium curls and fine flicker.
      float fbm(vec2 p) {
        return noise(p) * 0.55 + noise(p * 2.1) * 0.3 + noise(p * 4.3) * 0.15;
      }
      void main() {
        float h = vUv.y;
        float x = (vUv.x - 0.5) * 2.0;
        // Noise scrolls upward faster toward the tip, so the flame streams rather than slides.
        vec2 p = vec2(x * 1.4 + vSeed * 17.0, h * 2.4 - uTime * (1.3 + vSeed * 0.6));
        float n = fbm(p);
        // The body sways with the noise, more toward the tip, and narrows to a point.
        float sway = (n - 0.5) * 0.9 * h;
        float width = mix(0.95, 0.06, pow(h, 0.75));
        float body = 1.0 - smoothstep(width * 0.35, width, abs(x + sway));
        // Torn edges: noise eats into the flame, hardest near the tip.
        float heat = body * (1.0 - h * 0.55) + (n - 0.5) * 0.7 - h * 0.35;
        float flame = smoothstep(0.12, 0.5, heat);
        // Hot core: the brightest part is the middle of the body near the root.
        float t = clamp(heat * 1.25, 0.0, 1.0);
        vec3 color = mix(uDeep, uMid, smoothstep(0.1, 0.4, t));
        color = mix(color, uCore, smoothstep(0.4, 0.75, t));
        color = mix(color, uTip, smoothstep(0.75, 1.0, t));
        // A sheet fades out at its very root and top so it never shows a hard edge.
        float edge = smoothstep(0.0, 0.08, h) * (1.0 - smoothstep(0.85, 1.0, h));
        gl_FragColor = vec4(color * 1.25, flame * edge * uIntensity);
      }`,
  })
}

/**
 * The Cinder Tide as a thing you can see: a wall of flame tongues standing on the edge of the safe
 * circle, flickering and leaning in, animated fire sheets licking between them, surging when the circle closes faster; scorched, cracked ground
 * inside the edge and burnt wasteland outside it; and dark smoke and embers rising off the wall. Everything is
 * instanced or one shader, so it costs six draw calls. It owns its geometry and must be disposed.
 */
export class TideRig {
  readonly group = new Group()

  private readonly geometries: BufferGeometry[] = []
  private readonly materials: (MeshBasicMaterial | ShaderMaterial)[] = []
  private readonly broad = this.flames(flameGeometry(1.2))
  private readonly thin = this.flames(flameGeometry(0.7))
  private emberTexture: Texture | null = null
  private smokeTexture: Texture | null = null
  private readonly embers = this.emberMesh()
  private readonly waste: Mesh
  private readonly ground: GroundUniforms = { uCenter: { value: [0, 0] }, uRadius: { value: 40 }, uTime: { value: 0 }, uSurge: { value: 0 } }
  private readonly wasteMaterial = wastelandMaterial(this.ground)
  private readonly fireLive: FireUniforms = { uTime: { value: 0 }, uIntensity: { value: 1 } }
  private readonly sheets = this.sheetMesh()
  private readonly smoke = this.smokeMesh()
  private lastRadius: number | null = null
  private surge = 0

  /**
   * @param slow - How much the flicker is slowed, 1 for normal; lower it when the player wants less motion.
   */
  constructor(private readonly slow: number = 1) {
    const plane = new PlaneGeometry(WASTE_SIZE, WASTE_SIZE)
    plane.rotateX(-Math.PI / 2)
    this.geometries.push(plane)
    this.materials.push(this.wasteMaterial)
    this.waste = new Mesh(plane, this.wasteMaterial)
    this.waste.position.y = WASTE_HEIGHT
    this.waste.frustumCulled = false
    this.waste.renderOrder = -1
    this.group.add(this.waste)
    this.group.add(this.broad, this.thin, this.embers, this.sheets, this.smoke)
  }

  /** How hard the wall is surging right now, 0 while the circle holds still. */
  get surgeLevel(): number {
    return this.surge
  }

  private flames(geometry: BufferGeometry): InstancedMesh {
    const material = new MeshBasicMaterial({ vertexColors: true, fog: false })
    this.geometries.push(geometry)
    this.materials.push(material)
    const mesh = new InstancedMesh(geometry, material, MAX_FLAMES)
    mesh.frustumCulled = false
    mesh.count = 0
    return mesh
  }

  /** Upright fire sheets, anchored at their root, each with its own noise seed. */
  private sheetMesh(): InstancedMesh {
    const geometry = new PlaneGeometry(1, 1)
    geometry.translate(0, 0.5, 0)
    const material = fireMaterial(this.fireLive)
    this.geometries.push(geometry)
    this.materials.push(material)
    const mesh = new InstancedMesh(geometry, material, MAX_SHEETS)
    const seeds = new Float32Array(MAX_SHEETS)
    for (let i = 0; i < MAX_SHEETS; i++) seeds[i] = hash(i, 21)
    geometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 1))
    mesh.frustumCulled = false
    mesh.count = 0
    mesh.renderOrder = 1
    return mesh
  }

  /** Dark smoke sprites, drawn with normal blending so they dim the sky above the fire instead of glowing. */
  private smokeMesh(): InstancedMesh {
    const geometry = new PlaneGeometry(1, 1)
    const texture = glowTexture('soft')
    this.smokeTexture = texture
    const material = new MeshBasicMaterial({ map: texture, color: TIDE_LOOK.smoke, fog: false, transparent: true, opacity: 0.4, depthWrite: false })
    this.geometries.push(geometry)
    this.materials.push(material)
    const mesh = new InstancedMesh(geometry, material, MAX_SMOKE)
    mesh.frustumCulled = false
    mesh.count = 0
    mesh.renderOrder = 2
    return mesh
  }

  /** Embers are soft glowing sparks that always face the camera, so they read as fire, not as little gems. */
  private emberMesh(): InstancedMesh {
    const geometry = new PlaneGeometry(1, 1)
    const texture = glowTexture('soft')
    this.emberTexture = texture
    const material = new MeshBasicMaterial({ map: texture, fog: false, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending })
    this.geometries.push(geometry)
    this.materials.push(material)
    const mesh = new InstancedMesh(geometry, material, MAX_EMBERS)
    mesh.frustumCulled = false
    mesh.count = 0
    return mesh
  }

  /**
   * Puts the wall, the scorched ground and the embers where the Tide is now.
   * @param state - Match state.
   * @param time - Seconds since the match began.
   * @param delta - Frame time in seconds.
   */
  draw(state: GameState, time: number, delta: number): void {
    const { tide } = state
    const radius = Math.max(tide.radius, 0.5)
    if (this.lastRadius !== null && delta > 0) {
      const target = surgeAmount((this.lastRadius - radius) / delta)
      this.surge += (target - this.surge) * (1 - Math.exp(-delta * 4))
    }
    this.lastRadius = radius

    const t = time * this.slow
    this.drawGround(tide.center.x, tide.center.z, radius, t)
    this.drawFlames(tide.center.x, tide.center.z, radius, t, tide.active || tide.suddenDeath ? 1 : 0.6)
    this.drawEmbers(tide.center.x, tide.center.z, radius, t)
    this.drawSheets(tide.center.x, tide.center.z, radius, t, tide.active || tide.suddenDeath ? 1 : 0.6)
    this.drawSmoke(tide.center.x, tide.center.z, radius, t)
  }

  private drawGround(x: number, z: number, radius: number, time: number): void {
    this.ground.uCenter.value = [x, z]
    this.ground.uRadius.value = radius
    this.ground.uTime.value = time
    this.ground.uSurge.value = this.surge
  }

  private drawFlames(cx: number, cz: number, radius: number, time: number, intensity: number): void {
    const total = flameCount(radius)
    let broad = 0
    let thin = 0
    for (let k = 0; k < total; k++) {
      const jitter = (hash(k, 4) - 0.5) * 0.6
      const angle = ((k + jitter) / total) * Math.PI * 2
      // Every other flame stands a little further out, so the wall has depth instead of one line.
      const reach = radius + 0.3 + (k % 2) * 1.1 + hash(k, 5) * 0.5
      const phase = hash(k, 1) * Math.PI * 2
      const height = (1.9 + 1.7 * hash(k, 2)) * intensity * flicker(time, phase) * (1 + 0.45 * this.surge)
      const width = (0.85 + 0.5 * hash(k, 3)) * (0.9 + 0.15 * Math.sin(time * 8 + phase))

      // Lean toward the safe ground, swaying; a surge pushes the whole wall inward.
      const inward = { x: -Math.cos(angle), z: -Math.sin(angle) }
      axis.set(inward.z, 0, -inward.x)
      tilt.setFromAxisAngle(axis, 0.14 + 0.18 * Math.sin(time * 2 + phase) + 0.16 * this.surge)
      matrix.compose(position.set(cx + Math.cos(angle) * reach, 0, cz + Math.sin(angle) * reach), tilt, scale.set(width, height / FLAME_HEIGHT, width))

      if (k % 3 === 0) this.thin.setMatrixAt(thin++, matrix)
      else this.broad.setMatrixAt(broad++, matrix)
    }
    this.commit(this.broad, broad)
    this.commit(this.thin, thin)
  }

  /** Stands the animated fire sheets between the tongues, facing the camera and a little taller on a surge. */
  private drawSheets(cx: number, cz: number, radius: number, time: number, intensity: number): void {
    const total = Math.min(MAX_SHEETS, Math.max(16, Math.ceil(flameCount(radius) * 0.7)))
    for (let i = 0; i < total; i++) {
      const angle = ((i + (hash(i, 22) - 0.5) * 0.5) / total) * Math.PI * 2
      const reach = radius + 0.2 + hash(i, 23) * 1.4
      const height = (6 + 4 * hash(i, 24)) * intensity * (1 + 0.4 * this.surge)
      const width = 3 + 1.6 * hash(i, 25)
      matrix.compose(position.set(cx + Math.cos(angle) * reach, 0.1, cz + Math.sin(angle) * reach), billboardFacing(), scale.set(width, height, 1))
      this.sheets.setMatrixAt(i, matrix)
    }
    this.fireLive.uTime.value = time
    this.fireLive.uIntensity.value = 0.9 + 0.2 * this.surge
    this.commit(this.sheets, total)
  }

  /** Smoke plumes that swell as they climb off the wall, drift inward and shrink away before they pop. */
  private drawSmoke(cx: number, cz: number, radius: number, time: number): void {
    const total = Math.min(MAX_SMOKE, Math.max(10, Math.ceil(flameCount(radius) / 3)))
    for (let i = 0; i < total; i++) {
      const life = 5 + hash(i, 30) * 3
      const age = (time / life + hash(i, 31)) % 1
      const angle = hash(i, 32) * Math.PI * 2
      const reach = radius + 0.5 - age * 1.8
      // Swells then fades by shrinking: normal-blended sprites have no per-sprite fade.
      const size = (3 + 4 * hash(i, 33)) * Math.sin(age * Math.PI) * (0.6 + 0.8 * age)
      matrix.compose(
        position.set(cx + Math.cos(angle) * reach, 4 + age * 8, cz + Math.sin(angle) * reach),
        billboardFacing(),
        scale.set(size, size, 1),
      )
      this.smoke.setMatrixAt(i, matrix)
    }
    this.commit(this.smoke, total)
  }

  private drawEmbers(cx: number, cz: number, radius: number, time: number): void {
    const total = Math.min(MAX_EMBERS, Math.ceil((2 * Math.PI * radius) / EMBER_SPACING))
    for (let i = 0; i < total; i++) {
      const life = 2.2 + hash(i, 6) * 1.6
      const age = (time / life + hash(i, 7)) % 1
      const angle = hash(i, 8) * Math.PI * 2
      const reach = radius + (hash(i, 9) - 0.3) * 2.6
      const sway = Math.sin(time * 1.3 + hash(i, 10) * 6) * 0.5 * age
      const size = 0.17 * Math.pow(1 - age, 0.7) * (0.7 + hash(i, 11))
      // A soft spark is bigger than the little gem it replaces, and it cools and dims as it rises.
      const glow = size * 5
      matrix.compose(
        position.set(cx + Math.cos(angle) * reach + sway, 0.6 + age * (5 + 3 * hash(i, 12)), cz + Math.sin(angle) * reach - sway),
        billboardFacing(),
        scale.set(glow, glow, 1),
      )
      this.embers.setMatrixAt(i, matrix)
      this.embers.setColorAt(i, tint.copy(cool).lerp(hot, age).multiplyScalar(1.5 * Math.pow(1 - age, 0.8)))
    }
    this.commit(this.embers, total)
  }

  private commit(mesh: InstancedMesh, count: number): void {
    mesh.count = count
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }

  /** Frees every geometry and material the Tide created. */
  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose()
    for (const material of this.materials) material.dispose()
    this.broad.dispose()
    this.thin.dispose()
    this.embers.dispose()
    this.sheets.dispose()
    this.smoke.dispose()
    this.smokeTexture?.dispose()
    this.emberTexture?.dispose()
  }
}
