import type { Interior, Rect } from '../../../content/interiors';
import { TRIAL_DATA } from '../../../content/trialData.data';
import { bayer } from '../../noise';
import { PixelBuffer } from '../../pixel';
import type { Light } from '../compose';
import { blob, clump, cylinder, line, R } from '../kit';
import type { InteriorArt, InteriorProp } from './library';

/**
 * The Trial of Attention (docs/proposals/w2-trial-adaptive.md, §5 and §6; ADR 0034).
 *
 * The owls' dais of the World 02 map, on a clear night. A full moon stands in
 * a gate of three great stones, over a forest of pines in two depths with mist
 * between them; the Owl Arbiter waits under it. Cracked flagstones spread
 * from the dais and give way to moss, and a paved trail comes up from the
 * south. On the dais, a ring of runes and four standing stones, one per token
 * of *the owl saw it*. The four owl totems listen from the east, the Torch
 * Brazier burns in the west, and the rest of the furniture is stone and wood
 * set down in the clearing.
 *
 * Four things move: each stone asks in turn and threads of light run from it
 * to the stones it looks at, as strong as the kit's own weights under the
 * causal mask (trialData.data.ts), while the stones it may not see go dark;
 * the totems open their eyes one after another, each listening for something
 * different; the brazier burns; and the herald's banner stirs. Every piece of
 * furniture is drawn at its point's box (interiors.ts), so the art and the
 * stage line up.
 */
const MOON = [170, 195, 255] as const;
const RUNE = [110, 235, 225] as const;
const FIRE = [255, 165, 80] as const;
const LAMP = [255, 205, 120] as const;

/** A deterministic 0..1 value per cell. */
const hash = (x: number, y: number, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Smooth value noise: the hash at cell corners, blended with a smoothstep. */
function smooth(x: number, y: number, cell: number, seed: number): number {
  const gx = x / cell;
  const gy = y / cell;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const f = (t: number) => t * t * (3 - 2 * t);
  const u = f(gx - x0);
  const v = f(gy - y0);
  const a = hash(x0, y0, seed) * (1 - u) + hash(x0 + 1, y0, seed) * u;
  const c = hash(x0, y0 + 1, seed) * (1 - u) + hash(x0 + 1, y0 + 1, seed) * u;
  return a * (1 - v) + c * v;
}

/** A step of a ramp, never below 0 (a negative step would count from the top of the ramp). */
const S = (ramp: string, step: number) => R(ramp, Math.max(0, step));

const inEllipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;

/** Darken softly under something standing: one step at the rim, two in the core. */
function shadow(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  for (const [rx, ry] of [
    [w / 2, h / 2],
    [w * 0.32, h * 0.3],
  ] as const)
    for (let yy = Math.floor(y); yy < y + h; yy++) for (let xx = Math.floor(x); xx < x + w; xx++) if (inEllipse(xx, yy, x + w / 2, y + h / 2, rx, ry)) b.shift(xx, yy, -1);
}

// ── The sky, the gate and the forest ──────────────────────────────────────

const MOON_AT = { x: 176, y: 25, r: 15 } as const;

function sky(b: PixelBuffer, d: Interior): void {
  for (let y = 0; y < 54; y++)
    for (let x = 0; x < d.width; x++) {
      // Ink overhead, blue toward the trees, brighter round the moon.
      const halo = Math.max(0, 1 - Math.hypot(x - MOON_AT.x, (y - MOON_AT.y) * 1.3) / 74);
      const v = y / 26 + halo * 2.6 + (bayer(x, y) - 0.5) * 0.9;
      b.set(x, y, v < 0.45 ? S('ink', 1) : v < 1 ? S('roofB', 0) : v < 2.1 ? S('roofB', 1) : v < 2.9 ? S('roofB', 2) : S('roofB', 3));
    }
  for (let i = 0; i < 46; i++) {
    const x = Math.floor(hash(i, 3, 9) * d.width);
    const y = Math.floor(hash(i, 4, 9) * 22);
    if (Math.hypot(x - MOON_AT.x, y - MOON_AT.y) < 30) continue;
    b.set(x, y, i % 5 ? S('roofB', 5) : S('plaster', 5));
    if (i % 15 === 0) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) b.set(x + dx, y + dy, S('roofB', 4));
  }
  // The moon: pale, shaded at its lower right, with its seas.
  const { x: mx, y: my, r } = MOON_AT;
  for (let y = my - r; y <= my + r; y++)
    for (let x = mx - r; x <= mx + r; x++) {
      if (!inEllipse(x, y, mx, my, r, r)) continue;
      const l = (-(x - mx) * 0.6 - (y - my) * 0.7) / r + (bayer(x, y) - 0.5) * 0.35;
      const sea = smooth(x, y, 6, 31) > 0.6;
      b.set(x, y, S('plaster', (l > -0.45 ? 5 : 4) - (sea ? 1 : 0)));
    }
}

/** One pine: boughs in tiers, ragged at their tips, its side toward the moon lit. */
function pine(b: PixelBuffer, cx: number, foot: number, h: number, half: number, ramp: string, base: number, seed: number): void {
  const tiers = Math.max(3, Math.round(h / 7));
  const toMoon = Math.sign(MOON_AT.x - cx) || 1;
  for (let y = 0; y < h; y++) {
    const t = y / h;
    const inTier = (t * tiers) % 1;
    const w = half * (t * 0.8 + 0.08) * (0.62 + inTier * 0.5) + (hash(y, seed, 3) - 0.5) * 1.6;
    for (let x = Math.ceil(-w); x <= w; x++) {
      const side = (x * toMoon) / Math.max(1, w);
      let step = base + (side > 0.55 ? 1 : 0) - (inTier < 0.2 ? 1 : 0);
      if (side > 0.3 && inTier > 0.65 && hash(cx + x, y, seed) < 0.4) step += 1;
      b.set(cx + x, foot - h + y, S(ramp, step));
    }
  }
}

