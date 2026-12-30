import { initialInstallStatus, nextInstallStatus, type InstallEvent, type InstallStatus } from './installState'

/** The browser's install prompt event, which TypeScript's DOM types do not include. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let status: InstallStatus = 'unavailable'
let deferred: BeforeInstallPromptEvent | null = null
let listening = false
const listeners = new Set<() => void>()

/** Moves the status along and tells every subscriber. */
function dispatch(event: InstallEvent): void {
  status = nextInstallStatus(status, event)
  for (const listener of listeners) listener()
}

/**
 * Starts listening for the browser's install events. Call once at startup: the browser can
 * fire `beforeinstallprompt` before the first screen has rendered, and the event is lost
 * unless something was already listening.
 */
export function listenForInstall(): void {
  if (listening) return
  listening = true
  status = initialInstallStatus(window.matchMedia('(display-mode: standalone)').matches)
  window.addEventListener('beforeinstallprompt', (event) => {
    // Keep the prompt for our own button instead of letting the browser show its mini-bar.
    event.preventDefault()
    deferred = event as BeforeInstallPromptEvent
    dispatch('promptReady')
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    dispatch('installed')
  })
}

/** Subscribes to status changes; returns the function that unsubscribes. */
export function subscribeToInstall(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The current install status. */
export function getInstallStatus(): InstallStatus {
  return status
}

/**
 * Shows the browser's install prompt and records the player's answer.
 * @returns Nothing; the status updates through the store.
 */
export async function promptInstall(): Promise<void> {
  const event = deferred
  if (!event) return
  // A prompt event can only be used once.
  deferred = null
  await event.prompt()
  const { outcome } = await event.userChoice
  dispatch(outcome)
}
