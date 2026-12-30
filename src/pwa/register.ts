import { listenForInstall } from '@/features/install/installStore'

/**
 * Turns the game into an installable app: starts listening for the browser's install prompt
 * and, in a production build, registers the service worker that makes it work offline.
 * The worker is skipped in development so it can never cache over the dev server's live reload.
 */
export function registerPwa(): void {
  listenForInstall()
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  })
}
