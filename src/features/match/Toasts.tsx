import { useCallback, useEffect, useRef, useState } from 'react'
import type { GameEvent } from '@/game/engine/types'
import { PLAYER_ID, type MatchController } from './matchController'
import { toastForEvent, type ToastKind, type ToastMessage } from './toastMessages'

/** Popups shown at once; the oldest makes room for a new one. */
const MAX_TOASTS = 3
/** How long a popup stays, and how much of that is its exit transition (milliseconds). */
const SHOW_MS = 2500
const EXIT_MS = 300

interface LiveToast extends ToastMessage {
  id: number
  leaving: boolean
}

const ICONS: Record<ToastKind, string> = { unit: '+', rank: '▲', knighted: '♛' }

/**
 * Collects popups for the player's own upgrades. State changes only when an upgrade happens
 * (a few times a match), never per frame.
 * @param controller - The running match, read for the player's ranks at the moment of an event.
 * @returns The popups to show, and a handler to feed with each frame's engine events.
 */
export function useToasts(controller: MatchController): { toasts: LiveToast[]; onEvents: (events: GameEvent[]) => void } {
  const [toasts, setToasts] = useState<LiveToast[]>([])
  const nextId = useRef(0)
  const timers = useRef<number[]>([])

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach((timer) => window.clearTimeout(timer))
  }, [])

  const onEvents = useCallback(
    (events: GameEvent[]): void => {
      for (const event of events) {
        const ranks = controller.state.warbands[PLAYER_ID]?.ranks
        const message = ranks && toastForEvent(event, PLAYER_ID, ranks)
        // A Knight has its own banner; the popup would only repeat it.
        if (!message || message.kind === 'knighted') continue
        const id = nextId.current++
        setToasts((current) => [...current, { ...message, id, leaving: false }].slice(-MAX_TOASTS))
        timers.current.push(
          window.setTimeout(() => setToasts((current) => current.map((toast) => (toast.id === id ? { ...toast, leaving: true } : toast))), SHOW_MS - EXIT_MS),
          window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), SHOW_MS),
        )
      }
    },
    [controller],
  )

  return { toasts, onEvents }
}

/** One popup: a wood panel with a gold edge that slides in, waits, and slides out. */
function Toast({ toast }: { toast: LiveToast }) {
  const [entered, setEntered] = useState(false)
  useEffect(() => {
    // Mount hidden, then show on the next frame so the transition has something to animate from.
    const frame = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const visible = entered && !toast.leaving
  return (
    <li
      className={`flex min-h-12 items-center gap-3 rounded-chip border-2 border-gold bg-wood/95 px-4 py-2 font-heading text-base font-bold shadow-[0_4px_0_var(--ui-line)] transition-[opacity,transform] duration-(--motion-screen) ease-out ${
        visible ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-0'
      }`}
    >
      {/* A wax seal that sends out one ring when the chest bursts. */}
      <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-seal text-seal-text" aria-hidden>
        <span className="seal-ring absolute inset-0 rounded-full border-2 border-gold" />
        {ICONS[toast.kind]}
      </span>
      {toast.text}
    </li>
  )
}

/**
 * Upgrade popups during a match: a new unit, a rank up, or a Knight. They sit at the top center
 * below the HUD, never block touches, and leave on their own.
 * @param props - The popups from `useToasts`.
 */
export function Toasts({ toasts }: { toasts: LiveToast[] }) {
  return (
    <ul className="pointer-events-none absolute inset-x-0 top-[4.5rem] z-10 flex flex-col items-center gap-2" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} />
      ))}
    </ul>
  )
}
