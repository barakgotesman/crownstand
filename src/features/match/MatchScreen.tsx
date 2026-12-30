import { useScreenStore } from '@/app/screenStore'
import { Button } from '@/components/ui/Button'
import { ScreenFrame } from '@/components/ScreenFrame'
import { t } from '@/i18n'

/** Match screen: arena and HUD (empty in milestone 1). */
export function MatchScreen() {
  const go = useScreenStore((s) => s.go)
  return (
    <ScreenFrame title={t('match.heading')}>
      <Button onClick={() => go('result')}>{t('match.leave')}</Button>
    </ScreenFrame>
  )
}
