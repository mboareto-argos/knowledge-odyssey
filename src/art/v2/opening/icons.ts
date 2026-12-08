import { PixelBuffer } from '../../pixel';
import { line, R } from '../kit';

/**
 * The guide's page icons (ADR 0030), 16 × 16, one per page of How the journey
 * works, painted in the game's palette and outlined in ink.
 */
export const GUIDE_ICON = 16;

export type GuideIconId = 'journey' | 'place' | 'skills' | 'bosses' | 'items' | 'tutor' | 'english' | 'save' | 'day';

/** The journey: a folded map, a dotted path and a mark where it ends. */
function journey(b: PixelBuffer): void {
  [['sand', 4, 1], ['sand', 3, 6], ['sand', 4, 11]].forEach(([ramp, step, x], i) => {
    const y = i === 1 ? 4 : 3;
    b.rect(x as number, y, 5, 10, R(ramp as string, step as number));
    b.vline(x as number, y, 10, R(ramp as string, (step as number) + 1));
  });
  b.ellipse(2, 5, 4, 3, R('grass', 4)).set(3, 5, R('grass', 6));
  b.ellipse(7, 10, 3, 2, R('water', 5));
  for (const [x, y] of [[3, 11], [5, 10], [7, 9], [9, 8], [10, 7], [12, 7]] as const) b.set(x, y, R('crimson', 4));
  b.set(12, 4, R('crimson', 5)).set(14, 4, R('crimson', 5)).set(13, 5, R('crimson', 5)).set(12, 6, R('crimson', 5)).set(14, 6, R('crimson', 5));
}

/** A place: an arched door in a stone wall, with a lamp lit beside it. */
function place(b: PixelBuffer): void {
  b.rect(2, 5, 12, 10, R('stone', 4)).hline(2, 5, 12, R('stone', 6));
  for (const [x, y] of [[3, 8], [10, 7], [4, 12], [11, 11]] as const) b.hline(x, y, 2, R('stone', 3));
  b.ellipse(5, 3, 6, 6, R('stone', 5)).ellipse(6, 4, 4, 4, R('wood', 3));
  b.rect(5, 6, 6, 9, R('stone', 5)).rect(6, 6, 4, 9, R('wood', 3)).vline(8, 5, 10, R('wood', 2)).vline(6, 6, 9, R('wood', 4));
  b.set(9, 10, R('gold', 5));
  b.vline(13, 3, 2, R('metal', 4)).rect(12, 1, 3, 2, R('gold', 5)).set(13, 1, R('gold', 6));
}

/** Skills: three nodes of the skill tree, joined, the top one mastered. */
function skills(b: PixelBuffer): void {
  line(b, 8, 4, 4, 11, R('neon', 2));
  line(b, 8, 4, 12, 11, R('neon', 2));
  line(b, 4, 11, 12, 11, R('neon', 1));
  b.ellipse(5, 1, 6, 6, R('gold', 4)).ellipse(6, 2, 3, 3, R('gold', 6));
  b.ellipse(1, 8, 6, 6, R('neon', 3)).ellipse(2, 9, 3, 3, R('neon', 5));
  b.ellipse(9, 8, 6, 6, R('neon', 3)).ellipse(10, 9, 3, 3, R('neon', 5));
}

/** Bosses: a horned helm with burning eyes. */
function bosses(b: PixelBuffer): void {
  for (const [x0, dir] of [[3, -1], [12, 1]] as const) {
    line(b, x0, 7, x0 + dir, 4, R('wheat', 4));
    line(b, x0 + dir, 4, x0 + dir * 2, 1, R('wheat', 5));
    b.set(x0, 6, R('wheat', 3));
  }
  b.ellipse(3, 4, 10, 11, R('metal', 4));
  b.ellipse(4, 4, 6, 6, R('metal', 6));
  b.rect(4, 9, 8, 2, R('ink', 0)).set(5, 9, R('crimson', 5)).set(6, 9, R('molten', 6)).set(9, 9, R('molten', 6)).set(10, 9, R('crimson', 5));
  b.vline(8, 11, 4, R('metal', 2)).hline(4, 14, 8, R('metal', 3));
}

/** Items: a chest bound in iron, its lock gold. */
function items(b: PixelBuffer): void {
  b.ellipse(2, 3, 12, 8, R('wood', 4)).rect(2, 7, 12, 7, R('wood', 3));
  b.hline(2, 7, 12, R('wood', 1)).hline(3, 4, 10, R('wood', 5));
  b.vline(4, 4, 10, R('metal', 4)).vline(11, 4, 10, R('metal', 4));
  b.rect(7, 6, 2, 4, R('gold', 4)).set(7, 6, R('gold', 6)).set(8, 8, R('ink', 1));
  b.hline(2, 13, 12, R('wood', 2));
}

/** The AI tutor: a speech bubble with a spark in it. */
function tutor(b: PixelBuffer): void {
  b.rect(2, 2, 12, 9, R('plaster', 5)).hline(3, 1, 10, R('plaster', 5)).hline(3, 11, 10, R('plaster', 4));
  b.vline(1, 3, 7, R('plaster', 5)).vline(14, 3, 7, R('plaster', 4));
  b.rect(4, 11, 3, 2, R('plaster', 4)).set(4, 13, R('plaster', 4));
  b.vline(8, 3, 7, R('neon', 3)).hline(5, 6, 7, R('neon', 3)).set(8, 6, R('neon', 6));
  b.set(7, 5, R('neon', 5)).set(9, 5, R('neon', 5)).set(7, 7, R('neon', 5)).set(9, 7, R('neon', 5));
}

