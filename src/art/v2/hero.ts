import { PixelBuffer } from '../pixel';
import type { CharacterSheet } from '../sprites/character';

/**
 * The Explorer, v2 — 18×26, hand-placed. Same character as v1 (wide straw
 * hat, crimson scarf, teal field coat, leather pack) drawn with a larger head
 * and shaded on palette ramps. Authored as a body (rows 0–21) plus legs
 * (rows 22–25), so walk cycles only redraw the legs and stay on-model.
 */
export const HERO_W = 18;
export const HERO_H = 26;

const LEGEND: Readonly<Record<string, string>> = {
  k: 'ink1',
  a: 'wheat2', b: 'wheat3', c: 'wheat4', d: 'wheat5',
  S: 'crimson3', T: 'crimson4', U: 'crimson2',
  I: 'crimson3', J: 'crimson4', g: 'skin4',
  m: 'dirt1', n: 'dirt2', o: 'dirt3',
  h: 'skin4', H: 'skin3', j: 'skin5', q: 'rose4',
  E: 'ink0', w: 'plaster5',
  C: 'cloth2', D: 'cloth3', F: 'cloth4', G: 'cloth5',
  B: 'wood2', Y: 'gold4',
  p: 'wood3', P: 'wood2', V: 'wood4',
  L: 'roofB2', M: 'roofB3',
  x: 'wood1', y: 'wood3',
};

const HAT = [
  '.......kkkk.......',
  '.....kkcddck......',
  '....kbccddcckk....',
  '....kbbccccbbk....',
  '...kIIJJJJJJIIk...',
  '.kkbbccccccccbbkk.',
  'kbbbcccccccccccbbk',
  '.kkaabbbbbbbbbaakk',
];

const BODY_DOWN = [
  ...HAT,
  '...kmnnnnnnnnnmk..',
  '...knhhhhhhhhhnk..',
  '...khjhhhhhhhjhk..',
  '...khEwhhhhhEwhk..',
  '...khEEhhhhhEEhk..',
  '...kqhhhHHHhhhqk..',
  '....kHhhhhhhhHk...',
  '...kUSTTTTTTTSUk..',
  '..kpUSSSSTSSSSUpk.',
  '.kpCDFFGSSFDDDCpk.',
  '.kgCDFGFSDDDDDCgk.',
  '.kgCDFFDSDDDDDCgk.',
  '.kkBBBBBYBBBBBBkk.',
  '..kCDFFDDDDDDDCk..',
];

const BODY_UP = [
  ...HAT,
  '...kmnnnnnnnnnmk..',
  '...knnoonnnoonnk..',
  '...knnnoonnnnonk..',
  '...kmnnnnnnnnnmk..',
  '...kkmnnnnnnnmkk..',
  '....kHhHHHHHhHk...',
  '....kkHHHHHHHkk...',
  '...kUSSSSSSSSSUk..',
  '..kCUPVVVVVVVPUCk.',
  '.kDCPVppppppVPPCDk',
  '.kgCPppYYYppPPPCgk',
  '.kgCPpppppppPPPCgk',
  '.kkBPPPPPPPPPPPBkk',
  '..kCDDDDDDDDDDCk..',
];

const BODY_RIGHT = [
  '.......kkkkk......',
  '......kcdddck.....',
  '.....kbccddcck....',
  '.....kbbcccccbk...',
  '.....kIIJJJJJIk...',
  '..kkbbbcccccccbkk.',
  '.kbbbbcccccccccbbk',
  '..kkaabbbbbbbbaak.',
  '....kmmnnnnnnhk...',
  '....kmmnnnhhhhhk..',
  '....kmnnhhhhEwhk..',
  '....kmnnhhhhEEhk..',
  '....kknnhhhhhhhjk.',
  '.....kkkqhhhHhk...',
  '...kkk.kkHhhhk....',
  '..kpVPkUSTTTTUk...',
  '..kpVPkCSSTSSCk...',
  '..kpPPkCDDFFGCk...',
  '..kpYPkCDDFFggk...',
  '..kkPPkCDDDFggk...',
  '...kkkkBBBYBBk....',
  '......kCDDDDCk....',
];

