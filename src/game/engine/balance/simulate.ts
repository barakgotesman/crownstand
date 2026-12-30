import { createBots } from '../../ai/bot'
import type { BiomeId } from '../../config/biomes'
import { CLASS_IDS, type ClassId } from '../../config/classes'
import { MATCH, TIDE } from '../../config/match'
import { createMatch } from '../create'
import { createRng, type Rng } from '../rng'
import { drainEvents, stepMatch } from '../step'
import type { GameState, Personality } from '../types'
import { makeUnit } from '../units'

export const PERSONALITIES: readonly Personality[] = ['bold', 'greedy', 'cautious']

/** What a controlled bot-only match is set up with. */
export interface MatchSetup {
  seed: number
  biome: BiomeId
  /** Starting class of each warband, by id. Omitted warbands keep the class the seed gave them. */
  starters?: readonly ClassId[]
  /** Personality of each warband, by id. Omitted warbands keep the one the seed gave them. */
  personalities?: readonly Personality[]
}

/** What happened in one match, in numbers. */
export interface MatchStats {
  seed: number
  biome: BiomeId
  winnerId: number
  winnerClass: ClassId
  winnerPersonality: Personality
  startClasses: ClassId[]
  personalities: Personality[]
  /** Seconds the match lasted. */
  seconds: number
  /** True when the match was still going when sudden death began. */
  suddenDeath: boolean
  /** Warbands routed before the 20 second mark. */
  routedEarly: number
  chestsOpened: number
  knightings: number
  creatureDeaths: number
  /** Units alive across all warbands at the end. */
  unitsAtEnd: number
}

/** Warbands routed before this many seconds count as "early" for the opening-calm check. */
export const EARLY_SECONDS = 20

/**
 * Plays one match of bots against bots, headless, and counts what happened. Deterministic:
 * the same setup always gives the same result.
 * @param setup - Seed, biome and any forced starting classes or personalities.
 * @returns The numbers for this match.
 */
export function playBotMatch(setup: MatchSetup): MatchStats {
  const state = createMatch({ seed: setup.seed, playerClass: null, biome: setup.biome })
  applySetup(state, setup)
  const startClasses = state.warbands.map((w) => w.units[0]?.classId ?? 'shieldman')
  const personalities = state.warbands.map((w) => w.personality)
  const bots = createBots(setup.seed)

  let chestsOpened = 0
  let knightings = 0
  let creatureDeaths = 0
  let routedEarly = 0
  let suddenDeath = false
  while (!state.ended) {
    stepMatch(state, bots.think(state))
    for (const event of drainEvents(state)) {
      if (event.type === 'chestOpened') chestsOpened++
      else if (event.type === 'knighted') knightings++
      else if (event.type === 'creatureDied') creatureDeaths++
      else if (event.type === 'warbandRouted' && state.time < EARLY_SECONDS) routedEarly++
    }
    if (state.tide.suddenDeath) suddenDeath = true
  }

  const winnerId = state.winnerId ?? 0
  return {
    seed: setup.seed,
    biome: setup.biome,
    winnerId,
    winnerClass: startClasses[winnerId] ?? 'shieldman',
    winnerPersonality: personalities[winnerId] ?? 'bold',
    startClasses,
    personalities,
    seconds: state.time,
    suddenDeath,
    routedEarly,
    chestsOpened,
    knightings,
    creatureDeaths,
    unitsAtEnd: state.warbands.reduce((sum, w) => sum + w.units.length, 0),
  }
}

/** Replaces starting classes and personalities with the setup's, keeping the rest of the match as generated. */
function applySetup(state: GameState, setup: MatchSetup): void {
  state.warbands.forEach((warband, i) => {
    const personality = setup.personalities?.[i]
    if (personality) warband.personality = personality
    const starter = setup.starters?.[i]
    const first = warband.units[0]
    if (starter && first && first.classId !== starter) warband.units = [makeUnit(state, warband, starter, false, warband.leader)]
  })
}

/** Shuffles a copy of a list with the seeded generator (Fisher-Yates). */
function shuffled<T>(items: readonly T[], rng: Rng): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = rng.int(i + 1)
    const keep = copy[i] as T
    copy[i] = copy[j] as T
    copy[j] = keep
  }
  return copy
}

/**
 * Builds a controlled setup for a match: every class starts in exactly two warbands, and the
 * three personalities are spread as evenly as ten warbands allow, in a seeded random order so
 * no class or personality gets a lucky spawn position more often than another.
 * @param seed - Match seed; also seeds the shuffle.
 * @param biome - Biome to play on.
 */
export function controlledSetup(seed: number, biome: BiomeId): MatchSetup {
  const rng = createRng(seed ^ 0x5bd1e995)
  const classes = CLASS_IDS.flatMap((id) => [id, id])
  const personalities = Array.from({ length: MATCH.warbandCount }, (_, i) => PERSONALITIES[(i + seed) % PERSONALITIES.length] as Personality)
  return { seed, biome, starters: shuffled(classes, rng), personalities: shuffled(personalities, rng) }
}

