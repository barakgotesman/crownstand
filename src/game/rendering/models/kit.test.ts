import { describe, expect, it } from 'vitest'
import { box, CONTACT, contactShade, merge, triangleCount } from './kit'

/** Brightness of the vertex nearest to a height, taken from the first color channel. */
function brightnessAt(geometry: ReturnType<typeof merge>, height: number, facing?: 'down' | 'up' | 'side'): number {
  const position = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  const color = geometry.getAttribute('color')
  let best = 0
  let bestGap = Infinity
  for (let i = 0; i < position.count; i++) {
    if (facing === 'down' && normal.getY(i) > -0.5) continue
    if (facing === 'up' && normal.getY(i) < 0.5) continue
    if (facing === 'side' && Math.abs(normal.getY(i)) > 0.5) continue
    const gap = Math.abs(position.getY(i) - height)
    if (gap < bestGap) {
      bestGap = gap
      best = color.getX(i)
    }
  }
  return best
}

/** A white column standing on the ground, so brightness is the shading itself. */
const column = (): ReturnType<typeof merge> => merge([box(1, 2.4, 1, '#ffffff', { at: [0, 1.2, 0] })])

describe('contactShade', () => {
  it('darkens vertices at the ground more than vertices higher up', () => {
    const shaded = contactShade(column())
    expect(brightnessAt(shaded, 0.0, 'side')).toBeLessThan(brightnessAt(shaded, 1.4, 'side'))
    expect(brightnessAt(shaded, 2.4, 'side')).toBeCloseTo(1, 5)
  })

  it('darkens faces that look down more than faces that look up', () => {
    const shaded = contactShade(column())
    expect(brightnessAt(shaded, 2.4, 'down')).toBeLessThan(brightnessAt(shaded, 2.4, 'up'))
  })

  it('never goes below the floor, however low and downward-facing', () => {
    const shaded = contactShade(column())
    const color = shaded.getAttribute('color')
    for (let i = 0; i < color.count; i++) expect(color.getX(i)).toBeGreaterThanOrEqual(CONTACT.floor - 1e-9)
  })

  it('changes colors only: no triangles are added', () => {
    const plain = column()
    const before = triangleCount(plain)
    expect(triangleCount(contactShade(plain))).toBe(before)
  })

  it('does nothing at strength zero and scales with strength', () => {
    const none = contactShade(column(), 0)
    const half = contactShade(column(), 0.5)
    const full = contactShade(column(), 1)
    expect(brightnessAt(none, 0, 'side')).toBeCloseTo(1, 5)
    expect(brightnessAt(half, 0, 'side')).toBeGreaterThan(brightnessAt(full, 0, 'side'))
    expect(brightnessAt(half, 0, 'side')).toBeLessThan(1)
  })
})
