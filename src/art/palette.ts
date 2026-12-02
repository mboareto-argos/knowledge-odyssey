/**
 * The Odyssey master palette.
 *
 * Every pixel in the game is one of these colours. Sprites are authored as
 * grids of single-character codes (see `code`), so the palette is also the
 * alphabet of the art. Shadows lean violet, lights lean warm: that single rule
 * is what keeps six very different worlds looking like one game.
 *
 * Index 0 is always transparent.
 */
export interface PaletteEntry {
  readonly code: string;
  readonly name: string;
  readonly hex: string;
  readonly ramp: Ramp;
}

/** v1 ramps are coarse groups; v2 ramps are ordered dark → light. */
export type Ramp = string;

const entries: PaletteEntry[] = [
  { code: '.', name: 'transparent', hex: '#00000000', ramp: 'none' },

  // Ink & stone — outlines, rock, ruins. Violet-biased neutrals.
  { code: 'k', name: 'ink', hex: '#1a1626', ramp: 'ink' },
  { code: 'K', name: 'night', hex: '#2b2540', ramp: 'ink' },
  { code: 'p', name: 'dusk', hex: '#453a63', ramp: 'stone' },
  { code: 's', name: 'slate', hex: '#5d5a7a', ramp: 'stone' },
  { code: 'g', name: 'pebble', hex: '#8b8aa3', ramp: 'stone' },
  { code: 'l', name: 'mist', hex: '#c2c3d6', ramp: 'stone' },
  { code: 'w', name: 'bone', hex: '#f4f1e8', ramp: 'stone' },

  // Leaf — meadows, forests.
  { code: '1', name: 'pine', hex: '#1f3b2d', ramp: 'leaf' },
  { code: '2', name: 'fern', hex: '#2e5a3a', ramp: 'leaf' },
  { code: '3', name: 'moss', hex: '#3f7d43', ramp: 'leaf' },
  { code: '4', name: 'meadow', hex: '#61a548', ramp: 'leaf' },
  { code: '5', name: 'sprout', hex: '#96cf5c', ramp: 'leaf' },
  { code: '6', name: 'lime', hex: '#cfe882', ramp: 'leaf' },

  // Water — lakes, rivers, sea, sky.
  { code: 'a', name: 'abyss', hex: '#172a4f', ramp: 'water' },
  { code: 'b', name: 'deep', hex: '#1f4b7a', ramp: 'water' },
  { code: 'c', name: 'lake', hex: '#2f74a8', ramp: 'water' },
  { code: 'd', name: 'shallow', hex: '#4ea3cf', ramp: 'water' },
  { code: 'e', name: 'spray', hex: '#8fd3e6', ramp: 'water' },
  { code: 'f', name: 'foam', hex: '#d6f4f5', ramp: 'water' },

  // Earth — wood, dirt paths, sand, leather.
  { code: 'm', name: 'root', hex: '#3a2430', ramp: 'earth' },
  { code: 'n', name: 'bark', hex: '#5c3a35', ramp: 'earth' },
  { code: 'o', name: 'oak', hex: '#8a5a40', ramp: 'earth' },
  { code: 'q', name: 'clay', hex: '#b98256', ramp: 'earth' },
  { code: 'r', name: 'straw', hex: '#dcb47c', ramp: 'earth' },
  { code: 't', name: 'sand', hex: '#f2dcae', ramp: 'earth' },

  // Ember — roofs, banners, fire, gold.
  { code: 'R', name: 'wine', hex: '#7a2b3a', ramp: 'ember' },
  { code: 'S', name: 'crimson', hex: '#b8434a', ramp: 'ember' },
  { code: 'T', name: 'coral', hex: '#e8714f', ramp: 'ember' },
  { code: 'U', name: 'amber', hex: '#f5a85a', ramp: 'ember' },
  { code: 'Y', name: 'gold', hex: '#ffd774', ramp: 'ember' },

  // Arcane — magic, portals, the cosmic world.
  { code: 'V', name: 'void', hex: '#3f2a6b', ramp: 'arcane' },
  { code: 'W', name: 'violet', hex: '#6b45a8', ramp: 'arcane' },
  { code: 'X', name: 'lilac', hex: '#a072e0', ramp: 'arcane' },
  { code: 'Z', name: 'glow', hex: '#d2a8ff', ramp: 'arcane' },
  { code: 'P', name: 'rose', hex: '#e86ca8', ramp: 'arcane' },

  // Tech — neural light, terminals, the explorer's coat.
  { code: 'C', name: 'teal', hex: '#1e7f86', ramp: 'tech' },
  { code: 'D', name: 'cyan', hex: '#2bb3b1', ramp: 'tech' },
  { code: 'E', name: 'neon', hex: '#7ff0d8', ramp: 'tech' },

  // Skin.
  { code: 'H', name: 'tan', hex: '#c9835e', ramp: 'skin' },
  { code: 'h', name: 'peach', hex: '#f0b98c', ramp: 'skin' },
];

