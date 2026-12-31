import { CloseSeal } from '@/components/ui/CloseSeal'
import { t } from '@/i18n'

interface ScreenBarProps {
  title: string
  onBack: () => void
}

/**
 * Top bar of a menu screen: a bold title on the left and a round close seal on the right that goes
 * back. Kept short so a landscape phone has room left for the content.
 * @param props - Heading text and the back handler.
 */
export function ScreenBar({ title, onBack }: ScreenBarProps) {
  return (
    <header className="flex items-center justify-between gap-4 border-b-[3px] border-line/60 pb-2">
      <h1 className="font-heading text-2xl font-extrabold tracking-wide">{title}</h1>
      <CloseSeal label={t('common.back')} onClick={onBack} />
    </header>
  )
}
