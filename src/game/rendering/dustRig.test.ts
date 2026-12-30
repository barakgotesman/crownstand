import { describe, expect, it } from 'vitest'
import { BIOME_IDS } from '@/game/config/biomes'
import { MATCH } from '@/game/config/match'
import { createMatch } from '@/game/engine/create'
import type { GameState } from '@/game/engine/types'
import { DUST_LOOK, DUST_RADIUS, DustRig } from './dustRig'

/** A match where only the player's single unit exists, walking east at the given speed. */
function walking(speed: number, marching = false): { state: GameState; step: () => void } {
  const state = createMatch({ seed: 3, playerClass: 'peddler', biome: 'kingsmead' })
  for (const warband of state.warbands) if (!warband.isPlayer) warband.routed = true
  const player = state.warbands[0]
  const unit = player?.units[0]
  if (!player || !unit) throw new Error('no player unit')
  player.marching = marching
  state.map.bridges = []
  unit.pos = { x: 0, z: 0 }
  unit.prev = { x: 0, z: 0 }
  return {
    state,
    step: () => {
      unit.prev = { ...unit.pos }
      unit.pos = { x: unit.pos.x + speed * MATCH.dt, z: unit.pos.z }
    },
  }
}

/** Runs a walk for a number of seconds at 30 frames a second and returns the most puffs seen at once. */
function run(rig: DustRig, world: ReturnType<typeof walking>, seconds: number): number {
  let most = 0
  for (let i = 0; i < seconds * 30; i++) {
    world.step()
    rig.update(world.state, 1 / 30, { x: 0, z: 0 })
    most = Math.max(most, rig.alive.puffs)
  }
  return most
}

describe('DustRig', () => {
  it('has a look for every biome', () => {
    for (const biome of BIOME_IDS) expect(DUST_LOOK[biome]).toBeDefined()
  })

  it('leaves puffs behind a walking unit and none behind a standing one', () => {
    const moving = walking(4)
    const rig = new DustRig(moving.state.map)
    expect(run(rig, moving, 1.5)).toBeGreaterThanOrEqual(2)

    const standing = walking(0)
    const quiet = new DustRig(standing.state.map)
    expect(run(quiet, standing, 1.5)).toBe(0)
    rig.dispose()
    quiet.dispose()
  })

  it('raises more dust when marching than when walking', () => {
    const walk = walking(4)
    const march = walking(6, true)
    const walkRig = new DustRig(walk.state.map)
    const marchRig = new DustRig(march.state.map)
    expect(run(marchRig, march, 2)).toBeGreaterThan(run(walkRig, walk, 2))
    walkRig.dispose()
    marchRig.dispose()
  })

  it('ignores units far from the camera focus', () => {
    const world = walking(4)
    const rig = new DustRig(world.state.map)
    let most = 0
    for (let i = 0; i < 60; i++) {
      world.step()
      rig.update(world.state, 1 / 30, { x: DUST_RADIUS + 50, z: 0 })
      most = Math.max(most, rig.alive.puffs)
    }
    expect(most).toBe(0)
    expect(rig.tracked).toBe(0)
    rig.dispose()
  })

  it('kicks up droplets on a bridge', () => {
    const world = walking(4)
    world.state.map.bridges = [{ kind: 'plank', pos: { x: 3, z: 0 }, rotation: 0, length: 6, width: 4 }]
    const rig = new DustRig(world.state.map)
    let flecks = 0
    for (let i = 0; i < 40; i++) {
      world.step()
      rig.update(world.state, 1 / 30, { x: 0, z: 0 })
      flecks = Math.max(flecks, rig.alive.flecks)
    }
    expect(flecks).toBeGreaterThan(3)
    rig.dispose()
  })

  it('makes about half the puffs on low graphics', () => {
    const full = walking(4)
    const low = walking(4)
    const fullRig = new DustRig(full.state.map)
    const lowRig = new DustRig(low.state.map, { lowGraphics: true })
    expect(run(lowRig, low, 3)).toBeLessThan(run(fullRig, full, 3))
    fullRig.dispose()
    lowRig.dispose()
  })

  it('stops tracking a unit once it stops, so nothing builds up', () => {
    const world = walking(4)
    const rig = new DustRig(world.state.map)
    run(rig, world, 0.5)
    expect(rig.tracked).toBe(1)
    const unit = world.state.warbands[0]?.units[0]
    if (unit) unit.prev = { ...unit.pos }
    rig.update(world.state, 1 / 30, { x: 0, z: 0 })
    expect(rig.tracked).toBe(0)
    rig.dispose()
  })

  it('never grows past its pools', () => {
    const world = walking(6, true)
    const rig = new DustRig(world.state.map)
    expect(run(rig, world, 20)).toBeLessThanOrEqual(160)
    rig.dispose()
  })
})

describe('effects budget', () => {
  it('keeps the dust and the event effects together to a handful of draw calls', async () => {
    const { EffectsRig } = await import('./effectsRig')
    const world = walking(4)
    const dust = new DustRig(world.state.map)
    const effects = new EffectsRig()
    // One mesh per pool or shape (including the flash and glint pools of light); the whole scene shares a budget (see drawCalls.test.ts).
    expect(dust.group.children.length + effects.group.children.length).toBeLessThanOrEqual(12)
    dust.dispose()
    effects.dispose()
  })
})
