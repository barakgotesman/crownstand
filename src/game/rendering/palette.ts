/** Placeholder warband colors. The real palette comes from the design-system milestone. */
export const WARBAND_COLORS = [
  '#3b82f6',
  '#e63946',
  '#f4a261',
  '#2a9d8f',
  '#9b5de5',
  '#e9c46a',
  '#8d6e63',
  '#43aa8b',
  '#f15bb5',
  '#90a4ae',
] as const

/** Color of the base ring under the player's own units. */
export const PLAYER_RING_COLOR = '#ffffff'

/**
 * Material colors for the 3D models: wood, leather, wool, iron and a little gold.
 * Provisional until the design-system milestone turns them into final tokens.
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
} as const

/** Ground, path, fog and special-ground colors of each biome. Provisional until the design system. */
export const BIOME_LOOK = {
  kingsmead: { ground: '#6b8f4e', path: '#8d7b52', fog: '#a9c4d4', patch: { wheat: '#d9b956', mire: '#3e4a3a', ice: '#bfe3ee', embers: '#a8401c' } },
  drownedAbbey: { ground: '#566b5a', path: '#6d6a58', fog: '#8e9fa0', patch: { wheat: '#d9b956', mire: '#3a4a3c', ice: '#bfe3ee', embers: '#a8401c' } },
  wyrmpass: { ground: '#b9c7cc', path: '#8c8f8c', fog: '#c9d8e0', patch: { wheat: '#d9b956', mire: '#3e4a3a', ice: '#8fd0e6', embers: '#a8401c' } },
  ashenKeep: { ground: '#4a3b35', path: '#5c4b42', fog: '#3a2a24', patch: { wheat: '#d9b956', mire: '#3e4a3a', ice: '#bfe3ee', embers: '#ff6a1f' } },
} as const
