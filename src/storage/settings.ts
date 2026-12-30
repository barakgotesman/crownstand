import { z } from 'zod'
import { loadVersioned, saveVersioned } from './versioned'

const KEY = 'crownstand.settings'
const VERSION = 1

const schema = z.object({
  /** Music volume, 0 to 1. */
  musicVolume: z.number().min(0).max(1),
  /** Sound effects volume, 0 to 1. */
  effectsVolume: z.number().min(0).max(1),
  haptics: z.boolean(),
  /** The player's own reduced-motion choice; the system setting counts as well. */
  reducedMotion: z.boolean(),
  /** Low lowers the pixel ratio and trims scenery so slower phones stay smooth. */
  graphics: z.enum(['high', 'low']),
  /** Normal chests give a random result; "choice" offers a pick of three. */
  chestMode: z.enum(['normal', 'choice']),
})

export type Settings = z.infer<typeof schema>

/** What a new player starts with. */
export const DEFAULT_SETTINGS: Settings = {
  musicVolume: 0.7,
  effectsVolume: 0.8,
  haptics: true,
  reducedMotion: false,
  graphics: 'high',
  chestMode: 'normal',
}

/** Loads the saved settings; anything missing or damaged gives the defaults. */
export function loadSettings(): Settings {
  return loadVersioned(KEY, VERSION, schema, DEFAULT_SETTINGS)
}

/**
 * Saves the settings so they survive a reload.
 * @param settings - The complete settings to remember.
 */
export function saveSettings(settings: Settings): void {
  saveVersioned(KEY, VERSION, settings)
}
