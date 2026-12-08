import { PixelBuffer } from '../pixel';
import type { GearSlot } from '../../content/items';

/**
 * Pixel glyphs for the player menu, on the same 10×10 grid as the item icons
 * so every icon in the menu shares one pixel scale: tab icons, stat icons, a
 * glyph per skill group, and the outline of each empty gear slot.
 */
export const GLYPH_SIZE = 10;

const LEGEND: Readonly<Record<string, string>> = {
  k: 'ink1',
  W: 'plaster5',
  Y: 'gold4', y: 'gold3', Z: 'gold5',
  C: 'neon5', c: 'neon4', n: 'neon3',
  R: 'crimson4', r: 'crimson3', S: 'crimson2',
  m: 'metal5', M: 'metal6', N: 'metal4',
  b: 'water4', B: 'water3', G: 'grass5', g: 'grass4',
  o: 'dirt4', O: 'dirt3', u: 'dirt5',
  h: 'skin4', E: 'ink0', I: 'crimson4', a: 'wheat3', A: 'wheat4',
  v: 'violet5', V: 'violet6', X: 'violet7',
  p: 'wood3',
};

const GLYPHS = {
  // Tabs.
  character: ['...kkkk...', '..kaAAAk..', '.kIIIIIIk.', 'kaaAAAAaak', '.kkhhhhkk.', '..khEhEk..', '..khhhhk..', '...khhk...', '.kRRRRRRk.', 'kRRRrrRRRk'],
  pack: ['...kkkk...', '..kk..kk..', '.kkkkkkkk.', 'kuuuuuuuok', 'kuYYYYuuok', 'kuuYYuuOok', 'kuuuuuoOOk', 'kuuuoOOOOk', '.kOOOOOOk.', '..kkkkkk..'],
  // An open book with a gold ribbon: the guide.
  guide: ['..........', 'kkkk..kkkk', 'kWWWkkWWWk', 'kWkkWWkkWk', 'kWWWWWWWWk', 'kWkkWWkkWk', 'kWWWkYWWWk', 'kkkkkYkkkk', '.....Y....', '..........'],
  skills: ['...kkkk...', '...kYZk...', '...kyyk...', '....kk....', '..kkkkkk..', '..k....k..', '.kkk..kkk.', '.kCk..kck.', '.kkk..kkk.', '..........'],
  // Stats.
  level: ['....kk....', '...kZYk...', 'kkkkZYkkkk', 'kZYYYYYYyk', '.kYYYYYyk.', '..kYYYyk..', '.kYYkkyyk.', '.kYk..kyk.', 'kkk....kkk', '..........'],
  xp: ['....kk....', '...kWCk...', '..kWCCck..', '.kWCCCcnk.', 'kCCCCccnnk', '.kCCccnnk.', '..kccnnk..', '...knnk...', '....kk....', '..........'],
  places: ['kk........', 'kmkkkk....', 'kmRRRRkk..', 'kmRRRRRRk.', 'kmRrRRRrk.', 'kmRRrrkk..', 'kmkkkk....', 'km........', 'kmk.......', 'kkk.......'],
  worlds: ['...kkkk...', '..kbbGGk..', '.kbGGGbbk.', 'kbbGGbbbBk', 'kbbbGbbgBk', 'kbbbbbggBk', 'kbGbbbgbBk', '.kbGGbbBk.', '..kBBBBk..', '...kkkk...'],
  items: ['...kkkk...', '..kk..kk..', '.kkkkkkkk.', 'kuuuuuuuok', 'kuYYYYuuok', 'kuuYYuuOok', 'kuuuuuoOOk', 'kuuuoOOOOk', '.kOOOOOOk.', '..kkkkkk..'],
  mastery: ['.kk....kk.', '.kRk..kRk.', '..kRkkRk..', '...kkkk...', '..kYYYYk..', '.kYZYYYyk.', '.kYYYYyyk.', '.kYYYyyyk.', '..kyyyyk..', '...kkkk...'],
  // Map-only view: show or hide the top bar.
  eye: ['..........', '...kkkk...', '.kkWWWWkk.', 'kWWkCCkWWk', 'kWkCEECkWk', 'kWWkCCkWWk', '.kkWWWWkk.', '...kkkk...', '..........', '..........'],
  // Skill groups.
  fundamentals: ['.kkkkkkkk.', '.kZYYYYYk.', '..kYkkkkk.', '...kYk....', '....kYk...', '...kYk....', '..kYkkkkk.', '.kYYYYYyk.', '.kkkkkkkk.', '..........'],
  'deep-learning': ['kk......kk', 'kCk....kck', '.kkk..kkk.', '...kkkk...', '..kWCCck..', '..kCCcnk..', '...kkkk...', '.kkk..kkk.', 'kck....kck', 'kk......kk'],
  engineering: ['.kk...kk..', 'kMk...kMk.', 'kMMkkkMmk.', '.kMMMMmk..', '..kMMmk...', '...kmk....', '...kpk....', '...kpk....', '...kppk...', '....kk....'],
  research: ['....k.....', '...kvk....', '...kVk....', 'kkkkXkkkk.', 'kvVXWXVvk.', '.kkkXkkk..', '...kVk....', '...kvk....', '....k.....', '..........'],
  agents: ['....kk....', '....kk....', '.kkkkkkkk.', 'kMMMMMMMMk', 'kMCCMMCCMk', 'kMMMMMMMMk', 'kMMkkkkMMk', 'kMMMMMMMNk', '.kkkkkkkk.', '..........'],
  production: ['...kkkk...', '.kkMMMMkk.', '.kMMMMMMk.', 'kkMMkkMNkk', 'kMMk..kMNk', 'kMMk..kNNk', 'kkMMkkNNkk', '.kMMNNNNk.', '.kkNNNNkk.', '...kkkk...'],
  english: ['..........', '.kkkkkkkk.', 'kWWWWWWWWk', 'kWkkWkkkWk', 'kWWWWWWWWk', 'kWkkkkWkWk', 'kWWWWWWWWk', '.kkWkkkkk.', '..kWk.....', '..kk......'],
} as const satisfies Record<string, readonly string[]>;

