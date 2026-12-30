import { useScreenStore } from '@/app/screenStore'
import { useSessionStore } from '@/app/sessionStore'
import { ScreenBar } from '@/components/ScreenBar'
import { BIOME_IDS, type BiomeId } from '@/game/config/biomes'
import { t, type TextKey } from '@/i18n'
import { useBiomePreviews } from '@/features/art/useArt'

/** The choices, with null standing for "Surprise me". */
const CHOICES: (BiomeId | null)[] = [null, ...BIOME_IDS]

/**
 * Battlefields: a picture and a line of story for each biome, plus "Surprise me", which
 * picks a different one every match. The choice is remembered for the next Play.
 */
export function MapsScreen() {
  const go = useScreenStore((s) => s.go)
  const biome = useSessionStore((s) => s.biome)
  const setBiome = useSessionStore((s) => s.setBiome)
  const previews = useBiomePreviews()

  return (
    <main className="flex h-full flex-col gap-3 overflow-y-auto p-4 pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
      <ScreenBar title={t('maps.title')} onBack={() => go('title')} />
      <ul className="grid grid-cols-5 content-start items-start gap-3" role="radiogroup" aria-label={t('maps.title')}>
        {CHOICES.map((choice) => {
          const selected = choice === biome
          return (
            <li key={choice ?? 'surprise'} className="flex">
              <button
                role="radio"
                aria-checked={selected}
                onClick={() => setBiome(choice)}
                className={`flex w-full flex-col overflow-hidden rounded-panel border-2 text-left ${selected ? 'border-gold bg-panel' : 'border-line/40 bg-wood'}`}
              >
                <div className="flex aspect-video w-full items-center justify-center bg-panel/60">
                  {choice && previews ? (
                    <img src={previews[choice]} alt="" draggable={false} className="h-full w-full object-cover" />
                  ) : (
                    choice === null && (
                      <span className="font-heading text-4xl text-gold" aria-hidden>
                        ?
                      </span>
                    )
                  )}
                </div>
                <div className="flex flex-col gap-1 p-2">
                  <span className="font-heading text-sm font-bold">{choice ? t(`biome.${choice}` as TextKey) : t('maps.surprise')}</span>
                  <span className="text-xs opacity-80">{choice ? t(`biome.${choice}.blurb` as TextKey) : t('maps.surpriseBlurb')}</span>
                </div>
              </button>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
