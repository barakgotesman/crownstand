import {
  BufferGeometry,
  CircleGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  RingGeometry,
  ShaderMaterial,
  Vector3,
} from 'three'
import { CLASS_STATS } from '../config/classes'
import { MATCH } from '../config/match'
import type { GameState, Vec2, Warband } from '../engine/types'
import { FIGHT_RING_COLOR, PLAYER_RING_COLOR, UI_COLORS, WARBAND_COLORS } from '@/styles/tokens'

/** A circle on the ground. */
export interface Circle {
  x: number
  z: number
  r: number
}

/** The smallest the circle gets, so a lone unit still has a clear mark under it. */
const MIN_RADIUS = 2.4
/** Room left between the outermost unit and the edge of the circle. */
const PADDING = 1.6
/** How quickly the circle follows its warband; higher is snappier. */
const FOLLOW_RATE = 8
/** Height above the ground: over map patches and paths, under the figures' bases. */
const HEIGHT = 0.08
/** Most circles at once: ten warbands and the player's extra ring. */
const CAPACITY = 12

/** How quickly the sprint arc glides to the meter's value; the engine only updates it 30 times a second. */
const METER_RATE = 14
/** Meter at or above this counts as full, which makes the arc breathe. */
const FULL = 0.999
const NORMAL_COLOR = PLAYER_RING_COLOR
/** The arc while the sprint is running: gold, so spending it is visible. */
const MARCHING_COLOR = UI_COLORS.gold
/** The arc while too low to start a sprint: fire-red. */
const LOW_COLOR = UI_COLORS.fire

/** How quickly the fight ring fades in and out; fast enough to answer a stop, slow enough not to flicker. */
const FIGHT_RATE = 9
/** Most reach the fight ring shows beyond the warband's circle: a longbow outranges the screen, so the ring is capped. */
const FIGHT_REACH_CAP = 4.5
/** Teeth around the fight ring's edge. */
const FIGHT_TEETH = 14
/** Inner radius of the fight ring's band and how far the teeth reach, as fractions of its radius. */
const FIGHT_BAND = 0.88
const FIGHT_TIP = 1.14
/** Opacity of the fight ring at full strength and how fast it turns, in radians per second. */
const FIGHT_OPACITY = 0.8
const FIGHT_SPIN = 0.35

const matrix = new Matrix4()
const position = new Vector3()
const scale = new Vector3()
const turn = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2)
const tint = new Color()
const spin = new Quaternion()
const axisZ = new Vector3(0, 0, 1)

/**
 * Finds the circle that holds a warband: centered on its units, just big enough for the one
 * that stands furthest out.
 * @param points - Where the warband's units stand.
 * @param padding - Extra radius beyond the outermost unit.
 * @param minRadius - Smallest radius, so one unit still gets a clear circle.
 * @returns The center and radius.
 */
export function fitCircle(points: readonly Vec2[], padding: number = PADDING, minRadius: number = MIN_RADIUS): Circle {
  if (points.length === 0) return { x: 0, z: 0, r: minRadius }
  const x = points.reduce((sum, p) => sum + p.x, 0) / points.length
  const z = points.reduce((sum, p) => sum + p.z, 0) / points.length
  const far = points.reduce((best, p) => Math.max(best, Math.hypot(p.x - x, p.z - z)), 0)
  return { x, z, r: Math.max(minRadius, far + padding) }
}

/**
 * Moves a circle toward a target, independent of frame rate. The first time a warband is seen
 * it appears exactly where it should instead of sliding in.
 * @param from - Current circle, or undefined the first time.
 * @param to - Where it should be.
 * @param delta - Frame time in seconds.
 */
export function followCircle(from: Circle | undefined, to: Circle, delta: number): Circle {
  if (!from) return { ...to }
  const k = 1 - Math.exp(-delta * FOLLOW_RATE)
  return { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k, r: from.r + (to.r - from.r) * k }
}

/**
 * Moves the sprint arc toward the meter's value, independent of frame rate, so it glides like a
 * loader instead of stepping with the simulation.
 * @param from - Fraction currently shown, 0 to 1.
 * @param to - The meter's real value, 0 to 1.
 * @param delta - Frame time in seconds.
 */
export function followMeter(from: number, to: number, delta: number): number {
  const k = 1 - Math.exp(-delta * METER_RATE)
  return Math.min(1, Math.max(0, from + (to - from) * k))
}

/**
 * Moves the fight ring's strength toward full while the warband stands and fights, and toward
 * nothing while it walks, independent of frame rate.
 * @param from - Strength shown now, 0 to 1.
 * @param fighting - True while the warband stands still.
 * @param delta - Frame time in seconds.
 */
export function followFight(from: number, fighting: boolean, delta: number): number {
  const k = 1 - Math.exp(-delta * FIGHT_RATE)
  return Math.min(1, Math.max(0, from + ((fighting ? 1 : 0) - from) * k))
}

