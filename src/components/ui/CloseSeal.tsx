import { CloseIcon } from '@/components/HudIcons'
import { audio } from '@/services/audio'

interface CloseSealProps {
  /** Accessible name, for example "Back". */
  label: string
  onClick: () => void
  className?: string
}

/**
 * A round wax seal with a cross that closes a panel or leaves a screen. It is 48 px wide so a thumb
 * hits it, sinks when pressed and gives the same wooden tap as every other button.
 * @param props - Accessible label, click handler and optional class name for placement.
 */
export function CloseSeal({ label, onClick, className = '' }: CloseSealProps) {
  return (
    <button
      aria-label={label}
      onClick={() => {
        audio.tap()
        onClick()
      }}
      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] border-seal-edge bg-seal text-seal-text shadow-[0_3px_0_var(--ui-seal-edge)] transition-[transform,box-shadow] duration-(--motion-press) active:translate-y-[2px] active:shadow-[0_1px_0_var(--ui-seal-edge)] ${className}`}
    >
      <CloseIcon className="h-5 w-5" />
    </button>
  )
}
