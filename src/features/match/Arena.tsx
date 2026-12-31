import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { MathUtils, PerspectiveCamera, type DirectionalLight, type Fog, type HemisphereLight } from 'three'
import { MATCH, TIDE } from '@/game/config/match'
import { CAMERA, cameraPose, initCamera, initShake, introPose, kickShake, shakeForEvent, stepCamera, stepShake, type CameraInput, type CameraState } from '@/game/rendering/camera'
import { DustRig } from '@/game/rendering/dustRig'
import { EffectsRig } from '@/game/rendering/effectsRig'
import { setBillboardFacing } from '@/game/rendering/billboard'
import { GlowRig } from '@/game/rendering/glowRig'
import { HealRig } from '@/game/rendering/healRig'
import { useReducedMotion, useSettingsStore } from '@/features/settings/settingsStore'
import { HealthBars } from '@/game/rendering/healthBars'
import { groundPoint } from '@/game/rendering/groundPick'
import { moodFor, tideProgress } from '@/game/rendering/lighting'
import { GroundRig } from '@/game/rendering/groundRig'
import { MapRig } from '@/game/rendering/mapRig'
import { ShadowRig } from '@/game/rendering/shadowRig'
import { SkyRig } from '@/game/rendering/skyRig'
import { PropRig } from '@/game/rendering/propRig'
import { TideRig } from '@/game/rendering/tideRig'
import { WeatherRig } from '@/game/rendering/weatherRig'
import { WarbandRings } from '@/game/rendering/warbandRing'
import { advanceWind } from '@/game/rendering/windShader'
import type { GameEvent, Warband } from '@/game/engine/types'
import { UnitRig } from '@/game/rendering/unitRig'
import { ChestLabels } from './ChestPriceLabels'
import { WarbandNameTags } from './WarbandNameTags'
import { PLAYER_ID, type MatchController } from './matchController'

/** Seconds the camera stays widened after the last blow near the warband. */
const FIGHT_HOLD = 1.2
/** A blow this close to the leader counts as a fight the camera should show. */
const FIGHT_RADIUS = 9

/** The warband the camera follows: the player's, or the first one still standing once routed. */
function focusOf(warbands: Warband[]): Warband | undefined {
  const player = warbands[PLAYER_ID]
  return player?.routed ? warbands.find((w) => !w.routed) : player
}

interface ArenaProps {
  controller: MatchController
  /** Called with the events of every frame, for sound, haptics and effects. */
  onEvents?: (events: GameEvent[]) => void
}

/**
 * The 3D arena. One frame loop advances the simulation, draws it with instanced meshes and
 * steers the camera. Positions never pass through React state.
 * @param props - The running match and an optional event listener.
 */
