import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Toggle } from './SettingControls'

describe('Toggle', () => {
  it('is a switch with a 48 px target that shows its state in words', () => {
    const on = renderToStaticMarkup(<Toggle label="Vibration" on onText="On" offText="Off" onChange={() => undefined} />)
    expect(on).toContain('role="switch"')
    expect(on).toContain('aria-checked="true"')
    expect(on).toContain('min-h-12')
    expect(on).toContain('On')
    const off = renderToStaticMarkup(<Toggle label="Vibration" on={false} onText="On" offText="Off" onChange={() => undefined} />)
    expect(off).toContain('aria-checked="false"')
    expect(off).toContain('Off')
  })
})
