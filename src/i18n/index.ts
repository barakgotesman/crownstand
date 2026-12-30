import en from './locales/en.json'

export type TextKey = keyof typeof en

/**
 * Looks up a UI string. All player-facing text goes through here so v1 stays
 * English-only but is ready for more locales.
 * @param key - Key from `locales/en.json`.
 * @returns The English text.
 */
export function t(key: TextKey): string {
  return en[key]
}
