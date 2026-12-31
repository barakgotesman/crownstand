import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useEffect, useRef, useState } from 'react'
import { ChestIcon, DragIcon, StandIcon, SwordIcon } from '@/components/HudIcons'
import { t, type TextKey } from '@/i18n'
import { loadProgress, markFirstMatchDone } from '@/storage/progress'
import { MOTION } from '@/styles/tokens'
import { advanceHint, HINTS, type HintId } from './hintProgress'
import type { MatchController } from './matchController'

/** How often the hints check what the player has done, in milliseconds. */
const POLL = 250

/** The small picture in front of each hint; the fight hint pairs standing with the sword. */
function HintIcon({ id }: { id: HintId }) {
  const size = 'h-7 w-7'
  if (id === 'move') return <DragIcon className={size} />
  if (id === 'chest') return <ChestIcon className={size} />
  return (
    <>
      <StandIcon className={size} />
      <span aria-hidden className="font-heading text-lg">=</span>
      <SwordIcon className={size} />
    </>
  )
}

/**
 * The three short first-match hints: move, stand still to fight, open a chest. One shows at a time
 * near the bottom center, moves on when the player does the thing (or after a while), and never
 * blocks touches. They appear only until the first match has been played; the progress is
 * remembered so they never come back.
 * @param props - The match, and the reduced-motion setting.
 */
export function Hints({ controller, reducedMotion }: { controller: MatchController; reducedMotion: boolean }) {
  const [wanted] = useState(() => !loadProgress().firstMatchDone)
  const [index, setIndex] = useState(0)
  const [ready, setReady] = useState(false)
  const pill = useRef<HTMLParagraphElement>(null)
  const shown = useRef(0)
  const current = useRef(0)

  useEffect(() => {
    if (!wanted) return
    const timer = window.setInterval(() => {
      setReady(!controller.introActive)
      // Hints wait for the intro and for any pause: no time passes while the match stands still.
      if (controller.isPaused) return
      shown.current += POLL / 1000
      const next = advanceHint(current.current, shown.current, controller.hintProgress)
      if (next === current.current) return
      current.current = next
      shown.current = 0
      setIndex(next)
    }, POLL)
    return () => window.clearInterval(timer)
  }, [controller, wanted])

  const finished = index >= HINTS.length
  useEffect(() => {
    if (wanted && finished) markFirstMatchDone()
  }, [wanted, finished])

  // A new hint fades up gently.
  useGSAP(
    () => {
      if (reducedMotion || !pill.current) return
      gsap.fromTo(pill.current, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: MOTION.screen / 1000, ease: 'power2.out' })
    },
    { dependencies: [index, reducedMotion] },
  )

  const id = HINTS[index]
  if (!wanted || !id || !ready) return null
  return (
    <p
      ref={pill}
      key={id}
      className="pointer-events-none absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-chip border-2 border-gold bg-wood/90 px-4 py-2 text-center font-heading text-base font-bold"
      role="status"
    >
      <span className="flex items-center gap-1 text-gold">
        <HintIcon id={id} />
      </span>
      {t(`hint.${id}` as TextKey)}
    </p>
  )
}
