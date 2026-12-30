import type { ButtonHTMLAttributes } from 'react'
import { audio } from '@/services/audio'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Primary is the red wax seal for the main action; secondary is a plain wooden token. */
  variant?: 'primary' | 'secondary'
}

const VARIANTS = {
  primary: 'border-seal-edge bg-seal text-seal-text shadow-[0_4px_0_var(--ui-seal-edge)] active:shadow-[0_1px_0_var(--ui-seal-edge)]',
  secondary: 'border-line bg-panel text-parchment shadow-[0_4px_0_var(--ui-line)] active:shadow-[0_1px_0_var(--ui-line)]',
} as const

/**
 * Touch-sized button that sinks when pressed, like a wax seal or a wooden token, and gives a wooden
 * tap sound (which is also the first user gesture that allows sound).
 * @param props - Native button props, plus the visual variant.
 */
export function Button({ className = '', variant = 'primary', onClick, ...props }: ButtonProps) {
  return (
    <button
      className={`min-h-12 min-w-12 rounded-button border-[3px] px-6 font-heading font-extrabold transition-[transform,box-shadow] duration-(--motion-press) ease-out active:translate-y-[3px] ${VARIANTS[variant]} ${className}`}
      onClick={(event) => {
        audio.tap()
        onClick?.(event)
      }}
      {...props}
    />
  )
}
