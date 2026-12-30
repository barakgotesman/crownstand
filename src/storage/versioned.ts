import type { ZodType } from 'zod'

/** What is actually written to storage: the data, tagged with the version of its format. */
interface Envelope {
  v: number
  data: unknown
}

/** Storage is missing in private windows, and can throw when blocked or full; never let that break the game. */
function storage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/**
 * Reads a saved value and checks it with a schema. Anything missing, unreadable, from another
 * version of the format or failing the schema gives the fallback, so old or damaged saves
 * can never crash the game or feed it bad data.
 * @param key - Storage key.
 * @param version - Version of the format the caller expects.
 * @param schema - Zod schema the stored data must satisfy.
 * @param fallback - What to return when nothing usable is stored.
 * @returns The stored value, or the fallback.
 */
export function loadVersioned<T>(key: string, version: number, schema: ZodType<T>, fallback: T): T {
  try {
    const raw = storage()?.getItem(key)
    if (!raw) return fallback
    const envelope = JSON.parse(raw) as Envelope
    if (envelope.v !== version) return fallback
    const parsed = schema.safeParse(envelope.data)
    return parsed.success ? parsed.data : fallback
  } catch {
    return fallback
  }
}

/**
 * Saves a value in a versioned envelope. Failures (blocked or full storage) are ignored: the
 * game works without saving, it just forgets.
 * @param key - Storage key.
 * @param version - Version of the format being written.
 * @param value - Data to store; must be JSON-serializable.
 */
export function saveVersioned<T>(key: string, version: number, value: T): void {
  try {
    const envelope: Envelope = { v: version, data: value }
    storage()?.setItem(key, JSON.stringify(envelope))
  } catch {
    // Nothing to do: storage is unavailable.
  }
}
