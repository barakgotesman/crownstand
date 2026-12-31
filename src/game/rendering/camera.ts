/** Tunable camera values. Distances are in arena units; rates are per second. */
export const CAMERA = {
  fov: 40,
  near: 0.5,
  far: 160,
  /** Angle of the view above the ground, in radians (about 63 degrees: a table seen steeply from above). */
  tilt: 1.1,
  /** Distance from the followed point to the camera for a lone unit on a wide screen. */
  baseDistance: 15,
  /** Extra distance per unit beyond the first, so a growing warband stays in frame. */
  perUnit: 0.5,
  maxDistance: 25,
  /** Extra distance, as a fraction, while a fight is on, and per unit of warband spread. */
  fightWiden: 0.1,
  spreadWiden: 0.04,
  maxSpreadWiden: 0.2,
  /** Screens narrower than this width-to-height ratio get pulled back so the sides still show. */
  narrowAspect: 1.7,
  /** Seconds of walking the camera looks ahead by, and the most it ever looks ahead. */
  lookAheadSeconds: 0.45,
  lookAheadMax: 3.2,
  followRate: 7,
  lookRate: 2.5,
  zoomRate: 2,
} as const

/** A point or direction on the ground (x to the right, z toward the viewer). */
export interface Ground {
  x: number
  z: number
}

/** What the camera needs to know each frame. */
export interface CameraInput {
  /** The followed warband's leader point. */
  leader: Ground
  /** How fast it is moving, in arena units per second. */
  velocity: Ground
  units: number
  /** Distance from the leader to its farthest unit. */
  spread: number
  fighting: boolean
  /** Width over height of the screen. */
  aspect: number
  /** True when the player asked for less motion: no looking ahead, no widening in fights. */
  reducedMotion: boolean
}

/** Where the camera is aimed and how far back it sits. Mutated by `stepCamera`. */
export interface CameraState {
  x: number
  z: number
  distance: number
  /** Smoothed look-ahead, added to the leader point. */
  ahead: Ground
}

/** Where to put the three.js camera. */
export interface CameraPose {
  position: { x: number; y: number; z: number }
  target: { x: number; y: number; z: number }
}

/**
 * Turns a rate into the share of the remaining distance to cover this frame. Based on the
 * frame time, so the camera moves the same at 30 and at 120 frames per second.
 * @param rate - Larger is snappier.
 * @param dt - Frame time in seconds.
 * @returns A number from 0 to 1 to blend by.
 */
export function damp(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * Math.max(0, dt))
}

/**
 * How far back the camera sits. It grows a little with the warband, widens briefly in a fight
 * or when the units spread out, and pulls back on narrow screens so the sides stay visible.
 * @param input - The frame's camera input.
 * @returns Distance in arena units, never beyond the maximum.
 */
export function frameDistance(input: CameraInput): number {
  const growth = CAMERA.baseDistance + CAMERA.perUnit * Math.max(0, input.units - 1)
  const spread = Math.min(CAMERA.maxSpreadWiden, CAMERA.spreadWiden * input.spread)
  const widen = input.reducedMotion ? 0 : (input.fighting ? CAMERA.fightWiden : 0) + spread
  const narrow = Math.max(1, CAMERA.narrowAspect / Math.max(input.aspect, 0.1))
  return Math.min(CAMERA.maxDistance, growth * (1 + widen) * narrow)
}

/**
 * How far ahead of the leader to look: along the walking direction, growing with speed.
 * @param velocity - Speed of the leader in arena units per second.
 * @returns An offset on the ground, no longer than the maximum look-ahead.
 */
export function lookAhead(velocity: Ground): Ground {
  const x = velocity.x * CAMERA.lookAheadSeconds
  const z = velocity.z * CAMERA.lookAheadSeconds
  const length = Math.hypot(x, z)
  if (length <= CAMERA.lookAheadMax) return { x, z }
  const k = CAMERA.lookAheadMax / length
  return { x: x * k, z: z * k }
}

/**
 * Starts the camera exactly on the warband, so the first frame has no swoop.
 * @param input - The first frame's camera input.
 * @returns A camera state at rest.
 */
export function initCamera(input: CameraInput): CameraState {
  return { x: input.leader.x, z: input.leader.z, distance: frameDistance(input), ahead: { x: 0, z: 0 } }
}

/**
 * Moves the camera toward where it should be. The aim point follows the leader plus a smoothed
 * look-ahead, and the distance eases to the framing, each with its own rate.
 * @param state - Camera state to update (mutated).
 * @param input - The frame's camera input.
 * @param dt - Frame time in seconds.
 */
export function stepCamera(state: CameraState, input: CameraInput, dt: number): void {
  const wanted = input.reducedMotion ? { x: 0, z: 0 } : lookAhead(input.velocity)
  const look = damp(CAMERA.lookRate, dt)
  state.ahead.x += (wanted.x - state.ahead.x) * look
  state.ahead.z += (wanted.z - state.ahead.z) * look

  const follow = damp(CAMERA.followRate, dt)
  state.x += (input.leader.x + state.ahead.x - state.x) * follow
  state.z += (input.leader.z + state.ahead.z - state.z) * follow

  state.distance += (frameDistance(input) - state.distance) * damp(CAMERA.zoomRate, dt)
}

/**
 * Converts the camera state into a position and an aim point: the camera sits behind and above
 * the aim point, at the tilt angle and the current distance.
 * @param state - Camera state.
 * @returns Where to put the camera and what it looks at.
 */
export function cameraPose(state: CameraState): CameraPose {
  return {
    target: { x: state.x, y: 0, z: state.z },
    position: { x: state.x, y: Math.sin(CAMERA.tilt) * state.distance, z: state.z + Math.cos(CAMERA.tilt) * state.distance },
  }
}

/** The high, wide view the match intro starts from, as multiples and angles of the follow view. */
export const INTRO_VIEW = {
  /** How many times farther than the follow distance the camera starts. */
  distance: 2.6,
  /** Steeper tilt: almost straight down on the whole arena. */
  tilt: 1.32,
  /** A quarter turn the other way, which the fly-in unwinds as it lands. */
  yaw: 0.7,
} as const

/**
 * The camera pose during the intro fly-in: from a high, steep, slightly turned view down to the
 * normal follow view over the warband. At full amount it is exactly the follow pose.
 * @param state - Camera state of the follow view.
 * @param amount - How far down the camera has come, 0 (high) to 1 (in place).
 * @returns Where to put the camera and what it looks at.
 */
export function introPose(state: CameraState, amount: number): CameraPose {
  const rest = 1 - Math.min(1, Math.max(0, amount))
  const distance = state.distance * (1 + (INTRO_VIEW.distance - 1) * rest)
  const tilt = CAMERA.tilt + (INTRO_VIEW.tilt - CAMERA.tilt) * rest
  const yaw = INTRO_VIEW.yaw * rest
  const flat = Math.cos(tilt) * distance
  return {
    target: { x: state.x, y: 0, z: state.z },
    position: { x: state.x + Math.sin(yaw) * flat, y: Math.sin(tilt) * distance, z: state.z + Math.cos(yaw) * flat },
  }
}
