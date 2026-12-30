import { useState, type PointerEvent } from 'react'
import { useScreenStore } from '@/app/screenStore'
import { useSessionStore } from '@/app/sessionStore'
import { ScreenBar } from '@/components/ScreenBar'
import { Button } from '@/components/ui/Button'
import { CLASS_IDS, type ClassId } from '@/game/config/classes'
import { t, type TextKey } from '@/i18n'
import { useUnitPortraits } from '@/features/art/useArt'
import { unitStatBars } from './unitStats'

/** How far a finger must travel sideways to count as a swipe, in pixels. */
const SWIPE_DISTANCE = 50

/** One labelled bar, as long as the stat is against the strongest class. */
function StatBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-14 opacity-80">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-wood" role="img" aria-label={`${label} ${Math.round(value * 100)}%`}>
        <div className="h-full rounded-full bg-gold" style={{ width: `${Math.round(value * 100)}%` }} />
      </div>
    </div>
  )
}

/**
 * My Units: a picture, story and stats for each unit class. Pick a class from the list or swipe
 * the picture, see its knighted form, and choose it to lead the warband.
 */
export function UnitsScreen() {
  const go = useScreenStore((s) => s.go)
  const leader = useSessionStore((s) => s.playerClass)
  const setLeader = useSessionStore((s) => s.setPlayerClass)
  const portraits = useUnitPortraits()
  const [classId, setClassId] = useState<ClassId>(leader)
  const [knight, setKnight] = useState(false)
  const [swipeFrom, setSwipeFrom] = useState<number | null>(null)

  const bars = unitStatBars(classId)
  const key = (id: ClassId): TextKey => `class.${id}` as TextKey
  const text = (suffix: string): string => t(`class.${classId}.${suffix}` as TextKey)

  /** Moves to the next or previous class, wrapping around. */
  const step = (by: number): void => {
    const next = (CLASS_IDS.indexOf(classId) + by + CLASS_IDS.length) % CLASS_IDS.length
    setClassId(CLASS_IDS[next] ?? classId)
  }
  const onUp = (e: PointerEvent<HTMLDivElement>): void => {
    if (swipeFrom === null) return
    const travelled = e.clientX - swipeFrom
    setSwipeFrom(null)
    if (Math.abs(travelled) >= SWIPE_DISTANCE) step(travelled < 0 ? 1 : -1)
  }

  return (
    <main className="flex h-full flex-col gap-3 overflow-y-auto p-4 pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
      <ScreenBar title={t('units.title')} onBack={() => go('title')} />

      <div className="flex min-h-0 flex-1 gap-4">
        <ul className="flex shrink-0 flex-col gap-2" role="radiogroup" aria-label={t('units.title')}>
          {CLASS_IDS.map((id) => (
            <li key={id}>
              <button
                role="radio"
                aria-checked={id === classId}
                onClick={() => setClassId(id)}
                className={`flex min-h-12 w-full items-center gap-2 rounded-chip border-2 px-2 py-1 text-left font-heading text-sm font-bold ${
                  id === classId ? 'border-gold bg-panel' : 'border-line/40 bg-wood'
                }`}
              >
                {portraits && <img src={portraits[`${id}:unit`]} alt="" className="h-10 w-8 object-cover object-top" />}
                <span className="hidden sm:inline">{t(key(id))}</span>
                {id === leader && <span aria-label={t('units.leader')}>♛</span>}
              </button>
            </li>
          ))}
        </ul>

        <div
          className="relative flex min-h-48 flex-1 touch-pan-y items-end justify-center rounded-panel border-2 border-line/40 bg-panel/60"
          onPointerDown={(e) => setSwipeFrom(e.clientX)}
          onPointerUp={onUp}
          onPointerCancel={() => setSwipeFrom(null)}
        >
          {portraits ? (
            <img
              src={portraits[`${classId}:${knight ? 'knight' : 'unit'}`]}
              alt={t(key(classId))}
              draggable={false}
              className="max-h-full min-h-0 object-contain"
            />
          ) : (
            <p className="self-center opacity-70">{t('units.loading')}</p>
          )}
          <Button variant="secondary" className="absolute right-2 bottom-2 text-sm" onClick={() => setKnight(!knight)}>
            {knight ? t('units.showUnit') : t('units.showKnight')}
          </Button>
        </div>

        <section className="flex w-64 shrink-0 flex-col gap-2 overflow-y-auto">
          <h2 className="font-heading text-xl font-extrabold">{knight ? text('knight') : t(key(classId))}</h2>
          <p className="text-xs tracking-wide uppercase opacity-80">{text('role')}</p>
          <p className="text-sm">{knight ? text('knightEffect') : text('blurb')}</p>
          <StatBar label={t('stat.health')} value={bars.health} />
          <StatBar label={t('stat.damage')} value={bars.damage} />
          <StatBar label={t('stat.reach')} value={bars.reach} />
          <p className="text-sm">
            <span className="opacity-70">{t('units.special')}: </span>
            {text('special')}
          </p>
          <p className="text-sm">
            <span className="opacity-70">{t('units.knighted')}: </span>
            {text('knight')}
          </p>
          <Button className="mt-auto" disabled={classId === leader} onClick={() => setLeader(classId)}>
            {classId === leader ? t('units.leader') : t('units.choose')}
          </Button>
        </section>
      </div>
    </main>
  )
}