/** English: a blue speech bubble with "Aa". */
function english(b: PixelBuffer): void {
  b.rect(2, 2, 12, 9, R('water', 4)).hline(3, 1, 10, R('water', 5)).hline(3, 11, 10, R('water', 3));
  b.vline(1, 3, 7, R('water', 5)).vline(14, 3, 7, R('water', 3));
  b.rect(10, 11, 3, 2, R('water', 3)).set(12, 13, R('water', 3));
  // A
  b.vline(3, 5, 5, R('plaster', 5)).vline(6, 5, 5, R('plaster', 5)).hline(4, 4, 2, R('plaster', 5)).hline(4, 7, 2, R('plaster', 5));
  // a
  b.hline(9, 6, 3, R('plaster', 5)).vline(12, 7, 3, R('plaster', 5)).hline(9, 8, 3, R('plaster', 5)).set(8, 9, R('plaster', 5)).hline(9, 10, 3, R('plaster', 5)).set(8, 8, 0);
  b.set(9, 9, R('water', 4));
}

/** Your save: a disk, its label and its shutter. */
function save(b: PixelBuffer): void {
  b.rect(2, 2, 12, 12, R('roofB', 3)).hline(2, 2, 12, R('roofB', 4)).vline(2, 2, 12, R('roofB', 4)).set(13, 2, 0);
  b.rect(4, 2, 7, 4, R('metal', 6)).rect(8, 3, 2, 2, R('metal', 3));
  b.rect(4, 8, 8, 6, R('plaster', 5)).hline(5, 10, 6, R('plaster', 3)).hline(5, 12, 6, R('plaster', 3));
}

/** A study day: the sun coming up over a ridge. */
function day(b: PixelBuffer): void {
  for (const [x, y] of [[8, 1], [3, 3], [13, 3], [1, 7], [14, 7]] as const) b.set(x, y, R('gold', 5));
  b.set(8, 2, R('gold', 4)).set(4, 4, R('gold', 4)).set(12, 4, R('gold', 4));
  b.ellipse(3, 4, 10, 10, R('gold', 4)).ellipse(4, 5, 6, 6, R('gold', 5)).set(6, 6, R('gold', 6));
  b.rect(1, 10, 14, 5, R('grass', 3));
  for (let x = 1; x < 15; x++) b.set(x, 9 + (x % 5 === 0 ? 1 : 0), R('grass', 4));
  b.hline(1, 10, 14, R('grass', 5));
  b.hline(3, 12, 3, R('grass', 2)).hline(9, 13, 4, R('grass', 2));
}

const PAINTERS: Readonly<Record<GuideIconId, (b: PixelBuffer) => void>> = { journey, place, skills, bosses, items, tutor, english, save, day };

export const GUIDE_ICONS = Object.keys(PAINTERS) as GuideIconId[];

const cache = new Map<string, PixelBuffer>();

/** The icon for a page of the guide, outlined, 16 × 16. */
export function guideIcon(id: GuideIconId): PixelBuffer {
  let b = cache.get(id);
  if (!b) {
    const raw = new PixelBuffer(GUIDE_ICON, GUIDE_ICON);
    PAINTERS[id](raw);
    b = raw.outline('ink0');
    cache.set(id, b);
  }
  return b;
}

/** The sound button's three states (ADR 0031): a speaker with two waves, with one wave and a word bubble, or crossed out. */
export type SoundIconId = 'on' | 'voice' | 'off';

function speaker(b: PixelBuffer): void {
  b.rect(1, 6, 3, 5, R('metal', 4)).vline(1, 6, 5, R('metal', 5));
  for (let i = 0; i < 4; i++) b.vline(4 + i, 5 - i, 7 + i * 2, R('metal', i % 2 ? 5 : 4));
  b.vline(7, 2, 13, R('metal', 6));
}

const SOUND_PAINTERS: Readonly<Record<SoundIconId, (b: PixelBuffer) => void>> = {
  on: (b) => {
    speaker(b);
    b.vline(10, 6, 5, R('gold', 5)).set(9, 5, R('gold', 4)).set(9, 11, R('gold', 4));
    b.vline(13, 4, 9, R('gold', 5)).set(12, 3, R('gold', 4)).set(12, 13, R('gold', 4));
  },
  voice: (b) => {
    speaker(b);
    b.vline(10, 7, 3, R('gold', 5)).set(9, 6, R('gold', 4)).set(9, 10, R('gold', 4));
    // A small word bubble: the narrator still speaks.
    b.rect(11, 1, 5, 4, R('plaster', 5)).set(11, 5, R('plaster', 4));
    b.set(12, 3, R('ink', 1)).set(14, 3, R('ink', 1));
  },
  off: (b) => {
    speaker(b);
    line(b, 10, 6, 14, 10, R('crimson', 5));
    line(b, 14, 6, 10, 10, R('crimson', 5));
  },
};

export const SOUND_ICONS = Object.keys(SOUND_PAINTERS) as SoundIconId[];

/** The sound button's icon for a state, outlined, 16 × 16. */
export function soundIcon(id: SoundIconId): PixelBuffer {
  const key = `sound-${id}`;
  let b = cache.get(key);
  if (!b) {
    const raw = new PixelBuffer(GUIDE_ICON, GUIDE_ICON);
    SOUND_PAINTERS[id](raw);
    b = raw.outline('ink0');
    cache.set(key, b);
  }
  return b;
}
