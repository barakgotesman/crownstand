import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { initialInstallStatus, nextInstallStatus } from '@/features/install/installState'
import { t } from '@/i18n'

describe('install status', () => {
  it('starts as installed when the game already runs from the home screen', () => {
    expect(initialInstallStatus(true)).toBe('installed')
    expect(initialInstallStatus(false)).toBe('unavailable')
  })

  it('offers the install once the browser hands over its prompt', () => {
    expect(nextInstallStatus('unavailable', 'promptReady')).toBe('available')
  })

  it('stops offering after the player accepts, or the game gets installed another way', () => {
    expect(nextInstallStatus('available', 'accepted')).toBe('installed')
    expect(nextInstallStatus('available', 'installed')).toBe('installed')
  })

  it('hides the button when the prompt is dismissed, since the browser will not offer it again soon', () => {
    expect(nextInstallStatus('available', 'dismissed')).toBe('unavailable')
  })

  it('never offers again once installed', () => {
    for (const event of ['promptReady', 'dismissed', 'installed', 'accepted'] as const) {
      expect(nextInstallStatus('installed', event)).toBe('installed')
    }
  })

  it('has its button text in the i18n file', () => {
    expect(t('install.button')).toBe('Install game')
  })
})

describe('web app manifest', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as {
    name: string
    display: string
    orientation: string
    start_url: string
    icons: { src: string; sizes: string; purpose?: string }[]
  }

  it('describes an installable landscape standalone app', () => {
    expect(manifest.name).toBe('Crownstand')
    expect(manifest.display).toBe('standalone')
    expect(manifest.orientation).toBe('landscape')
    expect(manifest.start_url).toBe('/')
  })

  it('lists 192 and 512 icons plus a maskable one, and every file exists', () => {
    const sizes = manifest.icons.map((icon) => icon.sizes)
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']))
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true)
    for (const icon of manifest.icons) expect(() => readFileSync(`public${icon.src}`)).not.toThrow()
  })
})
