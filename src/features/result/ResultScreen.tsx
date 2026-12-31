import { useScreenStore } from '@/app/screenStore'
import { useSessionStore } from '@/app/sessionStore'
import { Button } from '@/components/ui/Button'
import { format, t, type TextKey } from '@/i18n'
import { ordinalSuffix } from '@/features/match/place'
import { ResultStrip } from './ResultStrip'

/**
 * Result screen: a huge placement numeral, one parchment strip with what happened, the map seed in
 * small type, and "Play again" as one large wax-seal button at the bottom right. Replay of the same
 * map and the way back to the title are smaller tokens at the bottom left.
 */
export function ResultScreen() {
  const go = useScreenStore((s) => s.go)
  const result = useSessionStore((s) => s.lastResult)
  const setSeed = useSessionStore((s) => s.setSeed)
  const setBiome = useSessionStore((s) => s.setBiome)
  const won = result?.placement === 1

  return (
    <main className="flex h-full flex-col justify-between gap-3 overflow-y-auto p-4 pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
      <header className="flex items-center gap-5">
        {result && (
          <p
            className="flex items-baseline font-heading font-extrabold text-gold [paint-order:stroke_fill] [-webkit-text-stroke:8px_var(--ui-wood)] [text-shadow:0_5px_0_var(--ui-wood)]"
            aria-label={format('result.placeLine', { place: `${result.placement}${ordinalSuffix(result.placement)}` })}
          >
            <span className="text-8xl leading-none tabular-nums [@media(max-height:500px)]:text-7xl" aria-hidden>
              {result.placement}
            </span>
            <span className="text-3xl" aria-hidden>
              {ordinalSuffix(result.placement)}
            </span>
          </p>
        )}
        <h1 className="font-heading text-3xl font-extrabold tracking-wide [@media(max-height:500px)]:text-2xl">
          {won ? t('result.won') : t('result.heading')}
        </h1>
      </header>

      {result && (
        <ResultStrip
          tallies={[
            { label: t('result.routed'), value: String(result.warbandsRouted) },
            { label: t('result.survived'), value: `${result.secondsSurvived}s` },
            { label: t('result.biome'), value: t(`biome.${result.biome}` as TextKey) },
            { label: t('result.winner'), value: result.winnerName || '-' },
          ]}
        />
      )}

      <footer className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-2">
          {result && <p className="text-xs opacity-70">{`${t('result.seed')}: ${result.seed}`}</p>}
          <div className="flex gap-2">
            <Button variant="secondary" className="text-sm" onClick={() => go('title')}>
              {t('result.menu')}
            </Button>
            {result && (
              <Button
                variant="secondary"
                className="text-sm"
                onClick={() => {
                  // The same seed and biome rebuild exactly the same map.
                  setSeed(result.seed)
                  setBiome(result.biome)
                  go('match')
                }}
              >
                {t('result.replay')}
              </Button>
            )}
          </div>
        </div>
        <Button
          className="min-h-16 rounded-full px-10 text-xl"
          onClick={() => {
            setSeed(null)
            go('match')
          }}
        >
          {t('result.again')}
        </Button>
      </footer>
    </main>
  )
}
