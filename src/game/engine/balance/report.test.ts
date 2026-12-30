import { writeFileSync } from 'node:fs'
import { describe, it } from 'vitest'
import { BIOME_IDS } from '../../config/biomes'
import { formatReport, playBatch, summarize } from './simulate'

/**
 * Not a test: a report generator. It plays hundreds of whole matches, so it only runs when asked:
 *   BALANCE_REPORT=docs/balance-latest.md BALANCE_MATCHES=50 npx vitest run src/game/engine/balance/report.test.ts
 * It writes Markdown with per-class and per-personality win strength, match lengths and more.
 */
describe.skipIf(!process.env.BALANCE_REPORT)('balance report', () => {
  it('plays many controlled matches and writes the report', { timeout: 3_600_000 }, () => {
    const perBiome = Number(process.env.BALANCE_MATCHES ?? 25)
    const sections = [`## ${perBiome * BIOME_IDS.length} bot-only matches, ${perBiome} per biome`, '']
    const all = playBatch(BIOME_IDS, perBiome)
    sections.push(formatReport(summarize(all), 'All biomes'))
    for (const biome of BIOME_IDS) sections.push(formatReport(summarize(all.filter((m) => m.biome === biome)), biome))
    writeFileSync(process.env.BALANCE_REPORT ?? 'balance-latest.md', sections.join('\n'))
  })
})
