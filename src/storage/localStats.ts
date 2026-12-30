import { z } from 'zod'
import { loadVersioned, saveVersioned } from './versioned'

const KEY = 'crownstand.stats'
const VERSION = 1

const schema = z.object({
  matchesPlayed: z.number().int().min(0),
  wins: z.number().int().min(0),
  /** Best (lowest) placement reached, or null before the first match. */
  bestPlacement: z.number().int().min(1).nullable(),
  /** Longest time survived in one match, in seconds. */
  longestSeconds: z.number().min(0),
})

export type LocalStats = z.infer<typeof schema>

/** The record of a player who has not played yet. */
export const FRESH_STATS: LocalStats = { matchesPlayed: 0, wins: 0, bestPlacement: null, longestSeconds: 0 }

/** What one finished match adds to the record. */
export interface MatchOutcome {
  /** 1 means the player won. */
  placement: number
  secondsSurvived: number
}

/**
 * Adds a finished match to the record. Pure, so it can be tested without storage.
 * @param stats - The record so far.
 * @param outcome - How the match went.
 * @returns The updated record.
 */
export function applyOutcome(stats: LocalStats, outcome: MatchOutcome): LocalStats {
  return {
    matchesPlayed: stats.matchesPlayed + 1,
    wins: stats.wins + (outcome.placement === 1 ? 1 : 0),
    bestPlacement: stats.bestPlacement === null ? outcome.placement : Math.min(stats.bestPlacement, outcome.placement),
    longestSeconds: Math.max(stats.longestSeconds, outcome.secondsSurvived),
  }
}

/** Loads the saved record; anything missing or damaged gives a fresh one. */
export function loadStats(): LocalStats {
  return loadVersioned(KEY, VERSION, schema, FRESH_STATS)
}

/**
 * Remembers a finished match.
 * @param outcome - How the match went.
 * @returns The record after adding it.
 */
export function recordMatch(outcome: MatchOutcome): LocalStats {
  const next = applyOutcome(loadStats(), outcome)
  saveVersioned(KEY, VERSION, next)
  return next
}