/** Three great stones, two standing and one across, an owl's face cut in the lintel: the gate the moon stands in. */
function moonGate(b: PixelBuffer): void {
  const stone = (x: number, y: number, w: number, h: number, seed: number) => {
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) {
        const u = (xx - x) / w;
        const corner = (xx === x || xx === x + w - 1) && (yy === y || yy === y + h - 1);
        if (corner) continue;
        const n = smooth(xx, yy, 5, seed);
        // The moon is behind: the faces are in shade, their inner edges lit.
        const inner = xx < MOON_AT.x ? u > 0.82 : u < 0.18;
        b.set(xx, yy, S('stone', 2 + (n > 0.58 ? 1 : 0) + (inner && h > w ? 2 : 0) + (yy === y ? 2 : 0) - (yy === y + h - 1 ? 1 : 0)));
      }
    for (let i = 0; i < 5; i++) {
      const xx = x + 1 + Math.floor(hash(i, seed, 5) * (w - 3));
      const yy = y + 2 + Math.floor(hash(i, seed, 6) * (h - 5));
      b.set(xx, yy, S('stone', 1)).set(xx + 1, yy + 1, S('stone', 1));
    }
  };
  stone(142, 13, 12, 43, 11);
  stone(198, 13, 12, 43, 12);
  stone(137, 4, 78, 10, 13);
  // Moss on the lintel and at the feet.
  for (let x = 138; x < 214; x++) {
    const n = Math.floor(smooth(x, 0, 7, 14) * 4) - 1;
    for (let k = 0; k < n; k++) b.set(x, 4 + k, S('leaf', k === 0 ? 4 : 3));
  }
  for (const x of [140, 146, 151, 196, 203, 208]) clump(b, x, 54, 3, 'leaf', 2, x);
  // The owl in the lintel: two ringed eyes and a beak.
  for (const x of [170, 179]) {
    b.rect(x, 6, 4, 4, S('stone', 1)).rect(x + 1, 7, 2, 2, S('gold', 4));
  }
  b.set(175, 9, S('stone', 6)).set(176, 9, S('stone', 6)).set(175, 10, S('stone', 5)).set(176, 10, S('stone', 5)).set(175, 11, S('stone', 4));
  // Runes down the standing stones, faintly awake.
  for (const x of [147, 203])
    for (const y of [20, 28, 36]) {
      b.vline(x, y, 4, S('neon', 2)).set(x + 1, y + (y % 3), S('neon', 2)).set(x - 1, y + 2, S('neon', 2));
    }
}

function forest(b: PixelBuffer, d: Interior): void {
  // Far pines, blue with distance, and the mist at their feet.
  for (let i = 0; i < 36; i++) {
    const cx = Math.round(i * 10 + hash(i, 0, 5) * 6);
    if (cx > 156 && cx < 197) continue;
    pine(b, cx, 50, 26 + Math.floor(hash(i, 1, 5) * 12), 8, 'roofB', 0, i + 50);
  }
  for (let y = 34; y < 54; y++) for (let x = 0; x < d.width; x++) if (smooth(x, y * 3, 22, 15) + (y - 34) / 26 + (bayer(x, y) - 0.5) * 0.5 > 0.92) b.set(x, y, S('roofB', 2));
  // Through the gate: a far ridge of tiny pines, mist lying before it.
  for (let i = 0; i < 9; i++) pine(b, 154 + i * 5 + Math.floor(hash(i, 8, 5) * 3), 50, 8 + Math.floor(hash(i, 9, 5) * 6), 4, 'roofB', 0, i + 20);
  for (let y = 44; y < 51; y++) for (let x = 154; x < 198; x++) if (bayer(x, y) < (y - 43) / 9) b.set(x, y, S('roofB', 2));
  for (let y = 50; y < 57; y++) for (let x = 154; x < 198; x++) if (y > 51 || bayer(x, y) < 0.5) b.set(x, y, S('leaf', smooth(x, y, 6, 16) > 0.5 ? 2 : 1));
  moonGate(b);
  // Near pines, dark, either side of the gate.
  for (let i = 0; i < 24; i++) {
    const cx = Math.round(i * 15.4 + hash(i, 3, 5) * 7);
    if (cx > 126 && cx < 226) continue;
    const h = 38 + Math.floor(hash(i, 4, 5) * 12);
    b.rect(cx - 1, 50, 3, 6, S('wood', 1));
    pine(b, cx, 53, h, 10, 'pine', 1, i + 90);
  }
  // Ferns along the foot of the forest, low in the gate's opening.
  for (let x = 0; x < d.width; x++) {
    const open = x > 153 && x < 198;
    if (!open) for (let y = 50; y < 57; y++) if (y > 52 || bayer(x, y) < 0.6) b.set(x, y, S('pine', y > 54 ? 1 : 0));
    const h = open ? 2 : 3 + Math.floor(smooth(x, 0, 6, 7) * 5);
    for (let y = 57 - h; y < 57; y++) if (bayer(x, y) < 0.55 + (y - (57 - h)) / (2 * h)) b.set(x, y, S(open ? 'leaf' : 'pine', y < 59 - h ? 3 : 2));
  }
}

/** The forest's edge at the sides and the south: small pines crowding in, rocks between them. */
function edges(b: PixelBuffer, d: Interior): void {
  for (let i = 0; i < 9; i++)
    for (const side of [0, 1]) {
      const x = side ? d.width - 3 - Math.floor(hash(i, 1, 40) * 4) : 3 + Math.floor(hash(i, 2, 40) * 4);
      const foot = 76 + i * 17;
      shadow(b, x - 11, foot - 4, 22, 8);
      pine(b, x, foot, 28 + Math.floor(hash(i, side, 41) * 8), 11, 'pine', 1, i * 2 + side + 140);
    }
  for (let i = 0; i < 26; i++) {
    const x = 4 + i * 14 + Math.floor(hash(i, 5, 42) * 5);
    if (x > 146 && x < 206) continue;
    pine(b, x, d.height + 4, 17 + Math.floor(hash(i, 6, 42) * 7), 9, 'pine', 1, i + 180);
  }
  for (const [x, y, w, h] of [
    [147, 197, 13, 9],
    [192, 196, 14, 10],
  ] as const) {
    blob(b, x, y, w, h, 'stone', 3);
    b.hline(x + 3, y + 1, w - 7, S('leaf', 4)).hline(x + 5, y + 2, w - 8, S('leaf', 3));
  }
}

// ── The ground ────────────────────────────────────────────────────────────

const DAIS = { x: 176, y: 121 } as const;

