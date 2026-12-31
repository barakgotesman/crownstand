import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { ScoreRow } from '@/game/engine/scoreboard'
import { Scoreboard } from './Scoreboard'

const rows: ScoreRow[] = [
  { warbandId: 2, name: 'Ravens', power: 300, rank: 1, isPlayer: false },
  { warbandId: 0, name: 'Hawks', power: 200, rank: 2, isPlayer: true },
  { warbandId: 5, name: 'Wolves', power: 100, rank: 3, isPlayer: false },
]

describe('Scoreboard', () => {
  it('draws nothing when no warband stands', () => {
    expect(renderToStaticMarkup(<Scoreboard rows={[]} playerRank={1} />)).toBe('')
  })

  it('lists only the rows it is given, three at most from the snapshot', () => {
    const html = renderToStaticMarkup(<Scoreboard rows={rows} playerRank={2} />)
    expect(html.match(/<li/g)).toHaveLength(3)
    expect(html).toContain('You')
    expect(html).toContain('Ravens')
  })

  it('shows our own place as a big numeral with its ordinal, even outside the top three', () => {
    const html = renderToStaticMarkup(<Scoreboard rows={rows} playerRank={6} />)
    expect(html).toContain('aria-label="Your place: 6th"')
    expect(html).toContain('text-6xl')
    expect(html.match(/<li/g)).toHaveLength(3)
  })
})
