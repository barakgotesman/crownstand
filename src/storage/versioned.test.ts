import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { loadProgress, markFirstMatchDone } from './progress'
import { loadVersioned, saveVersioned } from './versioned'

/** A minimal in-memory stand-in for localStorage, since tests run without a browser. */
function fakeStorage(): Storage {
  const data = new Map<string, string>()
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
    clear: () => data.clear(),
    key: (i) => [...data.keys()][i] ?? null,
    get length() {
      return data.size
    },
  }
}

const schema = z.object({ volume: z.number().min(0).max(1) })

beforeEach(() => {
  vi.stubGlobal('window', { localStorage: fakeStorage() })
})

describe('versioned storage', () => {
  it('returns the fallback when nothing is saved', () => {
    expect(loadVersioned('k', 1, schema, { volume: 0.5 })).toEqual({ volume: 0.5 })
  })

  it('round-trips a value', () => {
    saveVersioned('k', 1, { volume: 0.8 })
    expect(loadVersioned('k', 1, schema, { volume: 0.5 })).toEqual({ volume: 0.8 })
  })

  it('ignores a value from another version of the format', () => {
    saveVersioned('k', 1, { volume: 0.8 })
    expect(loadVersioned('k', 2, schema, { volume: 0.5 })).toEqual({ volume: 0.5 })
  })

  it('ignores data that fails the schema, and text that is not JSON', () => {
    saveVersioned('k', 1, { volume: 7 })
    expect(loadVersioned('k', 1, schema, { volume: 0.5 })).toEqual({ volume: 0.5 })
    window.localStorage.setItem('k', '{not json')
    expect(loadVersioned('k', 1, schema, { volume: 0.5 })).toEqual({ volume: 0.5 })
  })

  it('survives storage that throws or does not exist', () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('blocked')
      },
    })
    expect(() => saveVersioned('k', 1, { volume: 1 })).not.toThrow()
    expect(loadVersioned('k', 1, schema, { volume: 0.5 })).toEqual({ volume: 0.5 })
  })
})

describe('progress', () => {
  it('starts fresh and remembers that the first match is done', () => {
    expect(loadProgress().firstMatchDone).toBe(false)
    markFirstMatchDone()
    expect(loadProgress().firstMatchDone).toBe(true)
  })
})
