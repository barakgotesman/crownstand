import { describe, expect, it } from 'vitest'
import { InstancedMesh, Mesh, MeshBasicMaterial, ShaderMaterial } from 'three'
import { MATCH } from '@/game/config/match'
import { createMatch } from '@/game/engine/create'
import {
  fightRadius,
  fightRingGeometry,
  fitCircle,
  followCircle,
  followFight,
  followMeter,
  meterBreathes,
  meterColor,
  WarbandRings,
} from '@/game/rendering/warbandRing'
import { FIGHT_RING_COLOR, UI_COLORS } from '@/styles/tokens'

describe('fitCircle', () => {
  it('centers on the units and reaches the outermost one with some room to spare', () => {
    const circle = fitCircle([{ x: 0, z: 0 }, { x: 4, z: 0 }], 1, 0)
    expect(circle).toEqual({ x: 2, z: 0, r: 3 })
  })

  it('gives a lone unit a clear minimum circle', () => {
    expect(fitCircle([{ x: 5, z: -3 }]).r).toBeGreaterThan(2)
    expect(fitCircle([]).r).toBeGreaterThan(2)
  })
})

describe('followCircle', () => {
  const to = { x: 10, z: 0, r: 6 }

  it('appears exactly in place the first time', () => {
    expect(followCircle(undefined, to, 0.016)).toEqual(to)
  })

  it('closes in on the target without overshooting, at any frame rate', () => {
    const slow = followCircle({ x: 0, z: 0, r: 2 }, to, 0.5)
    const fast = followCircle(followCircle({ x: 0, z: 0, r: 2 }, to, 0.25), to, 0.25)
    expect(slow.x).toBeGreaterThan(0)
    expect(slow.x).toBeLessThan(10)
    expect(fast.x).toBeCloseTo(slow.x, 5)
  })
})

describe('WarbandRings', () => {
  const counts = (rig: WarbandRings): number[] => (rig.group.children as InstancedMesh[]).map((m) => m.count)

  it('draws one circle per standing warband, and a halo only for the player', () => {
    const state = createMatch({ seed: 6, playerClass: 'herbalist' })
    const rig = new WarbandRings()
    rig.draw(state, 1 / 60, 0)
    const [discs, edges, halos] = counts(rig)
    expect(discs).toBe(state.warbands.length)
    expect(edges).toBe(state.warbands.length)
    expect(halos).toBe(1)
    rig.dispose()
  })

  it('drops the circle of a routed warband', () => {
    const state = createMatch({ seed: 6, playerClass: 'herbalist' })
    const rig = new WarbandRings()
    rig.draw(state, 1 / 60, 0)
    const victim = state.warbands[3]
    if (!victim) throw new Error('missing warband')
    victim.routed = true
    victim.units = []
    rig.draw(state, 1 / 60, 0)
    expect(counts(rig)[0]).toBe(state.warbands.length - 1)
    rig.dispose()
  })
})

describe('the fight ring', () => {
  /** The ember ring: the only plain mesh with a plain basic material. */
  const fightOf = (rig: WarbandRings): Mesh => {
    const found = rig.group.children.filter((c) => c instanceof Mesh && !(c instanceof InstancedMesh))[1]
    if (!(found instanceof Mesh)) throw new Error('no fight ring')
    return found
  }
  const opacityOf = (mesh: Mesh): number => (mesh.material as MeshBasicMaterial).opacity

  it('fades in while standing and out while moving, at any frame rate', () => {
    const slow = followFight(0, true, 0.2)
    const fast = followFight(followFight(0, true, 0.1), true, 0.1)
    expect(slow).toBeGreaterThan(0)
    expect(slow).toBeLessThan(1)
    expect(fast).toBeCloseTo(slow, 5)
    expect(followFight(1, false, 0.2)).toBeLessThan(1)
    expect(followFight(0, false, 1)).toBe(0)
  })

  it('reaches as far as the longest attack, capped for long bows', () => {
    expect(fightRadius(3, [1.8, 3])).toBe(6)
    expect(fightRadius(3, [9])).toBeLessThan(3 + 9)
    expect(fightRadius(3, [])).toBe(3)
  })

  it('has a flame-tooth edge: valleys at radius 1 and tips beyond it', () => {
    const position = fightRingGeometry(6).getAttribute('position')
    const radii = Array.from({ length: position.count }, (_, i) => Math.hypot(position.getX(i), position.getY(i)))
    expect(Math.max(...radii)).toBeGreaterThan(1.1)
    expect(radii.filter((r) => Math.abs(r - 1) < 1e-6)).toHaveLength(6)
  })

  it('shows while the warband stands still and fades away once it moves', () => {
    const state = createMatch({ seed: 6, playerClass: 'herbalist' })
    const player = state.warbands.find((w) => w.isPlayer)
    if (!player) throw new Error('no player')
    const rig = new WarbandRings()
    const ring = fightOf(rig)

    player.moving = false
    for (let i = 0; i < 60; i++) rig.draw(state, 1 / 60, i / 60)
    expect(ring.visible).toBe(true)
    expect(opacityOf(ring)).toBeGreaterThan(0.7)

    player.moving = true
    for (let i = 0; i < 60; i++) rig.draw(state, 1 / 60, i / 60)
    expect(ring.visible).toBe(false)
    rig.dispose()
  })

  it('is drawn in the ember token color', () => {
    const rig = new WarbandRings()
    expect((fightOf(rig).material as MeshBasicMaterial).color.getHexString()).toBe(FIGHT_RING_COLOR.slice(1))
    rig.dispose()
  })
})