/** Flagstones: a jittered grid of cells; the nearest seed owns the pixel, the runner-up gives the joint. */
function flag(x: number, y: number): { id: number; joint: boolean; top: boolean } {
  const [cw, ch] = [15, 10];
  const gx = Math.floor(x / cw);
  const gy = Math.floor(y / ch);
  let best = 1e9;
  let second = 1e9;
  let id = 0;
  let by = 0;
  for (let j = gy - 1; j <= gy + 1; j++)
    for (let i = gx - 1; i <= gx + 1; i++) {
      const sx = (i + 0.2 + hash(i, j, 61) * 0.6) * cw;
      const sy = (j + 0.2 + hash(i, j, 62) * 0.6) * ch;
      const dist = Math.hypot(x - sx, (y - sy) * 1.5);
      if (dist < best) [second, best, id, by] = [best, dist, i * 97 + j, sy];
      else if (dist < second) second = dist;
    }
  return { id, joint: second - best < 1.5, top: second - best < 3 && y < by };
}

function ground(b: PixelBuffer, d: Interior): void {
  for (let y = 54; y < d.height; y++)
    for (let x = 0; x < d.width; x++) {
      // Moss: moonlit in the middle of the clearing, dark under the trees.
      const away = Math.hypot((x - DAIS.x) / 180, (y - 118) / 100);
      const n = smooth(x, y * 1.7, 22, 20) * 0.6 + smooth(x, y * 1.5, 8, 21) * 0.4 + (bayer(x, y) - 0.5) * 0.1 - away * 0.4 + 0.1;
      b.set(x, y, S('leaf', n > 0.56 ? 4 : n > 0.36 ? 3 : n > 0.16 ? 2 : 1));
      // Paving: whole round the dais and down the trail, broken further out.
      const onTrail = y > 130 && Math.abs(x - 176) < 15 + (smooth(0, y, 9, 23) - 0.5) * 5;
      const reach = Math.hypot((x - DAIS.x) / 104, (y - DAIS.y) / 58);
      const f = flag(x, y);
      const gone = hash(f.id, 1, 63);
      if (f.joint || !(onTrail ? true : reach < 0.62 + gone * 0.42 && gone > 0.05)) {
        if (f.joint && (onTrail || reach < 0.9)) b.shift(x, y, -1);
        continue;
      }
      const tone = hash(f.id, 2, 63);
      const grain = hash(x, y, 64);
      const step = 3 + (tone > 0.66 ? 1 : 0) + (f.top ? 1 : 0) - (grain < 0.05 ? 1 : 0) - (reach > 0.85 && !onTrail ? 1 : 0);
      b.set(x, y, S('stone', step));
      // Moss creeping over the stones.
      if (smooth(x, y, 6, 65) > 0.72 && bayer(x, y) < 0.7) b.set(x, y, S('leaf', 3));
    }
  // Under the gate's shadow, and the forest's.
  for (let y = 54; y < 62; y++) for (let x = 0; x < d.width; x++) if (y < 57 || bayer(x, y) < (62 - y) / 6) b.shift(x, y, -1);
  // Tufts, night flowers and glowing caps where nobody walks.
  for (let i = 0; i < 90; i++) {
    const x = 16 + Math.floor(hash(i, 1, 70) * (d.width - 32));
    const y = 64 + Math.floor(hash(i, 2, 70) * 128);
    if (Math.hypot((x - DAIS.x) / 104, (y - DAIS.y) / 58) < 0.95 || (Math.abs(x - 176) < 22 && y > 130)) continue;
    b.set(x, y, S('leaf', 5)).set(x + 2, y, S('leaf', 4)).set(x + 1, y - 1, S('leaf', 5)).set(x + 1, y, S('leaf', 2));
    if (i % 6 === 0) b.set(x + 1, y - 2, S('violet', 6)).set(x, y - 2, S('violet', 4)).set(x + 2, y - 2, S('violet', 4)).set(x + 1, y - 3, S('violet', 5));
  }
  for (const [x, y] of [
    [80, 72],
    [84, 74],
    [250, 66],
    [330, 142],
    [326, 145],
    [70, 186],
    [246, 188],
    [250, 190],
    [22, 134],
  ] as const) {
    b.vline(x + 1, y, 3, S('plaster', 4));
    b.hline(x, y - 1, 3, S('neon', 3)).set(x + 1, y - 2, S('neon', 4)).set(x, y + 3, S('leaf', 1)).set(x + 2, y + 3, S('leaf', 1));
  }
}

// ── The dais ──────────────────────────────────────────────────────────────

/** The dais's prop starts above its box, for the threads. */
const RISE = 12;
/** A glyph per token: an article's stroke, the owl's face, an open eye, a hook that points back. */
const GLYPHS = [
  ['.#.', '###', '.#.', '.#.', '.##'],
  ['#.#', '#.#', '...', '.#.', '.#.'],
  ['.#.', '#.#', '###', '#.#', '.#.'],
  ['##.', '..#', '.#.', '...', '.#.'],
] as const;
const STONES = [
  { x: 22, y: 21 },
  { x: 41, y: 17 },
  { x: 60, y: 17 },
  { x: 79, y: 21 },
] as const;
const ASK_FRAMES = 3;
export const DAIS_FRAMES = STONES.length * ASK_FRAMES;

