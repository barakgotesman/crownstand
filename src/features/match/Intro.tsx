import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { BiomeId } from '@/game/config/biomes'
import { DragIcon, StandIcon, SwordIcon } from '@/components/HudIcons'
import { t, type TextKey } from '@/i18n'
import { MOTION } from '@/styles/tokens'
import type { MatchController } from './matchController'

/** How often the overlay looks at the intro clock, in milliseconds. */
const POLL = 80

interface IntroProps {
  controller: MatchController
  /** True when the player asked for less motion: no pop, just the number. */
  reducedMotion: boolean
}

/** One control hint of the intro card: an icon, then what it means. */
function ControlPair({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <span className="flex items-center gap-2 text-sm font-bold">
      <span className="text-gold">{icon}</span>
      {text}
    </span>
  )
}

/**
 * The card under the countdown: where the battle is (its name and one line), the two controls as
 * icon pairs, and a small "tap to skip" line. It sits low so the warband in the middle stays in view.
 * @param props - The battlefield being fought on.
 */
function IntroCard({ biome }: { biome: BiomeId }) {
  return (
    <div className="flex max-w-md flex-col items-center gap-2 rounded-panel border-[3px] border-gold bg-wood/90 px-5 py-3 text-center shadow-[0_4px_0_var(--ui-line)]">
      <h2 className="font-heading text-xl font-extrabold text-gold">{t(`biome.${biome}` as TextKey)}</h2>
      <p className="text-sm opacity-90">{t(`biome.${biome}.blurb` as TextKey)}</p>
      <div className="flex gap-5">
        <ControlPair icon={<DragIcon className="h-6 w-6" />} text={t('intro.drag')} />
        <ControlPair icon={<><StandIcon className="h-6 w-6" /><SwordIcon className="h-6 w-6" /></>} text={t('intro.stand')} />
      </div>
      <p className="text-[0.7rem] font-bold tracking-widest uppercase opacity-70">{t('intro.skip')}</p>
    </div>
  )
}

/**
 * The 3-2-1 countdown over the match intro, shown as a big wax-seal numeral. Tapping anywhere
 * skips the intro. The clock lives in the controller; this only reads it a few times a second.
 * @param props - The match and the reduced-motion setting.
 */
export function Intro({ controller, reducedMotion }: IntroProps) {
  const [count, setCount] = useState<number | null>(null)
  const [active, setActive] = useState(controller.introActive)
  const seal = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCount(controller.intro.count)
      setActive(controller.introActive)
    }, POLL)
    return () => window.clearInterval(timer)
  }, [controller])

  // Each number pops in like a seal pressed into wax, then settles.
  useGSAP(
    () => {
      if (count === null || reducedMotion || !seal.current) return
      gsap.fromTo(seal.current, { scale: 1.5, opacity: 0 }, { scale: 1, opacity: 1, duration: MOTION.screen / 1000, ease: 'back.out(2)' })
    },
    { dependencies: [count, reducedMotion] },
  )

  if (!active) return null
  return (
    <div
      className="absolute inset-0 z-20 flex flex-col items-center justify-between py-[max(1.5rem,5vh)]"
      onPointerDown={() => controller.skipIntro()}
      role="presentation"
    >
      {/* The number rides high and the hint low, so the warband in the middle stays in view. */}
      <div className="flex h-28 items-center">
        {count !== null && (
          <div
            ref={seal}
            className="flex h-28 w-28 items-center justify-center rounded-full border-[4px] border-seal-edge bg-seal font-heading text-6xl font-extrabold text-seal-text shadow-[0_6px_0_var(--ui-seal-edge)]"
            aria-live="assertive"
          >
            {count}
          </div>
        )}
      </div>
      <IntroCard biome={controller.state.map.biome} />
    </div>
  )
}
