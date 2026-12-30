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
  leather: '#8a5a30',
  leatherDark: '#4a3020',
  wood: '#a8703a',
  woodDark: '#5e3d22',
  iron: '#9aa5b4',
  ironDark: '#5b6169',
  gold: '#e0b446',
  linen: '#eadfc4',
  wool: '#a8916b',
  hunterGreen: '#4f8a3c',
  hunterDark: '#3a5030',
  moss: '#5fa34a',
  leaf: '#7fd14a',
  leafDark: '#4a9a3a',
  clay: '#c96a3a',
  glass: '#8fe0ea',
  potion: '#6fd08a',
  potionRed: '#d9534f',
  cowl: '#4a5563',
  felt: '#a86a3b',
  sack: '#d2b27a',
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
  kingsmead: { ground: '#4f9a3f', path: '#b08f55', fog: '#cfe6f2', patch: { wheat: '#f2c649', mire: '#4a6f48', ice: '#a7e6f7', embers: '#ff5a1f' } },
  drownedAbbey: { ground: '#477f62', path: '#7d7a5e', fog: '#a8c7c4', patch: { wheat: '#f2c649', mire: '#3d6b52', ice: '#a7e6f7', embers: '#ff5a1f' } },
  wyrmpass: { ground: '#d3e6ef', path: '#9a9c9e', fog: '#e0f0f8', patch: { wheat: '#f2c649', mire: '#4a6f48', ice: '#7fd6f2', embers: '#ff5a1f' } },
  ashenKeep: { ground: '#6a4338', path: '#8a6450', fog: '#5b2d26', patch: { wheat: '#f2c649', mire: '#4a6f48', ice: '#a7e6f7', embers: '#ff6a1f' } },
} as const


/**
 * Water of each biome, painted in bands: `deep` in the middle, `surface` and `shallow` toward the
 * banks, `foam` at the edge and `glint` in short flowing dashes; `shore` is the bank around it.
 * A bright river, a murky canal, frozen ice (with cracks as its glints) and a moat of fire.
 */
export const WATER_LOOK = {
  kingsmead: { surface: '#4f9fcf', shallow: '#7cc4e4', deep: '#2f7fb5', foam: '#f2fbff', glint: '#d8f2ff', shore: '#8d7b52' },
  drownedAbbey: { surface: '#3f6f68', shallow: '#5d948a', deep: '#2a504d', foam: '#b8d4c8', glint: '#8fc4b4', shore: '#4d5646' },
  wyrmpass: { surface: '#bfe9f5', shallow: '#e6f8fd', deep: '#8fcfe6', foam: '#ffffff', glint: '#79b4d0', shore: '#8c8f8c' },
  ashenKeep: { surface: '#ffb12e', shallow: '#ffd24a', deep: '#e8561c', foam: '#3a1d12', glint: '#fff1a8', shore: '#2c2522' },
} as const


/** The Cinder Tide: flame tongues from dark red to a white-gold core, scorched ash and glowing cracks. */
export const TIDE_LOOK = {
  flameOuter: '#d8341a',
  flameMid: '#ff7a2e',
  flameCore: '#ffd24a',
  flameTip: '#fff0b0',
  ash: '#1f1612',
  ashLight: '#3b2a22',
  crack: '#ff7a1f',
  emberCool: '#ff9a3c',
  emberHot: '#ffe08a',
} as const

/**
 * The painted surface of each biome's ground. The faceted ground mixes `base`, `light` and `dark` in
 * broad soft patches, sprinkles `accent` here and there, wears `dirt` along the paths and darkens to
 * `rim` at the edge of the diorama; `wet` tints the banks of rivers; `soil`, `rock` and `table`
 * paint the rim of the diorama and the war table it stands on.
 */
export const GROUND_LOOK = {
  kingsmead: { base: '#72b04a', light: '#a4d45c', dark: '#4e9040', accent: '#d8c45a', dirt: '#b08f58', wet: '#4f7f3c', rim: '#3d7a35', soil: '#7a5638', rock: '#8d867a', table: '#6b4a2e' },
  drownedAbbey: { base: '#5f8070', light: '#86a88a', dark: '#3d5c50', accent: '#9aa86a', dirt: '#857e5e', wet: '#34524a', rim: '#2f4b42', soil: '#4e4a3a', rock: '#6f7570', table: '#4d3f33' },
  wyrmpass: { base: '#d6e6ee', light: '#f6fbfd', dark: '#9db9ca', accent: '#8d9faa', dirt: '#9b9b98', wet: '#7fb0c8', rim: '#7e9db0', soil: '#7d746a', rock: '#8c9199', table: '#5a4636' },
  ashenKeep: { base: '#51403a', light: '#76604f', dark: '#2f2421', accent: '#8a3d22', dirt: '#3a2d28', wet: '#6a2c18', rim: '#241b18', soil: '#33261f', rock: '#4f4a48', table: '#3a2a22' },
} as const

