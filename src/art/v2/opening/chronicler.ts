import { PixelBuffer } from '../../pixel';

/**
 * The Chronicler (ADR 0030): a hooded keeper with a white beard and the open
 * journal held at his chest. 18 × 28, four poses: standing, breathing (the
 * head and shoulders settle a pixel), blinking, and turning a page.
 */
export const CHRONICLER_W = 18;
export const CHRONICLER_H = 28;

export type ChroniclerPose = 'stand' | 'breathe' | 'blink' | 'page';
export const CHRONICLER_POSES: readonly ChroniclerPose[] = ['stand', 'breathe', 'blink', 'page'];

const LEGEND: Readonly<Record<string, string>> = {
  H: 'violet5', h: 'violet4', d: 'violet3', D: 'violet0',
  s: 'skin3', S: 'skin2', e: 'ink0',
  w: 'stone7', W: 'stone6', v: 'stone5',
  R: 'violet4', r: 'violet3', q: 'violet2', x: 'violet1',
  g: 'gold3', G: 'gold5',
  b: 'crimson2', B: 'crimson3', p: 'plaster5', P: 'plaster2', Q: 'plaster4', l: 'ink2',
};

// The hood, face, beard and shoulders: rows 1–11.
const HEAD = [
  '..................',
  '.......HHhh.......',
  '......HHHhhh......',
  '.....HHHhhhhd.....',
  '....HHDDDDDDhd....',
  '....HDssssssDd....',
  '....HDsesseSDd....',
  '...HHDsWwwWSDhd...',
  '...HhDWwwwwWDhd...',
  '..RhhdvWwwWvdhdq..',
  '..RRrrqdvvdqrrqq..',
  '..RRrrrrrrrrrrqq..',
];

// The journal in both hands, the belt and the robe to its hem: rows 12–27.
const BODY = [
  '.RsbpppppPQpppbsq.',
  '.RsbplllpPQlllbsq.',
  '.RsbpppppPQpppbsq.',
  '.RsbpllppPQllpbsq.',
  '.RrBbbbbbbbbbbBrq.',
  '..Rrrrrrqrrrrrqx..',
  '..RGgggggggggggx..',
  '..Rrrrrrqrrrrrqx..',
  '.RRrrrrrqrrrrrrqq.',
  '.RRrrrrqrrrrrrrqq.',
  '.RrRrrrqrrrrrqrqq.',
  '.RRrrrrqrrrrrqrqq.',
  '.RRrrrqrrrrrrqrqq.',
  '.RRrrrqrrrrrrqrqq.',
  '.Gggggggggggggggq.',
  '..................',
];

const head = PixelBuffer.fromLegend(HEAD, LEGEND);
const body = PixelBuffer.fromLegend(BODY, LEGEND);

/** The Chronicler in one pose, outlined. */
export function chronicler(pose: ChroniclerPose = 'stand'): PixelBuffer {
  const b = new PixelBuffer(CHRONICLER_W, CHRONICLER_H);
  b.blit(head, 0, pose === 'breathe' ? 1 : 0).blit(body, 0, HEAD.length);
  if (pose === 'blink') b.set(7, 6, 'skin2').set(10, 6, 'skin2');
  if (pose === 'page') {
    // A page lifts from the right-hand side and stands over the spine.
    b.rect(11, 13, 3, 3, 'plaster5');
    b.hline(10, 12, 4, 'plaster5').hline(11, 11, 3, 'plaster5').hline(12, 10, 2, 'plaster5').set(13, 9, 'plaster5');
    b.set(14, 10, 'plaster3').set(14, 11, 'plaster3').set(14, 12, 'plaster3');
  }
  return b.outline('ink0');
}

/**
 * The Chronicler's idle loop, one pose per beat: he mostly stands and breathes,
 * blinks now and then, and turns a page once a loop.
 */
export const CHRONICLER_LOOP: readonly ChroniclerPose[] = [
  'stand', 'stand', 'breathe', 'breathe', 'stand', 'stand', 'blink', 'stand',
  'stand', 'breathe', 'breathe', 'stand', 'stand', 'page', 'page', 'stand',
];
export const CHRONICLER_BEAT_MS = 260;

const poses = new Map(CHRONICLER_POSES.map((p) => [p, chronicler(p)]));

/** The Chronicler on a beat of his loop. */
export function chroniclerAt(beat: number): PixelBuffer {
  const n = CHRONICLER_LOOP.length;
  return poses.get(CHRONICLER_LOOP[((beat % n) + n) % n]!)!;
}
