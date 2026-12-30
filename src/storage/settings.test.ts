import { beforeEach, describe, expect, it } from 'vitest'
import { applyOutcome, FRESH_STATS, loadStats, recordMatch } from './localStats'
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './settings'

/** A tiny in-memory stand-in for localStorage, since tests run without a browser. */
function installStorage(): void {
  const data = new Map<string, string>()
  const storage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
  }
  Object.defineProperty(globalThis, 'window', { value: { localStorage: storage }, configurable: true })
}

beforeEach(installStorage)

describe('settings storage', () => {
  it('gives the defaults to a new player', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('remembers what was saved', () => {
    saveSettings({ ...DEFAULT_SETTINGS, musicVolume: 0.2, graphics: 'low', chestMode: 'choice' })
    expect(loadSettings()).toMatchObject({ musicVolume: 0.2, graphics: 'low', chestMode: 'choice' })
  })

  it('falls back to the defaults for damaged or out-of-range data', () => {
    window.localStorage.setItem('crownstand.settings', '{not json')
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS)
    window.localStorage.setItem('crownstand.settings', JSON.stringify({ v: 1, data: { ...DEFAULT_SETTINGS, musicVolume: 9 } }))
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('ignores a save made by another version of the format', () => {
    window.localStorage.setItem('crownstand.settings', JSON.stringify({ v: 99, data: DEFAULT_SETTINGS }))
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS)
  })
})

describe('local stats', () => {
  it('counts a loss and a win, and keeps the best placement and the longest time', () => {
    const afterLoss = applyOutcome(FRESH_STATS, { placement: 6, secondsSurvived: 80 })
    expect(afterLoss).toEqual({ matchesPlayed: 1, wins: 0, bestPlacement: 6, longestSeconds: 80 })
    const afterWin = applyOutcome(afterLoss, { placement: 1, secondsSurvived: 60 })
    expect(afterWin).toEqual({ matchesPlayed: 2, wins: 1, bestPlacement: 1, longestSeconds: 80 })
  })

  it('does not worsen the best placement after a bad match', () => {
    const stats = applyOutcome({ ...FRESH_STATS, bestPlacement: 2 }, { placement: 9, secondsSurvived: 10 })
    expect(stats.bestPlacement).toBe(2)
  })

  it('saves each recorded match and loads it back', () => {
    recordMatch({ placement: 3, secondsSurvived: 95 })
    recordMatch({ placement: 1, secondsSurvived: 120 })
    expect(loadStats()).toEqual({ matchesPlayed: 2, wins: 1, bestPlacement: 1, longestSeconds: 120 })
  })
})
