import { describe, expect, it } from 'vitest'
import { useScreenStore } from '@/app/screenStore'
import { t } from '@/i18n'

describe('foundation', () => {
  it('starts on the title screen and navigates', () => {
    expect(useScreenStore.getState().screen).toBe('title')
    useScreenStore.getState().go('units')
    expect(useScreenStore.getState().screen).toBe('units')
  })

  it('resolves UI text through i18n', () => {
    expect(t('app.title')).toBe('Crownstand')
  })
})
