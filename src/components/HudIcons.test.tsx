import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import * as icons from './HudIcons'

describe('HudIcons', () => {
  it('every icon is a hidden vector in the current color with no text', () => {
    for (const [name, Icon] of Object.entries(icons)) {
      const html = renderToStaticMarkup(<Icon className="h-4 w-4" />)
      expect(html, name).toContain('aria-hidden="true"')
      expect(html, name).toContain('fill="currentColor"')
      expect(html, name).not.toContain('<text')
    }
  })
})
