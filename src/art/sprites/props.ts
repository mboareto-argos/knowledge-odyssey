import { PixelBuffer } from '../pixel';
import { hash2 } from '../noise';
import type { TreeKind, WorldTheme } from '../themes';

// ───────────────────────────── Trees (16×24) ─────────────────────────────

function blob(b: PixelBuffer, cx: number, cy: number, r: number, dark: string, mid: string, light: string, seed: number) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) {
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.sqrt(dx * dx + dy * dy);
      const jag = (hash2(x, y, seed) - 0.5) * 1.2;
      if (d > r + jag * 0.6) continue;
      // Light from the top-left.
      const lightness = -dx * 0.35 - dy * 0.5 + (r - d) * 0.25 + jag;
      b.set(x, y, lightness > 1.4 ? light : lightness > -0.6 ? mid : dark);
    }
  }
}

export function paintTree(kind: TreeKind, variant = 0): PixelBuffer {
  const b = new PixelBuffer(16, 24);
  const s = variant * 17 + 3;
  switch (kind) {
    case 'oak':
      b.rect(7, 15, 2, 8, 'n').vline(7, 15, 8, 'o');
      b.set(6, 22, 'n').set(9, 22, 'n');
      blob(b, 8, 9, 6.5, '2', '3', '4', s);
      blob(b, 6, 7, 3, '3', '4', '5', s + 1);
      if (variant % 2) b.set(10, 10, 'S').set(5, 12, 'S'); // apples
      break;
    case 'neural': {
      b.rect(7, 13, 2, 10, 'K').vline(7, 13, 10, 'p');
      b.set(5, 22, 'K').set(10, 22, 'K').set(6, 21, 'K').set(9, 21, 'K');
      blob(b, 8, 8, 6.5, '1', '2', 'C', s);
      // Synapse lights.
      for (let i = 0; i < 5; i++) {
        const x = 3 + Math.floor(hash2(i, variant, 7) * 10);
        const y = 3 + Math.floor(hash2(variant, i, 9) * 10);
        if (b.isSolid(x, y)) b.set(x, y, i % 2 ? 'E' : 'D');
      }
      break;
    }
    case 'cypress':
      b.rect(7, 19, 2, 4, 'n');
      for (let y = 1; y < 20; y++) {
        const half = Math.min(4, 1 + y * 0.45) - (y > 15 ? (y - 15) * 0.5 : 0);
        for (let x = Math.round(8 - half); x < Math.round(8 + half); x++) {
          b.set(x, y, x < 7 ? '4' : x < 9 ? '3' : '2');
        }
      }
      b.hline(5, 22, 6, 'g'); // planter edge
      b.rect(5, 20, 6, 2, 'l');
      break;
    case 'palm': {
      // Curved trunk.
      for (let y = 8; y < 23; y++) {
        const x = 8 + Math.round(Math.sin((y - 8) / 6) * 1.5);
        b.set(x, y, y % 3 === 0 ? 'n' : 'o').set(x + 1, y, 'q');
      }
      const fronds = [
        [0, 6, -1, 0], [8, 6, 1, 0], [2, 3, -1, -1], [6, 3, 1, -1], [4, 9, 0, 1],
      ] as const;
      for (const [x0, y0, dx, dy] of fronds) {
        for (let i = 0; i < 6; i++) {
          const x = 4 + x0 / 2 + dx * i;
          const y = y0 + dy * i + (i > 3 ? 1 : 0);
          b.set(Math.round(x + 2), Math.round(y), i < 3 ? '4' : '3').set(Math.round(x + 2), Math.round(y) + 1, '2');
        }
      }
      b.rect(7, 6, 3, 3, '3').set(7, 6, '5');
      b.set(7, 9, 'n').set(9, 9, 'n'); // coconuts
      break;
    }
    case 'pylon':
      // Power pylon: the "trees" of the industrial world.
      for (let y = 2; y < 23; y++) {
        const half = 1 + Math.floor((y - 2) / 5);
        b.set(8 - half, y, 's').set(7 + half, y, 'p');
        if (y % 4 === 0) b.hline(8 - half, y, half * 2, 'g');
      }
      b.hline(3, 5, 10, 'g');
      b.hline(4, 9, 8, 'g');
      b.set(3, 6, 'U').set(12, 6, 'U').set(4, 10, 'U').set(11, 10, 'U');
      b.set(7, 1, 'S').set(8, 1, 'S');
      break;
    case 'crystal': {
      const shard = (x: number, y: number, h: number, c: readonly [string, string, string]) => {
        for (let i = 0; i < h; i++) {
          const w = i < 2 ? 1 : 2;
          b.set(x, y + i, c[2]);
          if (w > 1) b.set(x + 1, y + i, c[1]);
        }
        b.set(x + 1, y + h, c[0]);
      };
      shard(7, 3, 17, ['W', 'X', 'Z']);
      shard(4, 10, 10, ['V', 'W', 'X']);
      shard(10, 8, 12, ['V', 'W', 'Z']);
      b.hline(3, 21, 11, 'V');
      b.hline(4, 22, 9, 'K');
      b.set(8, 5, 'w');
      break;
    }
  }
  return b.outline('k');
}

