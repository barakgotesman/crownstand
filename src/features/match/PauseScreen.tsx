import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useEffect, useRef } from 'react'
import { Button } from '@/components/ui/Button'
import { CloseSeal } from '@/components/ui/CloseSeal'
import { t } from '@/i18n'
import { MOTION } from '@/styles/tokens'

interface PauseScreenProps {
  onResume: () => void
  /** Starts a new match with the same leader and battlefield choices. */
  onRestart: () => void
  onLeave: () => void
  /** True when the player asked for less motion: the panel simply appears. */
  reducedMotion: boolean
}

/**
 * Pause menu over a frozen match: a wooden panel with Resume, Restart and Leave. Escape resumes
 * on desktop. The panel fades and settles in over a short transition and never delays input.
 * @param props - What each button does, and the reduced-motion setting.
 */
export function PauseScreen({ onResume, onRestart, onLeave, reducedMotion }: PauseScreenProps) {
  const panel = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      if (reducedMotion || !panel.current) return
      gsap.fromTo(panel.current, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: MOTION.screen / 1000, ease: 'power2.out' })
    },
    { dependencies: [reducedMotion] },
  )

  // Let Escape close the menu like on any desktop game; Resume is focused so Enter does the same.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.code === 'Escape') onResume()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onResume])

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-wood/70" role="dialog" aria-modal="true" aria-label={t('pause.title')}>
      <div ref={panel} className="relative flex w-72 flex-col gap-3 rounded-panel border-4 border-line bg-panel p-5 shadow-[0_6px_0_var(--ui-line)]">
        <CloseSeal label={t('pause.resume')} onClick={onResume} className="absolute -top-4 -right-4" />
        <h2 className="text-center font-heading text-2xl font-extrabold tracking-wide">{t('pause.title')}</h2>
        <Button autoFocus onClick={onResume}>
          {t('pause.resume')}
        </Button>
        <Button variant="secondary" onClick={onRestart}>
          {t('pause.restart')}
        </Button>
        <Button variant="secondary" onClick={onLeave}>
          {t('pause.leave')}
        </Button>
      </div>
    </div>
  )
}
