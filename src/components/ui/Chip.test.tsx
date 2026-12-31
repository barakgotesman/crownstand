import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Chip, ChipButton } from './Chip'

describe('Chip', () => {
  it('reads as one named value with a big number and a small caption', () => {
    const html = renderToStaticMarkup(<Chip label="Coin" value={9} tone="gold" />)
    expect(html).toContain('aria-label="Coin: 9"')
    expect(html).toContain('text-2xl')
    expect(html).toContain('text-gold')
    expect(html).toContain('Coin</span>')
  })

  it('has a tappable form that is at least 48 px', () => {
    const html = renderToStaticMarkup(<ChipButton>Leave</ChipButton>)
    expect(html).toContain('min-h-12 min-w-12')
  })
})
