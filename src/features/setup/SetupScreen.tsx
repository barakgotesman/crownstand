import { useScreenStore } from '@/app/screenStore'
import { useSessionStore } from '@/app/sessionStore'
import { Button } from '@/components/ui/Button'
import { ScreenFrame } from '@/components/ScreenFrame'
import { CLASS_IDS } from '@/game/config/classes'
import { t, type TextKey } from '@/i18n'

/** War table: pick the class that leads the warband. Biomes and 3D miniatures come later. */
export function SetupScreen() {
  const go = useScreenStore((s) => s.go)
  const playerClass = useSessionStore((s) => s.playerClass)
  const setPlayerClass = useSessionStore((s) => s.setPlayerClass)

  return (
    <ScreenFrame title={t('setup.heading')}>
      <p>{t('setup.choose')}</p>
      <ul className="grid w-full max-w-5xl grid-cols-5 gap-2" role="radiogroup" aria-label={t('setup.choose')}>
        {CLASS_IDS.map((classId) => {
          const selected = classId === playerClass
          return (
            <li key={classId}>
              <button
                role="radio"
                aria-checked={selected}
                onClick={() => setPlayerClass(classId)}
                className={`min-h-12 h-full w-full rounded-lg border-2 px-3 py-2 text-left ${
                  selected ? 'border-amber-400 bg-amber-900/60' : 'border-white/20 bg-white/5'
                }`}
              >
                <div className="font-semibold">{t(`class.${classId}` as TextKey)}</div>
                <div className="text-xs opacity-80">{t(`class.${classId}.blurb` as TextKey)}</div>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="flex gap-3">
        <Button onClick={() => go('title')}>{t('setup.back')}</Button>
        <Button onClick={() => go('match')}>{t('setup.start')}</Button>
      </div>
    </ScreenFrame>
  )
}
