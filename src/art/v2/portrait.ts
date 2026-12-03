import { PixelBuffer } from '../pixel';

/**
 * The explorer's portrait for the player menu: the same character as the map
 * sprite (khaki bush hat with a crimson band, crimson scarf, teal field coat, leather strap),
 * drawn front-on at 36×64 with explorer proportions (about four heads tall,
 * long legs, satchel, tall boots) so gear reads clearly. It uses the hero's letters
 * for the parts gear recolours (coat C D F G, trousers L M, boots x y, hands
 * g, hat band I J, eyes E w), plus a few shades only the portrait needs
 * (K band shadow, N trouser shadow, z boot mid, Q hand shade, O cuff, s t
 * shirt). The pose is asymmetric: one arm hangs, the other rests on the
 * satchel.
 */
export const PORTRAIT_W = 36;
export const PORTRAIT_H = 64;

export const PORTRAIT_LEGEND: Readonly<Record<string, string>> = {
  k: 'ink1',
  a: 'dirt3', b: 'sand1', c: 'sand2', d: 'sand3',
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
  s: 'plaster5', t: 'plaster4',
};

/** The portrait's rows, top to bottom. */
const ROWS = [
  '....................................',
  '...............kkkkkk...............',
  '..............kccbbcck..............',
  '.............kddcbbccbk.............',
  '............kdddcbcccbbk............',
  '............kIIIIIIIIJJk............',
  '..........kkkJJJJJJJJKKkkk..........',
  '.........kddddcccccccccbbbk.........',
  '........kabbbaaaaaaaaaabbbak........',
  '.........kkkkknnnnnnnnkkkkk.........',
  '.............knnHHHHnnk.............',
  '.............kohhhhhhmk.............',
  '............khnoohhoomHk............',
  '............khnwEhhEwmHk............',
  '............kHhhhhHhhHHk............',
  '.............khhhhHhhHk.............',
  '.............khhhHhhhHk.............',
  '.............khhHjjHhHk.............',
  '.............khHhhhhHHk.............',
  '..............khhHHhHk..............',
  '..............kkHHHHkk..............',
  '.............kSSSSSSSSk.............',
  '........kk.kkUSSSSSSSSTkk.kk........',
  '.......kFFkFPpTTTTTSSTDFFkCCk.......',
  '.......kFFDFFPpssssSTsDFFCCCk.......',
  '......kGFFDFFGPpssssSTDFFCCCAk......',
  '......kGFFDFFFGPpsssSTFFFCCCAk......',
  '......kGFkDFFFGsPpssSTFFFCkCAk......',
  '......kGFkDFDDDDssPpSTFFFCkCAk......',
  '......kGFkDFGYGGsssPSTFFFCkCAk......',
  '......kGFkDFFFFGssssPTFFFCkCAk......',
  '......kGFkDFFFFGssssDPpFFCkCAk......',
  '.....kGFFDkDFFFFGssDFFPpCkkCAk......',
  '.....kGFFkkDFFFFFDFFFFFPpkkCAk......',
  '.....kGFFkkDFFFFFDYFFFFFPpkCAk......',
  '.....kGFFkkDFFFFFDFFFFFFCPpCAk......',
  '.....kGFFkkDFFFFFDYFFFFFCkPpAk......',
  '.....kGFFkkBBBBBBYYBBpBBBkOOOkkkkk..',
  '.....kOOOkkPPPPPPYyPPpPPPkAAooooook.',
  '.....kAAAkkDFFFFFDFFFFFFCkggooooomk.',
  '.....kgggkkDDDDDFDFFDDDDCkggmmmYmmk.',
  '.....kggQkkDFFFFFDFFFFFFCkggnnnnnmk.',
  '.....kggQk.kLLLLLLLLLLLLk.kknnnnnmk.',
  '.....kgQk..kLLLLLLLLLLLLk..knnnnnmk.',
  '......kk...kLLLLLNNLLLLLk..knnnnnmk.',
  '...........kLLLLLNNLLLLLk..kmmmmmmk.',
  '...........kMLLLNkkMLLLNk...kkkkkk..',
  '...........kMLLLNkkMLLLNk...........',
  '...........kMLLLNkkMLLLNk...........',
  '...........kMLLLNkkMLLLNk...........',
  '..........kMLLNNk..kMLLLNk..........',
  '..........kMLLLNk..kMNLLNk..........',
  '..........kMLLLNk..kMLLLNk..........',
  '..........kMLLLNk..kMLLLNkk.........',
  '.........kyyyyyyyk.kyyyyyyyk........',
  '.........kyyyyyyyk.kyyyyyyyk........',
  '.........kyzzzzzxk.kyzzzzzxk........',
  '.........kyzzzzzxk.kyzzzzzxk........',
  '.........kyxYxxxxk.kyxYxxxxk........',
  '.........kyzzzzzxk.kyzzzzzxk........',
  '........kyyyzzzzxk.kzzzzzyyyk.......',
  '.......kzzzzzzzzxk.kzzzzzzzzxk......',
  '.......kxxxxxxxxxk.kxxxxxxxxxk......',
  '........kkkkkkkkk...kkkkkkkkk.......',
];

