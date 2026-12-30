import { BoxGeometry, Quaternion, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { setBillboardFacing } from './billboard'
import { ParticlePool, softEnvelope, spritePool, type ParticleSpec } from './particlePool'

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

describe('soft sprite pools', () => {
  const alphaOf = (pool: ParticlePool, i: number): number => (pool.mesh.geometry.getAttribute('instanceAlpha').array as Float32Array)[i] ?? -1

  it('fades a soft particle in, then out, by alpha instead of shrinking it', () => {
    const pool = spritePool('soft', { capacity: 4, additive: true })
    pool.spawn({ ...still, life: 1, size0: 2, size1: 2 })
    pool.update(0.01)
    const born = alphaOf(pool, 0)
    pool.update(0.29)
    const mid = alphaOf(pool, 0)
    pool.update(0.6)
    const late = alphaOf(pool, 0)
    expect(born).toBeLessThan(mid)
    expect(late).toBeLessThan(mid)
    expect(mid).toBeGreaterThan(0.4)
    // The size holds: only the alpha changes.
    expect(matrixOf(pool, 0)[0]).toBeCloseTo(2, 5)
    pool.dispose()
  })

  it('keeps the peak alpha a particle was given', () => {
    const pool = spritePool('soft', { capacity: 2 })
    pool.spawn({ ...still, life: 1, alpha: 0.3 })
    pool.update(0.3)
    expect(alphaOf(pool, 0)).toBeLessThanOrEqual(0.3 + 1e-6)
    expect(alphaOf(pool, 0)).toBeGreaterThan(0.1)
    pool.dispose()
  })

  it('turns the quads to face the camera', () => {
    const turned = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.9)
    setBillboardFacing(turned)
    const pool = spritePool('soft', { capacity: 2 })
    pool.spawn({ ...still, spin: 0 })
    pool.update(0.01)
    // A quad's normal starts along +z; after facing the camera it points the way the camera's +z does.
    const m = matrixOf(pool, 0)
    const normal = new Vector3(m[8] ?? 0, m[9] ?? 0, m[10] ?? 0).normalize()
    const expected = new Vector3(0, 0, 1).applyQuaternion(turned)
    expect(normal.distanceTo(expected)).toBeLessThan(1e-4)
    setBillboardFacing(new Quaternion())
    pool.dispose()
  })

  it('has an envelope that is 0 at birth and death and brightest in between', () => {
    expect(softEnvelope(0)).toBe(0)
    expect(softEnvelope(1)).toBe(0)
    expect(softEnvelope(0.2)).toBeGreaterThan(softEnvelope(0.9))
  })

  it('frees its texture along with the rest', () => {
    const pool = spritePool('star', { capacity: 2 })
    expect(() => pool.dispose()).not.toThrow()
  })
})
