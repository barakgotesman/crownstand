import type { ButtonHTMLAttributes } from 'react'

/**
 * Basic touch-sized button (at least 48 px). Restyled in the design-system milestone.
 * @param props - Native button props.
 */
export function Button({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`min-h-12 min-w-12 rounded-lg bg-amber-700 px-6 font-semibold text-white active:bg-amber-800 ${className}`}
      {...props}
    />
  )
}
