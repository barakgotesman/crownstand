import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import type { BiomeId } from '@/game/config/biomes'
import { generateMap, pickBiome } from '@/game/mapgen'
import { moodFor } from '@/game/rendering/lighting'
import { GroundRig } from '@/game/rendering/groundRig'
import { MapRig } from '@/game/rendering/mapRig'
import { advanceWind } from '@/game/rendering/windShader'
import { BIOME_LOOK } from '@/styles/tokens'

/** Seconds one lap of the drift takes; slow enough to feel like a held breath. */
const LAP_SECONDS = 150
const CAMERA_HEIGHT = 15
const CAMERA_RADIUS = 30

interface SceneProps {
  biome: BiomeId
  seed: number
}

/** The battlefield and the camera that drifts around its landmark. */
function Battlefield({ biome, seed }: SceneProps) {
  const map = useMemo(() => generateMap(seed, biome), [seed, biome])
  const rig = useMemo(() => new MapRig(map), [map])
  const ground = useMemo(() => new GroundRig(map, 0.7), [map])
  const look = BIOME_LOOK[biome]
  useEffect(
    () => () => {
      rig.dispose()
      ground.dispose()
    },
    [rig, ground],
  )

  const mood = moodFor(biome, 0)

  useFrame(({ camera, clock, gl }) => {
    advanceWind(clock.elapsedTime, false)
    gl.toneMappingExposure = mood.exposure
    const angle = (clock.elapsedTime / LAP_SECONDS) * Math.PI * 2
    camera.position.set(Math.sin(angle) * CAMERA_RADIUS, CAMERA_HEIGHT + Math.sin(angle * 2) * 1.5, Math.cos(angle) * CAMERA_RADIUS)
    camera.lookAt(0, 2.5, 0)
  })

  return (
    <>
      <color attach="background" args={[look.fog]} />
      <fog attach="fog" args={[look.fog, 35, 85]} />
      <hemisphereLight args={[mood.hemiSky, mood.hemiGround, mood.hemiIntensity]} />
      <directionalLight color={mood.key} position={[...mood.keyPosition]} intensity={mood.keyIntensity} />
      <directionalLight color={mood.rim} position={[...mood.rimPosition]} intensity={mood.rimIntensity} />
      <primitive object={ground.group} />
      <primitive object={rig.group} />
    </>
  )
}

/**
 * Living backdrop for the main menu: a slow camera drift over a generated map. It renders at
 * a low pixel ratio and is loaded on demand, so the menu itself appears first.
 * @param props - The biome to show, and the seed that fixes the map.
 */
export default function TitleScene({ biome, seed }: { biome: BiomeId | null; seed: number }) {
  return (
    <Canvas dpr={1} camera={{ fov: 45, near: 0.5, far: 200 }} aria-hidden>
      <Battlefield biome={biome ?? pickBiome(seed)} seed={seed} />
    </Canvas>
  )
}
