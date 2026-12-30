import { ACESFilmicToneMapping, Color, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { BIOME_IDS, type BiomeId } from '../config/biomes'
import { CLASS_IDS, type ClassId } from '../config/classes'
import { createMatch } from '../engine/create'
import { generateMap } from '../mapgen'
import { BIOME_LOOK } from '@/styles/tokens'
import { GroundRig } from './groundRig'
import { moodFor } from './lighting'
import { MapRig } from './mapRig'
import { UnitRig } from './unitRig'

/** Picture of a unit class as a plain unit or as a Knight. */
export type PortraitKey = `${ClassId}:${'unit' | 'knight'}`

/** Size of a unit portrait in pixels, tall like a standing figure. */
const PORTRAIT = { width: 480, height: 600 } as const
/** Size of a battlefield preview in pixels, wide like a landscape card. */
const PREVIEW = { width: 640, height: 360 } as const
/** Fixed seed so a biome's preview always shows the same arena. */
const PREVIEW_SEED = 11

let portraits: Record<PortraitKey, string> | null = null
let previews: Record<BiomeId, string> | null = null

/** A renderer that draws to a transparent offscreen canvas. */
function makeRenderer(width: number, height: number): WebGLRenderer {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true })
  renderer.setPixelRatio(1)
  renderer.setSize(width, height, false)
  renderer.setClearColor(0x000000, 0)
  // The match tone maps with ACES (the react-three-fiber default); do the same so pictures match play.
  renderer.toneMapping = ACESFilmicToneMapping
  return renderer
}

/**
 * Lights a picture like the match: the sky and ground fill, the warm key light and the rim light of
 * the opening golden hour, with the same exposure.
 * @param scene - Scene to light.
 * @param renderer - Renderer whose exposure is set to match.
 * @param biome - Biome whose lighting to borrow.
 */
function addLights(scene: Scene, renderer: WebGLRenderer, biome: BiomeId = 'kingsmead'): void {
  const mood = moodFor(biome, 0)
  renderer.toneMappingExposure = mood.exposure
  scene.add(new HemisphereLight(mood.hemiSky, mood.hemiGround, mood.hemiIntensity))
  const key = new DirectionalLight(mood.key, mood.keyIntensity)
  key.position.set(4, 8, 6)
  const rim = new DirectionalLight(mood.rim, mood.rimIntensity)
  rim.position.set(-5, 4, -6)
  scene.add(key, rim)
}

/** Frees the GPU memory behind a renderer right away, so menus leave nothing behind. */
function release(renderer: WebGLRenderer): void {
  renderer.dispose()
  renderer.forceContextLoss()
}

/**
 * Renders every unit class, plain and knighted, as a 2D picture of its miniature on its base with
 * its banner. The pictures come from the same 3D models the match uses, so they stay in step
 * when a model is swapped. Rendered once and remembered.
 * @returns PNG data URLs keyed by class and form.
 */
export function renderUnitPortraits(): Record<PortraitKey, string> {
  if (portraits) return portraits
  const result = {} as Record<PortraitKey, string>
  const renderer = makeRenderer(PORTRAIT.width, PORTRAIT.height)
  const camera = new PerspectiveCamera(30, PORTRAIT.width / PORTRAIT.height, 0.1, 100)
  const rig = new UnitRig()
  const scene = new Scene()
  addLights(scene, renderer)
  scene.add(rig.group)

  for (const classId of CLASS_IDS) {
    for (const knight of [false, true]) {
      const state = createMatch({ seed: 1, playerClass: classId, biome: 'kingsmead' })
      const warband = state.warbands[0]
      const unit = warband?.units[0]
      if (!warband || !unit) throw new Error('portrait match has no unit')
      // Stand alone, a little way from the origin; a unit at (0, -2) turns to face the camera.
      state.warbands = [warband]
      unit.knight = knight
      unit.pos = { x: 0, z: -2 }
      unit.prev = { x: 0, z: -2 }
      rig.draw(state, 0, 0)

      // A Knight is 1.4 times taller and wears a crown, so step back and aim higher.
      const aim = knight ? 1.9 : 1.35
      const distance = knight ? 11 : 8.2
      camera.position.set(1.1, aim + 1.5, -2 + distance)
      camera.lookAt(0, aim, -2)
      renderer.render(scene, camera)
      result[`${classId}:${knight ? 'knight' : 'unit'}`] = renderer.domElement.toDataURL('image/png')
    }
  }

  rig.dispose()
  release(renderer)
  portraits = result
  return result
}

/**
 * Renders a preview of every biome: the landmark, obstacles and special ground seen from above
 * and a little to the side. Rendered once and remembered.
 * @returns PNG data URLs keyed by biome.
 */
export function renderBiomePreviews(): Record<BiomeId, string> {
  if (previews) return previews
  const result = {} as Record<BiomeId, string>
  const renderer = makeRenderer(PREVIEW.width, PREVIEW.height)
  const camera = new PerspectiveCamera(48, PREVIEW.width / PREVIEW.height, 0.1, 300)
  camera.position.set(0, 40, 34)
  camera.lookAt(0, 0, 2)

  for (const biome of BIOME_IDS) {
    const map = generateMap(PREVIEW_SEED, biome)
    const look = BIOME_LOOK[biome]
    const rig = new MapRig(map)
    const scene = new Scene()
    scene.background = new Color(look.fog)
    addLights(scene, renderer, biome)
    const ground = new GroundRig(map, 0.7)
    scene.add(ground.group, rig.group)
    renderer.render(scene, camera)
    result[biome] = renderer.domElement.toDataURL('image/png')
    rig.dispose()
    ground.dispose()
  }

  release(renderer)
  previews = result
  return result
}
