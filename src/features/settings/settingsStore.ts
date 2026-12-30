import { useSyncExternalStore } from 'react'
import { create } from 'zustand'
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type Settings } from '@/storage/settings'
import { effectiveReducedMotion } from './settingsLogic'

interface SettingsState {
  settings: Settings
  /** Changes some settings, applies them at once and saves them. */
  update: (patch: Partial<Settings>) => void
  /** Puts every setting back to its default. */
  reset: () => void
}

/** The player's settings. UI state only: the simulation never reads it. */
export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: loadSettings(),
  update: (patch) => {
    const next = { ...get().settings, ...patch }
    saveSettings(next)
    set({ settings: next })
  },
  reset: () => {
    saveSettings(DEFAULT_SETTINGS)
    set({ settings: DEFAULT_SETTINGS })
  },
}))

const SYSTEM_QUERY = '(prefers-reduced-motion: reduce)'

/** Subscribes to the system reduced-motion preference. */
function subscribeSystem(onChange: () => void): () => void {
  const list = window.matchMedia(SYSTEM_QUERY)
  list.addEventListener('change', onChange)
  return () => list.removeEventListener('change', onChange)
}

/**
 * Whether motion should be kept to a minimum: the in-game setting or the system preference.
 * @returns True when animations should be cut back.
 */
export function useReducedMotion(): boolean {
  const setting = useSettingsStore((s) => s.settings.reducedMotion)
  const system = useSyncExternalStore(subscribeSystem, () => window.matchMedia(SYSTEM_QUERY).matches, () => false)
  return effectiveReducedMotion(setting, system)
}
