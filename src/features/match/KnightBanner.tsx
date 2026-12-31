import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useCallback, useRef, useState } from 'react'
import type { GameEvent } from '@/game/engine/types'
import { t } from '@/i18n'
import { BANNER_TIMING, bannerForEvent, type KnightBannerContent } from './bannerContent'
import { PLAYER_ID } from './matchController'

/** A banner being shown; the id restarts the animation when a second knighting follows quickly. */
interface LiveBanner extends KnightBannerContent {
  id: number
}

/**
 * Holds the banner for the player's latest knighting. State changes only when a knighting happens
 * (a few times a match), never per frame.
 * @returns The banner to show (or null), a dismiss handler, and a handler to feed with engine events.
 */
export function useKnightBanner(): { banner: LiveBanner | null; dismiss: (id: number) => void; onEvents: (events: GameEvent[]) => void } {
  const [banner, setBanner] = useState<LiveBanner | null>(null)
  const nextId = useRef(0)

  const onEvents = useCallback((events: GameEvent[]): void => {
    for (const event of events) {
      const content = bannerForEvent(event, PLAYER_ID)
      if (content) setBanner({ ...content, id: nextId.current++ })
    }
  }, [])
  // Only the banner that asked is cleared, so a newer one is not cut short by an older timeline.
  const dismiss = useCallback((id: number): void => setBanner((current) => (current?.id === id ? null : current)), [])

  return { banner, dismiss, onEvents }
}

interface KnightBannerProps {
  banner: LiveBanner | null
  /** Called when the banner has left, with its id. */
  onDone: (id: number) => void
  /** True when the player asked for less motion: the banner just appears, waits and goes. */
  reducedMotion: boolean
}

/**
 * The knighting banner: a wide band with a few rays, the Knight's title and one line on what
 * changed. It slides in with a slight overshoot, holds, leaves, and dismisses itself. It never
 * takes touches and has no button, so the fight goes on underneath.
 * @param props - The banner, the dismiss callback and the reduced-motion setting.
 */
export function KnightBanner({ banner, onDone, reducedMotion }: KnightBannerProps) {
  const band = useRef<HTMLDivElement>(null)
  const id = banner?.id

  useGSAP(
    () => {
      if (id === undefined || !band.current) return
      const { in: inMs, hold, out } = BANNER_TIMING
      if (reducedMotion) {
        gsap.set(band.current, { opacity: 1, x: 0 })
        gsap.delayedCall((inMs + hold + out) / 1000, () => onDone(id))
        return
      }
      gsap
        .timeline({ onComplete: () => onDone(id) })
        .fromTo(band.current, { xPercent: -110, opacity: 1 }, { xPercent: 0, duration: inMs / 1000, ease: 'back.out(1.6)' })
        .to(band.current, { xPercent: 0, duration: hold / 1000 })
        .to(band.current, { xPercent: 110, opacity: 0, duration: out / 1000, ease: 'power2.in' })
    },
    { dependencies: [id, reducedMotion] },
  )

  if (!banner) return null
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[28%] z-10 overflow-hidden" role="status" aria-live="polite">
      <div
        ref={band}
        key={banner.id}
        className="relative flex flex-col items-center gap-1 border-y-[3px] border-gold bg-wood/90 py-2"
      >
        <div
          aria-hidden
          className="absolute inset-0 opacity-25"
          style={{ background: 'repeating-conic-gradient(from 0deg at 50% 50%, var(--ui-gold) 0deg 6deg, transparent 6deg 24deg)' }}
        />
        <p className="relative text-xs font-bold tracking-widest text-gold uppercase">{t('banner.knighted')}</p>
        <p className="relative font-heading text-3xl font-extrabold text-parchment [text-shadow:0_2px_0_var(--ui-seal-edge)]">{banner.title}</p>
        <p className="relative rounded-chip border border-gold/70 bg-panel/90 px-3 py-0.5 text-sm">{banner.effect}</p>
      </div>
    </div>
  )
}