/** Two rounds of stone with a ring of runes, and the four standing stones, one asking. */
const dais = (k: number) => (b: PixelBuffer) => {
  const cx = 50;
  const top = RISE + 19;
  const tier = (cy: number, rx: number, ry: number, high: number, step: number) => {
    for (let y = 0; y < b.height; y++)
      for (let x = 0; x < b.width; x++) {
        const face = inEllipse(x, y, cx, cy, rx, ry);
        if (face) {
          const a = Math.atan2((y + 0.5 - cy) * (rx / ry), x + 0.5 - cx);
          const rad = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
          // Wedges of paving, lit at the rim that faces the moon.
          const wedge = ((a / Math.PI) * 9 + 18) % 1;
          let s = step + (hash(Math.floor((a / Math.PI) * 9 + 18), step, 71) > 0.6 ? 1 : 0);
          if (rad > 0.75 && wedge < 0.09) s -= 1;
          if (rad > 0.95 && y < cy) s += 2;
          else if (rad > 0.95) s += 1;
          if (hash(x, y, 72) < 0.04) s -= 1;
          b.set(x, y, S('stone', s));
        } else if (y > cy && inEllipse(x, y - high, cx, cy, rx, ry)) {
          // The riser, in blocks.
          const block = Math.floor((x + (step % 2) * 4) / 9);
          const joint = (x + (step % 2) * 4) % 9 === 0;
          b.set(x, y, S('stone', (joint ? 1 : 2) + (hash(block, step, 73) > 0.6 && !joint ? 1 : 0)));
        }
      }
  };
  tier(top + 1, 50, 18, 6, 3);
  tier(top - 2, 40, 13, 4, 4);
  // Moss on the lower riser.
  for (let x = 6; x < 94; x++) {
    if (smooth(x, 0, 6, 74) < 0.55) continue;
    for (let y = b.height - 1; y > top; y--)
      if (b.isSolid(x, y)) {
        b.set(x, y, S('leaf', 2)).set(x, y - 1, S('leaf', 3));
        break;
      }
  }
  // The ring of runes, cut in the upper round: a groove, and signs that glow.
  for (let i = 0; i < 220; i++) {
    const a = (i / 220) * Math.PI * 2;
    b.set(Math.round(cx + Math.cos(a) * 35), Math.round(top - 2 + Math.sin(a) * 10.5), S('neon', 3));
  }
  for (let i = 0; i < 20; i++) {
    const a = ((i + 0.5) / 20) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(a) * 31);
    const y = Math.round(top - 2 + Math.sin(a) * 8.6);
    b.set(x, y, S('neon', 5)).set(x + (i % 2 ? 1 : -1), y, S('neon', 4));
    if (i % 3 === 0) b.set(x, y - 1, S('neon', 4));
  }
  const ask = Math.floor(k / ASK_FRAMES);
  const phase = k % ASK_FRAMES;
  const weights = TRIAL_DATA.heads[0]!.causal.weights[ask]!;
  STONES.forEach((s, i) => {
    const sx = s.x - 5;
    const sy = s.y - 6 + RISE;
    const seen = i <= ask;
    const w = weights[i]!;
    // Its shadow, then the stone: a leaning slab with a lit edge.
    for (let x = 0; x < 13; x++) b.shift(sx + x, sy + 16, -1).shift(sx + x, sy + 17, x > 2 && x < 11 ? -1 : 0);
    for (let y = 0; y < 16; y++) {
      const inset = y === 0 ? 3 : y < 3 ? 1 : 0;
      for (let x = inset; x < 11 - inset; x++) b.set(sx + x, sy + y, S('stone', x === inset ? 7 : x < inset + 2 || y === 0 ? 6 : x > 8 - inset ? 3 : 5));
    }
    b.hline(sx, sy + 15, 11, S('stone', 2));
    // Its rune: dark when the mask hides it, cyan when it may be seen, gold as strong as the look it gets.
    const lit = phase > 0 && w > 0;
    const ink = !seen ? S('stone', 2) : i === ask && phase === 0 ? S('neon', 6) : lit && w > 0.5 ? S('gold', phase === 2 ? 6 : 5) : lit ? S('neon', 5) : S('neon', 3);
    b.rect(sx + 3, sy + 4, 5, 9, S('stone', 1));
    GLYPHS[i]!.forEach((row, gy) => [...row].forEach((c, gx) => c === '#' && b.set(sx + 4 + gx, sy + 6 + gy, ink)));
    if (i === ask) b.hline(sx + 3, sy - 1, 5, S('neon', phase === 0 ? 6 : 5));
  });
  // The threads: from the stone that asks to each it sees, a hanging arc, thicker for a larger weight.
  if (phase > 0)
    STONES.forEach((s, i) => {
      if (i >= ask) return;
      const w = weights[i]!;
      const from = STONES[ask]!;
      const n = Math.abs(from.x - s.x) * 2;
      const rise = 3 + (ask - i) * 3;
      const until = phase === 1 ? 0.55 : 1;
      for (let q = 0; q <= n * until; q++) {
        const t = q / n;
        const x = Math.round(from.x + (s.x - from.x) * t);
        const y = Math.round(from.y + (s.y - from.y) * t - 7 + RISE - Math.sin(t * Math.PI) * rise);
        if (w > 0.5) b.set(x, y, S('gold', 6)).set(x, y + 1, S('gold', 4));
        else if (q % 4 < 2) b.set(x, y, S('gold', 4));
      }
    });
};

// ── The furniture ─────────────────────────────────────────────────────────

/** The four owls: what each one wears on its breast, and how tall it stands. */
const OWLS = [
  { x: 1, base: 41, high: 37, ramp: 'neon' },
  { x: 16, base: 47, high: 40, ramp: 'rose' },
  { x: 32, base: 47, high: 40, ramp: 'gold' },
  { x: 47, base: 41, high: 37, ramp: 'violet' },
] as const;

