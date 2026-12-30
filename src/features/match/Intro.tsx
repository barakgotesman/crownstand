import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useEffect, useRef, useState } from 'react'
import { t } from '@/i18n'
import { MOTION } from '@/styles/tokens'
import type { MatchController } from './matchController'

/** How often the overlay looks at the intro clock, in milliseconds. */
const POLL = 80

interface IntroProps {
  controller: MatchController
  /** True when the player asked for less motion: no pop, just the number. */
  reducedMotion: boolean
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
      className="absolute inset-0 z-20 flex flex-col items-center justify-between py-[max(3.5rem,10vh)]"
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
      <p className="rounded-chip bg-panel/80 px-3 py-1 text-sm opacity-90">{t('intro.skip')}</p>
    </div>
  )
}
