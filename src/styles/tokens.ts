/**
 * Crownstand design tokens: the one place colors, type, spacing, shape and motion are decided.
 * Direction: "Candlelit Parchment", warm walnut and wax-seal red with gold, a tabletop come alive.
 * The UI reads them as CSS variables (see `applyTokens`); the 3D view reads them directly.
 */

/** Interface colors: carved wood panels, parchment text, wax-seal red actions. */
export const UI_COLORS = {
  wood: '#2a1d14',
  panel: '#3b2a1d',
  parchment: '#f6ead0',
  line: '#8a6a3f',
  seal: '#b3392b',
  sealEdge: '#6e1f17',
  sealText: '#fff3e0',
  gold: '#f2c14e',
  fire: '#ff5a1f',
  meadow: '#6b8f4e',
  safe: '#7bd88f',
} as const

/** Type: carved capitals for headings, a friendly rounded face for text. */
export const FONTS = {
  heading: "'Cinzel', Georgia, serif",
  body: "'Nunito', system-ui, sans-serif",
} as const

/** Spacing on a 4 px base, in pixels. Touch targets are at least 48. */
export const SPACE = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, touch: 48 } as const

/** Corner radii in pixels: chips, buttons, panels. Seals are fully round. */
export const RADIUS = { chip: 8, button: 12, panel: 14 } as const

/** Motion in milliseconds. Reduced motion cuts all of these to near zero. */
export const MOTION = {
  /** A button sinks like a wax seal. */
  press: 120,
  screen: 240,
  counter: 300,
  chest: 400,
  cameraFlyIn: 1200,
} as const

/** Ten warband colors, based on the Okabe-Ito set so they stay apart for color-blind players. */
export const WARBAND_COLORS = [
  '#0072b2',
  '#d55e00',
  '#f0e442',
  '#009e73',
  '#cc79a7',
  '#56b4e9',
  '#7b2d8e',
  '#e69f00',
  '#f4f1ea',
  '#3b3b3b',
] as const

/** Color of the base ring under the player's own units. */
export const PLAYER_RING_COLOR = '#ffffff'

/**
 * Material colors for the 3D models: wood, leather, wool, iron and a little gold.
 * Carved and painted: wood, leather, wool, iron and a little gold.
 */
export const MODEL_COLORS = {
  skin: '#e2b48c',
  skinRosy: '#d99a7c',
  eye: '#2a1d16',
  leather: '#7a5230',
  leatherDark: '#4a3020',
  wood: '#8a5c34',
  woodDark: '#5e3d22',
  iron: '#9097a0',
  ironDark: '#5b6169',
  gold: '#e0b446',
  linen: '#eadfc4',
  wool: '#a8916b',
  hunterGreen: '#4f6b3c',
  hunterDark: '#3a5030',
  moss: '#5f7f48',
  leaf: '#86b455',
  leafDark: '#5d8a3a',
  clay: '#b5683f',
  glass: '#a5d8dc',
  potion: '#6fd08a',
  potionRed: '#d9534f',
  cowl: '#4a5563',
  felt: '#8a5a3b',
  sack: '#bda476',
  feather: '#c0453a',
  lantern: '#ffcf6a',
  wax: '#f3e7c9',
  coin: '#f2c14e',
  coinDark: '#c99a2e',
  imp: '#7a4e8c',
  impDark: '#563a66',
  glow: '#ffd24a',
  boar: '#4a3328',
  boarMane: '#2b1d17',
  tusk: '#efe6d0',
  ember: '#ff7a2e',
  stone: '#9a9890',
  stoneDark: '#6f6d68',
  straw: '#d9b956',
  bark: '#6b4a2f',
  pine: '#3f6b45',
  pineDark: '#2f5036',
  snow: '#f1f6f8',
  ice: '#bfe3ee',
  iceDeep: '#8fc4d8',
  char: '#2c2522',
  ash: '#4c423d',
  willow: '#8fb36a',
  apple: '#cf4b3a',
  reed: '#9aa66a',
  wolf: '#8a8174',
  wolfDark: '#5b5348',
  wolfBelly: '#cfc6b4',
  rime: '#dfe9ee',
  rimeDark: '#9db8c4',
  wight: '#4a5a4c',
  wightHood: '#33403a',
  wightSkin: '#8d9a8a',
  wightGlow: '#a8f0d0',
  troll: '#9fb4bd',
  trollDark: '#6f8590',
} as const

/** Ground, path, fog and special-ground colors of each biome. */
export const BIOME_LOOK = {
  kingsmead: { ground: '#6b8f4e', path: '#8d7b52', fog: '#a9c4d4', patch: { wheat: '#d9b956', mire: '#3e4a3a', ice: '#bfe3ee', embers: '#a8401c' } },
  drownedAbbey: { ground: '#566b5a', path: '#6d6a58', fog: '#8e9fa0', patch: { wheat: '#d9b956', mire: '#3a4a3c', ice: '#bfe3ee', embers: '#a8401c' } },
  wyrmpass: { ground: '#b9c7cc', path: '#8c8f8c', fog: '#c9d8e0', patch: { wheat: '#d9b956', mire: '#3e4a3a', ice: '#8fd0e6', embers: '#a8401c' } },
  ashenKeep: { ground: '#4a3b35', path: '#5c4b42', fog: '#3a2a24', patch: { wheat: '#d9b956', mire: '#3e4a3a', ice: '#bfe3ee', embers: '#ff6a1f' } },
} as const


/** Water and shore colors of each biome: a bright river, a murky canal, frozen ice and a moat of fire. */
export const WATER_LOOK = {
  kingsmead: { surface: '#4f9fcf', shore: '#8d7b52' },
  drownedAbbey: { surface: '#3f6f68', shore: '#4d5646' },
  wyrmpass: { surface: '#bfe9f5', shore: '#8c8f8c' },
  ashenKeep: { surface: '#ffb12e', shore: '#2c2522' },
} as const


/** Turns a camelCase token name into a CSS variable name. */
function cssName(name: string): string {
  return name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
}

/**
 * Publishes the interface tokens as CSS variables on the page, so styles can use them
 * (`var(--ui-seal)`, `var(--space-md)`, `var(--motion-press)`) and Tailwind can name them.
 * Call once at startup, before the first render.
 * @param root - Element to set the variables on, normally `document.documentElement`.
 */
export function applyTokens(root: HTMLElement): void {
  const set = (name: string, value: string): void => root.style.setProperty(name, value)
  for (const [name, value] of Object.entries(UI_COLORS)) set(`--ui-${cssName(name)}`, value)
  for (const [name, value] of Object.entries(FONTS)) set(`--typeface-${name}`, value)
  for (const [name, value] of Object.entries(SPACE)) set(`--space-${name}`, `${value}px`)
  for (const [name, value] of Object.entries(RADIUS)) set(`--corner-${name}`, `${value}px`)
  for (const [name, value] of Object.entries(MOTION)) set(`--motion-${cssName(name)}`, `${value}ms`)
}
