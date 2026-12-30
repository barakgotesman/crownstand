import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { MathUtils, type InstancedMesh, type Mesh } from 'three'
import { ProjectilePool, syncArena, CAPACITY, type ArenaMeshes } from '@/game/rendering/arenaView'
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
  const coinRef = useRef<InstancedMesh>(null)
  const chestRef = useRef<InstancedMesh>(null)
  const impRef = useRef<InstancedMesh>(null)
  const boarRef = useRef<InstancedMesh>(null)
  const boltRef = useRef<InstancedMesh>(null)
  const tideRef = useRef<Mesh>(null)
  const bolts = useMemo(() => new ProjectilePool(), [])
  const units = useMemo(() => new UnitRig(), [])
  const camera = useThree((s) => s.camera)

  // Start the camera on the player so there is no swoop on the first frame.
  useEffect(() => {
    const leader = controller.state.warbands[PLAYER_ID]?.leader
    if (!leader) return
    camera.position.set(leader.x, CAMERA_OFFSET.y, leader.z + CAMERA_OFFSET.z)
    camera.lookAt(leader.x, 0, leader.z)
  }, [camera, controller])

  // Free the models' geometry and materials when the match ends.
  useEffect(() => () => units.dispose(), [units])

  useFrame(({ camera: view }, delta) => {
    const events = controller.advance(delta)
    onEvents?.(events)
    bolts.spawn(events)

    const meshes = [coinRef, chestRef, impRef, boarRef, boltRef].map((r) => r.current)
    const [coins, chests, imps, boars, projectiles] = meshes
    if (!coins || !chests || !imps || !boars || !projectiles) return
    const arena: ArenaMeshes = { coins, chests, imps, boars, projectiles }

    const { state, alpha } = controller
    syncArena(state, alpha, arena)
    units.draw(state, alpha, delta)
    bolts.update(delta, projectiles)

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

  return (
    <>
      <color attach="background" args={['#241a14']} />
      <fog attach="fog" args={['#241a14', 45, 95]} />
      <ambientLight intensity={0.9} />
      <directionalLight position={[20, 40, 10]} intensity={1.6} />

      {/* Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[arenaRadius + 2, 64]} />
        <meshStandardMaterial color="#6b8f4e" flatShading />
      </mesh>

      {/* The Cinder Tide: a translucent band that starts at the circle edge and runs outward. */}
      <mesh ref={tideRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1, 12, 96]} />
        <meshBasicMaterial color="#ff5a1f" transparent opacity={0.55} depthWrite={false} />
      </mesh>

      <primitive object={units.group} />

      <instancedMesh ref={coinRef} args={[undefined, undefined, CAPACITY.coins]} frustumCulled={false}>
        <cylinderGeometry args={[0.35, 0.35, 0.1, 10]} />
        <meshStandardMaterial color="#f2c14e" flatShading />
      </instancedMesh>

      <instancedMesh ref={chestRef} args={[undefined, undefined, CAPACITY.chests]} frustumCulled={false}>
        <boxGeometry args={[1.4, 0.9, 1]} />
        <meshStandardMaterial color="#8a5a2b" flatShading />
      </instancedMesh>

      <instancedMesh ref={impRef} args={[undefined, undefined, CAPACITY.imps]} frustumCulled={false}>
        <sphereGeometry args={[0.5, 8, 6]} />
        <meshStandardMaterial color="#7a4e8c" flatShading />
      </instancedMesh>

      <instancedMesh ref={boarRef} args={[undefined, undefined, CAPACITY.boars]} frustumCulled={false}>
        <boxGeometry args={[1.8, 1.4, 2.8]} />
        <meshStandardMaterial color="#3d2b24" flatShading />
      </instancedMesh>

      <instancedMesh ref={boltRef} args={[undefined, undefined, CAPACITY.projectiles]} frustumCulled={false}>
        <sphereGeometry args={[0.18, 6, 5]} />
        <meshBasicMaterial />
      </instancedMesh>
    </>
  )
}