const LEGS_FRONT = [
  '...kCCDDDDDDDCCk..',
  '....kLLMk.kLLMk...',
  '....kxyyk.kxyyk...',
  '....kkkkk.kkkkk...',
];
const LEGS_FRONT_STEP = [
  '...kCCDDDDDDDCCk..',
  '....kLLMk.kLLMk...',
  '....kxyyk.kkkkk...',
  '....kkkkk.........',
];
const LEGS_SIDE = [
  '......kCCDDCCk....',
  '.......kLLMMk.....',
  '.......kxyyyyk....',
  '.......kkkkkkk....',
];
const LEGS_SIDE_STRIDE = [
  '......kCCDDCCk....',
  '......kLLkkLLMk...',
  '.....kxyyk.kxyyyk.',
  '.....kkkkk.kkkkkk.',
];

function check(rows: readonly string[]): readonly string[] {
  for (const r of rows) if (r.length !== HERO_W) throw new Error(`Hero row is ${r.length} wide: "${r}"`);
  return rows;
}

/** Which way a body is drawn (left is right, mirrored). */
export type HeroPoseKind = 'down' | 'up' | 'right';

/**
 * What the explorer wears: legend overrides (palette swaps of the coat, hands,
 * hat band, boots…) and overlays drawn on top per pose. See gear.ts.
 */
export interface HeroLook {
  readonly legend?: Readonly<Record<string, string>>;
  readonly overlays?: readonly ((buf: PixelBuffer, pose: HeroPoseKind) => void)[];
}

function composer(look: HeroLook) {
  const legend = { ...LEGEND, ...look.legend };
  return (body: readonly string[], legs: readonly string[], pose: HeroPoseKind): PixelBuffer => {
    const buf = PixelBuffer.fromLegend(check([...body, ...legs]), legend);
    for (const o of look.overlays ?? []) o(buf, pose);
    return buf;
  };
}

function mirrorRows(rows: readonly string[]): string[] {
  return rows.map((r) => [...r].reverse().join(''));
}

/** Idle breathing: the body (not the hat brim) sinks one pixel. */
function breathe(buf: PixelBuffer): PixelBuffer {
  const out = new PixelBuffer(buf.width, buf.height);
  for (let y = 0; y < buf.height; y++) {
    for (let x = 0; x < buf.width; x++) {
      const src = y >= 9 && y < 22 ? y - 1 : y;
      const v = buf.get(x, src);
      if (v) out.set(x, y, v);
    }
  }
  return out;
}

/** Both arms raised, hands open above the hat brim. */
function armsUp(buf: PixelBuffer, hand: string): PixelBuffer {
  const out = buf.clone();
  for (const y of [18, 19]) {
    out.set(1, y, 0).set(2, y, 'ink1').set(16, y, 0).set(15, y, 'ink1');
  }
  for (const [x, dir] of [[1, -1], [16, 1]] as const) {
    for (let y = 9; y < 17; y++) out.set(x, y, 'cloth3').set(x - dir, y, 'ink1');
    out.set(x, 7, hand).set(x, 8, hand).set(x - dir, 7, 'ink1').set(x - dir, 8, 'ink1').set(x, 6, 'ink1');
  }
  return out;
}

/** The explorer's frames, wearing `look` (plain clothes by default). */
export function buildHero(look: HeroLook = {}): CharacterSheet {
  const compose = composer(look);
  const down = compose(BODY_DOWN, LEGS_FRONT, 'down');
  const downL = compose(BODY_DOWN, LEGS_FRONT_STEP, 'down');
  const downR = compose(BODY_DOWN, mirrorRows(LEGS_FRONT_STEP).map((r) => r.slice(1) + '.'), 'down');
  const up = compose(BODY_UP, LEGS_FRONT, 'up');
  const upL = compose(BODY_UP, LEGS_FRONT_STEP, 'up');
  const upR = compose(BODY_UP, mirrorRows(LEGS_FRONT_STEP).map((r) => r.slice(1) + '.'), 'up');
  const right = compose(BODY_RIGHT, LEGS_SIDE, 'right');
  const stride = compose(BODY_RIGHT, LEGS_SIDE_STRIDE, 'right');
  const cheer = armsUp(down, look.legend?.g ?? LEGEND.g!);
  const star = PixelBuffer.fromLegend(['..k..', '.kYk.', 'kYwYk', '.kYk.', '..k..'], LEGEND);
  return {
    idle: { down: [down, breathe(down)], up: [up, breathe(up)], right: [right, breathe(right)], left: [right.flipX(), breathe(right).flipX()] },
    walk: {
      down: [down, downL, down, downR],
      up: [up, upL, up, upR],
      right: [right, stride, right, stride],
      left: [right.flipX(), stride.flipX(), right.flipX(), stride.flipX()],
    },
    celebrate: [down, cheer, cheer, down],
    victory: [cheer, cheer.clone().blit(star, 0, 0), cheer.clone().blit(star, 13, 0)],
  };
}
