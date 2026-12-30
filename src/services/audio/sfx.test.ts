import { describe, expect, it } from 'vitest'
import type { SoundName } from './cues'
import { SFX, SFX_RATE, mixSfx } from './sfx'

/** Number of parameters ZzFX accepts. */
const ZZFX_PARAMETERS = 21

describe('SFX table', () => {
  const names = Object.keys(SFX) as SoundName[]

  it('defines at least one layer for every sound name', () => {
    expect(names.length).toBeGreaterThanOrEqual(15)
    for (const name of names) expect(SFX[name].length).toBeGreaterThan(0)
  })

  it.each(names)('gives %s the full set of ZzFX parameters, all finite, and starts layers in order', (name) => {
    const layers = SFX[name]
    for (const layer of layers) {
      expect(layer.params).toHaveLength(ZZFX_PARAMETERS)
      expect(layer.params.every(Number.isFinite)).toBe(true)
    }
    expect(layers.map((l) => l.at)).toEqual([...layers.map((l) => l.at)].sort((a, b) => a - b))
  })
})

describe('mixSfx', () => {
  it('starts each layer at its own time and is as long as the last one needs', () => {
    const mixed = mixSfx([
      { samples: [0.5, 0.5], at: 0 },
      { samples: [0.25], at: 1 },
    ])
    expect(mixed).toHaveLength(SFX_RATE + 1)
    expect(mixed[0]).toBe(0.5)
    expect(mixed[SFX_RATE]).toBe(0.25)
  })

  it('adds overlapping layers and clips the sum to full scale', () => {
    const mixed = mixSfx([
      { samples: [0.8], at: 0 },
      { samples: [0.8], at: 0 },
    ])
    expect(mixed[0]).toBe(1)
  })
})
