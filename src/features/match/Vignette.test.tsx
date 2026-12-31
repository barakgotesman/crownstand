import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { HEAT_STRENGTH, HeatGlow, Vignette, VIGNETTE_STRENGTH } from './Vignette'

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

describe('HeatGlow', () => {
  it('shows nothing while the warband is safe', () => {
    expect(renderToStaticMarkup(<HeatGlow active={false} reducedMotion={false} />)).toBe('')
  })

  it('shows a warm, faint ember tint that pulses, and holds still when motion is reduced', () => {
    expect(HEAT_STRENGTH).toBeGreaterThanOrEqual(0.2)
    expect(HEAT_STRENGTH).toBeLessThanOrEqual(0.3)
    const pulsing = renderToStaticMarkup(<HeatGlow active reducedMotion={false} />)
    expect(pulsing).toContain('class="pointer-events-none absolute inset-0 heat-glow"')
    expect(pulsing).toContain('pointer-events-none')
    expect(renderToStaticMarkup(<HeatGlow active reducedMotion />)).not.toContain('inset-0 heat-glow')
  })
})
