import { useSyncExternalStore } from 'react'
import { getInstallStatus, promptInstall, subscribeToInstall } from './installStore'
import type { InstallStatus } from './installState'

interface InstallPrompt {
  /** True while the browser has offered to install the game and it is not installed yet. */
  canInstall: boolean
  status: InstallStatus
  /** Opens the browser's install prompt. */
  install: () => Promise<void>
}

/**
 * Tells components whether the game can be installed and lets them start the install.
 * @returns Install availability and the install action.
 */
export function useInstallPrompt(): InstallPrompt {
  const status = useSyncExternalStore(subscribeToInstall, getInstallStatus, () => 'unavailable' as const)
  return { canInstall: status === 'available', status, install: promptInstall }
}
