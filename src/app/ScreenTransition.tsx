import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useRef, type ReactNode } from 'react'
import { useReducedMotion } from '@/features/settings/settingsStore'
import { MOTION } from '@/styles/tokens'
import type { Screen } from './screenStore'

/**
 * Fades and lifts each screen in over a short transition when the screen changes. The new screen is
 * on the page and takes touches from the first frame; only its look eases in, so input is never
 * delayed. With reduced motion (the setting or the system preference) screens simply appear.
 * @param props - Which screen is showing, and its content.
 */
export function ScreenTransition({ screen, children }: { screen: Screen; children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null)
  const reducedMotion = useReducedMotion()

  useGSAP(
    () => {
      if (reducedMotion || !frame.current) return
      gsap.fromTo(
        frame.current,
        { opacity: 0, y: 12 },
        // Clear the inline styles afterwards so a finished screen has no transform left on it.
        { opacity: 1, y: 0, duration: MOTION.screen / 1000, ease: 'power2.out', clearProps: 'opacity,transform' },
      )
    },
    { dependencies: [screen, reducedMotion] },
  )

  return (
    <div ref={frame} className="h-full">
      {children}
    </div>
  )
}
