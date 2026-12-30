import { describe, expect, it } from 'vitest'
import { CLASS_IDS } from '../../config/classes'
import { MATCH } from '../../config/match'
import { controlledSetup, formatReport, playBotMatch, summarize, type MatchStats } from './simulate'

/** Whole matches are heavy, so give them room when the full suite runs in parallel. */
const MATCH_TIMEOUT = 60_000

describe('controlledSetup', () => {
  it('starts every class in exactly two warbands and spreads the personalities evenly', () => {
    for (const seed of [1, 2, 3, 4]) {
      const setup = controlledSetup(seed, 'kingsmead')
      for (const id of CLASS_IDS) expect(setup.starters?.filter((s) => s === id)).toHaveLength(2)
      const counts = ['bold', 'greedy', 'cautious'].map((p) => setup.personalities?.filter((x) => x === p).length ?? 0)
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1)
    }
  })

  it('is deterministic and shuffles differently for different seeds', () => {
    expect(controlledSetup(5, 'wyrmpass')).toEqual(controlledSetup(5, 'wyrmpass'))
    expect(controlledSetup(5, 'wyrmpass').starters).not.toEqual(controlledSetup(6, 'wyrmpass').starters)
  })
})

describe('playBotMatch', () => {
  it('plays a whole controlled match with sensible numbers, deterministically', { timeout: MATCH_TIMEOUT }, () => {
    const setup = controlledSetup(9, 'drownedAbbey')
    const a = playBotMatch(setup)
    expect(a.startClasses).toEqual(setup.starters)
    expect(a.winnerId).toBeGreaterThanOrEqual(0)
    expect(a.winnerId).toBeLessThan(MATCH.warbandCount)
    expect(a.seconds).toBeGreaterThan(0)
    expect(a.seconds).toBeLessThanOrEqual(MATCH.maxSeconds + 1)
    expect(playBotMatch(setup)).toEqual(a)
  })
})

describe('summarize', () => {
  /** A fake match won by a given class and personality. */
  function fake(winnerClass: MatchStats['winnerClass'], seconds: number, suddenDeath = false): MatchStats {
    const startClasses = CLASS_IDS.flatMap((id) => [id, id])
    return {
      seed: 1,
      biome: 'kingsmead',
      winnerId: 0,
      winnerClass,
      winnerPersonality: 'bold',
      startClasses,
      personalities: Array.from({ length: 10 }, (_, i) => (['bold', 'greedy', 'cautious'] as const)[i % 3] ?? 'bold'),
      seconds,
      suddenDeath,
      routedEarly: 1,
      chestsOpened: 4,
      knightings: 2,
      creatureDeaths: 3,
      unitsAtEnd: 5,
    }
  }

  it('gives a fair spread a strength of 1 and a dominant class a high one', () => {
    const fair = summarize(CLASS_IDS.map((id) => fake(id, 100)))
    for (const id of CLASS_IDS) expect(fair.classStrength[id]).toBeCloseTo(1)

    const lopsided = summarize(CLASS_IDS.flatMap(() => [fake('longbowman', 100)]))
    expect(lopsided.classStrength.longbowman).toBeCloseTo(5)
    expect(lopsided.classStrength.peddler).toBe(0)
  })

  it('reports match length, early routs and per-match counts', () => {
    const report = summarize([fake('shieldman', 80), fake('peddler', 160, true), fake('herbalist', 120)])
    expect(report.seconds).toMatchObject({ mean: 120, median: 120, max: 160, suddenDeathMatches: 1 })
    expect(report).toMatchObject({ earlyRouts: 1, chestsOpened: 4, knightings: 2, creatureDeaths: 3, unitsAtEnd: 5 })
  })

  it('formats a Markdown report with every class and personality', () => {
    const text = formatReport(summarize([fake('shieldman', 80)]), 'Test')
    for (const id of CLASS_IDS) expect(text).toContain(`| ${id} |`)
    expect(text).toContain('| bold |')
    expect(text).toContain('### Test')
  })
})
