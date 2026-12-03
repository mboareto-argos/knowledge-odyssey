import { PixelBuffer } from '../pixel';
import type { CharacterSheet } from '../sprites/character';
import { buildHero, type HeroLook, type HeroPoseKind } from './hero';

/**
 * Item art: a 10×10 icon per item, and for gear how it looks on the explorer —
 * palette swaps of the hero's own letters (coat C D F G, trousers L M, boots
 * x y, hands g, hat band I J, eyes E w) plus small overlays. Keyed by the
 * content's `look`, so content stays free of art.
 */

/** Gear on the explorer. */
const WORN: Readonly<Record<string, HeroLook>> = {
  'thermal-coat': { legend: { C: 'brick3', D: 'brick4', F: 'brick5', G: 'brick6' } },
  'tide-suit': { legend: { C: 'water2', D: 'water3', F: 'water4', G: 'water6', L: 'water1', M: 'water2' } },
  'gradient-gauntlets': { legend: { g: 'gold3' } },
  'climbing-boots': { legend: { x: 'roofR2', y: 'roofR4' } },
  'star-visor': { legend: { I: 'violet4', J: 'violet5' }, overlays: [visor] },
  'vector-lens': { overlays: [lens] },
};

/** A brass lens with a short handle, at the hip (on the pack when seen from the side). */
function lens(buf: PixelBuffer, pose: HeroPoseKind): void {
  const [x, y] = pose === 'right' ? [2, 16] : [1, 19];
  const rows = ['.kkk.', 'kyBBk', 'kyBWk', 'kyyBk', '.kkkh'];
  const ink: Record<string, string> = { k: 'ink1', y: 'gold4', B: 'water6', W: 'water8', h: 'wood3' };
  rows.forEach((r, dy) => [...r].forEach((c, dx) => c !== '.' && buf.set(x + dx, y + dy, ink[c]!)));
}

/** Goggles across the eyes; from behind, the strap round the head. */
function visor(buf: PixelBuffer, pose: HeroPoseKind): void {
  if (pose === 'up') {
    for (let x = 4; x <= 13; x++) buf.set(x, 11, 'violet4');
    return;
  }
  const [from, to, top, eyes] = pose === 'down' ? [4, 13, 11, [5, 6, 11, 12]] : [9, 15, 10, [12, 13]];
  for (let x = from; x <= to; x++) {
    const eye = eyes.includes(x);
    buf.set(x, top, eye ? 'neon6' : 'violet6').set(x, top + 1, eye ? 'neon4' : 'violet4');
  }
}

/** Whether there is art for this look worn on the explorer. */
export const hasWornLook = (look: string): boolean => look in WORN;

/** The explorer's look for a set of worn gear looks (unknown keys are skipped). */
export function heroLook(looks: readonly string[]): HeroLook {
  const parts = looks.map((l) => WORN[l]).filter((l): l is HeroLook => !!l);
  return {
    legend: Object.assign({}, ...parts.map((p) => p.legend ?? {})),
    overlays: parts.flatMap((p) => p.overlays ?? []),
  };
}

const sheets = new Map<string, CharacterSheet>();
/** The explorer's frames wearing these looks, built once per combination. */
export function heroWearing(looks: readonly string[]): CharacterSheet {
  const key = [...looks].sort().join('+');
  let sheet = sheets.get(key);
  if (!sheet) {
    sheet = buildHero(heroLook(looks));
    sheets.set(key, sheet);
  }
  return sheet;
}

// ───────────────────────────── Icons ─────────────────────────────

const ICON_LEGEND: Readonly<Record<string, string>> = {
  k: 'ink1',
  W: 'plaster5',
  Y: 'gold4', y: 'gold3',
  t: 'stone6', S: 'stone5', s: 'stone4',
  C: 'neon5', c: 'neon4', n: 'neon3',
  q: 'crimson5', r: 'crimson4', R: 'crimson3',
  M: 'metal6', m: 'metal4',
  b: 'water5', B: 'water7',
  H: 'brick5', h: 'brick4',
  v: 'violet5', V: 'violet6',
};

