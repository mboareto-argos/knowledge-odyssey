import { PixelBuffer } from '../pixel';

/**
 * The Explorer — 16×24 sprite.
 *
 * Wide-brimmed straw hat, crimson scarf, teal field coat, leather backpack.
 * Authored as a body (rows 0–19) plus interchangeable legs (rows 20–23), so
 * walk cycles only redraw the legs and stay perfectly on-model.
 */
export const CHAR_W = 16;
export const CHAR_H = 24;

export type Facing = 'down' | 'up' | 'left' | 'right';

const BODY_DOWN = [
  '................',
  '.....kkkkkk.....',
  '....kqrrrrqk....',
  '...kqrrrrrrqk...',
  '..kkoSSSSSSokk..',
  '.kooooooooooook.',
  '..kknhhhhhhnkk..',
  '...knhkhhkhnk...',
  '...khhhhhhhhk...',
  '....kHhhhhHk....',
  '...kSSTTTTSSk...',
  '..kCSSSSSSSSCk..',
  '..kCDDSTDDDDCk..',
  '.khCDDDSDDDDChk.',
  '.khCDDDDDDDDChk.',
  '.kkCnnnYnnnnCkk.',
  '..kCDDDDDDDDCk..',
  '..kCCDDDDDDCCk..',
  '...kCCCCCCCCk...',
  '...kppkkkkppk...',
];

const BODY_UP = [
  '................',
  '.....kkkkkk.....',
  '....kqrrrrqk....',
  '...kqrrrrrrqk...',
  '..kkoSSSSSSokk..',
  '.kooooooooooook.',
  '..kknnnnnnnnkk..',
  '...knnnnnnnnk...',
  '...knnnnnnnnk...',
  '....knnnnnnk....',
  '...kSSSSSSSSk...',
  '..kCkookkookCk..',
  '.khCkoqqqqokChk.',
  '.khCkoqYYqokChk.',
  '.kkCkooooookCkk.',
  '..kCknnnnnnkCk..',
  '..kCCkkkkkkCCk..',
  '..kCCDDDDDDCCk..',
  '...kCCCCCCCCk...',
  '...kppkkkkppk...',
];

const BODY_RIGHT = [
  '................',
  '......kkkkk.....',
  '.....kqrrrqk....',
  '....kqrrrrrqk...',
  '...kkoSSSSSokk..',
  '..kooooooooooook',
  '....knnhhhhkk...',
  '....knhhhkhk....',
  '....knhhhhhhk...',
  '.....kHhhhhk....',
  '....kSSTTTk.....',
  '...kokCDDDDk....',
  '..kqokCDDDDk....',
  '..kqokCDDhhk....',
  '..kookCDDhhk....',
  '..kkkkCnYnnk....',
  '....kCDDDDDk....',
  '....kCCDDDCk....',
  '.....kCCCCk.....',
  '.....kppppk.....',
];

const LEGS_FRONT_STAND = [
  '...kpk....kpk...',
  '...kpk....kpk...',
  '..knnk....knnk..',
  '..kkkk....kkkk..',
];
const LEGS_FRONT_STEP = [
  '...kpk....kpk...',
  '..knnk....kpk...',
  '..kkkk....knnk..',
  '..........kkkk..',
];
const LEGS_SIDE_STAND = [
  '......kppk......',
  '......kppk......',
  '......knnnk.....',
  '......kkkkk.....',
];
const LEGS_SIDE_STRIDE = [
  '.....kpkkpk.....',
  '....kpk..kpk....',
  '...knnk..knnk...',
  '...kkkk..kkkk...',
];

function compose(body: readonly string[], legs: readonly string[]): PixelBuffer {
  return PixelBuffer.fromGrid([...body, ...legs]);
}

/** Head sinks 1px into the scarf: the breathing frame. */
function breathe(frame: PixelBuffer): PixelBuffer {
  const out = frame.clone();
  for (let y = 9; y >= 1; y--) {
    for (let x = 0; x < CHAR_W; x++) out.set(x, y + 1, frame.get(x, y));
  }
  for (let x = 0; x < CHAR_W; x++) out.set(x, 1, frame.get(x, 0));
  return out;
}

/** Arms raised overhead, coat sleeves closed. */
function armsUp(frame: PixelBuffer): PixelBuffer {
  const out = frame.clone();
  // Close the sleeves where the hands were.
  for (const y of [13, 14]) {
    out.set(1, y, '.').set(2, y, 'k');
    out.set(14, y, '.').set(13, y, 'k');
  }
  out.set(1, 15, '.').set(14, 15, '.');
  // Raised arms beside the hat.
  for (let y = 6; y <= 11; y++) {
    out.set(1, y, 'k').set(2, y, 'C').set(3, y, y >= 10 ? 'C' : 'k');
    out.set(14, y, 'k').set(13, y, 'C').set(12, y, y >= 10 ? 'C' : 'k');
  }
  out.set(1, 4, 'k').set(2, 4, 'h').set(1, 5, 'k').set(2, 5, 'h').set(3, 5, 'k');
  out.set(14, 4, 'k').set(13, 4, 'h').set(14, 5, 'k').set(13, 5, 'h').set(12, 5, 'k');
  out.set(2, 3, 'k').set(13, 3, 'k');
  return out;
}

export interface CharacterSheet {
  readonly idle: Record<Facing, PixelBuffer[]>;
  readonly walk: Record<Facing, PixelBuffer[]>;
  readonly celebrate: PixelBuffer[];
  readonly victory: PixelBuffer[];
}

export function buildCharacter(): CharacterSheet {
  const down = compose(BODY_DOWN, LEGS_FRONT_STAND);
  const downStepL = compose(BODY_DOWN, LEGS_FRONT_STEP);
  const downStepR = compose(BODY_DOWN, LEGS_FRONT_STEP.map((r) => [...r].reverse().join('')));
  const up = compose(BODY_UP, LEGS_FRONT_STAND);
  const upStepL = compose(BODY_UP, LEGS_FRONT_STEP);
  const upStepR = compose(BODY_UP, LEGS_FRONT_STEP.map((r) => [...r].reverse().join('')));
  const right = compose(BODY_RIGHT, LEGS_SIDE_STAND);
  const rightStride = compose(BODY_RIGHT, LEGS_SIDE_STRIDE);

  const cheer = armsUp(down);
  // Victory pose: arms up, plus a raised gold star of mastery.
  const victory = cheer.clone();
  const star = PixelBuffer.fromGrid(['..k..', '.kYk.', 'kYwYk', '.kYk.', '..k..']);

  return {
    idle: {
      down: [down, breathe(down)],
      up: [up, breathe(up)],
      right: [right, breathe(right)],
      left: [right.flipX(), breathe(right).flipX()],
    },
    walk: {
      down: [down, downStepL, down, downStepR],
      up: [up, upStepL, up, upStepR],
      right: [right, rightStride, right, rightStride],
      left: [right.flipX(), rightStride.flipX(), right.flipX(), rightStride.flipX()],
    },
    celebrate: [down, cheer, cheer, down],
    victory: [
      victory,
      victory.pad(CHAR_W, CHAR_H, 0, 0).blit(star, 0, 0),
      victory.clone().blit(star, 11, 0),
    ],
  };
}
