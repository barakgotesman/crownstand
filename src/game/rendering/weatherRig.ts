import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from 'three'
import type { BiomeId } from '../config/biomes'
import type { Vec2 } from '../engine/types'
import { WEATHER_LOOK } from '@/styles/tokens'
import { hash } from './tideRig'

/** How the weather is drawn: full, or lighter for slower phones. */
export type WeatherQuality = 'high' | 'low'

/** Options the interface passes in; the rig reads no settings itself. */
export interface WeatherOptions {
  quality: WeatherQuality
  reducedMotion: boolean
}

/** One kind of drifting particle. */
export interface WeatherLayer {
  /** Which color list of the biome the particles take their colors from. */
  palette: 'motes' | 'large'
  count: number
  /** Smallest and largest size. */
  size: readonly [number, number]
  /** How fast it sinks in units a second; negative floats up. */
  fall: number
  /** Wind in units a second along x and z. */
  wind: readonly [number, number]
  /** How far it wanders sideways as it drifts. */
  sway: number
  /** Turn in radians a second (flat shapes tumble). */
  spin: number
  /** Whether it fades in and out, like a firefly or a spark. */
  blink: boolean
  /** Lowest and highest height above the ground. */
  height: readonly [number, number]
  /** Glows (adds light) instead of covering what is behind it. */
  additive: boolean
  opacity: number
  /** Shape squash: 1 is round, less than 1 is a leaf-like ellipse. */
  squash: number
}

/** Half the width of the box of weather that follows the camera focus, in world units. */
export const WEATHER_HALF = 26
/** Share of the particles kept on low quality, and when motion is reduced. */
const LOW_SHARE = 0.4
const REDUCED_SHARE = 0.35
/** How much the drift slows when motion is reduced. */
const REDUCED_SPEED = 0.12

/** The two layers of ambient particles each biome has. */
export const WEATHER: Record<BiomeId, readonly [WeatherLayer, WeatherLayer]> = {
  // Pollen and sparkles over the farmland, and leaves tumbling in the wind.
  kingsmead: [
    { palette: 'motes', count: 90, size: [0.1, 0.2], fall: 0.12, wind: [0.8, 0.3], sway: 0.7, spin: 0, blink: true, height: [0.4, 7], additive: true, opacity: 0.9, squash: 1 },
    { palette: 'large', count: 26, size: [0.35, 0.6], fall: 0.9, wind: [1.7, 0.6], sway: 1.3, spin: 2.2, blink: false, height: [0.5, 9], additive: false, opacity: 1, squash: 0.55 },
  ],
  // Fireflies over the water and wisps of mist.
  drownedAbbey: [
    { palette: 'motes', count: 46, size: [0.14, 0.26], fall: -0.02, wind: [0.15, 0.1], sway: 1.1, spin: 0, blink: true, height: [0.5, 4], additive: true, opacity: 0.95, squash: 1 },
    { palette: 'large', count: 18, size: [3.2, 5.4], fall: 0, wind: [0.5, 0.2], sway: 0.8, spin: 0, blink: false, height: [0.3, 2.6], additive: false, opacity: 0.14, squash: 0.45 },
  ],
  // Snow, small flakes and a few big soft ones.
  wyrmpass: [
    { palette: 'motes', count: 150, size: [0.13, 0.26], fall: 1.1, wind: [1.5, 0.5], sway: 0.5, spin: 0, blink: false, height: [0.2, 11], additive: false, opacity: 1, squash: 1 },
    { palette: 'large', count: 22, size: [0.45, 0.8], fall: 0.7, wind: [1.2, 0.4], sway: 0.9, spin: 0, blink: false, height: [0.3, 10], additive: false, opacity: 0.85, squash: 1 },
  ],
  // Embers rising off the ruin and ash falling slowly.
  ashenKeep: [
    { palette: 'motes', count: 80, size: [0.1, 0.2], fall: -0.9, wind: [0.6, 0.2], sway: 0.6, spin: 0, blink: true, height: [0.2, 9], additive: true, opacity: 0.95, squash: 1 },
    { palette: 'large', count: 64, size: [0.18, 0.34], fall: 0.6, wind: [0.9, 0.3], sway: 0.9, spin: 1.6, blink: false, height: [0.4, 10], additive: false, opacity: 0.9, squash: 0.6 },
  ],
}

/** Where one particle is at one moment and how big it looks. */
export interface ParticleState {
  x: number
  y: number
  z: number
  size: number
  /** Turn about the view axis, in radians. */
  angle: number
}

/** Maps a value into [-half, half) by wrapping it around; used to tile the weather box around the focus. */
export function wrapAround(value: number, half: number): number {
  const span = half * 2
  return ((((value + half) % span) + span) % span) - half
}

/**
 * Works out where a particle is. Everything comes from the particle's index and the time, so the
 * weather needs no stored state, and tiles forever around the focus so it never runs out or pops.
 * @param layer - The kind of particle.
 * @param index - Which particle of the layer.
 * @param time - Seconds, already slowed when motion is reduced.
 * @param focus - The ground point the weather follows (where the camera looks).
 * @param half - Half the width of the weather box.
 */