export type GlyphName = keyof typeof GLYPHS;

/** Outlines of the empty gear slots, drawn dim. */
const SLOT_OUTLINES: Readonly<Record<GearSlot, readonly string[]>> = {
  head: ['..........', '...kkkk...', '..kxxxxk..', '..kxxxxk..', '.kkkkkkkk.', 'kxxxxxxxxk', '.kkkkkkkk.', '..........', '..........', '..........'],
  body: ['..kk..kk..', '.kxxkkxxk.', 'kxxxxxxxxk', 'kxkxxxxkxk', 'kxkxxxxkxk', 'kxkxxxxkxk', 'kkkxxxxkkk', '..kxxxxk..', '..kkkkkk..', '..........'],
  hands: ['..k.k.k...', '.kxkxkxk..', '.kxkxkxkk.', '.kxxxxxkxk', '.kxxxxxxxk', '.kxxxxxxk.', '..kxxxxk..', '..kxxxxk..', '..kkkkkk..', '..........'],
  feet: ['..........', '..kkkk....', '..kxxk....', '..kxxk....', '..kxxk....', '..kxxxk...', '..kxxxxkk.', '.kxxxxxxxk', '.kkkkkkkkk', '..........'],
  tool: ['..kkkk....', '.kxxxxk...', 'kxk..kxk..', 'kx....xk..', 'kx....xk..', 'kxk..kxk..', '.kxxxxkk..', '..kkkkkxk.', '.......kxk', '........kk'],
};

const cache = new Map<string, PixelBuffer>();
const cached = (key: string, make: () => PixelBuffer) => {
  let buf = cache.get(key);
  if (!buf) cache.set(key, (buf = make()));
  return buf;
};

export const hasGlyph = (name: string): name is GlyphName => name in GLYPHS;

/** A menu glyph by name (tabs, stats, skill groups). */
export function glyph(name: GlyphName): PixelBuffer {
  return cached(name, () => PixelBuffer.fromLegend(GLYPHS[name], LEGEND).pad(GLYPH_SIZE, GLYPH_SIZE, 0, 0));
}

/** The dim outline shown in an empty gear slot. */
export function slotOutline(slot: GearSlot): PixelBuffer {
  return cached(`slot:${slot}`, () => PixelBuffer.fromLegend(SLOT_OUTLINES[slot], { k: 'smoke3', x: 'smoke1' }).pad(GLYPH_SIZE, GLYPH_SIZE, 0, 0));
}
