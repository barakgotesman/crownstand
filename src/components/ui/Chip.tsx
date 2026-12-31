import type { ButtonHTMLAttributes, ReactNode } from 'react'

/** Shared look of every chip: dark walnut, a thin gold line, the chip corner radius. */
export const CHIP_CLASS = 'rounded-chip border border-gold/70 bg-wood/90 text-parchment shadow-[0_2px_0_rgba(0,0,0,0.45)]'

/** Colors the value can take: plain, gold for coin, fire when in danger. */
const TONES = { plain: 'text-parchment', gold: 'text-gold', danger: 'text-fire' } as const

interface ChipProps {
  /** Small icon at the left. */
  icon?: ReactNode
  /** Accessible name and small caption, for example "Coin". */
  label: string
  /** The big number or time. */
  value: string | number
  tone?: keyof typeof TONES
}

/**
 * One HUD chip: a small icon, a large number and a tiny caption. Used for warbands left, coin and
 * the Tide timer so they all read the same on a small screen.
 * @param props - Icon, caption, value and tone.
 * @returns A non-interactive chip.
 */
export function Chip({ icon, label, value, tone = 'plain' }: ChipProps) {
  return (
    <div className={`${CHIP_CLASS} flex min-h-12 items-center gap-2 px-3 py-1`} role="group" aria-label={`${label}: ${value}`}>
      {icon && <span className="text-gold">{icon}</span>}
      <span className="flex flex-col leading-none">
        <span className={`font-heading text-2xl font-extrabold tabular-nums ${TONES[tone]}`}>{value}</span>
        <span className="mt-0.5 text-[0.65rem] font-bold tracking-wide uppercase opacity-80">{label}</span>
      </span>
    </div>
  )
}

/**
 * A tappable chip: the same look at a 48 px touch size, for pause and leave.
 * @param props - Native button props.
 * @returns A button styled as a chip.
 */
export function ChipButton({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`${CHIP_CLASS} pointer-events-auto min-h-12 min-w-12 px-3 font-heading font-bold transition-transform duration-(--motion-press) active:translate-y-[2px] ${className}`}
      {...props}
    />
  )
}
