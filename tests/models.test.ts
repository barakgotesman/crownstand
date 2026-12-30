import { describe, expect, it } from 'vitest'
import type { BufferGeometry } from 'three'
import { CLASS_IDS } from '@/game/config/classes'
import { triangleCount } from '@/game/rendering/models/kit'
import { buildUnitModel } from '@/game/rendering/models'
import { buildBoarBody, buildBoarHead, buildChestBase, buildChestLid, buildCoin, buildImp } from '@/game/rendering/models/props'
import { PART_NAMES } from '@/game/rendering/models/types'

/** Mobile budget for one unit, from the art direction. */
const UNIT_TRIANGLES = 800

describe.each(CLASS_IDS)('%s model', (classId) => {
  const model = buildUnitModel(classId)

  it('has every named part with colored geometry', () => {
    for (const name of PART_NAMES.filter((n) => n !== 'knight')) {
      const part = model.parts[name as keyof typeof model.parts]
      expect(part.solid.getAttribute('position').count).toBeGreaterThan(0)
      expect(part.solid.getAttribute('color')).toBeDefined()
    }
    expect(model.knight.solid.getAttribute('position').count).toBeGreaterThan(0)
  })

  it('has a team-colored layer on the torso', () => {
    expect(model.parts.torso.team).toBeDefined()
  })

  it('stays inside the unit triangle budget, with or without Knight gear', () => {
    const plain = Object.values(model.parts).reduce(
      (sum, part) => sum + triangleCount(part.solid) + (part.team ? triangleCount(part.team) : 0),
      0,
    )
    expect(plain).toBeLessThanOrEqual(UNIT_TRIANGLES)
    expect(plain + triangleCount(model.knight.solid)).toBeLessThanOrEqual(UNIT_TRIANGLES)
  })
})

describe('prop and creature models', () => {
  const tris = (geometries: BufferGeometry[]): number => geometries.reduce((sum, g) => sum + triangleCount(g), 0)

  it('keeps props under 300 triangles', () => {
    expect(tris([buildCoin()])).toBeLessThanOrEqual(300)
    expect(tris([buildChestBase(), buildChestLid()])).toBeLessThanOrEqual(300)
  })

  it('keeps the Bog Imp inside the unit budget and the Cinder Boar under 2,000 triangles', () => {
    expect(tris([buildImp()])).toBeLessThanOrEqual(UNIT_TRIANGLES)
    expect(tris([buildBoarBody(), buildBoarHead()])).toBeLessThanOrEqual(2000)
  })
})