/** The Four Totems: carved posts, each an owl over a smaller mask, one with its eyes wide open. */
const fourTotems = (k: number) => (b: PixelBuffer) => {
  OWLS.forEach((o, i) => {
    const awake = i === k;
    const x = o.x;
    const y = o.base - o.high;
    // The post, bark in grain, a ring of small stones at its foot.
    cylinder(b, x + 1, y + 6, 10, o.high - 6, 'wood', 2);
    for (let yy = y + 20; yy < o.base; yy++) for (let xx = x + 1; xx < x + 11; xx++) if (hash(xx, yy >> 2, 80 + i) < 0.12) b.shift(xx, yy, -1);
    // The head: tufts, a pale face, two ringed eyes and a beak.
    b.rect(x, y + 3, 12, 13, S('wood', 3)).vline(x, y + 4, 11, S('wood', 5)).vline(x + 11, y + 4, 11, S('wood', 1)).hline(x + 1, y + 3, 10, S('wood', 5));
    for (const [ex, dir] of [[x, 1], [x + 11, -1]] as const) b.vline(ex, y, 4, S('wood', 5)).vline(ex + dir, y + 1, 3, S('wood', 4)).set(ex + dir * 2, y + 2, S('wood', 4));
    for (const ex of [x + 1, x + 7]) {
      b.rect(ex, y + 6, 4, 5, S('wheat', 2)).hline(ex, y + 5, 4, S('wood', 1));
      if (awake) b.rect(ex, y + 6, 4, 4, S('gold', 4)).rect(ex + 1, y + 7, 2, 2, S('ink', 0)).set(ex + 1, y + 7, S('gold', 6));
      else b.hline(ex, y + 8, 4, S('wood', 0)).hline(ex, y + 9, 4, S('wheat', 1));
    }
    b.rect(x + 5, y + 9, 2, 4, S('gold', 2)).set(x + 5, y + 9, S('gold', 3));
    // Wings folded at the sides, feathers down the breast, and the owl's own mark.
    for (let f = 0; f < 3; f++) {
      b.hline(x + 2, y + 18 + f * 3, 8, S('wood', 1));
      for (let g = 0; g < 4; g++) b.set(x + 2 + g * 2 + (f % 2), y + 17 + f * 3, S('wood', 5));
      b.vline(x, y + 17 + f * 3, 2, S('wood', 4)).vline(x + 11, y + 17 + f * 3, 2, S('wood', 1));
    }
    b.rect(x + 4, y + 18, 4, 4, S(o.ramp, awake ? 5 : 3)).set(x + 4, y + 18, S('wood', 2)).set(x + 7, y + 18, S('wood', 2)).set(x + 4, y + 21, S('wood', 2)).set(x + 7, y + 21, S('wood', 2));
    // The smaller mask below, asleep.
    const m = y + 28;
    b.hline(x + 1, m - 1, 10, S('wood', 0)).hline(x + 1, m, 10, S('wood', 5));
    b.rect(x + 3, m + 2, 2, 2, S('wood', 0)).rect(x + 7, m + 2, 2, 2, S('wood', 0)).set(x + 5, m + 4, S('wood', 5)).set(x + 6, m + 4, S('wood', 5));
    // A teal cloth tied round, as on the map.
    b.rect(x, y + 25, 12, 2, S('cloth', 4)).hline(x, y + 26, 12, S('cloth', 2)).rect(x + 9, y + 27, 2, 4, S('cloth', 3));
    b.hline(x - 1, o.base - 1, 14, S('stone', 3)).hline(x, o.base - 2, 4, S('stone', 5)).hline(x + 7, o.base - 2, 4, S('stone', 4));
  });
};

const FIRE_FRAMES = 6;

/** The Torch Brazier: a stone foot, an iron bowl on three legs, and the fire. */
const torchBrazier = (k: number) => (b: PixelBuffer) => {
  // Three legs, a ring binding them.
  line(b, 7, 22, 4, 34, S('metal', 4));
  line(b, 8, 22, 5, 34, S('metal', 2));
  line(b, 24, 22, 27, 34, S('metal', 3));
  line(b, 23, 22, 26, 34, S('metal', 1));
  b.rect(15, 24, 2, 11, S('metal', 2)).hline(6, 29, 20, S('metal', 3));
  b.hline(3, 35, 4, S('stone', 3)).hline(14, 35, 4, S('stone', 3)).hline(25, 35, 4, S('stone', 3));
  // The fire: tongues that lean and rise, hotter to the core.
  const t = (k / FIRE_FRAMES) * Math.PI * 2;
  for (let y = 0; y < 19; y++) {
    const up = (18 - y) / 18;
    const sway = Math.sin(t + up * 4.5) * up * 3;
    const half = 9.5 * Math.sqrt(Math.max(0, 1 - up)) * (0.86 + 0.16 * Math.sin(t * 2 + y * 0.9)) * (up < 0.12 ? 0.9 : 1);
    for (let x = 0; x < 32; x++) {
      const u = Math.abs(x + 0.5 - 16 - sway) / Math.max(0.1, half);
      if (u > 1) continue;
      const heat = 1 - u * 0.8 - up * 0.55;
      b.set(x, y, S('molten', heat > 0.55 ? 7 : heat > 0.35 ? 6 : heat > 0.12 ? 5 : 4));
    }
  }
  // Sparks.
  for (let i = 0; i < 3; i++) {
    const p = (k + i * 2) % FIRE_FRAMES;
    b.set(9 + i * 6 + (p % 2), 9 - p, S('molten', 6));
  }
  // The bowl in front: hammered iron, its lip lit from inside, a pair of eyes cut through.
  for (let y = 16; y < 26; y++) {
    const half = 13 * Math.sqrt(1 - ((y - 16) / 11) ** 2);
    for (let x = Math.ceil(16 - half); x < 16 + half; x++) b.set(x, y, S('metal', x < 16 - half * 0.4 ? 4 : x > 16 + half * 0.5 ? 1 : 2));
  }
  b.hline(2, 15, 28, S('metal', 6)).hline(2, 16, 28, S('metal', 4)).hline(6, 15, 20, S('molten', 5));
  b.rect(11, 19, 3, 2, S('molten', 4)).rect(18, 19, 3, 2, S('molten', 4)).set(12, 19, S('molten', 6)).set(19, 19, S('molten', 6));
};

/** A rolled scroll seen from its end, its paper lit, tied with a ribbon. */
function scroll(b: PixelBuffer, x: number, y: number, w: number, ribbon: string): void {
  b.rect(x, y, w, 4, S('wheat', 4)).hline(x, y, w, S('wheat', 5)).hline(x, y + 3, w, S('wheat', 2));
  b.rect(x, y, 3, 4, S('wheat', 5)).set(x + 1, y + 1, S('wheat', 1)).set(x + 1, y + 2, S('wheat', 2)).set(x, y, S('wheat', 3)).set(x, y + 3, S('wheat', 1));
  b.vline(x + Math.floor(w * 0.6), y, 4, S(ribbon, 3)).set(x + Math.floor(w * 0.6), y, S(ribbon, 4));
}

