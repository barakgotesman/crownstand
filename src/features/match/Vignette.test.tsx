import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Vignette, VIGNETTE_STRENGTH } from './Vignette'

describe('Vignette', () => {
  it('is a single decorative layer that never takes touches', () => {
    const html = renderToStaticMarkup(<Vignette />)
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('pointer-events-none')
    expect(html.match(/<div/g)).toHaveLength(1)
  })

  it('darkens the edges but leaves the middle of the screen clear', () => {
    const html = renderToStaticMarkup(<Vignette />)
    expect(html).toContain('radial-gradient')
    expect(html).toContain('transparent 52%')
    expect(VIGNETTE_STRENGTH).toBeGreaterThan(0.2)
    expect(VIGNETTE_STRENGTH).toBeLessThan(0.7)
  })
})
