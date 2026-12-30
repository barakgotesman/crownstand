/** Whether the game can be added to the home screen right now. */
export type InstallStatus = 'unavailable' | 'available' | 'installed'

/** Things that change the install status. */
export type InstallEvent =
  /** The browser said the game is installable and handed over its prompt. */
  | 'promptReady'
  /** The game was installed, from our button or from the browser's own menu. */
  | 'installed'
  /** The player accepted the browser's install prompt. */
  | 'accepted'
  /** The player closed the prompt; the browser will not offer it again soon. */
  | 'dismissed'

/**
 * Where the status goes after an event. Installed is final: a game that is already installed
 * never offers to install again.
 * @param status - Current status.
 * @param event - What just happened.
 * @returns The new status.
 */
export function nextInstallStatus(status: InstallStatus, event: InstallEvent): InstallStatus {
  if (status === 'installed') return 'installed'
  if (event === 'promptReady') return 'available'
  if (event === 'installed' || event === 'accepted') return 'installed'
  return 'unavailable'
}

/**
 * The status to start from. A game opened from the home screen runs standalone, so it is
 * already installed.
 * @param standalone - True when the page runs as an installed app (display-mode standalone).
 */
export function initialInstallStatus(standalone: boolean): InstallStatus {
  return standalone ? 'installed' : 'unavailable'
}
