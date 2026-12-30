import { lazy, Suspense, useState } from 'react'
import { useScreenStore } from '@/app/screenStore'
import { useSessionStore } from '@/app/sessionStore'
import { CrownMark } from '@/components/CrownMark'
import { Button } from '@/components/ui/Button'
import { useUnitPortraits } from '@/features/art/useArt'
import { InstallButton } from '@/features/install/InstallButton'
import { SettingsSeal } from '@/features/settings/SettingsSeal'
import { t, type TextKey } from '@/i18n'

/** The drifting 3D backdrop is loaded on demand so the menu itself paints first. */
const TitleScene = lazy(() => import('./TitleScene'))

/** True when the player asked their system for less motion; the backdrop then stays still. */
function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Main menu: the game's name and one line of story over a slowly drifting battlefield, one large
 * Play button that starts at once with the remembered choices, and separate doors to My Units and
 * Battlefields where the leader and the map are chosen.
 */
export function TitleScreen() {
  const go = useScreenStore((s) => s.go)
  const playerClass = useSessionStore((s) => s.playerClass)
  const biome = useSessionStore((s) => s.biome)
  const portraits = useUnitPortraits()
  // A seed picked by the interface (not by game rules) so each visit shows a different map.
  const [seed] = useState(() => Date.now() % 1_000_000)
  const [still] = useState(prefersReducedMotion)

  const leaderName = t(`class.${playerClass}` as TextKey)
  const battlefieldName = biome ? t(`biome.${biome}` as TextKey) : t('maps.surprise')

  return (
    <main className="relative h-full overflow-hidden">
      {!still && (
        <div className="absolute inset-0">
          <Suspense fallback={null}>
            <TitleScene biome={biome} seed={seed} />
          </Suspense>
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-wood via-wood/70 to-wood/10" aria-hidden />
      <SettingsSeal />

      <div className="relative z-10 flex h-full items-center justify-between gap-6 p-6 pt-[max(1.5rem,env(safe-area-inset-top))] pr-[max(1.5rem,env(safe-area-inset-right))] pb-[max(1.5rem,env(safe-area-inset-bottom))] pl-[max(1.5rem,env(safe-area-inset-left))]">
        <section className="flex max-w-sm flex-col gap-3">
          <CrownMark className="w-24 drop-shadow-[0_4px_0_var(--ui-seal-edge)] [@media(max-height:500px)]:w-16" />
          <h1 className="font-heading text-5xl font-extrabold tracking-wider [@media(max-height:500px)]:text-4xl">{t('app.title')}</h1>
          <p className="text-lg opacity-90">{t('app.tagline')}</p>
        </section>

        {portraits && (
          <img
            src={portraits[`${playerClass}:unit`]}
            alt={leaderName}
            draggable={false}
            className="hidden h-[min(70vh,26rem)] self-end object-contain drop-shadow-[0_8px_8px_rgba(0,0,0,0.5)] lg:block"
          />
        )}

        <nav className="flex w-72 shrink-0 flex-col gap-3" aria-label="Main menu">
          <Button className="h-16 text-2xl" onClick={() => go('match')}>
            {t('title.play')}
          </Button>
          <Button variant="secondary" className="flex flex-col items-start py-2 leading-tight" onClick={() => go('units')}>
            <span>{t('menu.units')}</span>
            <span className="font-body text-xs font-normal opacity-80">
              {t('menu.leader')}: {leaderName}
            </span>
          </Button>
          <Button variant="secondary" className="flex flex-col items-start py-2 leading-tight" onClick={() => go('maps')}>
            <span>{t('menu.maps')}</span>
            <span className="font-body text-xs font-normal opacity-80">{battlefieldName}</span>
          </Button>
          <InstallButton />
        </nav>
      </div>
    </main>
  )
}