const ICONS: Readonly<Record<string, readonly string[]>> = {
  'axiom-sigil': ['...kkkk...', '..ktttSk..', '.ktYYYYsk.', 'ktSsYsssSk', 'ktSssYssSk', 'ktSsYsssSk', '.kSYYYYsk.', '..kSsssk..', '...kkkk...', '..........'],
  'attention-core': ['....kk....', '...kCCk...', '..kCWcck..', '.kCcCnCck.', 'kCcnCCncck', 'kccnCCnnck', '.kccnnnck.', '..kcnnck..', '...knnk...', '....kk....'],
  'index-seal': ['...kkkk...', '..kqrrrk..', '.kqrRRrrk.', 'kqrRrrRrRk', 'kqrrRRrrRk', 'kqrRrrRrRk', '.krrRRrRk.', '..kRRRRk..', '..kYk.kYk.', '..kk...kk.'],
  'autonomy-key': ['..kkk.....', '.kYYYk....', 'kYk.kYk...', 'kYk.kyk...', '.kYyyk....', '..kYk.....', '..kYkk....', '..kYYyk...', '..kYkk....', '..kYyk....'],
  'colossus-cog': ['...k..k...', '..kMkkMk..', '.kMMMMMMk.', 'kMMmkkmMMk', '.kMk..kMk.', '.kMk..kmk.', 'kMMmkkmmmk', '.kmmmmmmk.', '..kmkkmk..', '...k..k...'],
  'horizon-crown': ['..........', '.k..kk..k.', 'kYkkYYkkYk', 'kYYYYYYYYk', 'kYbYYrYYbk', 'kYYYYYYYYk', 'kyyyyyyyyk', '.kkkkkkkk.', '..........', '..........'],
  'vector-lens': ['..kkkk....', '.kYYYYk...', 'kYbBBbYk..', 'kYBWbbYk..', 'kYbbbbyk..', 'kYbbbbyk..', '.kyyyykk..', '..kkkkkhk.', '.......khk', '........kk'],
  'gradient-gauntlets': ['..kk.kk...', '.kMkkMkk..', '.kMkMMkMk.', '.kMMMMMMk.', 'kMkMMMMMk.', 'kMMMMMMmk.', '.kMMMMmmk.', '..kYYYYk..', '..kyyyyk..', '..kkkkkk..'],
  'climbing-boots': ['..kkkk....', '..kRrk....', '..kRrk....', '..kRrk....', '..kRrrk...', '..kRrrrkk.', '.kRRrrrrrk', '.kqqqqqqqk', '.kmkmkmkmk', '..k.k.k.k.'],
  'tide-suit': ['...kkkk...', '..kYYYYk..', '.kYkkkkYk.', 'kYkBWbbkYk', 'kYkbbbbkYk', 'kYkbbbBkYk', '.kYkkkkYk.', '.kyYYYYyk.', 'kbbbbbbbbk', 'kkkkkkkkkk'],
  'thermal-coat': ['..kk..kk..', '.kHHkkHHk.', 'kHHHhhHHHk', 'kHHhYYhHHk', 'kHHhhhhHHk', 'kHkhYYhkHk', 'kHkhhhhkHk', 'kkkhhhhkkk', '..khkkhk..', '..kk..kk..'],
  'star-visor': ['..........', '..kkkkkk..', '.kvvvvvvk.', 'kvkkkkkkvk', 'kvkcCCckvk', 'kvkCWcckvk', 'kvkkkkkkvk', '.kVVVVVVk.', '..kkkkkk..', '..........'],
};

export const ICON_SIZE = 10;

export const hasIcon = (look: string): boolean => look in ICONS;

const iconCache = new Map<string, PixelBuffer>();
/** An item's icon; `held: false` gives its silhouette (found later). */
export function itemIcon(look: string, held = true): PixelBuffer {
  const key = `${look}|${held}`;
  let icon = iconCache.get(key);
  if (!icon) {
    const rows = ICONS[look];
    if (!rows) throw new Error(`No icon for ${look}`);
    const art = PixelBuffer.fromLegend(rows, ICON_LEGEND);
    icon = held ? art : art.silhouette('smoke3', 'ink1', 'ink1');
    iconCache.set(key, icon);
  }
  return icon;
}
