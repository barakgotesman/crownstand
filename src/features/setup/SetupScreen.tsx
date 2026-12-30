import { useScreenStore } from '@/app/screenStore'
import { Button } from '@/components/ui/Button'
import { ScreenFrame } from '@/components/ScreenFrame'
import { t } from '@/i18n'

/** War table: class and biome selection (empty in milestone 1). */
export function SetupScreen() {
  const go = useScreenStore((s) => s.go)
  return (
    <ScreenFrame title={t('setup.heading')}>
      <Button onClick={() => go('match')}>{t('setup.start')}</Button>
      <Button onClick={() => go('title')}>{t('setup.back')}</Button>
    </ScreenFrame>
  )
}