export function particleState(layer: WeatherLayer, index: number, time: number, focus: Vec2, half: number = WEATHER_HALF): ParticleState {
  const phase = hash(index, 3) * Math.PI * 2
  const speedJitter = 0.75 + hash(index, 4) * 0.5
  const span = half * 2
  const swayX = Math.sin(time * 0.7 * speedJitter + phase) * layer.sway
  const swayZ = Math.cos(time * 0.55 * speedJitter + phase * 1.3) * layer.sway
  const worldX = hash(index, 1) * span + layer.wind[0] * speedJitter * time + swayX
  const worldZ = hash(index, 2) * span + layer.wind[1] * speedJitter * time + swayZ
  const dx = wrapAround(worldX - focus.x, half)
  const dz = wrapAround(worldZ - focus.z, half)

  const [low, high] = layer.height
  const depth = high - low
  const y = low + ((((hash(index, 5) * depth - layer.fall * speedJitter * time) % depth) + depth) % depth)

  // Fade toward the edge of the box and, for blinkers, in and out, by shrinking: no transparency needed.
  const edge = Math.max(Math.abs(dx), Math.abs(dz)) / half
  const fade = 1 - Math.min(1, Math.max(0, (edge - 0.7) / 0.3))
  const blink = layer.blink ? 0.5 + 0.5 * Math.sin(time * (1.4 + hash(index, 6) * 2.2) + phase) : 1
  const size = (layer.size[0] + (layer.size[1] - layer.size[0]) * hash(index, 7)) * fade * blink

  return { x: focus.x + dx, y, z: focus.z + dz, size, angle: phase + layer.spin * time }
}

/** How many particles a layer draws at a quality, with the motion setting. */
export function layerCount(layer: WeatherLayer, options: WeatherOptions): number {
  const share = options.reducedMotion ? REDUCED_SHARE : options.quality === 'low' ? LOW_SHARE : 1
  return Math.max(1, Math.round(layer.count * share))
}

const matrix = new Matrix4()
const position = new Vector3()
const scale = new Vector3()
const facing = new Quaternion()
const roll = new Quaternion()
const forward = new Vector3(0, 0, 1)
const tint = new Color()

/**
 * Ambient particles that make each biome feel alive: pollen and tumbling leaves, fireflies and
 * mist, snow, or ash and embers. Two instanced meshes per biome, drawn facing the camera, tiled
 * around the camera focus so they never run out. It owns its geometry and must be disposed.
 */
export class WeatherRig {
  readonly group = new Group()

  private readonly geometry: BufferGeometry = new CircleGeometry(0.5, 14)
  private readonly materials: MeshBasicMaterial[] = []
  private readonly layers: { spec: WeatherLayer; mesh: InstancedMesh }[] = []
  private readonly speed: number

  /**
   * @param biome - The biome whose weather to show.
   * @param options - Quality and the motion setting, passed in by the interface.
   */
  constructor(biome: BiomeId, options: WeatherOptions) {
    this.speed = options.reducedMotion ? REDUCED_SPEED : 1
    for (const spec of WEATHER[biome]) {
      const count = layerCount(spec, options)
      const material = new MeshBasicMaterial({
        transparent: spec.opacity < 1 || spec.additive,
        opacity: spec.opacity,
        depthWrite: false,
        fog: !spec.additive,
        ...(spec.additive ? { blending: AdditiveBlending } : {}),
      })
      this.materials.push(material)
      const mesh = new InstancedMesh(this.geometry, material, count)
      mesh.frustumCulled = false
      mesh.renderOrder = spec.additive ? 6 : 4
      const colors = WEATHER_LOOK[biome][spec.palette]
      for (let i = 0; i < count; i++) mesh.setColorAt(i, tint.set(colors[Math.floor(hash(i, 8) * colors.length) % colors.length] ?? '#ffffff'))
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      this.group.add(mesh)
      this.layers.push({ spec, mesh })
    }
  }

  /**
   * Moves every particle to where it is now.
   * @param focus - The ground point the weather follows, normally where the camera looks.
   * @param time - Seconds since the match began.
   * @param view - The camera's orientation, so the particles turn to face it.
   */
  draw(focus: Vec2, time: number, view: Quaternion): void {
    const t = time * this.speed
    for (const { spec, mesh } of this.layers) {
      for (let i = 0; i < mesh.count; i++) {
        const p = particleState(spec, i, t, focus)
        roll.setFromAxisAngle(forward, p.angle)
        facing.copy(view).multiply(roll)
        matrix.compose(position.set(p.x, p.y, p.z), facing, scale.set(p.size, p.size * spec.squash, p.size))
        mesh.setMatrixAt(i, matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    }
  }

  /** Frees the geometry and materials. */
  dispose(): void {
    this.geometry.dispose()
    for (const material of this.materials) material.dispose()
    for (const { mesh } of this.layers) mesh.dispose()
  }
}
