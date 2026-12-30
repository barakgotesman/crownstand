import { describe, expect, it } from 'vitest'
import { BIOME_IDS } from '../config/biomes'
import { chestPrice } from '../engine/chests'
import { createMatch } from '../engine/create'
import type { GameState, Vec2 } from '../engine/types'
import { generateMap } from '../mapgen'
import { bridgePoint, fixedLights, GlowRig, GLOW_RADIUS, TIDE_GLOW_RADIUS } from './glowRig'

const everywhere: Vec2 = { x: 0, z: 0 }

/** A match with the map's coin, chests and creatures cleared, so a test can add exactly what it needs. */
function quiet(biome: 'kingsmead' | 'ashenKeep' | 'drownedAbbey' = 'kingsmead'): GameState {
  const state = createMatch({ seed: 12, playerClass: 'shieldman', biome })
  state.coins = []
  state.chests = []
  state.creatures = []
  return state
}

/** Draws once and returns the halo and glint counts. */
function draw(rig: GlowRig, state: GameState, focus: Vec2 = everywhere, time = 1): { halos: number; glints: number } {
  rig.update(state, time, 1 / 60, focus)
  return rig.drawn
}

describe('GlowRig coins', () => {
  it('gives every coin near the camera a halo, and none far away', () => {
    const state = quiet()
    const rig = new GlowRig(state.map)
    const without = draw(rig, state).halos
    state.coins = [
      { id: 1, pos: { x: 3, z: 0 }, value: 1 },
      { id: 2, pos: { x: -4, z: 2 }, value: 1 },
      { id: 3, pos: { x: 500, z: 500 }, value: 1 },
    ]
    expect(draw(rig, state).halos).toBe(without + 2)
    rig.dispose()
  })

  it('twinkles a glint on a coin only at times, and not at all in low graphics', () => {
    const state = quiet()
    state.coins = Array.from({ length: 24 }, (_, i) => ({ id: i + 1, pos: { x: i - 12, z: 1 }, value: 1 }))
    const high = new GlowRig(state.map)
    const low = new GlowRig(state.map, { lowGraphics: true })
    const counts = [0, 0.7, 1.4, 2.1, 2.8].map((t) => draw(high, state, everywhere, t).glints)
    expect(Math.max(...counts)).toBeGreaterThan(0)
    expect(Math.min(...counts)).toBeLessThan(Math.max(...counts) + 1)
    expect(draw(low, state).glints).toBe(0)
    high.dispose()
    low.dispose()
  })
})

describe('GlowRig chests', () => {
  it('glows brighter, with a glint, for a chest the player can afford', () => {
    const state = quiet()
    const player = state.warbands.find((w) => w.isPlayer)
    if (!player) throw new Error('no player')
    state.chests = [{ id: 7, pos: { x: 4, z: 4 } }]
    const rig = new GlowRig(state.map)

    player.coin = 0
    const poor = draw(rig, state)
    player.coin = chestPrice(player.units.length)
    const rich = draw(rig, state)
    expect(rich.glints).toBeGreaterThan(poor.glints)
    rig.dispose()
  })
})

describe('GlowRig Knights', () => {
  it('adds a halo for each Knight', () => {
    const state = quiet()
    const player = state.warbands.find((w) => w.isPlayer)
    const unit = player?.units[0]
    if (!player || !unit) throw new Error('no player unit')
    const rig = new GlowRig(state.map)
    const plain = draw(rig, state).halos
    unit.knight = true
    expect(draw(rig, state).halos).toBe(plain + 1)
    rig.dispose()
  })
})

describe('fixedLights', () => {
  it('lights the Ashen Keep gate and its braziers, and the Abbey tower torches', () => {
    const ashen = fixedLights(generateMap(4, 'ashenKeep'))
    expect(ashen.length).toBeGreaterThanOrEqual(4)
    const abbey = fixedLights(generateMap(4, 'drownedAbbey'))
    expect(abbey.length).toBeGreaterThanOrEqual(2)
  })

  it('lights points along a moat of fire only in Ashen Keep', () => {
    const lava = fixedLights(generateMap(4, 'ashenKeep')).filter((l) => l.y < 1)
    expect(lava.length).toBeGreaterThan(5)
    const meadow = fixedLights(generateMap(4, 'kingsmead')).filter((l) => l.y < 1)
    expect(meadow).toHaveLength(0)
  })

  it('hangs a lantern glow at each end of a wooden or stone bridge', () => {
    for (const biome of ['kingsmead', 'drownedAbbey'] as const) {
      const map = generateMap(6, biome)
      const lanterns = fixedLights(map).filter((l) => Math.abs(l.y - 1.55) < 0.06 || Math.abs(l.y - 1.55) < 0.01)
      expect(lanterns.length).toBeGreaterThanOrEqual(map.bridges.length)
    }
  })
})

