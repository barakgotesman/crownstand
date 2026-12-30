import { useEffect } from 'react'
import { useReducedMotion } from './settingsStore'

/**
 * Applies the settings to the whole app: reduced motion becomes a flag on the page that the
 * stylesheet reads, so every transition and animation respects it. Mount once in the app shell.
 * Other consumers read the store directly: the canvas takes its pixel ratio from
 * `dprRange`, and the sound and haptics services follow the volume and haptics settings.
 */
export function useApplySettings(): void {
  const reducedMotion = useReducedMotion()
  useEffect(() => {
    document.documentElement.dataset.reducedMotion = String(reducedMotion)
  }, [reducedMotion])
}
