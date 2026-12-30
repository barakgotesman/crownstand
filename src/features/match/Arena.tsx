import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { MathUtils, type Mesh } from 'three'
import { EffectsRig } from '@/game/rendering/effectsRig'
import { MapRig } from '@/game/rendering/mapRig'
import { BIOME_LOOK, UI_COLORS } from '@/styles/tokens'
import { PropRig } from '@/game/rendering/propRig'
import type { GameEvent } from '@/game/engine/types'
import { UnitRig } from '@/game/rendering/unitRig'
import { PLAYER_ID, type MatchController } from './matchController'

/** Camera offset from the followed warband: high and slightly behind, like a war table. Close enough to read units on a short landscape screen. */
const CAMERA_OFFSET = { y: 22, z: 15 }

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
  const tideRef = useRef<Mesh>(null)
  const effects = useMemo(() => new EffectsRig(), [])
  const units = useMemo(() => new UnitRig(), [])
  const world = useMemo(() => new MapRig(controller.state.map), [controller])
  const props = useMemo(() => new PropRig(), [])
  const camera = useThree((s) => s.camera)

  // Start the camera on the player so there is no swoop on the first frame.
  useEffect(() => {
    const leader = controller.state.warbands[PLAYER_ID]?.leader
    if (!leader) return
    camera.position.set(leader.x, CAMERA_OFFSET.y, leader.z + CAMERA_OFFSET.z)
    camera.lookAt(leader.x, 0, leader.z)
  }, [camera, controller])

  // Free the models' geometry and materials when the match ends.
  useEffect(
    () => () => {
      units.dispose()
      props.dispose()
      effects.dispose()
      world.dispose()
    },
    [units, props, effects, world],
  )

  useFrame(({ camera: view }, delta) => {
    const events = controller.advance(delta)
    onEvents?.(events)
    units.observe(events)
    effects.spawn(events)

    const { state, alpha } = controller
    units.draw(state, alpha, delta)
    props.draw(state, alpha, delta)
    effects.update(delta)

    const tide = tideRef.current
    if (tide) {
      const r = Math.max(0.01, state.tide.radius)
      tide.position.set(state.tide.center.x, 0.05, state.tide.center.z)
      tide.scale.set(r, r, 1)
    }

    // Follow the player's leader point, or the first warband still standing if routed.
    const focus = state.warbands[PLAYER_ID]?.routed
      ? state.warbands.find((w) => !w.routed)
      : state.warbands[PLAYER_ID]
    if (focus) {
      const x = MathUtils.lerp(focus.prevLeader.x, focus.leader.x, alpha)
      const z = MathUtils.lerp(focus.prevLeader.z, focus.leader.z, alpha)
      const follow = 1 - Math.exp(-delta * 6)
      view.position.x = MathUtils.lerp(view.position.x, x, follow)
      view.position.z = MathUtils.lerp(view.position.z, z + CAMERA_OFFSET.z, follow)
      view.position.y = CAMERA_OFFSET.y
      view.lookAt(view.position.x, 0, view.position.z - CAMERA_OFFSET.z)
    }
  })

  const arenaRadius = controller.state.arenaRadius
  const look = BIOME_LOOK[controller.state.map.biome]

  return (
    <>
      <color attach="background" args={[look.fog]} />
      <fog attach="fog" args={[look.fog, 45, 95]} />
      <ambientLight intensity={0.9} />
      <directionalLight position={[20, 40, 10]} intensity={1.6} />

      {/* Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[arenaRadius + 2, 64]} />
        <meshStandardMaterial color={look.ground} flatShading />
      </mesh>

      {/* The Cinder Tide: a translucent band that starts at the circle edge and runs outward. */}
      <mesh ref={tideRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1, 12, 96]} />
        <meshBasicMaterial color={UI_COLORS.fire} transparent opacity={0.85} depthWrite={false} />
      </mesh>

      <primitive object={world.group} />
      <primitive object={units.group} />
      <primitive object={props.group} />
      <primitive object={effects.group} />
    </>
  )
}