export function Arena({ controller, onEvents }: ArenaProps) {
  const lowGraphics = useSettingsStore((s) => s.settings.graphics === 'low')
  const motionReduced = useReducedMotion()
  const effects = useMemo(() => new EffectsRig({ lowGraphics, reducedMotion: motionReduced }), [lowGraphics, motionReduced])
  const dust = useMemo(() => new DustRig(controller.state.map, { lowGraphics, reducedMotion: motionReduced }), [controller, lowGraphics, motionReduced])
  const glow = useMemo(() => new GlowRig(controller.state.map, { lowGraphics, reducedMotion: motionReduced }), [controller, lowGraphics, motionReduced])
  const heals = useMemo(() => new HealRig({ lowGraphics, reducedMotion: motionReduced }), [lowGraphics, motionReduced])
  const units = useMemo(() => new UnitRig(), [])
  // Low graphics keeps a share of the scenery and uses coarser ground facets.
  const world = useMemo(() => new MapRig(controller.state.map, lowGraphics ? 0.4 : 1), [controller, lowGraphics])
  const ground = useMemo(() => new GroundRig(controller.state.map, lowGraphics ? 0.6 : 1), [controller, lowGraphics])
  const props = useMemo(() => new PropRig(controller.state.map.biome), [controller])
  const rings = useMemo(() => new WarbandRings(), [])
  const weather = useMemo(
    () => new WeatherRig(controller.state.map.biome, { quality: lowGraphics ? 'low' : 'high', reducedMotion: motionReduced }),
    [controller, lowGraphics, motionReduced],
  )
  const tide = useMemo(() => new TideRig(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.3 : 1), [])
  const bars = useMemo(() => new HealthBars(), [])
  const sky = useMemo(() => new SkyRig(), [])
  const shadows = useMemo(() => new ShadowRig(controller.state.map), [controller])
  const hemiRef = useRef<HemisphereLight>(null)
  const keyRef = useRef<DirectionalLight>(null)
  const rimRef = useRef<DirectionalLight>(null)
  /** Tide progress when the mood was last applied; -1 means not yet, so the first frame sets it. */
  const moodProgress = useRef(-1)
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height))
  const sceneCamera = useThree((s) => s.camera)

  useEffect(() => () => weather.dispose(), [weather])

  // Let a tap on the screen find the ground under it, so the player can pick an enemy warband.
  useEffect(() => {
    controller.setGroundProjector((x, y) => groundPoint(sceneCamera, x, y))
    return () => controller.setGroundProjector(null)
  }, [controller, sceneCamera])
  const reducedMotion = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const rig = useRef<CameraState | null>(null)
  const fightLeft = useRef(0)
  const shake = useRef(initShake())

  /** What the camera needs to frame the followed warband this frame. */
  const cameraInput = (warband: Warband, leaderX: number, leaderZ: number, fighting: boolean): CameraInput => ({
    leader: { x: leaderX, z: leaderZ },
    velocity: { x: (warband.leader.x - warband.prevLeader.x) / MATCH.dt, z: (warband.leader.z - warband.prevLeader.z) / MATCH.dt },
    units: warband.units.length,
    spread: warband.units.reduce((far, u) => Math.max(far, Math.hypot(u.pos.x - warband.leader.x, u.pos.z - warband.leader.z)), 0),
    fighting,
    aspect,
    reducedMotion,
  })

  // Free the models' geometry and materials when the match ends.
  useEffect(
    () => () => {
      units.dispose()
      props.dispose()
      effects.dispose()
      heals.dispose()
      dust.dispose()
      glow.dispose()
      world.dispose()
      ground.dispose()
      rings.dispose()
      tide.dispose()
      bars.dispose()
      sky.dispose()
      shadows.dispose()
    },
    [units, props, effects, heals, dust, glow, world, ground, rings, tide, bars, sky, shadows],
  )

  useFrame(({ camera: view, scene, gl, clock }, delta) => {
    // Real time, so the grass and water keep moving while the match is paused.
    advanceWind(clock.elapsedTime, motionReduced)
    controller.tickIntro(delta)
    const events = controller.advance(delta)
    onEvents?.(events)
    units.observe(events)
    props.observe(events)
    const near = focusOf(controller.state.warbands)?.leader
    if (near && events.some((e) => e.type === 'attack' && Math.hypot(e.to.x - near.x, e.to.z - near.z) < FIGHT_RADIUS)) fightLeft.current = FIGHT_HOLD
    fightLeft.current = Math.max(0, fightLeft.current - delta)
    effects.spawn(events)
    heals.spawn(events)

    const { state, alpha } = controller
    units.draw(state, alpha, delta)
    shadows.draw(state, alpha)
    rings.draw(state, delta, state.time)
    bars.draw(state, alpha, view.quaternion)
    props.draw(state, alpha, delta)
    // Glow sprites and particles are flat quads that face the camera.
    setBillboardFacing(view.quaternion)
    effects.update(delta)
    heals.update(delta)
    dust.update(state, delta, near ?? { x: 0, z: 0 })
    glow.update(state, state.time + alpha / 30, delta, near ?? { x: 0, z: 0 })

    // The mood follows the Tide: golden and bright while the circle is wide, harsh and red as it closes.
    // Colors are only reapplied when the Tide has moved a little, so this costs almost nothing.
    const progress = tideProgress(state.tide.radius, state.arenaRadius, TIDE.finalRadius, state.tide.suddenDeath)
    if (moodProgress.current < 0 || Math.abs(progress - moodProgress.current) > 0.003) {
      moodProgress.current = progress
      const mood = moodFor(state.map.biome, progress)
      hemiRef.current?.color.set(mood.hemiSky)
      hemiRef.current?.groundColor.set(mood.hemiGround)
      if (hemiRef.current) hemiRef.current.intensity = mood.hemiIntensity
      if (keyRef.current) {
        keyRef.current.color.set(mood.key)
        keyRef.current.intensity = mood.keyIntensity
        keyRef.current.position.set(...mood.keyPosition)
      }
      if (rimRef.current) {
        rimRef.current.color.set(mood.rim)
        rimRef.current.intensity = mood.rimIntensity
      }
      gl.toneMappingExposure = mood.exposure
      const fog = scene.fog as Fog | null
      if (fog) {
        fog.color.set(mood.fog)
        fog.near = mood.fogNear
        fog.far = mood.fogFar
      }
      sky.update(mood)
    }
    sky.follow(view.position)

    tide.draw(state, state.time + alpha / 30, delta)
    const eye = focusOf(state.warbands)?.leader
    if (eye) weather.draw(eye, state.time + alpha / 30, view.quaternion)

    // Set the lens once; later frames only follow the warband.
    if (view instanceof PerspectiveCamera && view.fov !== CAMERA.fov) {
      view.fov = CAMERA.fov
      view.near = CAMERA.near
      view.far = CAMERA.far
      view.updateProjectionMatrix()
    }

    // Follow the warband smoothly; the camera math lives in the pure camera module.
    const focus = focusOf(state.warbands)
    if (focus) {
      const x = MathUtils.lerp(focus.prevLeader.x, focus.leader.x, alpha)
      const z = MathUtils.lerp(focus.prevLeader.z, focus.leader.z, alpha)
      const input = cameraInput(focus, x, z, fightLeft.current > 0)
      const current = rig.current ?? (rig.current = initCamera(input))
      stepCamera(current, input, delta)
      // While the intro runs the camera comes down from a high view; afterwards it is the follow view.
      const pose = controller.introActive ? introPose(current, controller.intro.amount) : cameraPose(current)
      // A short impulse on big moments: shift the camera and its aim together so the view jolts without turning.
      for (const event of events) kickShake(shake.current, shakeForEvent(event, focus.id, { x, z }), motionReduced)
      const jolt = stepShake(shake.current, delta, motionReduced)
      view.position.set(pose.position.x + jolt.x, pose.position.y + jolt.y, pose.position.z)
      view.lookAt(pose.target.x + jolt.x, pose.target.y + jolt.y, pose.target.z)
    }
  })

  const mood = moodFor(controller.state.map.biome, 0)

  return (
    <>
      <color attach="background" args={[mood.skyHorizon]} />
      <fog attach="fog" args={[mood.fog, mood.fogNear, mood.fogFar]} />
      {/* One warm key light and a soft sky-and-ground fill; both change with the Tide (see lighting.ts). */}
      <hemisphereLight ref={hemiRef} args={[mood.hemiSky, mood.hemiGround, mood.hemiIntensity]} />
      <directionalLight ref={keyRef} color={mood.key} position={[...mood.keyPosition]} intensity={mood.keyIntensity} />
      {/* A colored rim light from behind outlines every form against the ground, so figures pop. */}
      <directionalLight ref={rimRef} color={mood.rim} position={[...mood.rimPosition]} intensity={mood.rimIntensity} />
      <primitive object={sky.group} />

      {/* Ground: a faceted, painted diorama standing on a war table. */}
      <primitive object={ground.group} />

      {/* The Cinder Tide: a wall of flames on the edge of the safe circle, with scorched ground. */}
      <primitive object={tide.group} />
      <primitive object={weather.group} />

      <primitive object={world.group} />
      <primitive object={shadows.group} />
      <primitive object={rings.group} />
      <primitive object={units.group} />
      <primitive object={bars.group} />
      <primitive object={props.group} />
      <primitive object={dust.group} />
      <primitive object={glow.group} />
      <primitive object={effects.group} />
      <primitive object={heals.group} />
      <ChestLabels controller={controller} />
      <WarbandNameTags controller={controller} />
    </>
  )
}
