import { describe, expect, it } from 'vitest'
import type { BufferGeometry } from 'three'
import { CLASS_IDS } from '@/game/config/classes'
import { triangleCount } from '@/game/rendering/models/kit'
import { buildUnitModel } from '@/game/rendering/models'
import { buildChestBase, buildChestLid, buildCoin } from '@/game/rendering/models/props'
import { buildCreatureModel } from '@/game/rendering/models/creatures'
import { PART_NAMES } from '@/game/rendering/models/types'
import { CREATURES, type CreatureKind } from '@/game/config/match'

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

  it('keeps every wild creature inside its triangle budget: small ones like a unit, great beasts under 2,000', () => {
    const great: CreatureKind[] = ['boar', 'frostTroll']
    for (const kind of Object.keys(CREATURES) as CreatureKind[]) {
      const total = Object.values(buildCreatureModel(kind).parts).reduce((sum, part) => sum + (part ? triangleCount(part.geometry) : 0), 0)
      expect(total, kind).toBeLessThanOrEqual(great.includes(kind) ? 2000 : UNIT_TRIANGLES)
    }
  })

  it('gives every creature a body, and the walkers legs or arms to swing', () => {
    for (const kind of Object.keys(CREATURES) as CreatureKind[]) {
      const { parts } = buildCreatureModel(kind)
      expect(parts.body, kind).toBeDefined()
    }
    expect(buildCreatureModel('fieldWolf').parts.legsF).toBeDefined()
    expect(buildCreatureModel('frostTroll').parts.armL).toBeDefined()
    expect(buildCreatureModel('mireWight').parts.armR).toBeDefined()
    expect(buildCreatureModel('imp').parts.ears).toBeDefined()
  })
})
