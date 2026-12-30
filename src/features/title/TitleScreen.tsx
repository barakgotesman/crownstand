import { useScreenStore } from '@/app/screenStore'
import { Button } from '@/components/ui/Button'
import { ScreenFrame } from '@/components/ScreenFrame'
import { t } from '@/i18n'

/** Title screen: game name, one line of story and the Play button. */
export function TitleScreen() {
  const go = useScreenStore((s) => s.go)
  return (
    <ScreenFrame title={t('app.title')}>
      <p>{t('app.tagline')}</p>
      <Button onClick={() => go('setup')}>{t('title.play')}</Button>
    </ScreenFrame>
  )
}