describe('sprint meter helpers', () => {
  it('glides toward the meter without overshooting, at any frame rate', () => {
    const slow = followMeter(0, 1, 0.2)
    const fast = followMeter(followMeter(0, 1, 0.1), 1, 0.1)
    expect(slow).toBeGreaterThan(0)
    expect(slow).toBeLessThan(1)
    expect(fast).toBeCloseTo(slow, 5)
    expect(followMeter(0.5, 0.5, 0.016)).toBe(0.5)
    expect(followMeter(1, 0, 10)).toBeGreaterThanOrEqual(0)
  })

  it('is gold while sprinting, fire-red when too low to start one, and white otherwise', () => {
    expect(meterColor(0.8, true)).toBe(UI_COLORS.gold)
    expect(meterColor(MATCH.marchResume - 0.01, false)).toBe(UI_COLORS.fire)
    expect(meterColor(MATCH.marchResume + 0.01, false)).toBe('#ffffff')
    expect(meterColor(0.1, true)).toBe(UI_COLORS.gold)
  })

  it('breathes only when full and never with reduced motion', () => {
    expect(meterBreathes(1, false)).toBe(true)
    expect(meterBreathes(0.9, false)).toBe(false)
    expect(meterBreathes(1, true)).toBe(false)
  })
})

describe('the player circle as a sprint meter', () => {
  /** The single arc mesh: the only plain Mesh in the rig. */
  const arcOf = (rig: WarbandRings): Mesh => {
    const arc = rig.group.children.find((c) => c instanceof Mesh && !(c instanceof InstancedMesh))
    if (!(arc instanceof Mesh)) throw new Error('no arc')
    return arc
  }
  const fillOf = (arc: Mesh): number => {
    const material = arc.material
    if (!(material instanceof ShaderMaterial)) throw new Error('arc is not a shader mesh')
    return material.uniforms.uFill?.value as number
  }

  it('shows an arc as long as the March meter, gliding down while marching and back up while recharging', () => {
    const state = createMatch({ seed: 6, playerClass: 'herbalist' })
    const player = state.warbands[0]
    if (!player) throw new Error('no player')
    const rig = new WarbandRings()
    const arc = arcOf(rig)

    rig.draw(state, 1 / 60, 0)
    expect(arc.visible).toBe(true)
    expect(fillOf(arc)).toBeCloseTo(1, 1)

    player.march = 0.2
    player.marching = true
    for (let i = 0; i < 60; i++) rig.draw(state, 1 / 60, i / 60)
    expect(fillOf(arc)).toBeCloseTo(0.2, 1)

    player.march = 0.9
    player.marching = false
    for (let i = 0; i < 60; i++) rig.draw(state, 1 / 60, i / 60)
    expect(fillOf(arc)).toBeCloseTo(0.9, 1)
    rig.dispose()
  })

  it('hides the arc once the player is routed', () => {
    const state = createMatch({ seed: 6, playerClass: 'herbalist' })
    const player = state.warbands[0]
    if (!player) throw new Error('no player')
    const rig = new WarbandRings()
    rig.draw(state, 1 / 60, 0)
    player.routed = true
    player.units = []
    rig.draw(state, 1 / 60, 0)
    expect(arcOf(rig).visible).toBe(false)
    rig.dispose()
  })
})

describe('WarbandRings focus reticle', () => {
  const reticleCount = (rig: WarbandRings): number => {
    const meshes = rig.group.children.filter((c): c is InstancedMesh => c instanceof InstancedMesh)
    return meshes[meshes.length - 1]?.count ?? -1
  }

  it('rings the enemy warband the player chose to fight, and only that one', () => {
    const state = createMatch({ seed: 6, playerClass: 'herbalist' })
    const player = state.warbands.find((w) => w.isPlayer)
    const rival = state.warbands.find((w) => !w.isPlayer)
    if (!player || !rival) throw new Error('missing warbands')
    const rig = new WarbandRings()

    rig.draw(state, 1 / 60, 0)
    expect(reticleCount(rig)).toBe(0)

    player.focus = rival.id
    rig.draw(state, 1 / 60, 0)
    expect(reticleCount(rig)).toBe(1)

    rival.routed = true
    rival.units = []
    rig.draw(state, 1 / 60, 0)
    expect(reticleCount(rig)).toBe(0)
    rig.dispose()
  })
})
