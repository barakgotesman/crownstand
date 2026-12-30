import { z } from 'zod'
import { loadVersioned, saveVersioned } from './versioned'

const KEY = 'crownstand.progress'
const VERSION = 1

const schema = z.object({
  /** True once the player has finished their first match, so the hints stop. */
  firstMatchDone: z.boolean(),
})

export type Progress = z.infer<typeof schema>

const FRESH: Progress = { firstMatchDone: false }

/** Loads what the player has done so far; a new player gets a fresh record. */
export function loadProgress(): Progress {
  return loadVersioned(KEY, VERSION, schema, FRESH)
}

/** Remembers that the first match is over, so its hints are never shown again. */
export function markFirstMatchDone(): void {
  saveVersioned(KEY, VERSION, { ...loadProgress(), firstMatchDone: true })
}