export function paintRock(theme: WorldTheme, variant = 0): PixelBuffer {
  const b = new PixelBuffer(12, 9);
  const [d, m, l] = theme.cliff;
  b.ellipse(1, 1 + (variant % 2), 10, 8 - (variant % 2), m);
  b.ellipse(2, 1 + (variant % 2), 5, 4, l);
  b.hline(2, 7, 8, d);
  b.set(8, 4, d).set(7, 5, d);
  return b.outline('k');
}

export function paintBush(theme: WorldTheme, variant = 0): PixelBuffer {
  const b = new PixelBuffer(12, 10);
  const [d, m, l] = theme.ground;
  blob(b, 4, 5, 3.5, d, m, l, 40 + variant);
  blob(b, 8, 5.5, 3.2, d, m, l, 41 + variant);
  if (variant % 2) b.set(4, 3, theme.sprinkles[0]!).set(8, 4, theme.sprinkles[1]!);
  return b.outline('k');
}

// ───────────────────────────── State badges ─────────────────────────────

/** Locked node: padlock. */
export const PADLOCK = PixelBuffer.fromGrid([
  '..kkkk..',
  '.kgkkgk.',
  '.kgk.kgk',
  'kkkkkkkk',
  'kUYYYYUk',
  'kUYkkYUk',
  'kUUkkUUk',
  'kkkkkkkk',
].map((r) => r.padEnd(8, '.').slice(0, 8)));

/** Available node: a bobbing gold chevron. Two frames. */
export const BEACON = [
  PixelBuffer.fromGrid(['.kkkkk.', 'kYYYYYk', 'kUYwYUk', '.kUYUk.', '..kUk..', '...k...']),
  PixelBuffer.fromGrid(['.kkkkk.', 'kYYwYYk', 'kUYYYUk', '.kUYUk.', '..kUk..', '...k...']),
];

/** In-progress node: the explorer's pennant, planted. Two frames of wind. */
export const PENNANT = [
  PixelBuffer.fromGrid([
    'kk......',
    'kokkkk..',
    'koSSSTkk',
    'koSSTk..',
    'kokkk...',
    'ko......',
    'ko......',
    'ko......',
    'kk......',
  ]),
  PixelBuffer.fromGrid([
    'kk......',
    'kokkkkk.',
    'koSSSTTk',
    'koSSSkk.',
    'kokkk...',
    'ko......',
    'ko......',
    'ko......',
    'kk......',
  ]),
];

/** Completed node: laurel seal with a check. */
export const SEAL = PixelBuffer.fromGrid([
  '.kkkkk.',
  'k44444k',
  'k4445wk',
  'kw45w4k',
  'k4ww44k',
  'k34443k',
  '.kkkkk.',
]);

/** Mastered node: gold star. */
export const STAR = PixelBuffer.fromGrid([
  '...k...',
  '..kYk..',
  'kkkYkkk',
  'kYYwYYk',
  '.kYYYk.',
  'kYk.kYk',
  'kk...kk',
]);

/** Sparkle, three frames (mastery shimmer, XP pickups). */
export const SPARKLE = [
  PixelBuffer.fromGrid(['.....', '.....', '..w..', '.....', '.....']),
  PixelBuffer.fromGrid(['.....', '..Y..', '.YwY.', '..Y..', '.....']),
  PixelBuffer.fromGrid(['..Y..', '..w..', 'YwwwY', '..w..', '..Y..']),
];

/** Fog-of-war cloud puff for undiscovered regions. */
export function paintCloud(variant = 0): PixelBuffer {
  const b = new PixelBuffer(40, 20);
  const puffs: [number, number, number][] = [
    [8, 12, 6],
    [17, 9, 8],
    [27, 11, 7],
    [33, 14, 5],
    [14, 14, 6],
  ];
  for (const [x, y, r] of puffs) b.ellipse(x - r + (variant % 3), y - r, r * 2, r * 2, 'l');
  for (const [x, y, r] of puffs) b.ellipse(x - r + 1 + (variant % 3), y - r, r * 2 - 3, r * 2 - 4, 'w');
  for (let x = 0; x < 40; x++) {
    for (let y = 19; y >= 0; y--) {
      if (b.isSolid(x, y)) {
        b.set(x, y, 'g');
        if (b.get(x, y - 1) === b.get(x, y - 2)) b.set(x, y - 1, 'l');
        break;
      }
    }
  }
  return b;
}

/** Water glint, four frames, drifts across the water surface. */
export const GLINT = [
  PixelBuffer.fromGrid(['.ef.', '....']),
  PixelBuffer.fromGrid(['effe', '.ee.']),
  PixelBuffer.fromGrid(['.ee.', '....']),
  PixelBuffer.fromGrid(['.e..', '....']),
];