/**
 * Palette v2 — ordered, hue-shifted ramps (dark → light). Shadows drift
 * towards blue/violet, lights towards yellow, so shading reads as colour and
 * not just brightness. Colours are named `<ramp><step>`, e.g. `grass3`.
 */
export const RAMPS: Readonly<Record<string, readonly string[]>> = {
  ink: ['#0b0912', '#151120', '#211b30'],
  grass: ['#14302e', '#1c4838', '#27613d', '#3a7c40', '#579843', '#80b44a', '#b0d264', '#ddee98'],
  leaf: ['#0f2029', '#153834', '#1d513b', '#2b6c40', '#448843', '#68a448', '#97c25a', '#cbe07c'],
  pine: ['#0c1a23', '#122c2e', '#1a4034', '#23553a', '#2f6c40', '#468546'],
  dirt: ['#2c1922', '#47292b', '#673d34', '#8a5741', '#aa7550', '#c69563', '#dfba83', '#f1ddad'],
  stone: ['#1a1826', '#2a2838', '#3d3a4d', '#545165', '#6d6a7c', '#878496', '#a3a0ae', '#c4c0c6'],
  water: ['#0a1632', '#102656', '#163c7e', '#1d55a2', '#2870bc', '#3e90d0', '#68b4e2', '#a2daef', '#e2f6fa'],
  wood: ['#22131b', '#3b2023', '#583128', '#784832', '#98643f', '#b98551', '#d6a86c'],
  roofR: ['#2a0f23', '#47152b', '#6d1e33', '#942b39', '#ba4243', '#da694f', '#f0986a'],
  roofB: ['#131536', '#1d2456', '#27387e', '#3250a0', '#4470c0', '#6192da', '#91baec'],
  gold: ['#482b17', '#78481d', '#ad7023', '#da9e33', '#f4c653', '#ffe594', '#fff7d6'],
  wheat: ['#48331a', '#73542a', '#9e7a37', '#c6a049', '#e4c569', '#f6e29e'],
  cloth: ['#0d2830', '#124148', '#185f62', '#20807c', '#36a394', '#6ac8b0'],
  crimson: ['#2c0b1b', '#4c1125', '#741b2d', '#9f2935', '#c7453f', '#e86f57'],
  skin: ['#582d2b', '#88493b', '#b66d4f', '#da956f', '#f0bb93', '#fadbbb'],
  plaster: ['#3a3040', '#5e5262', '#857a86', '#aba2a8', '#cfc8c4', '#eeeae2'],
  violet: ['#160e2c', '#241748', '#372268', '#4e318c', '#6a47aa', '#8e69c6', '#b795de', '#dfc7f5'],
  metal: ['#0e0e16', '#191925', '#262739', '#37384e', '#4c4e65', '#66697f', '#898c9f', '#b3b6c5'],
  brick: ['#1e0f13', '#33191d', '#4d2525', '#6a332f', '#894639', '#a75f49', '#c37f5d'],
  molten: ['#290a10', '#591214', '#8d2116', '#c33b19', '#eb6921', '#ff9d35', '#ffd163', '#fff3bb'],
  neon: ['#07242d', '#0c434f', '#106f79', '#19a2a2', '#3fd1c3', '#93f1df', '#dffff7'],
  smoke: ['#1c1a25', '#2b2937', '#3e3b4b', '#545161', '#6d6a79', '#8b8895', '#adaab5'],
  rose: ['#391027', '#691b43', '#9f2d5d', '#cf4b79', '#ef799f', '#ffafc7'],
  sand: ['#5a3f2c', '#8a6a48', '#b89668', '#d9bc8a', '#eed9ae', '#faf0d4'],
  lagoon: ['#0b2a3c', '#0e4458', '#106273', '#13848a', '#1fa79c', '#45c7ac', '#86e2c0', '#c9f6dc'],
};

