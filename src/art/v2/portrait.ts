import { PixelBuffer } from '../pixel';

/**
 * The explorer's portrait for the player menu: the same character as the map
 * sprite (wide straw hat, crimson scarf, teal field coat, leather strap),
 * drawn front-on at 32×48 so gear reads clearly. It uses the hero's letters
 * for the parts gear recolours (coat C D F G, trousers L M, boots x y, hands
 * g, hat band I J, eyes E w), plus a few shades only the portrait needs
 * (K band shadow, N trouser shadow, z boot mid, Q hand shade, O cuff).
 *
 * Authored as left halves mirrored into whole rows, then asymmetric details
 * (the strap across the chest) are drawn on top.
 */
export const PORTRAIT_W = 32;
export const PORTRAIT_H = 48;

export const PORTRAIT_LEGEND: Readonly<Record<string, string>> = {
  k: 'ink1',
  e: 'wheat1', a: 'wheat2', b: 'wheat3', c: 'wheat4', d: 'wheat5',
  I: 'crimson3', J: 'crimson4', K: 'crimson2',
  m: 'dirt1', n: 'dirt2', o: 'dirt3',
  h: 'skin4', H: 'skin3', j: 'skin5', q: 'rose4', r: 'skin2',
  E: 'ink0', w: 'plaster5',
  S: 'crimson3', T: 'crimson4', U: 'crimson2', R: 'crimson5',
  A: 'cloth1', C: 'cloth2', D: 'cloth3', F: 'cloth4', G: 'cloth5', O: 'cloth3',
  p: 'wood3', P: 'wood2', V: 'wood4',
  B: 'wood2', Y: 'gold4',
  N: 'roofB1', L: 'roofB2', M: 'roofB3',
  x: 'wood1', z: 'wood2', y: 'wood3',
  g: 'skin4', Q: 'skin3',
};

/** Left halves (16 columns); each row is mirrored to 32. */
const HALF = [
  '..........kkkkkk',
  '.........kbbccdd',
  '........kbbbccdd',
  '........kabbbccd',
  '........kaabbbcc',
  '.......kKKIIIIJJ',
  '.......kKIIIIJJJ',
  '...kkkkkbbbbcccc',
  '.kkbbbbbccccccdd',
  'kbbbcccccccddddd',
  'kaabbbbbbbcccccc',
  '.kkaaaaaabbbbbbb',
  '...kkkkeeaaaaaaa',
  '......kmmnnnnnnn',
  '......kmnnoonnon',
  '......kmnhhhhhhh',
  '......kmhjjhhhhh',
  '......knhhwEhhhh',
  '......knhhEEhhhh',
  '......kkhqqhhhhh',
  '.......khhhhhhhh',
  '.......kHhhhhhhq',
  '........kHHhhhhh',
  '.........kkHHHHH',
  '..........krHHHH',
  '.......kkUUSSSSS',
  '......kUSSSSSSTT',
  '.....kCkUSSSSTTT',
  '....kCDDkUSSTTTk',
  '...kCDDFFkkSTTkF',
  '..kCDDFFGFFkkkFF',
  '..kCDFFGGFFFFFFF',
  '.kCDDFFGFFFFFFFF',
  '.kCDkDFFFFFFFFFF',
  '.kCDkDFFFFFFFFFF',
  '.kOOkDDFFFFFFFFF',
  '.kgQkDDFFFFFFFFF',
  '.kggkBBBBBBBBBBY',
  '..kkkCDDFFFFFFFF',
  '....kCDDFFFFFFFk',
  '.....kNLLLLLMk..',
  '.....kNLLLLLMk..',
  '.....kNLLLLMMk..',
  '.....kxzzyyyyk..',
  '.....kxzyyyyyk..',
  '....kxzyyyyyyk..',
  '....kxxxxxxxxk..',
  '....kkkkkkkkkk..',
];

const mirror = (half: string) => half + [...half].reverse().join('');

