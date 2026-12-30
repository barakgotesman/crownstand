import { Button } from '@/components/ui/Button'
import { t } from '@/i18n'
import { useInstallPrompt } from './useInstallPrompt'

/**
 * "Install game" button for the main menu. It shows only while the browser offers to add the
 * game to the home screen (Chrome on Android, over HTTPS or localhost) and disappears once the
 * player accepts or the game is installed.
 */
export function InstallButton() {
  const { canInstall, install } = useInstallPrompt()
  if (!canInstall) return null
  return (
    <Button variant="secondary" onClick={() => void install()}>
      {t('install.button')}
    </Button>
  )
}