for (const [ramp, hexes] of Object.entries(RAMPS)) {
  hexes.forEach((hex, i) => entries.push({ code: '', name: `${ramp}${i}`, hex, ramp }));
}

export const PALETTE: readonly PaletteEntry[] = entries;
if (PALETTE.length > 255) throw new Error('Palette exceeds 255 colours');

const indexByCode = new Map<string, number>();
const indexByName = new Map<string, number>();
PALETTE.forEach((e, i) => {
  if (e.code) indexByCode.set(e.code, i);
  indexByName.set(e.name, i);
});

/** Position of each colour inside its v2 ramp (or -1 for v1 colours). */
const rampPos = new Int16Array(PALETTE.length).fill(-1);
const rampMembers = new Map<string, number[]>();
PALETTE.forEach((e, i) => {
  if (e.code || !(e.ramp in RAMPS)) return; // v1 colours share some ramp names
  const list = rampMembers.get(e.ramp) ?? [];
  rampPos[i] = list.length;
  list.push(i);
  rampMembers.set(e.ramp, list);
});

/** Move a colour `delta` steps along its ramp (clamped). v1 colours are left alone. */
export function shiftIndex(i: number, delta: number): number {
  const pos = rampPos[i]!;
  if (pos < 0 || delta === 0) return i;
  const list = rampMembers.get(PALETTE[i]!.ramp)!;
  return list[Math.max(0, Math.min(list.length - 1, pos + delta))]!;
}

/** Index of step `step` in a v2 ramp (negative counts from the light end). */
export function rampIdx(ramp: string, step: number): number {
  const list = rampMembers.get(ramp);
  if (!list) throw new Error(`Unknown ramp "${ramp}"`);
  const s = step < 0 ? list.length + step : step;
  return list[Math.max(0, Math.min(list.length - 1, s))]!;
}

export function rampLength(ramp: string): number {
  return rampMembers.get(ramp)?.length ?? 0;
}

export function rampNameOf(i: number): string {
  return PALETTE[i]!.ramp;
}

/** Emissive ramps keep their brightness at night and cast glow. */
const EMISSIVE = new Set(['molten', 'neon']);
export function isEmissive(i: number): boolean {
  const e = PALETTE[i]!;
  if (EMISSIVE.has(e.ramp)) return rampPos[i]! >= 3;
  if (e.ramp === 'gold') return rampPos[i]! >= 4;
  return false;
}

/** Palette index for a single-character code. Throws on unknown codes. */
export function idx(code: string): number {
  const i = code.length === 1 ? indexByCode.get(code) : indexByName.get(code);
  if (i === undefined) throw new Error(`Unknown palette code "${code}"`);
  return i;
}

export function hasCode(code: string): boolean {
  return indexByCode.has(code);
}

export function idxByName(name: string): number {
  const i = indexByName.get(name);
  if (i === undefined) throw new Error(`Unknown palette colour "${name}"`);
  return i;
}

/** RGBA bytes per palette index, ready for ImageData. */
export const RGBA: readonly (readonly [number, number, number, number])[] = PALETTE.map((e) => {
  const h = e.hex.slice(1);
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) : 255;
  return [r, g, b, a] as const;
});

export const TRANSPARENT = 0;

/** Step of a colour inside its v2 ramp, or -1. */
export function rampStepOf(i: number): number {
  return rampPos[i]!;
}
