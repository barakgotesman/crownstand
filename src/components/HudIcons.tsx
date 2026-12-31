import type { ReactNode } from 'react'

interface IconProps {
  /** Class name for sizing; the icon takes the text color of its parent. */
  className?: string
}

/** Shared frame of every small icon: a 24 unit box, current color, hidden from screen readers. */
function Icon({ className = 'h-5 w-5', children }: IconProps & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden focusable="false" fill="currentColor">
      {children}
    </svg>
  )
}

/**
 * A stamped coin of the old king's mint: a thick disc with a raised crown mark.
 * @param props - Optional class name for sizing.
 */
export function CoinIcon({ className }: IconProps) {
  return (
    <Icon className={className}>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="7.2" fill="none" stroke="var(--ui-seal-edge)" strokeWidth="1.4" opacity="0.7" />
      <path d="M7.6 15.2 L7 9.4 L9.8 11.6 L12 8.2 L14.2 11.6 L17 9.4 L16.4 15.2 Z" fill="var(--ui-wood)" />
    </Icon>
  )
}

/**
 * A swallow-tailed banner on a pole, the sign for warbands.
 * @param props - Optional class name for sizing.
 */
export function BannerIcon({ className }: IconProps) {
  return (
    <Icon className={className}>
      <rect x="4" y="2" width="2.2" height="20" rx="1" />
      <path d="M6.2 4 H20 L16.6 8.6 L20 13.2 H6.2 Z" />
    </Icon>
  )
}

/**
 * An hourglass, the sign for the time before the Cinder Tide moves.
 * @param props - Optional class name for sizing.
 */
export function HourglassIcon({ className }: IconProps) {
  return (
    <Icon className={className}>
      <path d="M6 2 H18 V5 C18 8 14.5 10.6 13.6 12 C14.5 13.4 18 16 18 19 V22 H6 V19 C6 16 9.5 13.4 10.4 12 C9.5 10.6 6 8 6 5 Z" />
    </Icon>
  )
}

/**
 * A dot with four arrows around it, the sign for touching and dragging to move.
 * @param props - Optional class name for sizing.
 */
export function DragIcon({ className }: IconProps) {
  return (
    <Icon className={className}>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 1.5 L15 5.2 H9 Z M12 22.5 L9 18.8 H15 Z M1.5 12 L5.2 9 V15 Z M22.5 12 L18.8 15 V9 Z" />
    </Icon>
  )
}

/**
 * A planted figure on a round base, the sign for standing still.
 * @param props - Optional class name for sizing.
 */
export function StandIcon({ className }: IconProps) {
  return (
    <Icon className={className}>
      <circle cx="12" cy="5" r="3" />
      <path d="M8.5 10 H15.5 L16.6 17 H7.4 Z" />
      <ellipse cx="12" cy="20" rx="8" ry="2.6" />
    </Icon>
  )
}

/**
 * A straight sword, the sign for fighting.
 * @param props - Optional class name for sizing.
 */
export function SwordIcon({ className }: IconProps) {
  return (
    <Icon className={className}>
      <path d="M17.5 2 L22 2 L22 6.5 L11 17.5 L6.5 13 Z" />
      <path d="M4.2 14.4 L9.6 19.8 L8.4 21 L7 19.6 L4.4 22.2 L1.8 19.6 L4.4 17 L3 15.6 Z" />
    </Icon>
  )
}

/**
 * A banded chest with a seal, the sign for royal chests.
 * @param props - Optional class name for sizing.
 */
export function ChestIcon({ className }: IconProps) {
  return (
    <Icon className={className}>
      <path d="M3 9 C3 5 7 3 12 3 C17 3 21 5 21 9 Z" />
      <rect x="3" y="10" width="18" height="11" rx="1.5" />
      <rect x="10.4" y="8" width="3.2" height="6" rx="1" fill="var(--ui-wood)" />
    </Icon>
  )
}

/**
 * A heart, the sign for health.
 * @param props - Optional class name for sizing.
 */
export function HeartIcon({ className }: IconProps) {
  return (
    <Icon className={className}>
      <path d="M12 21 C4 15 2 11 2 8 C2 5 4.4 3 7 3 C9 3 10.8 4 12 6 C13.2 4 15 3 17 3 C19.6 3 22 5 22 8 C22 11 20 15 12 21 Z" />
    </Icon>
  )
}

/**
 * A bow with a nocked arrow, the sign for reach.
 * @param props - Optional class name for sizing.
 */
export function ReachIcon({ className }: IconProps) {
  return (
    <Icon className={className}>
      <path d="M5 2 C14 4 14 20 5 22 L5 20 C11 17 11 7 5 4 Z" />
      <rect x="4" y="11" width="18" height="2" />
      <path d="M22 12 L17.5 8.8 V15.2 Z" />
    </Icon>
  )
}

/**
 * A chevron pointing right, the link between tiles in a chain.
 * @param props - Optional class name for sizing.
 */
export function ChevronIcon({ className }: IconProps) {
  return (
    <Icon className={className}>
      <path d="M8 3 L17 12 L8 21 L6 19 L13.2 12 L6 5 Z" />
    </Icon>
  )
}

/**
 * A cross for closing a panel, drawn with square-cut strokes like carved wood.
 * @param props - Optional class name for sizing.
 */
export function CloseIcon({ className }: IconProps) {
  return (
    <Icon className={className}>
      <path d="M5 2.8 L12 9.8 L19 2.8 L21.2 5 L14.2 12 L21.2 19 L19 21.2 L12 14.2 L5 21.2 L2.8 19 L9.8 12 L2.8 5 Z" />
    </Icon>
  )
}
