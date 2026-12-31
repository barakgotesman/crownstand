import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { HudSnapshot } from '@/game/engine/snapshot'
import { Hud } from './Hud'
import type { MatchController } from './matchController'

const snapshot: HudSnapshot = {
  time: 10,
  warbandsLeft: 7,
  coin: 12,
  secondsToTide: 30,
  burning: false,
  march: 0.5,
  routed: false,
  placement: 0,
  scoreboard: [{ warbandId: 0, name: 'Hawks', power: 100, rank: 1, isPlayer: true }],
  playerRank: 1,
}

const controller = {} as MatchController
const render = (s: HudSnapshot | null) =>
  renderToStaticMarkup(<Hud snapshot={s} controller={controller} onLeave={() => undefined} onPause={() => undefined} />)

describe('Hud', () => {
  it('draws nothing before the first snapshot', () => {
    expect(render(null)).toBe('')
  })

  it('shows warbands left, the Tide timer and coin as chips with big numbers', () => {
    const html = render(snapshot)
    expect(html).toContain('aria-label="Warbands left: 7"')
    expect(html).toContain('aria-label="The Tide moves in: 30s"')
    expect(html).toContain('aria-label="Coin: 12"')
  })

  it('has a March button with no text, a pause button and a leave button, all at least 48 px', () => {
    const html = render(snapshot)
    expect(html).toContain('aria-label="March"')
    expect(html).toContain('aria-label="Pause"')
    expect(html.match(/min-h-12 min-w-12/g)?.length).toBe(2)
    expect(html).toContain('h-[4.75rem] w-[4.75rem]')
  })

  it('fills the March arc by the meter and shows no ember glow while safe', () => {
    const html = render(snapshot)
    expect(html).toContain('stroke-dasharray="50 100"')
    expect(html).not.toContain('heat-glow')
  })

  it('shows the ember glow and the safe-ground call while burning', () => {
    const html = render({ ...snapshot, burning: true })
    expect(html).toContain('data-testid="heat-glow"')
    expect(html).toContain('Get to safe ground!')
  })
})
