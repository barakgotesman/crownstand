import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { KnightBanner } from './KnightBanner'

describe('KnightBanner', () => {
  it('draws nothing while there is no knighting', () => {
    expect(renderToStaticMarkup(<KnightBanner banner={null} onDone={() => undefined} reducedMotion={false} />)).toBe('')
  })

  it('shows the Knight title and what changed, and never takes touches', () => {
    const html = renderToStaticMarkup(
      <KnightBanner
        banner={{ id: 1, classId: 'herbalist', title: 'Knight of the Grove', effect: 'Heals everyone around, not just one.' }}
        onDone={() => undefined}
        reducedMotion
      />,
    )
    expect(html).toContain('Knight of the Grove')
    expect(html).toContain('Heals everyone around')
    expect(html).toContain('pointer-events-none')
    expect(html).not.toContain('<button')
  })
})