/** The portrait's rows. */
export function portraitRows(): string[] {
  for (const r of ROWS) if (r.length !== PORTRAIT_W) throw new Error(`Portrait row is ${r.length} wide: "${r}"`);
  return [...ROWS];
}

/** The rows and columns that move when the explorer breathes: the chest and arms, not the satchel. */
export const BREATH = { top: 21, bottom: 38, left: 4, right: 25 } as const;

/** Breathing: the chest and arms sink one pixel; hat, face, satchel and legs stay put. */
export function breathePortrait(buf: PixelBuffer): PixelBuffer {
  const out = buf.clone();
  for (let y = BREATH.bottom + 1; y > BREATH.top; y--) for (let x = BREATH.left; x <= BREATH.right; x++) out.set(x, y, buf.get(x, y - 1));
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

/** A padded fur collar and quilted seams for the thermal coat. */
function furCollar(buf: PixelBuffer, dy: number): void {
  for (let x = 10; x <= 25; x++) buf.set(x, 23 + dy, x % 2 ? 'plaster5' : 'plaster4');
  for (const x of [11, 12, 13, 22, 23, 24]) buf.set(x, 24 + dy, x % 2 ? 'plaster4' : 'plaster3');
  for (const y of [28, 32, 36]) for (const x of [11, 12, 22, 23]) buf.set(x, y + dy, 'brick2');
}

/** The diving suit's brass collar ring and air hose. */
function brassCollar(buf: PixelBuffer, dy: number): void {
  for (let x = 13; x <= 22; x++) {
    const edge = x === 13 || x === 22;
    buf.set(x, 21 + dy, edge ? 'ink1' : 'gold4').set(x, 22 + dy, edge ? 'ink1' : 'gold3');
  }
  for (const x of [15, 18, 20]) buf.set(x, 21 + dy, 'gold6');
  // The hose, from the collar over the right shoulder.
  for (const [x, y] of [[23, 22], [24, 23], [25, 24], [25, 25]] as const) buf.set(x, y + dy, 'metal5');
}

/** Studs on the soles and red toe caps on the climbing boots. */
function bootStuds(buf: PixelBuffer): void {
  for (const x of [9, 11, 13, 15, 21, 23, 25, 27]) buf.set(x, 62, 'metal6');
  for (const x of [9, 10, 26, 27]) buf.set(x, 60, 'roofR5');
}

/** Riveted cuffs on the gauntlets. */
function gauntletCuffs(buf: PixelBuffer, dy: number): void {
  buf.set(7, 38 + dy, 'gold6').set(27, 37, 'gold6');
}

/** Goggles across the eyes. */
function goggles(buf: PixelBuffer): void {
  const lens = new Set([15, 16, 19, 20]);
  for (let x = 13; x <= 22; x++) {
    const edge = x === 13 || x === 22;
    buf.set(x, 12, edge ? 'ink1' : 'violet5');
    buf.set(x, 13, edge ? 'ink1' : lens.has(x) ? 'neon5' : 'violet6');
    buf.set(x, 14, edge ? 'ink1' : lens.has(x) ? 'neon3' : 'violet4');
  }
  buf.set(15, 13, 'neon6').set(19, 13, 'neon6');
}

/** The brass lens hanging from the belt, over the left thigh. */
function beltLens(buf: PixelBuffer, dy: number): void {
  paint(
    buf,
    11,
    38 + dy,
    ['..kk....', '.kPk....', '.kkkkk..', 'kyYYYyk.', 'kYbWbbYk', 'kYWbbbYk', 'kYbbbBYk', 'kyYYYyyk', '.kkkkkk.'],
    { k: 'ink1', P: 'wood3', y: 'gold3', Y: 'gold4', b: 'water5', B: 'water3', W: 'water8' },
  );
}

const WORN: Readonly<Record<string, PortraitLook>> = {
  'thermal-coat': { legend: { A: 'brick2', C: 'brick3', D: 'brick4', F: 'brick5', G: 'brick6', O: 'brick4' }, overlays: [furCollar] },
  'tide-suit': {
    legend: { A: 'water1', C: 'water2', D: 'water3', F: 'water4', G: 'water6', O: 'water3', s: 'water5', t: 'water4', N: 'water0', L: 'water1', M: 'water2' },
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