describe('bridgePoint', () => {
  it('puts the middle of a bridge at its position and stretches the ends with its length', () => {
    const bridge = { kind: 'plank', pos: { x: 10, z: -5 }, rotation: 0, length: 12, width: 3.4 } as const
    expect(bridgePoint(bridge, 0, 0)).toEqual({ x: 10, z: -5 })
    // A 12-long bridge is twice the 6-long model, so a point 2.6 along the model lies 5.2 along the bridge.
    expect(bridgePoint(bridge, 0, 2.6).z).toBeCloseTo(-5 + 5.2, 5)
  })

  it('turns with the bridge', () => {
    const bridge = { kind: 'stone', pos: { x: 0, z: 0 }, rotation: Math.PI / 2, length: 6, width: 3.6 } as const
    const p = bridgePoint(bridge, 0, 2)
    expect(p.x).toBeCloseTo(2, 5)
    expect(Math.abs(p.z)).toBeLessThan(1e-6)
  })
})

describe('GlowRig Tide fire', () => {
  it('backs the wall of flame with glow, more of it in high graphics than in low', () => {
    const state = quiet('ashenKeep')
    const edge = { x: state.tide.center.x + state.tide.radius, z: state.tide.center.z }
    const high = new GlowRig(state.map)
    const low = new GlowRig(state.map, { lowGraphics: true })
    const withFire = draw(high, state, edge)
    expect(withFire.halos).toBeGreaterThan(10)
    expect(draw(low, state, edge).halos).toBeLessThan(withFire.halos)
    high.dispose()
    low.dispose()
  })

  it('only draws the flames near the camera focus', () => {
    const state = quiet('kingsmead')
    const rig = new GlowRig(state.map)
    const centered = draw(rig, state, everywhere).halos
    const edge = draw(rig, state, { x: state.tide.radius, z: 0 }).halos
    expect(edge).toBeGreaterThan(centered)
    expect(GLOW_RADIUS).toBeGreaterThan(10)
    expect(TIDE_GLOW_RADIUS).toBeLessThan(state.tide.radius)
    rig.dispose()
  })

  it('shines harder while the circle closes in fast than while it holds still', () => {
    const state = quiet('ashenKeep')
    const edge = { x: state.tide.center.x + state.tide.radius, z: state.tide.center.z }
    const rig = new GlowRig(state.map)
    for (let i = 0; i < 20; i++) rig.update(state, 1 + i / 60, 1 / 60, edge)
    expect(rig.tideSurge).toBeLessThan(0.05)
    for (let i = 0; i < 40; i++) {
      state.tide.radius -= 0.02
      rig.update(state, 2 + i / 60, 1 / 60, edge)
    }
    expect(rig.tideSurge).toBeGreaterThan(0.4)
    rig.dispose()
  })
})

describe('GlowRig overall', () => {
  it('uses two draw calls and frees everything', () => {
    const rig = new GlowRig(generateMap(2, 'wyrmpass'))
    expect(rig.group.children).toHaveLength(2)
    expect(() => rig.dispose()).not.toThrow()
  })

  it('draws in every biome without error, even once the player is routed', () => {
    for (const biome of BIOME_IDS) {
      const state = createMatch({ seed: 3, playerClass: 'peddler', biome })
      const player = state.warbands.find((w) => w.isPlayer)
      const rig = new GlowRig(state.map, { reducedMotion: biome === 'wyrmpass' })
      expect(() => draw(rig, state)).not.toThrow()
      if (player) {
        player.routed = true
        player.units = []
      }
      expect(() => draw(rig, state)).not.toThrow()
      rig.dispose()
    }
  })

  it('stays steady, with no twinkle, when motion is reduced', () => {
    const state = quiet()
    state.coins = [{ id: 1, pos: { x: 2, z: 0 }, value: 1 }]
    const rig = new GlowRig(state.map, { reducedMotion: true })
    const a = draw(rig, state, everywhere, 1)
    const b = draw(rig, state, everywhere, 5.3)
    expect(a).toEqual(b)
    rig.dispose()
  })
})
