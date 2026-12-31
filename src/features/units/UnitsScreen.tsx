import { Fragment, useState, type PointerEvent, type ReactNode } from 'react'
import { useScreenStore } from '@/app/screenStore'
import { useSessionStore } from '@/app/sessionStore'
import { ChevronIcon, HeartIcon, ReachIcon, SwordIcon } from '@/components/HudIcons'
import { ScreenBar } from '@/components/ScreenBar'
import { Button } from '@/components/ui/Button'
import { CHIP_CLASS } from '@/components/ui/Chip'
import { CLASS_IDS, type ClassId } from '@/game/config/classes'
import { t, type TextKey } from '@/i18n'
import { useUnitPortraits } from '@/features/art/useArt'
import { unitStatBars } from './unitStats'

/** How far a finger must travel sideways to count as a swipe, in pixels. */
const SWIPE_DISTANCE = 50

/** One stat row: an icon, the label and a bar as long as the stat is against the strongest class. */
function StatBar({ icon, label, value }: { icon: ReactNode; label: string; value: number }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-gold">{icon}</span>
      <span className="w-14 font-bold">{label}</span>
      <div className="h-3 flex-1 overflow-hidden rounded-full border border-line bg-wood" role="img" aria-label={`${label} ${Math.round(value * 100)}%`}>
        <div className="h-full rounded-full bg-gold" style={{ width: `${Math.round(value * 100)}%` }} />
      </div>
    </div>
  )
}

/**
 * The war table (My Units): name and role on top of a picture of each unit class standing on a
 * wooden dais, three stat rows with icons, and a chain of five class tiles along the bottom. Pick a
 * class from the chain or swipe the picture, see its knighted form, and choose it to lead the warband.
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
    <main className="flex h-full flex-col gap-2 overflow-y-auto p-4 pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
      <ScreenBar title={t('units.title')} onBack={() => go('title')} />

      <div className="flex min-h-0 flex-1 gap-4">
        <div
          className="relative flex min-h-40 flex-1 touch-pan-y items-end justify-center rounded-panel border-[3px] border-line/60 bg-panel/60"
          onPointerDown={(e) => setSwipeFrom(e.clientX)}
          onPointerUp={onUp}
          onPointerCancel={() => setSwipeFrom(null)}
        >
          {/* The round wooden dais the miniature stands on. */}
          <div aria-hidden className="absolute bottom-2 h-8 w-2/5 rounded-[50%] border-2 border-line bg-wood shadow-[0_4px_0_rgba(0,0,0,0.4)]" />
          <div className="absolute top-2 left-3 flex flex-col items-start gap-1">
            <h2 className="font-heading text-2xl font-extrabold [text-shadow:0_2px_0_var(--ui-wood)]">{knight ? text('knight') : t(key(classId))}</h2>
            <span className={`${CHIP_CLASS} px-2 py-0.5 text-xs font-bold tracking-wide uppercase`}>{text('role')}</span>
          </div>
          {portraits ? (
            <img
              src={portraits[`${classId}:${knight ? 'knight' : 'unit'}`]}
              alt={t(key(classId))}
              draggable={false}
              className="relative max-h-full min-h-0 object-contain"
            />
          ) : (
            <p className="self-center opacity-70">{t('units.loading')}</p>
          )}
          <Button variant="secondary" className="absolute right-2 bottom-2 text-sm" onClick={() => setKnight(!knight)}>
            {knight ? t('units.showUnit') : t('units.showKnight')}
          </Button>
        </div>

        <section className="flex w-64 shrink-0 flex-col gap-2 overflow-y-auto">
          <p className="text-sm">{knight ? text('knightEffect') : text('blurb')}</p>
          <StatBar icon={<HeartIcon className="h-5 w-5" />} label={t('stat.health')} value={bars.health} />
          <StatBar icon={<SwordIcon className="h-5 w-5" />} label={t('stat.damage')} value={bars.damage} />
          <StatBar icon={<ReachIcon className="h-5 w-5" />} label={t('stat.reach')} value={bars.reach} />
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

      {/* The five classes as a chain of tiles linked by chevrons. */}
      <ul className="flex items-center justify-center gap-1" role="radiogroup" aria-label={t('units.chain')}>
        {CLASS_IDS.map((id, index) => (
          <Fragment key={id}>
            {index > 0 && (
              <li aria-hidden className="text-line">
                <ChevronIcon className="h-4 w-4" />
              </li>
            )}
            <li>
              <button
                role="radio"
                aria-checked={id === classId}
                onClick={() => setClassId(id)}
                className={`flex min-h-12 min-w-24 items-center justify-center gap-2 rounded-chip border-2 px-2 py-1 font-heading text-sm font-bold ${
                  id === classId ? 'border-gold bg-panel' : 'border-line/40 bg-wood'
                }`}
              >
                {portraits && <img src={portraits[`${id}:unit`]} alt="" className="h-9 w-7 object-cover object-top" />}
                <span>{t(key(id))}</span>
                {id === leader && <span aria-label={t('units.leader')}>♛</span>}
              </button>
            </li>
          </Fragment>
        ))}
      </ul>
    </main>
  )
}
