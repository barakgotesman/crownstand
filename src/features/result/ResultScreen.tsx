import { useScreenStore } from '@/app/screenStore'
import { Button } from '@/components/ui/Button'
import { ScreenFrame } from '@/components/ScreenFrame'
import { t } from '@/i18n'

/** Result screen: placement and stats (empty in milestone 1). */
export function ResultScreen() {
  const go = useScreenStore((s) => s.go)
  return (
    <ScreenFrame title={t('result.heading')}>
      <Button onClick={() => go('setup')}>{t('result.again')}</Button>
      <Button onClick={() => go('title')}>{t('result.menu')}</Button>
    </ScreenFrame>
  )
}
