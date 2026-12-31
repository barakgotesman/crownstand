import { SprintIcon } from '@/components/SprintIcon'
import { MATCH } from '@/game/config/match'
import { t } from '@/i18n'
import type { MatchController } from './matchController'

interface MarchButtonProps {
  /** Meter from 0 (spent) to 1 (full). */
  march: number
  controller: MatchController
}

/**
 * The March button: a round wax-seal face on a wooden rim with the winged boot and no text. The
 * recharge arc runs around it (the same meter the floor circle shows), so the player can read it
 * without looking away from their thumb. Holding it marches; letting go stops.
 * @param props - The meter and the match to send March to.
 * @returns The button inside its arc.
 */
export function MarchButton({ march, controller }: MarchButtonProps) {
  // Out of breath: a march cannot start until the meter has recovered a little.
  const spent = march < MATCH.marchResume
  return (
    <div className="pointer-events-none relative flex h-24 w-24 shrink-0 items-center justify-center self-end">
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden focusable="false">
        <circle cx="50" cy="50" r="46" fill="none" stroke="var(--ui-wood)" strokeOpacity="0.6" strokeWidth="6" />
        <circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke={spent ? 'var(--ui-fire)' : 'var(--ui-gold)'}
          strokeWidth="6"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${Math.round(march * 100)} 100`}
        />
      </svg>
      <button
        className="pointer-events-auto flex h-[4.75rem] w-[4.75rem] touch-none items-center justify-center rounded-full border-[5px] border-panel bg-seal text-seal-text shadow-[0_0_0_2px_var(--ui-line),0_4px_0_var(--ui-wood)] transition-[transform,box-shadow,filter] duration-(--motion-press) select-none active:translate-y-[3px] active:shadow-[0_0_0_2px_var(--ui-line),0_1px_0_var(--ui-wood)]"
        style={{ filter: spent ? 'grayscale(0.7)' : undefined }}
        aria-label={t('hud.march')}
        aria-disabled={spent}
        onPointerDown={() => controller.setMarch(true)}
        onPointerUp={() => controller.setMarch(false)}
        onPointerLeave={() => controller.setMarch(false)}
        onPointerCancel={() => controller.setMarch(false)}
      >
        <SprintIcon className="h-11 w-11" />
      </button>
    </div>
  )
}
