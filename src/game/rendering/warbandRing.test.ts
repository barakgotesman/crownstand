import { describe, expect, it } from 'vitest'
import type { InstancedMesh } from 'three'
import { createMatch } from '@/game/engine/create'
import { fitCircle, followCircle, WarbandRings } from '@/game/rendering/warbandRing'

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
