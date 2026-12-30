import { Button } from '@/components/ui/Button'
import { t } from '@/i18n'

interface ScreenBarProps {
  title: string
  onBack: () => void
}

/**
 * Top bar of a menu screen: a back button and the screen's heading. Kept short so a
 * landscape phone has room left for the content.
 * @param props - Heading text and the back handler.
 */
export function ScreenBar({ title, onBack }: ScreenBarProps) {
  return (
    <header className="flex items-center gap-4">
      <Button variant="secondary" onClick={onBack}>
        {t('common.back')}
      </Button>
      <h1 className="font-heading text-2xl font-extrabold tracking-wide">{title}</h1>
    </header>
  )
}
