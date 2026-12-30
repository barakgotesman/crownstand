/**
 * The Burnt Crown, the emblem of the game: a scorched gold crown with five points. Drawn as
 * a small vector so it stays crisp at any size.
 * @param props - Optional class name for sizing.
 */
export function CrownMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 90" className={className} role="img" aria-label="Crown">
      <path d="M8 78 L8 26 L32 46 L60 8 L88 46 L112 26 L112 78 Z" fill="#f2c14e" stroke="#6e1f17" strokeWidth="5" strokeLinejoin="round" />
      <path d="M8 62 H112 V78 H8 Z" fill="#b3392b" stroke="#6e1f17" strokeWidth="5" strokeLinejoin="round" />
      <circle cx="8" cy="24" r="7" fill="#fff3e0" stroke="#6e1f17" strokeWidth="4" />
      <circle cx="60" cy="8" r="7" fill="#fff3e0" stroke="#6e1f17" strokeWidth="4" />
      <circle cx="112" cy="24" r="7" fill="#fff3e0" stroke="#6e1f17" strokeWidth="4" />
      {/* The scorch marks left by the Cinder Tide. */}
      <path d="M70 46 L82 62 L64 62 Z" fill="#2a1d14" opacity="0.55" />
      <path d="M26 54 L34 66 L20 66 Z" fill="#2a1d14" opacity="0.45" />
    </svg>
  )
}
