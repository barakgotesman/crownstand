import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SprintIcon } from './SprintIcon'

describe('SprintIcon', () => {
  const markup = renderToStaticMarkup(<SprintIcon className="h-10 w-10" />)

  it('is an inline vector that takes the color of its button and is hidden from screen readers', () => {
    expect(markup).toContain('<svg')
    expect(markup).toContain('fill="currentColor"')
    expect(markup).toContain('aria-hidden="true"')
    expect(markup).toContain('class="h-10 w-10"')
  })

  it('carries no text, so the button label comes from the interface text', () => {
    expect(markup).not.toContain('<text')
    expect(markup).not.toMatch(/>[A-Za-z]+</)
  })
})