/** The portrait's rows: mirrored halves, the coat shaded from the left, and the strap. */
export function portraitRows(): string[] {
  const rows = HALF.map((h) => {
    if (h.length !== 16) throw new Error(`Portrait half row is ${h.length} wide: "${h}"`);
    return [...mirror(h)];
  });
  // Light from the upper left: the right side of the coat a step darker.
  for (let y = 27; y <= 39; y++)
    for (let x = 16; x < 32; x++) {
      const c = rows[y]![x]!;
      rows[y]![x] = c === 'G' ? 'F' : c === 'F' ? 'D' : c === 'D' ? 'C' : c === 'C' ? 'A' : c;
    }
  // The pack strap, from the left shoulder down to the right hip.
  for (let i = 0; i <= 9; i++) {
    const y = 28 + i;
    const x = 9 + Math.round(i * 1.55);
    rows[y]![x] = 'k';
    rows[y]![x + 1] = 'P';
    rows[y]![x + 2] = 'p';
    rows[y]![x + 3] = 'k';
  }
  rows[33]![15] = 'Y'; // strap buckle
  return rows.map((r) => r.join(''));
}

/** Breathing: the torso (not the hat, head or legs) sinks one pixel. */
export function breathePortrait(buf: PixelBuffer): PixelBuffer {
  const out = buf.clone();
  for (let y = 39; y >= 25; y--) for (let x = 0; x < buf.width; x++) out.set(x, y, buf.get(x, y - 1));
  return out;
}

// ─────────────────────────── Gear on the portrait ───────────────────────────

/** Draws on the portrait; `dy` is the torso's breathing offset (0 or 1). */
type PortraitOverlay = (buf: PixelBuffer, dy: number) => void;

interface PortraitLook {
  readonly legend?: Readonly<Record<string, string>>;
  readonly overlays?: readonly PortraitOverlay[];
}

const paint = (buf: PixelBuffer, x: number, y: number, rows: readonly string[], ink: Readonly<Record<string, string>>) =>
  rows.forEach((r, dy) => [...r].forEach((c, dx) => c !== '.' && buf.set(x + dx, y + dy, ink[c]!)));

/** Mirror a column across the portrait's centre. */
const mx = (x: number) => PORTRAIT_W - 1 - x;

/** A padded fur collar for the thermal coat. */
function furCollar(buf: PixelBuffer, dy: number): void {
  for (let x = 8; x <= 23; x++) {
    const edge = x === 8 || x === 23;
    buf.set(x, 25 + dy, edge ? 'ink1' : x % 2 ? 'plaster5' : 'plaster4');
    if (!edge) buf.set(x, 26 + dy, x % 3 === 0 ? 'plaster3' : 'plaster4');
  }
  // Quilted seams down the coat.
  for (let y = 30; y <= 38; y += 4) for (const x of [4, 5, 26, 27]) if (buf.isSolid(x, y + dy)) buf.set(x, y + dy, 'brick2');
}

/** The diving suit's brass collar ring and air hose. */
function brassCollar(buf: PixelBuffer, dy: number): void {
  for (let x = 9; x <= 22; x++) buf.set(x, 25 + dy, x === 9 || x === 22 ? 'ink1' : 'gold4').set(x, 26 + dy, x === 9 || x === 22 ? 'ink1' : 'gold3');
  for (const x of [11, 15, 16, 20]) buf.set(x, 25 + dy, 'gold6');
  // The hose, from the collar over the left shoulder.
  for (const [x, y] of [[8, 27], [7, 28], [6, 29], [6, 30]] as const) buf.set(x, y + dy, 'metal5');
}

/** Studs and a red toe cap on the climbing boots. */
function bootStuds(buf: PixelBuffer): void {
  for (const x of [5, 7, 9, 11]) for (const xx of [x, mx(x)]) buf.set(xx, 47, 'metal6');
  for (const x of [6, 10]) for (const xx of [x, mx(x)]) buf.set(xx, 44, 'roofR5');
}