/** Colors for the small things that dress a battlefield: flowers, mushrooms, bones and cracks of fire. */
export const SCENERY_COLORS = {
  flowerRed: '#e0524a',
  flowerYellow: '#f6d544',
  flowerPurple: '#9b6bd1',
  flowerWhite: '#fbf3e0',
  blossom: '#f4b6c8',
  fern: '#3f8f5a',
  clover: '#58b05a',
  mushroomCap: '#d9453b',
  mushroomCapBrown: '#a8744a',
  mushroomStem: '#efe3cf',
  spore: '#9fe8c8',
  bone: '#e8e0cc',
  crack: '#ff8a2a',
  frost: '#dff3fa',
  banner: '#b8352c',
  lanternGlow: '#ffd37a',
} as const

/** Ambient particles of each biome. Each has two layers; every layer picks its colors from a short list. */
export const WEATHER_LOOK = {
  kingsmead: { motes: ['#fff3b0', '#ffe27a', '#ffffff'], large: ['#9fcf5a', '#e0a53a', '#c8553a'] },
  drownedAbbey: { motes: ['#b6ffd9', '#d9ffa8', '#8fe8ff'], large: ['#cfe0dc', '#b9ccc8'] },
  wyrmpass: { motes: ['#ffffff', '#d4ebff', '#aedaff'], large: ['#cfe6ff', '#bcdcff'] },
  ashenKeep: { motes: ['#ff9a3c', '#ff6a1f', '#ffd24a'], large: ['#4a3f3a', '#5c504a', '#3a2f2a'] },
} as const

/**
 * The painted surface of each biome's ground. The faceted ground mixes `base`, `light` and `dark` in
 * broad soft patches, sprinkles `accent` here and there, wears `dirt` along the paths and darkens to
 * `rim` at the edge of the diorama; `wet` tints the banks of rivers; `soil`, `rock` and `table`
 * paint the rim of the diorama and the war table it stands on.
 */
export const GROUND_LOOK = {
  kingsmead: { base: '#72b04a', light: '#a4d45c', dark: '#4e9040', accent: '#d8c45a', dirt: '#b08f58', wet: '#4f7f3c', rim: '#3d7a35', soil: '#7a5638', rock: '#8d867a', table: '#6b4a2e' },
  drownedAbbey: { base: '#5f8070', light: '#86a88a', dark: '#3d5c50', accent: '#9aa86a', dirt: '#857e5e', wet: '#34524a', rim: '#2f4b42', soil: '#4e4a3a', rock: '#6f7570', table: '#4d3f33' },
  wyrmpass: { base: '#d6e6ee', light: '#f6fbfd', dark: '#9db9ca', accent: '#8d9faa', dirt: '#9b9b98', wet: '#7fb0c8', rim: '#7e9db0', soil: '#7d746a', rock: '#8c9199', table: '#5a4636' },
  ashenKeep: { base: '#51403a', light: '#76604f', dark: '#2f2421', accent: '#8a3d22', dirt: '#3a2d28', wet: '#6a2c18', rim: '#241b18', soil: '#33261f', rock: '#4f4a48', table: '#3a2a22' },
} as const

/** Colors for the small things that dress a battlefield: flowers, mushrooms, bones and cracks of fire. */
export const SCENERY_COLORS = {
  flowerRed: '#e0524a',
  flowerYellow: '#f6d544',
  flowerPurple: '#9b6bd1',
  flowerWhite: '#fbf3e0',
  blossom: '#f4b6c8',
  fern: '#3f8f5a',
  clover: '#58b05a',
  mushroomCap: '#d9453b',
  mushroomCapBrown: '#a8744a',
  mushroomStem: '#efe3cf',
  spore: '#9fe8c8',
  bone: '#e8e0cc',
  crack: '#ff8a2a',
  frost: '#dff3fa',
  banner: '#b8352c',
  lanternGlow: '#ffd37a',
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


/**
 * Colors of the effects: sparks, blasts, rings, smoke and dust. Written as hex numbers because the
 * particle system takes numbers. Bright values on purpose: sparks and rings are drawn additively.
 */
export const FX_COLORS = {
  flash: 0xfff7d0,
  hit: 0xffe08a,
  hitEnd: 0xff6a1f,
  ember: 0xffa23a,
  emberEnd: 0xff3d10,
  smoke: 0x8a8174,
  smokeDark: 0x3a332d,
  dust: 0xcfc6b4,
  gold: 0xf2c14e,
  goldPale: 0xfff2a0,
  heal: 0xcfffd8,
  healEnd: 0x4fd98a,
  rank: 0xcfeaff,
  rankEnd: 0x6fb4ff,
  water: 0xbfe6ff,
} as const
