import { useSyncExternalStore } from 'react'

/** A narrow screen held upright. Wider screens (tablets, desktop windows) are left alone. */
const QUERY = '(orientation: portrait) and (max-width: 820px)'

/** Subscribes to changes of the portrait-phone media query. */
function subscribe(onChange: () => void): () => void {
  const list = window.matchMedia(QUERY)
  list.addEventListener('change', onChange)
  return () => list.removeEventListener('change', onChange)
}

/**
 * Tells whether the device is a phone held upright. The game is played sideways, so the app
 * asks the player to rotate instead of showing a cramped layout.
 * @returns True while the screen is narrow and taller than wide.
 */
export function usePortraitPhone(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false)
}