/** Riveted cuffs on the gauntlets. */
function gauntletCuffs(buf: PixelBuffer, dy: number): void {
  for (const x of [2, mx(2)]) buf.set(x, 35 + dy, 'gold6');
}

/** Goggles across the eyes. */
function goggles(buf: PixelBuffer): void {
  const eyes = new Set([9, 10, 11, 12, mx(9), mx(10), mx(11), mx(12)]);
  for (let x = 7; x <= 24; x++) {
    const edge = x === 7 || x === 24;
    const eye = eyes.has(x);
    buf.set(x, 16, edge ? 'ink1' : eye ? 'violet6' : 'violet5');
    buf.set(x, 17, edge ? 'ink1' : eye ? 'neon6' : 'violet6');
    buf.set(x, 18, edge ? 'ink1' : eye ? 'neon4' : 'violet4');
  }
  buf.set(10, 17, 'neon6').set(9, 17, 'plaster5').set(mx(12), 17, 'plaster5');
}

/** The brass lens hanging from the belt. */
function beltLens(buf: PixelBuffer, dy: number): void {
  paint(
    buf,
    22,
    37 + dy,
    ['..kk....', '.kPk....', '.kkkkk..', 'kyYYYyk.', 'kYbWbbYk', 'kYWbbbYk', 'kYbbbBYk', 'kyYYYyyk', '.kkkkkk.'],
    { k: 'ink1', P: 'wood3', y: 'gold3', Y: 'gold4', b: 'water5', B: 'water3', W: 'water8' },
  );
}

const WORN: Readonly<Record<string, PortraitLook>> = {
  'thermal-coat': { legend: { A: 'brick2', C: 'brick3', D: 'brick4', F: 'brick5', G: 'brick6', O: 'brick4' }, overlays: [furCollar] },
  'tide-suit': {
    legend: { A: 'water1', C: 'water2', D: 'water3', F: 'water4', G: 'water6', O: 'water3', N: 'water0', L: 'water1', M: 'water2' },
    overlays: [brassCollar],
  },
  'gradient-gauntlets': { legend: { g: 'gold3', Q: 'gold2', O: 'metal5' }, overlays: [gauntletCuffs] },
  'climbing-boots': { legend: { x: 'roofR1', z: 'roofR2', y: 'roofR4' }, overlays: [(b) => bootStuds(b)] },
  'star-visor': { legend: { I: 'violet4', J: 'violet5', K: 'violet3' }, overlays: [(b) => goggles(b)] },
  'vector-lens': { overlays: [beltLens] },
};

/** Whether there is art for this look on the portrait. */
export const hasPortraitLook = (look: string): boolean => look in WORN;

/** The portrait's two frames (still, breathing in) wearing these gear looks. */
export function buildPortrait(looks: readonly string[] = []): readonly [PixelBuffer, PixelBuffer] {
  // In WORN's order, so the gauntlets' cuffs are drawn over an outfit's.
  const parts = Object.keys(WORN).filter((k) => looks.includes(k)).map((k) => WORN[k]!);
  const legend = Object.assign({}, PORTRAIT_LEGEND, ...parts.map((p) => p.legend ?? {}));
  const base = PixelBuffer.fromLegend(portraitRows(), legend);
  const frame = (dy: number) => {
    const buf = dy ? breathePortrait(base) : base.clone();
    parts.forEach((p) => p.overlays?.forEach((o) => o(buf, dy)));
    return buf;
  };
  return [frame(0), frame(1)];
}

const cache = new Map<string, readonly [PixelBuffer, PixelBuffer]>();
/** The portrait wearing these looks, built once per combination. */
export function portraitWearing(looks: readonly string[]): readonly [PixelBuffer, PixelBuffer] {
  const key = [...looks].sort().join('+');
  let frames = cache.get(key);
  if (!frames) {
    frames = buildPortrait(looks);
    cache.set(key, frames);
  }
  return frames;
}
