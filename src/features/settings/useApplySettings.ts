import { useEffect } from 'react'
import { setVolumes } from '@/services/audio'
import { setEnabled } from '@/services/haptics'
import { useReducedMotion, useSettingsStore } from './settingsStore'

/**
 * Applies the settings to the whole app: reduced motion becomes a flag on the page that the
 * stylesheet reads, so every transition and animation respects it, and the music volume, the
 * effects volume and the vibration switch reach the sound and haptics services as soon as they
 * change. Mount once in the app shell. The canvas takes its pixel ratio from `dprRange`.
 */
export function useApplySettings(): void {
  const reducedMotion = useReducedMotion()
  const musicVolume = useSettingsStore((s) => s.settings.musicVolume)
  const effectsVolume = useSettingsStore((s) => s.settings.effectsVolume)
  const haptics = useSettingsStore((s) => s.settings.haptics)

  useEffect(() => {
    document.documentElement.dataset.reducedMotion = String(reducedMotion)
  }, [reducedMotion])

  useEffect(() => {
    setVolumes({ music: musicVolume, effects: effectsVolume })
  }, [musicVolume, effectsVolume])

  useEffect(() => {
    setEnabled(haptics)
  }, [haptics])
}