/**
 * Radius of the fight ring: the warband's circle plus the longest reach among its units, capped
 * so a long bow does not draw a ring wider than the screen.
 * @param circleRadius - Radius of the warband's circle.
 * @param ranges - Attack range of each unit.
 */
export function fightRadius(circleRadius: number, ranges: readonly number[]): number {
  return circleRadius + Math.min(FIGHT_REACH_CAP, Math.max(0, ...ranges))
}

/**
 * Builds the flat ring with a flame-tooth edge: a band whose outer edge alternates between valleys and
 * pointed tips. It lies in the x-y plane with radius 1 at the valleys.
 * @param teeth - Number of points around the edge.
 */
export function fightRingGeometry(teeth: number = FIGHT_TEETH): BufferGeometry {
  const points = teeth * 2
  const positions: number[] = []
  const indices: number[] = []
  for (let i = 0; i < points; i++) {
    const angle = (i / points) * Math.PI * 2
    const outer = i % 2 === 0 ? 1 : FIGHT_TIP
    positions.push(Math.cos(angle) * FIGHT_BAND, Math.sin(angle) * FIGHT_BAND, 0, Math.cos(angle) * outer, Math.sin(angle) * outer, 0)
    const next = (i + 1) % points
    indices.push(i * 2, i * 2 + 1, next * 2 + 1, i * 2, next * 2 + 1, next * 2)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  return geometry
}

/**
 * Chooses the color of the sprint arc: gold while a sprint is running, fire-red while the meter
 * is too low to start one, and bright white otherwise (filling back up, or full).
 * @param fraction - Meter value, 0 to 1.
 * @param marching - Whether the warband is sprinting now.
 * @returns A CSS color from the design tokens.
 */
export function meterColor(fraction: number, marching: boolean): string {
  if (marching) return MARCHING_COLOR
  return fraction < MATCH.marchResume ? LOW_COLOR : NORMAL_COLOR
}

/**
 * Whether the arc should gently breathe: only when the meter is full, to say "ready", and never
 * when the player wants less motion.
 * @param fraction - Meter value, 0 to 1.
 * @param reducedMotion - True when motion should be kept to a minimum.
 */
export function meterBreathes(fraction: number, reducedMotion: boolean): boolean {
  return fraction >= FULL && !reducedMotion
}

const VERTEX = `
varying vec2 vLocal;
void main() {
  vLocal = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

/** Keeps the part of a ring that lies within `uFill` of a full turn, starting at the top and running clockwise. */
const FRAGMENT = `
uniform float uFill;
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vLocal;
void main() {
  float turn = atan(vLocal.x, vLocal.y);
  if (turn < 0.0) turn += 6.2831853;
  if (turn / 6.2831853 > uFill) discard;
  gl_FragColor = vec4(uColor, uOpacity);
  #include <colorspace_fragment>
}
`

/**
 * Draws one circle on the floor under each warband, in the team's color: a soft tinted disc with a
 * clear edge. The player's warband also gets an outer ring that doubles as the sprint meter: a dim
 * track with a bright arc filling clockwise from the top as the March meter recharges.
 * warband, not per figure, so it is easy to see which units belong together.
 * It owns its geometry and must be disposed.
 */
export class WarbandRings {
  readonly group = new Group()

  private readonly geometries: BufferGeometry[] = []
  private readonly materials: MeshBasicMaterial[] = []
  private readonly discs = this.mesh(new CircleGeometry(1, 40), 0.2)
  private readonly edges = this.mesh(new RingGeometry(0.93, 1, 48), 0.95)
  private readonly halo = this.mesh(new RingGeometry(1.04, 1.16, 48), 0.14)
  /** The reticle drawn around the enemy warband the player has chosen to fight first. */
  private readonly reticle = this.mesh(new RingGeometry(1.1, 1.3, 48), 0.9)
  /** Uniform values, kept here so each frame sets them directly. */
  private readonly arcFill = { value: 1 }
  private readonly arcColor = { value: new Color(NORMAL_COLOR) }
  private readonly arcMaterial = new ShaderMaterial({
    uniforms: { uFill: this.arcFill, uColor: this.arcColor, uOpacity: { value: 0.95 } },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
  })
  private readonly arc = new Mesh(new RingGeometry(1.04, 1.16, 64), this.arcMaterial)
  private readonly reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  /** The arc fraction on screen right now, gliding toward the meter. */
  private shown = 1
  private readonly circles = new Map<number, Circle>()
  /** The spiky ember ring under the player's warband while it stands and fights. */
  private readonly fight = new Mesh(
    fightRingGeometry(),
    new MeshBasicMaterial({ color: FIGHT_RING_COLOR, transparent: true, opacity: 0, depthWrite: false }),
  )
  /** Strength of the fight ring on screen right now, 0 to 1. */
  private fightShown = 0

  constructor() {
    this.arc.frustumCulled = false
    this.arc.renderOrder = 2
    this.arc.visible = false
    this.group.add(this.arc)
    this.fight.frustumCulled = false
    this.fight.renderOrder = 1
    this.fight.visible = false
    this.group.add(this.fight)
  }

  /** Takes ownership of a geometry and draws it as an instanced, see-through, unlit mesh. */
  private mesh(geometry: BufferGeometry, opacity: number): InstancedMesh {
    const material = new MeshBasicMaterial({ transparent: true, opacity, depthWrite: false })
    this.geometries.push(geometry)
    this.materials.push(material)
    const mesh = new InstancedMesh(geometry, material, CAPACITY)
    mesh.frustumCulled = false
    mesh.count = 0
    mesh.renderOrder = 1
    this.group.add(mesh)
    return mesh
  }

  /**
   * Places a circle under every warband still standing.
   * @param state - Match state.
   * @param delta - Frame time in seconds.
   * @param time - Seconds since the match began, for the player's breathing ring.
   */
  draw(state: GameState, delta: number, time: number): void {
    let count = 0
    let halos = 0
    this.arc.visible = false
    this.fight.visible = false
    for (const warband of state.warbands) {
      if (warband.routed || warband.units.length === 0) {
        this.circles.delete(warband.id)
        if (warband.isPlayer) this.fightShown = 0
        continue
      }
      const target = fitCircle(warband.units.map((u) => u.pos))
      const circle = followCircle(this.circles.get(warband.id), target, delta)
      this.circles.set(warband.id, circle)

      const color = tint.set(WARBAND_COLORS[warband.id % WARBAND_COLORS.length] ?? '#ffffff')
      this.place(this.discs, count, circle, 1)
      this.place(this.edges, count, circle, 1)
      this.discs.setColorAt(count, color)
      this.edges.setColorAt(count, color)
      count++

      if (warband.isPlayer) {
        this.place(this.halo, halos, circle, 1)
        this.halo.setColorAt(halos++, tint.set(PLAYER_RING_COLOR))
        this.drawMeter(circle, warband.march, warband.marching, delta, time)
        this.drawFight(circle, warband, delta, time)
      }
    }
    this.commit(this.discs, count)
    this.commit(this.edges, count)
    this.commit(this.halo, halos)
    this.drawReticle(state, time)
  }

  /** Rings the enemy warband the player focused on, in Tide fire, pulsing a little faster than the player's own ring. */
  private drawReticle(state: GameState, time: number): void {
    const focus = state.warbands.find((w) => w.isPlayer)?.focus ?? null
    const circle = focus === null ? undefined : this.circles.get(focus)
    if (!circle) {
      this.commit(this.reticle, 0)
      return
    }
    this.place(this.reticle, 0, circle, 1 + (this.reducedMotion ? 0 : Math.sin(time * 7) * 0.05))
    this.reticle.setColorAt(0, tint.set(UI_COLORS.fire))
    this.commit(this.reticle, 1)
  }

  /** Lays the fight ring around the player's warband: strong while it stands, faded out while it walks. */
  private drawFight(circle: Circle, warband: Warband, delta: number, time: number): void {
    this.fightShown = followFight(this.fightShown, !warband.moving, delta)
    if (this.fightShown < 0.01) return
    const r = fightRadius(
      circle.r,
      warband.units.map((u) => CLASS_STATS[u.classId].range),
    )
    this.fight.position.set(circle.x, HEIGHT - 0.01, circle.z)
    this.fight.quaternion.copy(turn).multiply(spin.setFromAxisAngle(axisZ, this.reducedMotion ? 0 : time * FIGHT_SPIN))
    this.fight.scale.set(r, r, 1)
    this.fight.material.opacity = this.fightShown * FIGHT_OPACITY
    this.fight.visible = true
  }

  /** Sets the sprint arc over the player's circle: its length is the March meter. */
  private drawMeter(circle: Circle, meter: number, marching: boolean, delta: number, time: number): void {
    this.shown = followMeter(this.shown, meter, delta)
    const breathe = meterBreathes(this.shown, this.reducedMotion) ? 1 + Math.sin(time * 3) * 0.03 : 1
    const r = circle.r * breathe
    this.arc.position.set(circle.x, HEIGHT + 0.01, circle.z)
    this.arc.quaternion.copy(turn)
    this.arc.scale.set(r, r, 1)
    this.arcFill.value = this.shown
    this.arcColor.value.set(meterColor(meter, marching))
    this.arc.visible = true
  }

  /** Writes a circle's transform: lying flat, at its spot, as wide as its radius. */
  private place(mesh: InstancedMesh, index: number, circle: Circle, breathe: number): void {
    const r = circle.r * breathe
    matrix.compose(position.set(circle.x, HEIGHT, circle.z), turn, scale.set(r, r, 1))
    mesh.setMatrixAt(index, matrix)
  }

  private commit(mesh: InstancedMesh, count: number): void {
    mesh.count = count
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }

  /** Frees every geometry and material the rings created. */
  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose()
    for (const material of this.materials) material.dispose()
    this.arc.geometry.dispose()
    this.arcMaterial.dispose()
    this.fight.geometry.dispose()
    this.fight.material.dispose()
    for (const child of this.group.children) if (child instanceof InstancedMesh) child.dispose()
  }
}
