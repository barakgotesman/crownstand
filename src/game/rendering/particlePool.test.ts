import { BoxGeometry } from 'three'
import { describe, expect, it } from 'vitest'
import { ParticlePool, type ParticleSpec } from './particlePool'

const still: ParticleSpec = {
  x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, gravity: 0, drag: 1, life: 1, size0: 1, size1: 1, color0: 0xff0000, color1: 0x0000ff, spin: 0,
}

const make = (capacity = 4, shrink = false): ParticlePool => new ParticlePool(new BoxGeometry(1, 1, 1), { capacity, shrink })
const matrixOf = (pool: ParticlePool, i: number): number[] => Array.from(pool.mesh.instanceMatrix.array.slice(i * 16, i * 16 + 16))

describe('ParticlePool', () => {
  it('draws each live particle and removes it when its life is over', () => {
    const pool = make()
    pool.spawn({ ...still, life: 0.5 })
    pool.update(0.2)
    expect(pool.count).toBe(1)
    expect(pool.mesh.count).toBe(1)
    pool.update(0.4)
    expect(pool.count).toBe(0)
    expect(pool.mesh.count).toBe(0)
    pool.dispose()
  })

  it('drops spawns beyond its capacity instead of growing', () => {
    const pool = make(2)
    expect(pool.spawn(still)).toBe(true)
    expect(pool.spawn(still)).toBe(true)
    expect(pool.spawn(still)).toBe(false)
    expect(pool.count).toBe(2)
    pool.dispose()
  })

  it('refuses a particle with no life', () => {
    const pool = make()
    expect(pool.spawn({ ...still, life: 0 })).toBe(false)
    pool.dispose()
  })

  it('moves by velocity and falls under gravity', () => {
    const pool = make()
    pool.spawn({ ...still, vx: 2, vy: 0, gravity: 10, life: 5 })
    pool.update(0.5)
    // Matrix elements 12, 13 and 14 hold the position.
    const m = matrixOf(pool, 0)
    expect(m[12]).toBeGreaterThan(0.9)
    expect(m[13]).toBeLessThan(1)
    pool.dispose()
  })

  it('slows with drag the same way at any frame rate', () => {
    const one = make()
    const two = make()
    const spec = { ...still, vx: 10, drag: 0.1, life: 5 }
    one.spawn(spec)
    two.spawn(spec)
    one.update(0.4)
    two.update(0.2)
    two.update(0.2)
    expect(matrixOf(one, 0)[12]).toBeCloseTo(matrixOf(two, 0)[12] ?? 0, 0)
    one.dispose()
    two.dispose()
  })

  it('blends size and color across its life, and shrinks away when asked to', () => {
    const pool = make(4, true)
    pool.spawn({ ...still, size0: 2, size1: 4, life: 1 })
    pool.update(0.5)
    const size = matrixOf(pool, 0)[0] ?? 0
    // Halfway: size 3, then shrunk by (1 - 0.25).
    expect(size).toBeCloseTo(3 * 0.75, 3)
    const rgb = Array.from(pool.mesh.instanceColor?.array.slice(0, 3) ?? [])
    expect(rgb[0]).toBeCloseTo(0.5, 3)
    expect(rgb[2]).toBeCloseTo(0.5, 3)
    pool.dispose()
  })

  it('keeps the other particles intact when one in the middle dies', () => {
    const pool = make()
    pool.spawn({ ...still, x: 1, life: 5 })
    pool.spawn({ ...still, x: 2, life: 0.1 })
    pool.spawn({ ...still, x: 3, life: 5 })
    pool.update(0.2)
    expect(pool.count).toBe(2)
    const xs = [matrixOf(pool, 0)[12], matrixOf(pool, 1)[12]].sort()
    expect(xs[0]).toBeCloseTo(1, 3)
    expect(xs[1]).toBeCloseTo(3, 3)
    pool.dispose()
  })

  it('clears all particles at once', () => {
    const pool = make()
    pool.spawn(still)
    pool.spawn(still)
    pool.clear()
    expect(pool.count).toBe(0)
    expect(pool.mesh.count).toBe(0)
    pool.dispose()
  })
})

describe('ParticlePool size scale', () => {
  it('makes every particle bigger by the scale', () => {
    const plain = new ParticlePool(new BoxGeometry(1, 1, 1), { capacity: 2, shrink: false })
    const bold = new ParticlePool(new BoxGeometry(1, 1, 1), { capacity: 2, shrink: false, sizeScale: 2 })
    plain.spawn(still)
    bold.spawn(still)
    plain.update(0.1)
    bold.update(0.1)
    expect((matrixOf(bold, 0)[0] ?? 0) / (matrixOf(plain, 0)[0] ?? 1)).toBeCloseTo(2, 3)
    plain.dispose()
    bold.dispose()
  })
})