/** The numbers a balance report is made of. */
export interface BalanceReport {
  matches: number
  /** Share of wins per starting class, divided by the share its warbands would win by chance (1 is fair). */
  classStrength: Record<ClassId, number>
  classWins: Record<ClassId, number>
  /** The same per personality; the chance share depends on how many warbands had each one. */
  personalityStrength: Record<Personality, number>
  personalityWins: Record<Personality, number>
  /** Match length: mean, median, longest, and how many ran into sudden death. */
  seconds: { mean: number; median: number; max: number; suddenDeathMatches: number }
  /** Average warbands routed in the first 20 seconds. */
  earlyRouts: number
  chestsOpened: number
  knightings: number
  creatureDeaths: number
  unitsAtEnd: number
}

/** Mean of a list of numbers (0 for an empty list). */
function mean(values: readonly number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, v) => sum + v, 0) / values.length
}

/**
 * Turns many matches into balance numbers. A strength of 1 means a class (or personality) won
 * exactly as often as chance would give it; the targets are roughly 0.5 to 1.8.
 * @param results - Stats of matches played with `controlledSetup` (or any setup).
 */
export function summarize(results: readonly MatchStats[]): BalanceReport {
  const classWins = Object.fromEntries(CLASS_IDS.map((id) => [id, 0])) as Record<ClassId, number>
  const classChances = { ...classWins }
  const personalityWins = { bold: 0, greedy: 0, cautious: 0 } as Record<Personality, number>
  const personalityChances = { ...personalityWins }
  for (const match of results) {
    classWins[match.winnerClass]++
    personalityWins[match.winnerPersonality]++
    for (const id of match.startClasses) classChances[id] += 1 / match.startClasses.length
    for (const p of match.personalities) personalityChances[p] += 1 / match.personalities.length
  }
  const strength = (wins: number, chances: number): number => (chances === 0 ? 0 : wins / chances)

  const seconds = results.map((r) => r.seconds).sort((a, b) => a - b)
  return {
    matches: results.length,
    classStrength: Object.fromEntries(CLASS_IDS.map((id) => [id, strength(classWins[id], classChances[id])])) as Record<ClassId, number>,
    classWins,
    personalityStrength: Object.fromEntries(PERSONALITIES.map((p) => [p, strength(personalityWins[p], personalityChances[p])])) as Record<Personality, number>,
    personalityWins,
    seconds: {
      mean: mean(seconds),
      median: seconds[Math.floor(seconds.length / 2)] ?? 0,
      max: seconds[seconds.length - 1] ?? 0,
      suddenDeathMatches: results.filter((r) => r.suddenDeath).length,
    },
    earlyRouts: mean(results.map((r) => r.routedEarly)),
    chestsOpened: mean(results.map((r) => r.chestsOpened)),
    knightings: mean(results.map((r) => r.knightings)),
    creatureDeaths: mean(results.map((r) => r.creatureDeaths)),
    unitsAtEnd: mean(results.map((r) => r.unitsAtEnd)),
  }
}

/**
 * Plays a batch of controlled matches over several biomes.
 * @param biomes - Biomes to play on; each gets the same number of matches.
 * @param perBiome - Matches per biome.
 * @param firstSeed - Seed of the first match; the rest follow.
 */
export function playBatch(biomes: readonly BiomeId[], perBiome: number, firstSeed = 1): MatchStats[] {
  const results: MatchStats[] = []
  for (const biome of biomes) {
    for (let i = 0; i < perBiome; i++) results.push(playBotMatch(controlledSetup(firstSeed + i * 7919, biome)))
  }
  return results
}

/** The sudden-death time, so reports can say how close matches ran to it. */
export const SUDDEN_DEATH_SECONDS = TIDE.suddenDeathSeconds

/** Formats a report as Markdown for docs/balance.md. */
export function formatReport(report: BalanceReport, title: string): string {
  const f = (n: number, digits = 2): string => n.toFixed(digits)
  const rows = (map: Record<string, number>, wins: Record<string, number>): string =>
    Object.entries(map)
      .map(([name, value]) => `| ${name} | ${wins[name] ?? 0} | ${f(value)} |`)
      .join('\n')
  return [
    `### ${title}`,
    '',
    `${report.matches} matches.`,
    '',
    '| Class | Wins | Strength (1 = fair) |',
    '|---|---|---|',
    rows(report.classStrength, report.classWins),
    '',
    '| Personality | Wins | Strength (1 = fair) |',
    '|---|---|---|',
    rows(report.personalityStrength, report.personalityWins),
    '',
    `- Match length: mean ${f(report.seconds.mean, 0)} s, median ${f(report.seconds.median, 0)} s, longest ${f(report.seconds.max, 0)} s; ${report.seconds.suddenDeathMatches} matches reached sudden death (${SUDDEN_DEATH_SECONDS} s).`,
    `- Warbands routed in the first ${EARLY_SECONDS} s: ${f(report.earlyRouts)} on average.`,
    `- Per match: ${f(report.chestsOpened, 1)} chests opened, ${f(report.knightings, 1)} knightings, ${f(report.creatureDeaths, 1)} creatures slain, ${f(report.unitsAtEnd, 1)} units alive at the end.`,
    '',
  ].join('\n')
}
