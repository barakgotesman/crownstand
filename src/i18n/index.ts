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

/**
 * Looks up a UI string and fills its `{name}` placeholders.
 * @param key - Key from `locales/en.json`.
 * @param vars - Values by placeholder name; a placeholder without a value is left as written.
 * @returns The text with the values filled in.
 */
export function format(key: TextKey, vars: Record<string, string | number>): string {
  return en[key].replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole))
}