/** The Scroll Cairn: boulders heaped against the pines, scrolls kept dry in their gaps. */
function scrollCairn(b: PixelBuffer, r: Rect): void {
  const at = (x: number, y: number) => [r.x + x, r.y + y] as const;
  shadow(b, r.x - 2, r.y + 38, 56, 12);
  const rock = (x: number, y: number, w: number, h: number, s: number) => {
    const [px, py] = at(x, y);
    b.ellipse(px - 1, py - 1, w + 2, h + 2, S('stone', 0));
    blob(b, px, py, w, h, 'stone', s);
  };
  rock(14, 1, 22, 15, 4);
  rock(4, 11, 24, 17, 4);
  rock(25, 12, 23, 16, 3);
  rock(-1, 25, 20, 19, 3);
  rock(32, 25, 21, 19, 4);
  rock(14, 25, 24, 20, 4);
  // The gaps between them, dark, with scrolls pushed in.
  for (const [x, y, w, c] of [
    [19, 13, 15, 'crimson'],
    [8, 24, 14, 'violet'],
    [30, 25, 15, 'cloth'],
    [21, 37, 13, 'crimson'],
  ] as const) {
    const [px, py] = at(x, y);
    b.rect(px - 1, py - 1, w + 2, 6, S('stone', 0));
    scroll(b, px, py, w, c);
  }
  // One left open over the top stone, its lines of ink, and moss.
  const [ox, oy] = at(19, 2);
  b.rect(ox, oy, 11, 8, S('wheat', 5)).hline(ox - 1, oy, 13, S('wheat', 3)).hline(ox - 1, oy + 8, 13, S('wheat', 3));
  for (const y of [2, 4, 6]) b.hline(ox + 2, oy + y, y === 6 ? 4 : 7, S('ink', 2));
  for (const [x, y] of [
    [5, 13],
    [46, 28],
    [1, 29],
    [36, 14],
  ] as const) {
    const [px, py] = at(x, y);
    b.hline(px, py, 5, S('leaf', 4)).hline(px + 1, py + 1, 3, S('leaf', 3));
  }
}

/** The Feather Ledger: a great stump, the ledger open on it, an owl's quill, and the owl on a snag behind. */
function featherLedger(b: PixelBuffer, r: Rect): void {
  const { x, y } = r;
  shadow(b, x - 2, y + 38, r.w + 4, 12);
  // The snag and its small owl.
  b.rect(x + 37, y + 9, 6, 22, S('wood', 1)).vline(x + 37, y + 9, 22, S('wood', 3)).set(x + 38, y + 8, S('wood', 2)).set(x + 41, y + 7, S('wood', 2)).set(x + 41, y + 8, S('wood', 2));
  b.hline(x + 43, y + 15, 4, S('wood', 2)).set(x + 46, y + 14, S('wood', 2));
  b.ellipse(x + 35, y - 3, 10, 12, S('ink', 0));
  b.ellipse(x + 36, y - 2, 8, 10, S('plaster', 3)).rect(x + 38, y + 3, 4, 4, S('plaster', 4));
  b.set(x + 36, y - 2, S('plaster', 3)).set(x + 43, y - 2, S('plaster', 2));
  b.rect(x + 37, y, 2, 2, S('gold', 5)).rect(x + 41, y, 2, 2, S('gold', 5)).set(x + 38, y + 1, S('ink', 0)).set(x + 41, y + 1, S('ink', 0)).set(x + 40, y + 2, S('gold', 3));
  // The stump: bark in ridges, roots gripping the ground, rings on its face.
  for (let yy = y + 24; yy < y + 44; yy++) {
    const flare = yy > y + 38 ? (yy - y - 38) * 1.3 : 0;
    for (let xx = Math.round(x + 5 - flare); xx < x + 41 + flare; xx++) {
      const u = (xx - x) / 46;
      b.set(xx, yy, S('wood', (u < 0.25 ? 3 : u < 0.7 ? 2 : 1) - (hash(xx, yy >> 3, 90) < 0.25 ? 1 : 0)));
    }
  }
  b.ellipse(x + 4, y + 17, 38, 14, S('wood', 2));
  b.ellipse(x + 5, y + 17, 36, 12, S('wood', 5));
  b.ellipse(x + 9, y + 19, 28, 8, S('wood', 4));
  b.ellipse(x + 14, y + 20, 18, 5, S('wood', 5));
  // The ledger: two pages, columns of marks, a ribbon.
  b.rect(x + 9, y + 14, 25, 11, S('crimson', 2));
  b.rect(x + 10, y + 13, 11, 10, S('plaster', 5)).rect(x + 22, y + 13, 11, 10, S('plaster', 4)).vline(x + 21, y + 13, 10, S('plaster', 2));
  for (let i = 0; i < 4; i++) b.hline(x + 12, y + 15 + i * 2, 5, S('ink', 2)).set(x + 19, y + 15 + i * 2, S('cloth', 3)).hline(x + 24, y + 15 + i * 2, i === 3 ? 3 : 7, S('ink', 2));
  b.vline(x + 21, y + 23, 4, S('crimson', 4));
  // The quill, standing in its ink.
  b.rect(x + 3, y + 20, 5, 5, S('metal', 2)).hline(x + 3, y + 20, 5, S('metal', 5));
  for (let i = 0; i < 16; i++) {
    const fx = x + 6 + Math.round(i * 0.35);
    const fy = y + 19 - i;
    b.set(fx, fy, S('plaster', 5));
    if (i > 4) b.set(fx - 1, fy, S('plaster', i % 4 === 0 ? 2 : 4)).set(fx + 1, fy, S('plaster', 3));
    if (i > 7 && i < 14) b.set(fx - 2, fy, S('plaster', 3)).set(fx + 2, fy, S('wood', 4));
  }
}

/** The Lantern Lectern: a lectern of rough boards, a book, and a lantern on a crook. */
function lanternLectern(b: PixelBuffer): void {
  // The crook and its lantern.
  b.vline(29, 3, 33, S('wood', 4)).vline(30, 3, 33, S('wood', 2)).hline(24, 1, 5, S('wood', 4)).set(29, 2, S('wood', 4)).set(28, 1, S('wood', 5)).set(23, 2, S('wood', 3));
  b.vline(23, 3, 2, S('metal', 5)).hline(21, 5, 5, S('metal', 5)).rect(20, 6, 7, 7, S('metal', 2)).rect(21, 6, 5, 7, S('gold', 4)).rect(22, 7, 3, 5, S('gold', 5)).rect(23, 8, 1, 3, S('gold', 6)).hline(20, 13, 7, S('metal', 4));
  // The foot and the stem.
  b.rect(10, 22, 6, 12, S('wood', 2)).vline(10, 22, 12, S('wood', 4)).vline(15, 22, 12, S('wood', 1));
  b.rect(5, 33, 16, 3, S('wood', 2)).hline(5, 33, 16, S('wood', 4));
  // The sloping top, the open book on it.
  for (let y = 0; y < 9; y++) b.hline(2 - (y >> 2), 15 + y, 22 + (y >> 1), S('wood', y === 8 ? 1 : 3));
  b.hline(2, 14, 22, S('wood', 5)).hline(0, 23, 26, S('wood', 4));
  b.rect(3, 13, 9, 9, S('plaster', 5)).rect(13, 13, 9, 9, S('plaster', 4)).vline(12, 14, 8, S('plaster', 2)).hline(3, 22, 19, S('violet', 3));
  for (let i = 0; i < 3; i++) b.hline(4, 15 + i * 2, 6, S('ink', 2)).hline(14, 15 + i * 2, i === 2 ? 4 : 7, S('ink', 2));
}

