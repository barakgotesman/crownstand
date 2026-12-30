import { describe, expect, it } from 'vitest'
import { Quaternion, type InstancedMesh } from 'three'
import { createMatch } from '@/game/engine/create'
import { barColor, barVisible, HealthBars, NEAR_ENEMY } from '@/game/rendering/healthBars'
import { UI_COLORS } from '@/styles/tokens'

describe('barVisible', () => {
  it('shows the player\'s own units only once they are hurt', () => {
    expect(barVisible(true, 1, 0)).toBe(false)
    expect(barVisible(true, 0.99, 0)).toBe(true)
    expect(barVisible(true, 0.2, 100)).toBe(true)
  })

  it('shows enemy units only when the player is close, whatever their health', () => {
    expect(barVisible(false, 1, NEAR_ENEMY)).toBe(true)
    expect(barVisible(false, 0.3, NEAR_ENEMY + 0.1)).toBe(false)
    expect(barVisible(false, 1, NEAR_ENEMY + 20)).toBe(false)
  })
})

describe('barColor', () => {
  it('runs from green through gold to red for the player and stays orange for enemies', () => {
    expect(barColor(true, 0.9)).toBe(UI_COLORS.safe)
    expect(barColor(true, 0.5)).toBe(UI_COLORS.gold)
    expect(barColor(true, 0.1)).toBe(UI_COLORS.seal)
    expect(barColor(false, 0.9)).toBe(UI_COLORS.fire)
    expect(barColor(false, 0.1)).toBe(UI_COLORS.fire)
  })
})

describe('HealthBars', () => {
  const facing = new Quaternion()
  const drawn = (rig: HealthBars): number => (rig.group.children[0] as InstancedMesh).count

  it('draws nothing for a healthy warband with no enemy nearby', () => {
    const state = createMatch({ seed: 2, playerClass: 'shieldman' })
    state.creatures = []
    for (const warband of state.warbands) if (!warband.isPlayer) warband.leader = { x: 500, z: 500 }
    for (const warband of state.warbands) for (const unit of warband.units) if (!warband.isPlayer) unit.pos = { x: 500, z: 500 }
    const rig = new HealthBars()
    rig.draw(state, 0, facing)
    expect(drawn(rig)).toBe(0)
    rig.dispose()
  })

  it('draws a bar for a hurt unit of the player and for an enemy standing near', () => {
    const state = createMatch({ seed: 2, playerClass: 'shieldman' })
    state.creatures = []
    const player = state.warbands.find((w) => w.isPlayer)
    const enemy = state.warbands.find((w) => !w.isPlayer)
    const mine = player?.units[0]
    const theirs = enemy?.units[0]
    if (!player || !mine || !theirs) throw new Error('missing units')
    for (const warband of state.warbands) if (!warband.isPlayer) for (const unit of warband.units) unit.pos = { x: 500, z: 500 }
    mine.hp = mine.maxHp / 2
    theirs.pos = { x: player.leader.x + 5, z: player.leader.z }
    const rig = new HealthBars()
    rig.draw(state, 0, facing)
    expect(drawn(rig)).toBe(2)
    rig.dispose()
  })

  it('draws nothing once the player\'s warband is routed', () => {
    const state = createMatch({ seed: 2, playerClass: 'shieldman' })
    const player = state.warbands.find((w) => w.isPlayer)
    if (!player) throw new Error('no player')
    player.routed = true
    const rig = new HealthBars()
    rig.draw(state, 0, facing)
    expect(drawn(rig)).toBe(0)
    rig.dispose()
  })
})

describe('HealthBars over wild creatures', () => {
  const facing = new Quaternion()
  const drawn = (rig: HealthBars): number => (rig.group.children[0] as InstancedMesh).count

  it('shows a bar for a creature near the player and none for one far away', () => {
    const state = createMatch({ seed: 2, playerClass: 'shieldman' })
    const player = state.warbands.find((w) => w.isPlayer)
    const creature = state.creatures[0]
    if (!player || !creature) throw new Error('missing player or creature')
    for (const warband of state.warbands) if (!warband.isPlayer) for (const unit of warband.units) unit.pos = { x: 500, z: 500 }
    for (const other of state.creatures) other.pos = { x: 500, z: 500 }
    const rig = new HealthBars()

    creature.pos = { x: player.leader.x + 5, z: player.leader.z }
    rig.draw(state, 0, facing)
    expect(drawn(rig)).toBe(1)

    creature.pos = { x: player.leader.x + NEAR_ENEMY + 5, z: player.leader.z }
    rig.draw(state, 0, facing)
    expect(drawn(rig)).toBe(0)
    rig.dispose()
  })
})
