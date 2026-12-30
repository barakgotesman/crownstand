/**
 * A winged boot, the sign for sprinting. Drawn as a vector in the current text color so it stays
 * crisp at any size and takes the color of the button it sits on. It is decorative: the button
 * that holds it carries the accessible name.
 * @param props - Optional class name for sizing.
 */
export function SprintIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden focusable="false" fill="currentColor">
      {/* The boot: shaft, foot, and a thick sole. */}
      <path d="M17 7 H28 V23 L37.5 27 C40.5 28.3 42 30 42 33 V36 H17 Z" />
      <rect x="14" y="36" width="30" height="5" rx="2.5" />
      {/* Three feathers streaming back from the ankle: it is going fast. */}
      <path d="M17 11 C11 8.5 6 9.5 2 13.5 C7.5 13 11 14.5 14 17 Z" opacity="0.9" />
      <path d="M17 18 C12 16.5 7 18 4 21.5 C8.5 21.5 12 22.5 15 25 Z" opacity="0.9" />
      <path d="M17 25.5 C13 25 9 26.5 7 30 C10.5 29 13 29.5 16 32 Z" opacity="0.9" />
    </svg>
  )
}
