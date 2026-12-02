/**
 * Per-world material sets. Each world re-uses the master palette but picks
 * its own ramps, so the same structure painter produces a stone observatory
 * in World 1 and a crystal lab in World 2.
 *
 * Ramps are always [dark, mid, light] palette codes.
 */
export type Ramp3 = readonly [dark: string, mid: string, light: string];

export type Topper = 'dome' | 'spire' | 'antenna' | 'arch' | 'chimney' | 'shard';
export type TreeKind = 'oak' | 'neural' | 'cypress' | 'palm' | 'pylon' | 'crystal';

export interface WorldTheme {
  readonly id: WorldThemeId;
  readonly label: string;
  readonly mood: string;
  /** Building walls. */
  readonly wall: Ramp3;
  /** Roofs and domes. */
  readonly roof: Ramp3;
  /** Banners, trims, cloth. */
  readonly accent: Ramp3;
  /** Light that comes out of windows, portals, runes. */
  readonly glow: Ramp3;
  /** Ground cover (the "grass" layer). */
  readonly ground: Ramp3;
  /** Raised ground / plateau top. */
  readonly highland: Ramp3;
  /** Cliff faces below plateaus. */
  readonly cliff: Ramp3;
  /** Path surface. */
  readonly path: Ramp3;
  /** Tiny ground sprinkles: flowers, sparks, crystals. */
  readonly sprinkles: readonly string[];
  readonly topper: Topper;
  readonly tree: TreeKind;
  /** The boss keep's eye. */
  readonly menace: Ramp3;
  /** Beaches and banks: [wet, base, glint]. */
  readonly shore: Ramp3;
  /** What fills the low layers: ordinary water, or the cosmic void of World 6. */
  readonly liquid: 'water' | 'void';
}

export type WorldThemeId = 'w1' | 'w2' | 'w3' | 'w4' | 'w5' | 'w6';

export const THEMES: Readonly<Record<WorldThemeId, WorldTheme>> = {
  w1: {
    id: 'w1',
    label: 'The Foundations',
    mood: 'Sunlit meadows, old stone, a library and an observatory on the hill.',
    wall: ['s', 'g', 'l'],
    roof: ['b', 'c', 'd'],
    accent: ['R', 'S', 'T'],
    glow: ['U', 'Y', 'w'],
    ground: ['3', '4', '5'],
    highland: ['2', '3', '4'],
    cliff: ['p', 's', 'g'],
    path: ['o', 'q', 'r'],
    sprinkles: ['w', 'Y', 'P'],
    topper: 'dome',
    tree: 'oak',
    menace: ['R', 'S', 'U'],
    shore: ['r', 't', 'w'],
    liquid: 'water',
  },
  w2: {
    id: 'w2',
    label: 'The Neural Universe',
    mood: 'A bioluminescent forest where roots fire like synapses.',
    wall: ['p', 's', 'g'],
    roof: ['V', 'W', 'X'],
    accent: ['C', 'D', 'E'],
    glow: ['D', 'E', 'f'],
    ground: ['1', '2', '3'],
    highland: ['1', '2', 'C'],
    cliff: ['K', 'p', 's'],
    path: ['K', 'p', 'C'],
    sprinkles: ['E', 'D', 'Z'],
    topper: 'spire',
    tree: 'neural',
    menace: ['C', 'D', 'E'],
    shore: ['r', 't', 'w'],
    liquid: 'water',
  },
  w3: {
    id: 'w3',
    label: 'The LLM Frontier',
    mood: 'A white city of library towers and rivers of data.',
    wall: ['g', 'l', 'w'],
    roof: ['b', 'd', 'e'],
    accent: ['b', 'c', 'Y'],
    glow: ['d', 'e', 'f'],
    ground: ['3', '4', '5'],
    highland: ['s', 'g', 'l'],
    cliff: ['p', 's', 'g'],
    path: ['s', 'g', 'l'],
    sprinkles: ['e', 'w', 'Y'],
    topper: 'antenna',
    tree: 'cypress',
    menace: ['b', 'd', 'f'],
    shore: ['g', 'l', 'w'],
    liquid: 'water',
  },
  w4: {
    id: 'w4',
    label: 'Agentic Realms',
    mood: 'An archipelago of sandstone towers joined by bridges and portals.',
    wall: ['q', 'r', 't'],
    roof: ['R', 'S', 'T'],
    accent: ['V', 'W', 'X'],
    glow: ['W', 'X', 'Z'],
    ground: ['3', '4', '5'],
    highland: ['q', 'r', 't'],
    cliff: ['n', 'o', 'q'],
    path: ['o', 'q', 'r'],
    sprinkles: ['T', 'w', 'X'],
    topper: 'arch',
    tree: 'palm',
    menace: ['V', 'X', 'Z'],
    shore: ['r', 't', 'w'],
    liquid: 'water',
  },
  w5: {
    id: 'w5',
    label: 'The Production Empire',
    mood: 'Brick foundries, server halls and furnace light at dusk.',
    wall: ['n', 'o', 'q'],
    roof: ['p', 's', 'g'],
    accent: ['T', 'U', 'Y'],
    glow: ['T', 'U', 'Y'],
    ground: ['p', 's', 'g'],
    highland: ['s', 'g', 'l'],
    cliff: ['K', 'p', 's'],
    path: ['K', 'p', 's'],
    sprinkles: ['U', 'g', 'T'],
    topper: 'chimney',
    tree: 'pylon',
    menace: ['S', 'T', 'Y'],
    shore: ['p', 's', 'g'],
    liquid: 'water',
  },
  w6: {
    id: 'w6',
    label: 'Beyond Intelligence',
    mood: 'Floating islands under a cosmic sky; geometry no one has named yet.',
    wall: ['V', 'W', 'X'],
    roof: ['W', 'X', 'Z'],
    accent: ['P', 'Z', 'w'],
    glow: ['P', 'Z', 'w'],
    ground: ['K', 'V', 'W'],
    highland: ['V', 'W', 'X'],
    cliff: ['k', 'K', 'V'],
    path: ['K', 'V', 'Z'],
    sprinkles: ['Z', 'w', 'P'],
    topper: 'shard',
    tree: 'crystal',
    menace: ['P', 'Z', 'w'],
    shore: ['K', 'p', 's'],
    liquid: 'void',
  },
};

export const THEME_IDS = Object.keys(THEMES) as WorldThemeId[];
