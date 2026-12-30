import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { MathUtils, type InstancedMesh, type Mesh } from 'three'
import { CLASS_IDS, type ClassId } from '@/game/config/classes'
import { ProjectilePool, syncArena, CAPACITY, type ArenaMeshes } from '@/game/rendering/arenaView'
import type { GameEvent } from '@/game/engine/types'
import { UNIT_SHAPES } from '@/game/rendering/shapes'
import { PLAYER_ID, type MatchController } from './matchController'

/** Camera offset from the followed warband: high and slightly behind, like looking at a war table. */
const CAMERA_OFFSET = { y: 26, z: 17 }

interface ArenaProps {
  controller: MatchController
  /** Called with the events of every frame, for sound, haptics and effects. */
  onEvents?: (events: GameEvent[]) => void
}

/** Geometry of a placeholder unit silhouette. */
function UnitGeometry({ classId }: { classId: ClassId }) {
  const shape = UNIT_SHAPES[classId]
  switch (shape.kind) {
    case 'box':
      return <boxGeometry args={[shape.args[0], shape.args[1], shape.args[2]]} />
    case 'cone':
      return <coneGeometry args={[shape.args[0], shape.args[1], shape.args[2]]} />
    case 'sphere':
      return <sphereGeometry args={[shape.args[0], shape.args[1], shape.args[2]]} />
    case 'cylinder':
      return <cylinderGeometry args={[shape.args[0], shape.args[1], shape.args[2], shape.args[3]]} />
    case 'dodeca':
      return <dodecahedronGeometry args={[shape.args[0]]} />
  }
}

/**
 * The 3D arena. One frame loop advances the simulation, draws it with instanced meshes and
 * steers the camera. Positions never pass through React state.
 * @param props - The running match and an optional event listener.
 */
export function Arena({ controller, onEvents }: ArenaProps) {
  const unitRefs = useRef<Partial<Record<ClassId, InstancedMesh>>>({})
  const baseRef = useRef<InstancedMesh>(null)
  const coinRef = useRef<InstancedMesh>(null)
  const chestRef = useRef<InstancedMesh>(null)
  const impRef = useRef<InstancedMesh>(null)
  const boarRef = useRef<InstancedMesh>(null)
  const boltRef = useRef<InstancedMesh>(null)
  const tideRef = useRef<Mesh>(null)
  const bolts = useMemo(() => new ProjectilePool(), [])
  const camera = useThree((s) => s.camera)

  // Start the camera on the player so there is no swoop on the first frame.
  useEffect(() => {
    const leader = controller.state.warbands[PLAYER_ID]?.leader
    if (!leader) return
    camera.position.set(leader.x, CAMERA_OFFSET.y, leader.z + CAMERA_OFFSET.z)
    camera.lookAt(leader.x, 0, leader.z)
  }, [camera, controller])

  useFrame(({ camera: view }, delta) => {
    const events = controller.advance(delta)
    onEvents?.(events)
    bolts.spawn(events)

    const unitMeshes = {} as Record<ClassId, InstancedMesh>
    for (const classId of CLASS_IDS) {
      const mesh = unitRefs.current[classId]
      if (!mesh) return
      unitMeshes[classId] = mesh
    }
    const meshes = [baseRef, coinRef, chestRef, impRef, boarRef, boltRef].map((r) => r.current)
    const [bases, coins, chests, imps, boars, projectiles] = meshes
    if (!bases || !coins || !chests || !imps || !boars || !projectiles) return
    const arena: ArenaMeshes = { units: unitMeshes, bases, coins, chests, imps, boars, projectiles }

    const { state, alpha } = controller
    syncArena(state, alpha, arena)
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

      {CLASS_IDS.map((classId) => (
        <instancedMesh
          key={classId}
          ref={(mesh) => {
            if (mesh) unitRefs.current[classId] = mesh
          }}
          args={[undefined, undefined, CAPACITY.units]}
          frustumCulled={false}
        >
          <UnitGeometry classId={classId} />
          <meshStandardMaterial flatShading />
        </instancedMesh>
      ))}

      <instancedMesh ref={baseRef} args={[undefined, undefined, CAPACITY.units]} frustumCulled={false}>
        <cylinderGeometry args={[0.95, 1.05, 0.2, 14]} />
        <meshStandardMaterial flatShading />
      </instancedMesh>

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
