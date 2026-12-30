import { useScreenStore } from '@/app/screenStore'
import { useSessionStore } from '@/app/sessionStore'
import { Button } from '@/components/ui/Button'
import { ScreenFrame } from '@/components/ScreenFrame'
import { t } from '@/i18n'

/** Result screen: placement, what happened and the map seed so a match can be replayed. */
export function ResultScreen() {
  const go = useScreenStore((s) => s.go)
  const result = useSessionStore((s) => s.lastResult)
  const setSeed = useSessionStore((s) => s.setSeed)

  return (
    <ScreenFrame title={result?.placement === 1 ? t('result.won') : t('result.heading')}>
      {result && (
        <dl className="grid grid-cols-[auto_auto] gap-x-6 gap-y-1">
          <dt>{t('result.placement')}</dt>
          <dd className="text-right font-bold">#{result.placement}</dd>
          <dt>{t('result.winner')}</dt>
          <dd className="text-right font-bold">{result.winnerName || '-'}</dd>
          <dt>{t('result.routed')}</dt>
          <dd className="text-right font-bold">{result.warbandsRouted}</dd>
          <dt>{t('result.survived')}</dt>
          <dd className="text-right font-bold">{result.secondsSurvived}s</dd>
          <dt>{t('result.seed')}</dt>
          <dd className="text-right font-bold">{result.seed}</dd>
        </dl>
      )}
      <div className="flex gap-3">
        <Button onClick={() => go('title')}>{t('result.menu')}</Button>
        <Button
          onClick={() => {
            setSeed(null)
            go('match')
          }}
        >
          {t('result.again')}
        </Button>
      </div>
    </ScreenFrame>
  )
}