/** The Proving Slab: a table of stone, a causal mask chalked on it, its lower triangle filled in. */
function provingSlab(b: PixelBuffer): void {
  // Two footing stones.
  for (const x of [5, 36]) b.rect(x, 18, 11, 10, S('stone', 2)).vline(x, 18, 10, S('stone', 4)).hline(x, 27, 11, S('stone', 1)).vline(x + 10, 18, 10, S('stone', 1));
  b.rect(16, 18, 20, 8, S('ink', 1));
  // The slab, chipped at its corners.
  b.rect(0, 1, 52, 14, S('stone', 5)).hline(1, 0, 50, S('stone', 7)).rect(0, 15, 52, 5, S('stone', 3)).hline(0, 15, 52, S('stone', 6)).hline(0, 19, 52, S('stone', 1));
  for (let x = 0; x < 52; x++) for (let y = 1; y < 15; y++) if (smooth(x, y, 6, 95) > 0.66 && bayer(x, y) < 0.6) b.shift(x, y, -1);
  for (const [x, y] of [[0, 1], [51, 1], [51, 2], [0, 19], [51, 19], [50, 19]] as const) b.set(x, y, 0);
  b.set(20, 16, S('stone', 1)).set(21, 17, S('stone', 1)).set(21, 18, S('stone', 1)).set(41, 16, S('stone', 1)).set(40, 17, S('stone', 1));
  // The mask: four rows, four columns; what may be seen is chalked in, and where each token looks most, in gold.
  TRIAL_DATA.heads[0]!.causal.weights.forEach((row, i) =>
    row.forEach((w, j) => {
      const [x, y] = [17 + j * 5, 2 + i * 3];
      b.rect(x, y, 4, 2, j > i ? S('stone', 3) : w === Math.max(...row) ? S('gold', 4) : S('plaster', 5));
    }),
  );
  // Working in the margins, two sticks of chalk, and a mason's hammer.
  for (const [x, y, w] of [[4, 3, 7], [4, 6, 5], [4, 9, 8], [41, 4, 6]] as const) b.hline(x, y, w, S('plaster', 4));
  b.hline(41, 11, 5, S('plaster', 5)).hline(42, 13, 4, S('crimson', 4));
  line(b, 40, 9, 47, 7, S('wood', 4));
  b.rect(47, 5, 3, 4, S('metal', 5)).vline(49, 5, 4, S('metal', 3));
}

const BANNER_FRAMES = 6;

/** The Herald's Rostrum: two steps of stone, a speaking stand, and a banner with the owl's eyes that stirs. */
const heraldsRostrum = (k: number) => (b: PixelBuffer) => {
  // The pole and the banner.
  b.vline(5, 1, 25, S('wood', 5)).vline(6, 1, 25, S('wood', 2)).rect(4, 0, 4, 2, S('gold', 3));
  const t = (k / BANNER_FRAMES) * Math.PI * 2;
  const EYES = ['.####..####.', '#....##....#', '#.##.##.##.#', '#....##....#', '.####gg####.', '.....gg.....'];
  for (let x = 0; x < 20; x++) {
    const dy = Math.round(Math.sin(t - x * 0.35) * (x / 19) * 1.3);
    const fold = Math.cos(t - x * 0.35) * Math.min(1, x / 8);
    // A swallow tail at the free end.
    const long = 13;
    for (let y = 0; y < long; y++) {
      if (x > 16 && Math.abs(y - 6) < (x - 16) * 1.4) continue;
      const mark = EYES[y - 4]?.[x - 3];
      const ink = y === 0 || y === long - 1 ? S('gold', 3) : mark && mark !== '.' ? S('gold', mark === 'g' ? 3 : 4) : S('crimson', 3 + (fold > 0.5 ? 1 : fold < -0.5 ? -1 : 0));
      b.set(7 + x, 2 + dy + y, ink);
    }
  }
  // The steps.
  b.rect(2, 23, 30, 5, S('stone', 5)).hline(2, 23, 30, S('stone', 7)).rect(2, 28, 30, 3, S('stone', 3));
  b.rect(0, 30, 34, 2, S('stone', 5)).hline(0, 30, 34, S('stone', 6)).rect(0, 32, 34, 4, S('stone', 2)).hline(0, 35, 34, S('stone', 1));
  for (const x of [10, 21]) b.vline(x, 28, 2, S('stone', 1));
  for (const x of [6, 17, 28]) b.vline(x, 32, 3, S('stone', 1));
  // The speaking stand, a sheet of notes on it.
  b.rect(22, 20, 7, 6, S('wood', 3)).vline(22, 20, 6, S('wood', 5)).vline(28, 20, 6, S('wood', 1)).rect(20, 18, 11, 2, S('wood', 5)).rect(22, 17, 7, 2, S('plaster', 5));
};

