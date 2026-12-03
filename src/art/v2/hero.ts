import { PixelBuffer } from '../pixel';
import type { CharacterSheet } from '../sprites/character';

/**
 * The Explorer on the map — 18×26, the same character as the menu portrait
 * (portrait.ts): a khaki bush hat with a crimson band, a crimson scarf, an
 * open teal field jacket, a satchel on a cross-body strap, and tall boots.
 * Hat and head take ten rows of 26, so the figure reads as an explorer and
 * not a bobblehead. Authored as a body (rows 0–18) plus legs (rows 19–25),
 * so walk cycles only redraw the legs and stay on-model.
 */
export const HERO_W = 18;
export const HERO_H = 26;

const LEGEND: Readonly<Record<string, string>> = {
  k: 'ink1',
  a: 'dirt3', b: 'sand1', c: 'sand2', d: 'sand3', s: 'plaster5',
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

const BODY_DOWN = [
  '......kkkkkk......',
  '.....kccbbcck.....',
  '....kddccccbbk....',
  '...kkIIIIIIJJkk...',
  '..kbddccccccbbak..',
  '...kknnHHHHnnkk...',
  '....knhhhhhhmk....',
  '....knwEhhEwmk....',
  '....khhhhHhhHk....',
  '....khhhjjhhHk....',
  '.....khhhhhHk.....',
  '...kkkSSSSSTkkk...',
  '..kFCPGssFFFFDDk..',
  '.kGFkFPGsSTFFkDCk.',
  '.kGFkFFPDTFFFkDCk.',
  '.kGFkDDFPFFFFkDCk.',
  '.kGFkFFFFPFFFkDCk.',
  '.kGFkBBBYBPPpkDCk.',
  '.kggkCCFFFFFFkggk.',
];

const BODY_UP = [
  '......kkkkkk......',
  '.....kcccccck.....',
  '....kddccccbbk....',
  '...kkIIIIIIJJkk...',
  '..kbddccccccbbak..',
  '...kknnnnnnnmkk...',
  '....knnnnnnnmk....',
  '....khnnnnnnHk....',
  '....knnnnnnnmk....',
  '....knoooooomk....',
  '.....kHHHHHHk.....',
  '...kkkSSSSSTkkk...',
  '..kCCFFFFFFFPDDk..',
  '.kCCkFFFFFFPFkDDk.',
  '.kCCkFFFDFPFFkDDk.',
  '.kCCkFFFDPFoooDDk.',
  '.kCCkFFFPFFnnmDDk.',
  '.kCCkBBPBBBnnmDDk.',
  '.kggkFFFFFFFFkggk.',
];

const BODY_RIGHT = [
  '......kkkkkk......',
  '.....kcccccck.....',
  '....kddcccccck....',
  '...kkJIIIIIIJkkk..',
  '..kbbccccccccdddk.',
  '...kkknnnHHHHkkk..',
  '.....knnnhhhhk....',
  '.....knnhhhEhk....',
  '.....knnHhhhhhk...',
  '.....kHhhhhhjk....',
  '......khhhhhk.....',
  '......kSSSSSk.....',
  '.....kDPCCFsSk....',
  '...kkkDkCGFsTk....',
  '..koooPkCGkGk.....',
  '..kmnnDkCGkGk.....',
  '..kmnnDkCGkGk.....',
  '..kmnnBkCGkBk.....',
  '...kkkDFggFGk.....',
];

const LEGS_FRONT = [
  '..kkkLLLMMLLLkkk..',
  '....kLLMkkLLMk....',
  '....kLLMkkLLMk....',
  '....kLLLkkLLLk....',
  '....kyyykkyyyk....',
  '...kxyxxkkxxyxk...',
  '....kkkk..kkkk....',
];
const LEGS_FRONT_STEP = [
  '..kkkLLLMMLLLkkk..',
  '....kLLMkkLLMk....',
  '....kLLMkkLLMk....',
  '....kLLLkkyyyk....',
  '....kyyykkxxyxk...',
  '...kxyxxk.kkkk....',
  '....kkkk..........',
];
const LEGS_SIDE = [
  '.....kLLLLLLk.....',
  '......kLLLMk......',
  '......kLLLMk......',
  '......kLLLMk......',
  '......kyyyykk.....',
  '......kxxxxyyk....',
  '.......kkkkkk.....',
];
const LEGS_SIDE_STRIDE = [
  '.....kLLLLLLk.....',
  '....kLLLkkLLMk....',
  '....kLLLkkLLMk....',
  '....kLLLkkLLMk....',
  '...kyyyykkyyykk...',
  '..kxxxxxkkxxxyyk..',
  '...kkkkk..kkkkk...',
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

/** Idle breathing: the chest and arms (not the hat, head or legs) sink one pixel. */
function breathe(buf: PixelBuffer): PixelBuffer {
  const out = new PixelBuffer(buf.width, buf.height);
  for (let y = 0; y < buf.height; y++) {
    for (let x = 0; x < buf.width; x++) {
      const src = y >= 12 && y < 19 ? y - 1 : y;
      const v = buf.get(x, src);
      if (v) out.set(x, y, v);
    }
  }
  return out;
}

/** Both arms raised, hands open beside the hat. */
function armsUp(buf: PixelBuffer, hand: string, coat: string): PixelBuffer {
  const out = buf.clone();
  for (let y = 13; y <= 18; y++) for (const x of [1, 2, 3, 14, 15, 16]) out.set(x, y, 0);
  for (const [a, b, outer, inner] of [[1, 2, 0, 3], [15, 16, 17, 14]] as const) {
    for (let y = 6; y <= 12; y++) out.set(a, y, coat).set(b, y, coat).set(outer, y, 'ink1');
    for (let y = 6; y <= 11; y++) out.set(inner, y, 'ink1');
    for (const y of [4, 5]) out.set(a, y, hand).set(b, y, hand).set(outer, y, 'ink1').set(inner, y, 'ink1');
    out.set(a, 3, 'ink1').set(b, 3, 'ink1');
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
  const cheer = armsUp(down, look.legend?.g ?? LEGEND.g!, look.legend?.F ?? LEGEND.F!);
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