export function buildTrial(d: Interior): InteriorArt {
  const b = new PixelBuffer(d.width, d.height);
  const box = (id: string) => d.points.find((p) => p.id === id)!.box;
  sky(b, d);
  ground(b, d);
  forest(b, d);
  edges(b, d);
  scrollCairn(b, box('scroll-cairn'));
  featherLedger(b, box('feather-ledger'));

  const props: InteriorProp[] = [];
  const moving = (r: Rect, baseY: number, paint: (k: number) => (b: PixelBuffer) => void, n: number, frameMs: number) => {
    const frames = Array.from({ length: n }, (_, k) => {
      const f = new PixelBuffer(r.w, r.h);
      paint(k)(f);
      return f;
    });
    props.push(n > 1 ? { buf: frames[0]!, frames, frameMs, x: r.x, y: r.y, baseY } : { buf: frames[0]!, x: r.x, y: r.y, baseY });
  };
  const at = (id: string, paint: (k: number) => (b: PixelBuffer) => void, n = 1, frameMs = 0) => {
    const r = box(id);
    shadow(b, r.x - 3, r.y + r.h - 6, r.w + 6, 10);
    moving(r, r.y + r.h, paint, n, frameMs);
  };
  const dz = box('gazing-circle');
  shadow(b, dz.x - 4, dz.y + 4, dz.w + 8, dz.h + 4);
  moving({ x: dz.x, y: dz.y - RISE, w: dz.w, h: dz.h + RISE }, dz.y + dz.h - 14, dais, DAIS_FRAMES, 420);
  at('four-totems', fourTotems, OWLS.length, 1100);
  for (const o of OWLS) shadow(b, box('four-totems').x + o.x - 4, box('four-totems').y + o.base - 5, 20, 9);
  at('torch-brazier', torchBrazier, FIRE_FRAMES, 130);
  at('lantern-lectern', () => lanternLectern);
  at('proving-slab', () => provingSlab);
  at('heralds-rostrum', heraldsRostrum, BANNER_FRAMES, 220);
  // The Owl Arbiter's own shadow, where they stand.
  shadow(b, 166, 78, 20, 7);

  const brazier = box('torch-brazier');
  const lectern = box('lantern-lectern');
  const totems = box('four-totems');
  const fire = { x: brazier.x + 16, y: brazier.y + 12, radius: 64, intensity: 0.6, color: FIRE };
  const lights: Light[] = [
    // The moon through the gate, the ring of runes, the brazier, the lantern, and the totems' eyes.
    { x: 176, y: 66, radius: 190, intensity: 0.42, color: MOON },
    { x: dz.x + dz.w / 2, y: dz.y + 18, radius: 74, intensity: 0.34, color: RUNE },
    fire,
    { x: lectern.x + 23, y: lectern.y + 10, radius: 40, intensity: 0.45, color: LAMP },
    { x: totems.x + 30, y: totems.y + 12, radius: 46, intensity: 0.3, color: LAMP },
  ];
  return { base: b, props, lights, flicker: [fire], grade: { ambient: -1, tint: [0.94, 0.98, 1.1], lightSteps: 2, glow: 0.18 } };
}

// ── The Owl Arbiter (18×28) ───────────────────────────────────────────────

/**
 * The judge of the dais: an owl mask with tufts and ringed eyes raised over
 * the brow, silver hair, a ruff of pale down, and a long cloak of violet
 * feathers in rows, closed by a gold clasp.
 */
const LEGEND: Readonly<Record<string, readonly [string, number]>> = {
  k: ['ink', 1], o: ['ink', 0], E: ['ink', 0],
  M: ['wood', 5], m: ['wood', 3], n: ['wood', 2], W: ['wheat', 5], w: ['wheat', 3], g: ['gold', 3], G: ['gold', 6], y: ['gold', 4],
  h: ['skin', 2], H: ['skin', 3], s: ['skin', 1],
  P: ['plaster', 5], p: ['plaster', 4], q: ['plaster', 2],
  F: ['violet', 4], f: ['violet', 3], d: ['violet', 2], L: ['violet', 6],
};

const STAND = [
  '...k..........k...',
  '..kMk........kMk..',
  '..kMMkkkkkkkkMMk..',
  '..kmMMMmMMmMMMmk..',
  '..kmWWWWmmWWWWmk..',
  '..kmWggWyyWggWmk..',
  '..kmWggWyyWggWmk..',
  '...kwWWwggwWWwk...',
  '...knmmnkknmmnk...',
  '...kpHHHHHHHHpk...',
  '...kpHEHHHHEHpk...',
  '...kpHHHssHHHpk...',
  '...kqphHHHHhpqk...',
  '..kpPpPPPPPPpPpk..',
  '.kFpPPpPPPPpPPpFk.',
  '.kfFqpPPyyPPpqFfk.',
  '.kLFdFLFyyFLFdFLk.',
  '.kFfdfFfddfFfdfFk.',
  '.kdFLFdFLLFdFLFdk.',
  '.kdfFfdfFFfdfFfdk.',
  '.kLFdFLFddFLFdFLk.',
  '.kFfdfFfddfFfdfFk.',
  '.kdFLFdFLLFdFLFdk.',
  '.kdfFfdfFFfdfFfdk.',
  '.kdfdfdfddfdfdfdk.',
  '..kdkdkkddkkdkdk..',
  '....koook.koook...',
  '....kkkkk.kkkkk...',
];

/** The mask drawn down over the face, its eyes alight; the silver hair shows behind the tufts. */
const MASKED = [
  '..................',
  '..................',
  '......kkkkkk......',
  '...k.kpPPPPpk.k...',
  '..kMkpPPppPPpkMk..',
  '..kMMkkkkkkkkMMk..',
  '..kmMMMmMMmMMMmk..',
  '..kmWWWWmmWWWWmk..',
  '..kmWGGWyyWGGWmk..',
  '..kmWGGWyyWGGWmk..',
  '...kwWWwggwWWwk...',
  '...knmmnggnmmnk...',
  '...kqnmmnnmmnqk...',
  ...STAND.slice(13),
];

function grid(rows: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(18, 28);
  if (rows.length !== 28) throw new Error(`owl-arbiter has ${rows.length} rows`);
  rows.forEach((row, y) => {
    if (row.length !== 18) throw new Error(`owl-arbiter row ${y} is ${row.length} wide`);
    [...row].forEach((ch, x) => {
      const ink = LEGEND[ch];
      if (ink) b.set(x, y, R(ink[0], ink[1]));
    });
  });
  return b;
}

/** Idle frames: standing, breathing, blinking, and the mask lowered, its eyes alight. */
export function owlArbiterFrames(): PixelBuffer[] {
  const breathe = ['..................', ...STAND.slice(0, 20), ...STAND.slice(21)];
  const blink = STAND.map((r, i) => (i === 10 ? '...kpHhHHHHhHpk...' : r));
  return [STAND, breathe, STAND, blink, STAND, STAND, MASKED, MASKED, MASKED, STAND].map(grid);
}
