import type { Interior, Rect } from '../../../content/interiors';
import { bayer, hash2, valueNoise } from '../../noise';
import { PixelBuffer } from '../../pixel';
import type { Light } from '../compose';
import { blob, clump, line, R, tube } from '../kit';
import type { InteriorArt, InteriorProp } from './library';

/**
 * The Moonwell (docs/proposals/w2-well-adaptive.md, §5 and §6; ADR 0035).
 *
 * A glade with no sky: great pines close over it, and all its light comes from
 * below, out of the well of the World 02 map. The basin stands under its
 * crescent arch in rings of wet paving; letters rise through the water and
 * drift off it, the text a model is pretrained on. In the east a silver cup
 * brims with another water, amber, that runs down a channel cut in the stones
 * and stains the edge of the pool, where the old letters fade: fine-tuning,
 * and what it costs.
 *
 * Four things move: the water, its letters and the stain; the cup, dripping;
 * the bottles, glinting in turn; and the rings that spread in the Echo Stone.
 * Every piece of furniture is drawn at its point's box (interiors.ts), so the
 * art and the stage line up.
 */
const WATER = [95, 225, 225] as const;
const AMBER = [255, 185, 90] as const;

/** A step of a ramp, never below 0 (a negative step would count from the top of the ramp). */
const S = (ramp: string, step: number) => R(ramp, Math.max(0, Math.floor(step)));

/** The water's centre on the floor, and the paving's proportions round it. */
const POOL = { x: 160, y: 77 } as const;
const FLAT = 1.72;

const inEllipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;

/** Darken softly under something standing: one step at the rim, two in the core. */
function shadow(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  for (const [rx, ry] of [
    [w / 2, h / 2],
    [w * 0.32, h * 0.3],
  ] as const)
    for (let yy = Math.floor(y); yy < y + h; yy++) for (let xx = Math.floor(x); xx < x + w; xx++) if (inEllipse(xx, yy, x + w / 2, y + h / 2, rx, ry)) b.shift(xx, yy, -1);
}

// ── The pines ─────────────────────────────────────────────────────────────

/** A great pine: tiers of drooping boughs, each over the one below, dark within and lit along the fringe, where the well shines up. */
function pine(b: PixelBuffer, cx: number, foot: number, h: number, half: number, lit: number, seed: number): void {
  const tiers = Math.max(3, Math.round(h / 12));
  const toWell = Math.sign(POOL.x - cx) || 1;
  for (let i = tiers - 1; i >= 0; i--) {
    const top = foot - h + (i * h) / (tiers + 0.6);
    const deep = (h / tiers) * 1.5;
    const w1 = Math.round(half * (0.34 + (0.66 * (i + 1)) / tiers));
    for (let x = -w1; x <= w1; x++) {
      const u = Math.abs(x) / w1;
      // The bough falls away from the trunk; its fringe hangs in points four pixels wide.
      const from = top + deep * 0.8 * u ** 1.15;
      const point = 3 - Math.abs(((x + seed + i * 2 + 400) % 5) - 2) * 1.3;
      const to = top + deep * (0.78 + 0.22 * u) + point;
      const facing = x * toWell > -w1 * 0.2;
      for (let y = Math.ceil(from); y <= to; y++) {
        const up = to - y;
        let s = up < 1 ? 2 : up < 3 ? (facing ? 3 : 2) : 1;
        if (up < 2 && facing) s += lit;
        if (y - from < 1.2) s = 2;
        if (up >= 3 && (x * 2 + y + seed) % 7 === 0) s += 1;
        b.set(cx + x, y, S('pine', s));
      }
      // The shade it throws on the bough below.
      for (let y = Math.floor(to) + 1; y < to + 3; y++) if (b.isSolid(cx + x, y)) b.shift(cx + x, y, -2);
    }
  }
}

function forest(b: PixelBuffer, d: Interior): void {
  // No sky: ink, and the well's haze hanging between the far trunks.
  for (let y = 0; y < 58; y++)
    for (let x = 0; x < d.width; x++) {
      const haze = 1.25 - Math.hypot((x - POOL.x) / 118, (y - 56) / 60) + (valueNoise(x, y * 2, 18, 5) - 0.5) * 0.5 + (bayer(x, y) - 0.5) * 0.3;
      b.set(x, y, haze > 0.95 ? S('cloth', 2) : haze > 0.62 ? S('cloth', 1) : haze > 0.28 ? S('cloth', 0) : S('pine', 0));
    }
  for (let i = 0; i < 34; i++) {
    const x = Math.round(i * 9.6 + hash2(i, 1, 6) * 7);
    const w = 2 + Math.floor(hash2(i, 2, 6) * 3);
    for (let y = 0; y < 56; y++) {
      const near = Math.abs(x - POOL.x) < 74;
      b.rect(x, y, w, 1, S('pine', near ? 1 : 0));
      if (near && y > 14 && bayer(x, y) < 0.6) b.set(x < POOL.x ? x + w - 1 : x, y, S('cloth', 2));
    }
  }
  // The near pines, their feet along the clearing's edge; the two by the arch stand back from it.
  for (const [x, foot, h, half, lit] of [
    [104, 50, 58, 20, 1], [216, 50, 60, 20, 1], [84, 54, 66, 21, 1], [238, 53, 64, 21, 1],
    [-2, 56, 70, 24, 0], [30, 50, 64, 24, 0], [62, 54, 70, 22, 1], [262, 52, 68, 23, 1], [292, 51, 66, 24, 0], [322, 56, 70, 24, 0],
  ] as const) {
    b.rect(x - 3, foot - 8, 6, 12, S('wood', 0)).vline(x + (x < POOL.x ? 2 : -3), foot - 8, 12, S('wood', 2));
    pine(b, x, foot, h, half, lit, Math.abs(x) + 3);
  }
}

/** The forest closing at the sides and the south: boughs and ferns that hang into the glade. */
function edges(b: PixelBuffer, d: Interior): void {
  for (let i = 0; i < 6; i++)
    for (const side of [0, 1]) {
      const x = side ? d.width + 5 - Math.floor(hash2(i, 1, 40) * 5) : -5 + Math.floor(hash2(i, 2, 40) * 5);
      const foot = 92 + i * 25;
      shadow(b, x - 18, foot - 6, 36, 11);
      pine(b, x, foot, 44, 17, i < 3 ? 1 : 0, i * 2 + side + 140);
    }
  for (let i = 0; i < 17; i++) {
    const x = 8 + i * 20 + Math.floor(hash2(i, 5, 42) * 6);
    if (x > 126 && x < 196) continue;
    pine(b, x, d.height + 14, 30 + Math.floor(hash2(i, 6, 42) * 6), 13, 1, i + 180);
  }
  // Two mooring posts at the head of the trail's gate, bound with rope.
  for (const x of [139, 176]) {
    shadow(b, x - 2, 202, 10, 6);
    b.rect(x, 191, 5, 15, S('wood', 3)).vline(x, 191, 15, S('wood', 5)).vline(x + 4, 191, 15, S('wood', 1)).hline(x, 190, 5, S('wood', 5)).hline(x + 1, 189, 3, S('wood', 6));
    b.rect(x, 195, 5, 3, S('sand', 2)).hline(x, 196, 5, S('sand', 1)).hline(x, 195, 5, S('sand', 3));
  }
}

function fern(b: PixelBuffer, x: number, y: number, seed: number, lit: number): void {
  for (let f = 0; f < 5; f++) {
    const a = (-0.15 - f * 0.2 + (hash2(f, seed, 8) - 0.5) * 0.1) * Math.PI;
    const long = 7 + hash2(f, seed, 9) * 3;
    for (let i = 1; i < long; i++) {
      const px = Math.round(x + Math.cos(a) * i);
      const py = Math.round(y + Math.sin(a) * i * 0.85 + (i * i) / 22);
      b.set(px, py, S('leaf', 3 + lit)).set(px, py + 1, S('leaf', 1 + (i % 2)));
      if (i % 2) b.set(px, py - 1, S('leaf', 2 + lit));
    }
  }
}

// ── The ground ────────────────────────────────────────────────────────────

/** Rings of paving round the basin: which ring, which stone of it, and whether the pixel is a joint. */
function ringStone(x: number, y: number): { ring: number; id: number; joint: boolean; top: boolean } {
  const dx = x + 0.5 - POOL.x;
  const dy = (y + 0.5 - POOL.y - 4) * FLAT;
  const rad = Math.hypot(dx, dy);
  const ring = Math.floor((rad - 44) / 13);
  const inRing = rad - 44 - ring * 13;
  const n = Math.round(((44 + ring * 13) * 6.28) / 19);
  const turn = ((Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1) * n + ring * 0.37;
  const u = turn % 1;
  return { ring, id: Math.floor(turn), joint: inRing < 1.6 || u < 1.5 / 19, top: dy > 0 ? inRing < 3.4 : inRing > 11.4 };
}

function ground(b: PixelBuffer, d: Interior): void {
  for (let y = 52; y < d.height; y++)
    for (let x = 0; x < d.width; x++) {
      const away = Math.hypot((x - POOL.x) / 190, (y - 100) / 120);
      const n = valueNoise(x, y * 1.7, 24, 20) * 0.6 + valueNoise(x, y * 1.5, 7, 21) * 0.4 + (bayer(x, y) - 0.5) * 0.12 - away * 0.3;
      b.set(x, y, n > 0.5 ? S('leaf', 3) : n > 0.26 ? S('leaf', 2) : S('pine', 1));

      const wet = valueNoise(x, y * 2.2, 13, 30) + (bayer(x, y) - 0.5) * 0.16;
      const q = ringStone(x, y);
      const kept = q.ring < 2 || (q.ring === 2 && hash2(q.id, 2, 31) < 0.72) || (q.ring === 3 && hash2(q.id, 3, 31) < 0.3);
      const onTrail = y > 118 && Math.abs(x + 0.5 - 160) < 17;
      const row = Math.floor((y + 2) / 9);
      const split = 160 + (row % 2 ? 4 : -5) + Math.floor(hash2(row, 7, 33) * 4);
      const lane = onTrail && !(kept && q.ring < 2);
      if (!lane && !(kept && q.ring >= -1 && q.ring < 4)) continue;
      const joint = lane ? (y + 2) % 9 === 0 || x === split || Math.abs(x + 0.5 - 160) > 16 : q.joint;
      if (joint) {
        b.set(x, y, valueNoise(x, y, 5, 34) > 0.52 ? S('leaf', 2) : S('stone', 1));
        continue;
      }
      const id = lane ? row * 2 + (x > split ? 1 : 0) + 900 : q.id + q.ring * 60;
      const top = lane ? (y + 2) % 9 === 1 : q.top && q.ring < 3;
      const step = 2 + (hash2(id, 4, 35) > 0.55 ? 1 : 0) + (top ? 1 : 0) - (hash2(x, y, 36) < 0.05 ? 1 : 0);
      b.set(x, y, S('stone', step));
      // Wet: the well's light lies on the stones in broken streaks, thinner further out.
      const far = Math.hypot(x - POOL.x, (y - POOL.y) * FLAT) / 150;
      if (y > 88 && wet > 0.68 + far * 0.2) b.set(x, y, S('cloth', wet > 0.8 + far * 0.2 ? 3 : 2));
      else if (valueNoise(x, y, 6, 37) > 0.78) b.set(x, y, S('leaf', 3));
    }
  // Dark along the foot of the pines.
  for (let y = 52; y < 64; y++) for (let x = 0; x < d.width; x++) if (Math.abs(x - 160) > 34 && (y < 57 || bayer(x, y) < (64 - y) / 7)) b.shift(x, y, -1);
  // Puddles in the moss, each with a rim and a glint of the well.
  for (const [x, y, w, h] of [
    [108, 158, 25, 9],
    [12, 146, 22, 8],
    [278, 128, 24, 8],
    [210, 136, 17, 6],
    [186, 184, 18, 6],
  ] as const) {
    b.ellipse(x - 1, y - 1, w + 2, h + 2, S('pine', 0)).ellipse(x, y, w, h, S('neon', 0));
    b.ellipse(x + 2, y + 1, w - 5, h - 3, S('neon', 1));
    b.hline(x + 5, y + 2, Math.floor(w / 3), S('neon', 3)).hline(x + 8, y + 4, Math.floor(w / 5), S('neon', 2));
  }
  // Ferns, tufts and pale caps where nobody walks.
  for (const [x, y, lit] of [
    [76, 72, 1], [234, 74, 1], [18, 80, 0], [300, 82, 0], [114, 146, 1], [206, 152, 0], [30, 158, 0], [254, 136, 1], [302, 150, 0], [118, 184, 0], [248, 190, 0], [40, 192, 0], [68, 140, 0],
  ] as const)
    fern(b, x, y, x, lit);
  for (let i = 0; i < 70; i++) {
    const x = 14 + Math.floor(hash2(i, 1, 70) * (d.width - 28));
    const y = 66 + Math.floor(hash2(i, 2, 70) * 124);
    if (Math.hypot(x - POOL.x, (y - POOL.y) * FLAT) < 92 || (Math.abs(x - 160) < 22 && y > 110)) continue;
    b.set(x, y, S('leaf', 4)).set(x + 2, y, S('leaf', 3)).set(x + 1, y - 1, S('leaf', 4)).set(x + 1, y, S('leaf', 1));
    if (i % 9 === 0) b.vline(x + 5, y - 1, 3, S('plaster', 3)).hline(x + 4, y - 2, 3, S('lagoon', 6)).set(x + 5, y - 3, S('lagoon', 7));
  }
}

/** The channel that brings the cup's amber to the pool, cut in the paving. */
function channel(b: PixelBuffer): void {
  const pts = [
    { x: 246, y: 126 }, { x: 238, y: 130 }, { x: 226, y: 126 }, { x: 214, y: 112 }, { x: 203, y: 98 }, { x: 196, y: 92 },
  ];
  tube(b, pts, 3.4, 'stone', 1);
  const at = (t: number) => {
    const k = Math.min(pts.length - 2, Math.floor(t));
    const [a, c] = [pts[k]!, pts[k + 1]!];
    return { x: a.x + (c.x - a.x) * (t - k), y: a.y + (c.y - a.y) * (t - k) };
  };
  for (let i = 0; i <= 400; i++) {
    const p = at((i / 400) * (pts.length - 1));
    const [x, y] = [Math.round(p.x), Math.round(p.y)];
    b.rect(x - 1, y - 1, 3, 2, S('gold', 3));
  }
  for (let i = 0; i <= 400; i++) {
    const p = at((i / 400) * (pts.length - 1));
    if (Math.floor(i / 14) % 3) b.set(Math.round(p.x), Math.round(p.y) - 1, S('gold', Math.floor(i / 14) % 3 === 1 ? 5 : 4));
  }
}

// ── The well ──────────────────────────────────────────────────────────────

const LETTERS: Readonly<Record<string, readonly string[]>> = {
  a: ['.#.', '#.#', '###', '#.#'],
  e: ['###', '##.', '#..', '###'],
  h: ['#.#', '#.#', '###', '#.#'],
  l: ['#..', '#..', '#..', '###'],
  n: ['##.', '#.#', '#.#', '#.#'],
  o: ['.#.', '#.#', '#.#', '.#.'],
  r: ['##.', '#.#', '##.', '#.#'],
  s: ['.##', '#..', '.##', '##.'],
  t: ['###', '.#.', '.#.', '.#.'],
  u: ['#.#', '#.#', '#.#', '###'],
};
const letter = (b: PixelBuffer, ch: string, x: number, y: number, ink: number, back?: number) =>
  LETTERS[ch]!.forEach((row, j) =>
    [...row].forEach((c, i) => {
      if (c !== '#') return;
      if (back !== undefined) b.set(x + i + 1, y + j + 1, back);
      b.set(x + i, y + j, ink);
    }),
  );

export const WELL_FRAMES = 16;
/** How far the well's buffer rises over its box, for the arch and the letters. */
const RISE = 50;
/** Letters in the water: where each surfaces, and when in the loop. The ones on the right lie in the amber. */
const SUNK = [
  ['t', 20, 68, 0], ['h', 33, 73, 3], ['e', 47, 70, 6], ['o', 26, 79, 9], ['n', 40, 81, 12], ['s', 54, 78, 2], ['a', 38, 65, 10], ['r', 60, 69, 5], ['u', 66, 75, 11], ['l', 50, 82, 14],
] as const;
/** Letters over the water, rising. */
const RISEN = [
  ['s', 30, 0], ['e', 48, 5], ['a', 39, 10], ['t', 56, 13],
] as const;

const well = (k: number) => (b: PixelBuffer) => {
  const [cx, cy, rx, ry] = [44, RISE + 23, 44, 22];
  const t = (k / WELL_FRAMES) * Math.PI * 2;
  // The arch behind: two piers and a ring of wedge stones, ivy on its west side.
  for (let y = 0; y < 72; y++)
    for (let x = 0; x < b.width; x++) {
      const dy = y - 50;
      const r = dy < 0 ? Math.hypot((x + 0.5 - 44) / 37, dy / 39) : Math.abs(x + 0.5 - 44) / 37;
      if (r > 1 || r < 0.82) continue;
      const a = dy < 0 ? Math.atan2(-dy / 39, (x + 0.5 - 44) / 37) : x < 44 ? Math.PI : 0;
      const wedge = dy < 0 ? (a / Math.PI) * 15 : dy / 7;
      const joint = wedge % 1 < 0.13;
      // Lit from inside and below.
      let s = r < 0.87 ? 6 : r < 0.94 ? 4 : 3;
      if (hash2(Math.floor(wedge), x < 44 ? 1 : 2, 50) > 0.6) s -= 1;
      if (y > 34 && r < 0.9) s = 7;
      b.set(x, y, S('stone', joint ? 1 : s));
    }
  for (let i = 0; i < 34; i++) {
    const a = Math.PI * (0.98 - i * 0.0135);
    clump(b, 44 + Math.cos(a) * 36, 50 - Math.sin(a) * 38, 1.6 + hash2(i, 1, 51) * 1.4, 'leaf', 2 + (i % 3 === 0 ? 1 : 0), i);
  }
  // The crescent, hung in the crown of the arch.
  for (let y = 0; y < 22; y++)
    for (let x = 32; x < 56; x++) {
      if (!inEllipse(x, y, 44, 11, 10, 10) || inEllipse(x, y, 48, 8, 8.4, 8.4)) continue;
      b.set(x, y, S('plaster', inEllipse(x, y, 46.6, 9.4, 9, 9) ? 3 : bayer(x, y) < 0.2 ? 4 : 5));
    }
  // The basin: its outer face in blocks, wet and mossy at the foot.
  for (let y = cy; y < b.height; y++)
    for (let x = 0; x < b.width; x++) {
      const drop = [9, 0].findIndex((h) => inEllipse(x, y - h, cx, cy, rx, ry));
      if (drop !== 0 || inEllipse(x, y, cx, cy, rx, ry)) continue;
      const a = Math.asin(Math.max(-1, Math.min(1, (x + 0.5 - cx) / rx)));
      const block = (a / Math.PI + 0.5) * 15;
      const edge = cy + ry * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - cx) / rx) ** 2));
      const down = y - edge;
      b.set(x, y, S('stone', block % 1 < 0.1 || down > 8 ? 0 : 3 - (Math.abs(a) > 1 ? 1 : 0) + (down < 1.4 ? 1 : 0) - (hash2(Math.floor(block), 3, 52) > 0.6 ? 1 : 0)));
      if (down > 5.5 && valueNoise(x, 0, 5, 53) > 0.5) b.set(x, y, S('leaf', down > 7 ? 1 : 3));
    }
  // The moon's phases, cut one to a block, waxing to the middle and waning after it.
  for (let i = -3; i <= 3; i++) {
    const a = (i / 15) * Math.PI;
    const px = Math.round(cx + Math.sin(a) * rx);
    const py = Math.round(cy + Math.cos(a) * ry) + 4;
    b.rect(px - 1, py - 1, 3, 3, S('stone', 1));
    const full = 3 - Math.abs(i);
    for (let c = 0; c < full; c++) b.vline(i <= 0 ? px + 1 - c : px - 1 + c, py - 1, 3, S('neon', 3));
  }
  // The rim: broad dressed stones, lit along the water.
  for (let y = cy - ry; y < cy + ry; y++)
    for (let x = 0; x < b.width; x++) {
      if (!inEllipse(x, y, cx, cy, rx, ry)) continue;
      const inner = Math.hypot((x + 0.5 - cx) / 36, (y + 0.5 - cy) / 16);
      if (inner <= 1) continue;
      const a = (Math.atan2((y + 0.5 - cy) * 2, x + 0.5 - cx) / Math.PI + 1) * 11;
      const outer = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
      let s = 5 + (hash2(Math.floor(a), 5, 54) > 0.55 ? 1 : 0);
      if (outer > 0.94) s = y > cy ? 6 : 3;
      if (inner < 1.07) s = 7;
      if (a % 1 < 0.09) s = 2;
      if (hash2(x, y, 55) < 0.04) s -= 1;
      b.set(x, y, S('stone', s));
    }
  // The shaft's far wall, seen over the water, and then the water.
  for (let y = cy - 16; y < cy + 16; y++)
    for (let x = 0; x < b.width; x++) {
      if (!inEllipse(x, y, cx, cy, 36, 16)) continue;
      const wx = x + 0.5 - cx;
      const wy = (y + 0.5 - cy - 2) * 2.35;
      if (!inEllipse(x, y, cx, cy + 3, 36, 16)) {
        b.set(x, y, S('stone', (x + (y % 6 < 3 ? 0 : 4)) % 9 === 0 ? 0 : y % 3 === 0 ? 1 : 2));
        continue;
      }
      const r = Math.hypot(wx, wy) / 36;
      const ring = Math.sin(r * 15 - t * 2) * 0.42;
      const web = Math.abs(valueNoise(x + Math.sin(t) * 2, y * 2 + Math.cos(t) * 2, 7, 56) - 0.5) < 0.05 ? 0.9 : 0;
      const v = 4.35 - r * 1.75 + ring + web + (bayer(x, y) - 0.5) * 0.8;
      let ink = S('neon', Math.min(5, Math.max(1, v)));
      // The amber, spreading from the channel's mouth and drawing back.
      const from = Math.hypot(x - 77, (y - (cy + 8)) * 1.8);
      const am = 19 + Math.sin(t) * 4 - from + (valueNoise(x, y * 2, 8, 57) - 0.5) * 7;
      if (am > (bayer(x, y) - 0.2) * 9) ink = S('gold', 3 + (am > 7 && Math.sin(from * 0.85 - t * 2) > 0.1 ? 1 : 0) + (am > 11 && Math.sin(from * 0.85 - t * 2) > 0.85 ? 1 : 0) - (am < 3 ? 1 : 0));
      b.set(x, y, ink);
    }
  // The letters: each comes up out of the dark, brightens, and sinks; in the amber they are only ghosts.
  for (const [ch, x, y, at] of SUNK) {
    const p = ((k - at + WELL_FRAMES) % WELL_FRAMES) / WELL_FRAMES;
    if (p > 0.72) continue;
    const near = Math.sin((p / 0.72) * Math.PI);
    const ghost = Math.hypot(x + 1 - 77, (y + 2 - (cy + 8)) * 1.8) < 19 + Math.sin(t) * 4;
    letter(b, ch, x, y - Math.round(p * 4), ghost ? S('gold', 2) : near > 0.45 ? S('neon', 6) : S('neon', 5), ghost ? undefined : S('neon', near > 0.45 ? 1 : 2));
  }
  // The lip's channel mouth, in the east.
  b.rect(76, cy + 7, 5, 3, S('gold', 4)).hline(76, cy + 7, 5, S('gold', 5));
  // And the ones that leave the water.
  for (const [ch, x, at] of RISEN) {
    const p = ((k - at + WELL_FRAMES) % WELL_FRAMES) / WELL_FRAMES;
    const y = Math.round(cy - 6 - p * 42);
    if (p < 0.92) letter(b, ch, Math.round(x + Math.sin(p * 7 + x) * 2), y, S('neon', p < 0.35 ? 6 : p < 0.7 ? 5 : 3));
  }
};

// ── The furniture ─────────────────────────────────────────────────────────

const CUP_FRAMES = 8;

/** The Silver Cup: a chalice as wide as its plinth, brimming with amber that runs over and drips to the channel. */
const silverCup = (k: number) => (b: PixelBuffer) => {
  // The plinth: a moulded cap, a shaft with a sunk panel, a foot.
  b.rect(4, 26, 28, 3, S('stone', 5)).hline(4, 26, 28, S('stone', 7)).hline(4, 28, 28, S('stone', 2));
  for (let x = 6; x < 30; x++) b.vline(x, 29, 11, S('stone', x < 9 ? 5 : x < 24 ? 3 : 2));
  b.rect(11, 31, 13, 7, S('stone', 2)).hline(11, 31, 13, S('stone', 1)).hline(11, 37, 13, S('stone', 5));
  b.hline(14, 34, 7, S('gold', 3)).set(13, 33, S('gold', 3)).set(21, 33, S('gold', 3)).set(17, 32, S('gold', 3)).set(17, 36, S('gold', 3));
  b.rect(3, 40, 30, 4, S('stone', 4)).hline(3, 40, 30, S('stone', 6)).hline(3, 43, 30, S('stone', 1));
  // The foot and stem, with a knop.
  b.ellipse(11, 22, 14, 6, S('metal', 4)).ellipse(12, 22, 12, 4, S('metal', 6)).hline(13, 23, 4, S('metal', 7));
  b.rect(16, 17, 4, 6, S('metal', 5)).vline(16, 17, 6, S('metal', 7)).vline(19, 17, 6, S('metal', 3)).rect(15, 19, 6, 2, S('metal', 6)).hline(15, 21, 6, S('metal', 3));
  // The bowl.
  for (let y = 5; y < 18; y++) {
    const half = 14.5 * Math.sqrt(1 - ((y - 5) / 13.4) ** 2.4);
    for (let x = Math.ceil(18 - half); x < 18 + half; x++) {
      const u = (x + 0.5 - 18) / half;
      b.set(x, y, S('metal', u < -0.82 ? 5 : u < -0.45 ? 7 : u < 0 ? 6 : u < 0.5 ? 5 : u < 0.8 ? 3 : 5));
    }
  }
  // Engraved: a band of waves.
  for (let x = 6; x < 30; x++) b.set(x, 11 + (Math.floor(x / 2) % 2), S('metal', 3)).set(x, 12 + (Math.floor(x / 2) % 2), S('metal', 7));
  // The lip and the amber in it.
  b.ellipse(3, 1, 30, 9, S('metal', 7)).ellipse(4, 2, 28, 7, S('metal', 3)).ellipse(5, 2, 26, 6, S('gold', 3));
  for (let y = 2; y < 8; y++)
    for (let x = 5; x < 31; x++)
      if (inEllipse(x, y, 18, 5, 11.5, 2.4)) b.set(x, y, S('gold', Math.sin(Math.hypot(x - 18, (y - 5) * 3) * 0.8 - (k / CUP_FRAMES) * Math.PI * 2) > 0.25 ? 5 : 4));
  b.hline(13, 4, 4, S('gold', 6));
  // It runs over at the left, and falls drop by drop.
  b.vline(5, 7, 6, S('gold', 4)).vline(6, 8, 3, S('gold', 5)).set(5, 13, S('gold', 5));
  const fall = 14 + k * 4;
  if (fall < 42) b.vline(5, fall, 2, S('gold', 5)).set(5, fall + 2, S('gold', 4));
  if (k >= 6) b.set(3, 41, S('gold', 4)).set(7, 41, S('gold', 4)).hline(4, 42, 3, S('gold', 5));
};

/** The Bucket Winch: a little shingled roof on two posts, the drum with its crank, and a bucket just drawn. */
function bucketWinch(b: PixelBuffer): void {
  for (const x of [5, 31]) b.rect(x, 9, 4, 29, S('wood', 3)).vline(x, 9, 29, S('wood', 5)).vline(x + 3, 9, 29, S('wood', 1));
  b.rect(3, 36, 8, 4, S('stone', 4)).hline(3, 36, 8, S('stone', 6)).rect(29, 36, 8, 4, S('stone', 4)).hline(29, 36, 8, S('stone', 6));
  // The drum, wound with rope, and its crank.
  b.rect(9, 14, 22, 6, S('wood', 4)).hline(9, 14, 22, S('wood', 6)).hline(9, 19, 22, S('wood', 1));
  for (let x = 13; x < 27; x += 2) b.vline(x, 13, 7, S('sand', 3)).vline(x + 1, 13, 7, S('sand', 1));
  b.rect(35, 16, 3, 2, S('metal', 5)).vline(38, 16, 7, S('metal', 4)).rect(37, 22, 3, 3, S('wood', 5));
  // The roof.
  for (let y = 0; y < 10; y++) {
    const half = 12 + y * 0.85;
    for (let x = Math.ceil(20 - half); x < 20 + half; x++) b.set(x, y, S('roofB', y === 0 ? 5 : y === 9 ? 1 : y % 3 === 2 ? 1 : (x + (Math.floor(y / 3) % 2) * 2) % 5 === 0 ? 1 : x < 20 ? 3 : 2));
  }
  for (const x of [11, 12, 13, 24, 25]) b.set(x, 0, S('leaf', 4)).set(x, 1, S('leaf', 3));
  // The rope, the bail and the bucket, full of the well's light.
  b.vline(20, 20, 5, S('sand', 3)).vline(21, 20, 5, S('sand', 1));
  line(b, 14, 28, 20, 24, S('metal', 5));
  line(b, 27, 28, 21, 24, S('metal', 4));
  for (let y = 28; y < 39; y++) for (let x = 13 + Math.floor((y - 28) / 5); x < 28 - Math.floor((y - 28) / 5); x++) b.set(x, y, S('wood', (x - 13) % 4 === 0 ? 1 : x < 17 ? 5 : x < 23 ? 4 : 2));
  b.hline(13, 31, 15, S('metal', 5)).hline(14, 36, 13, S('metal', 4));
  b.ellipse(13, 26, 15, 4, S('wood', 5)).ellipse(14, 27, 13, 2, S('neon', 4)).hline(16, 27, 5, S('neon', 6));
}

const BOOKS = ['roofB', 'cloth', 'violet', 'crimson', 'gold', 'plaster'] as const;

/** The Tide Shelf: driftwood, bleached and bowed, its books among shells and coral. */
function tideShelf(b: PixelBuffer, r: Rect): void {
  const { x, y } = r;
  shadow(b, x - 3, y + 39, r.w + 6, 11);
  b.rect(x + 2, y + 2, 48, 42, S('wood', 0));
  // Two bent trunks for sides, a third across the top.
  tube(b, [{ x: x + 3, y: y + 44 }, { x: x + 1, y: y + 26 }, { x: x + 4, y: y + 10 }, { x: x + 2, y: y - 1 }], 2.4, 'sand', 1);
  tube(b, [{ x: x + 49, y: y + 44 }, { x: x + 51, y: y + 24 }, { x: x + 48, y: y + 12 }, { x: x + 51, y: y + 1 }], 2.4, 'sand', 1);
  tube(b, [{ x: x - 2, y: y + 2 }, { x: x + 18, y }, { x: x + 36, y: y + 2 }, { x: x + 54, y: y - 1 }], 2.2, 'sand', 1);
  for (let i = 0; i < 3; i++) {
    const base = y + 15 + i * 13;
    let px = x + 5;
    let n = 0;
    while (px < x + 45) {
      const s = hash2(n, i, 80);
      if ((i === 0 && px > x + 26 && px < x + 36) || (i === 1 && px < x + 14) || (i === 2 && px > x + 33)) {
        px += 1;
        continue;
      }
      const w = 3 + Math.floor(s * 2);
      const h = 7 + Math.floor(hash2(n, i, 81) * 3);
      const ramp = BOOKS[Math.floor(hash2(n, i, 82) * BOOKS.length)]!;
      b.rect(px, base - h, w, h, S(ramp, 3)).vline(px, base - h, h, S(ramp, 4)).vline(px + w - 1, base - h, h, S(ramp, 1)).hline(px + 1, base - h + 2, w - 2, S('gold', 3));
      px += w;
      n++;
    }
    b.rect(x + 3, base, 46, 2, S('sand', 2)).hline(x + 3, base, 46, S('sand', 3)).hline(x + 3, base + 1, 46, S('sand', 0));
  }
  // A scallop, a conch, and a sprig of coral.
  const [sx, sy] = [x + 28, y + 8];
  b.ellipse(sx, sy, 8, 8, S('rose', 4)).rect(sx, sy + 5, 8, 2, S('rose', 3)).hline(sx + 2, sy + 6, 4, S('rose', 2));
  for (const i of [1, 3, 5]) b.vline(sx + i + 1, sy + 1, 5, S('rose', 5));
  const [cx, cy] = [x + 5, y + 21];
  b.ellipse(cx, cy + 1, 9, 6, S('sand', 3)).ellipse(cx + 1, cy + 2, 5, 3, S('sand', 5)).ellipse(cx + 4, cy + 3, 4, 3, S('rose', 3)).set(cx - 1, cy + 3, S('sand', 2));
  for (const [dx, h] of [[37, 6], [39, 9], [42, 7], [44, 4]] as const) b.vline(x + dx, y + 41 - h, h, S('crimson', 4)).set(x + dx + 1, y + 42 - h, S('crimson', 5));
  b.hline(x + 37, y + 38, 8, S('crimson', 3));
  // Net and a cork float over one corner.
  for (let i = 0; i < 14; i++) for (let j = 0; j < 14 - i; j++) if ((i + j) % 4 === 0 || (i - j + 16) % 4 === 0) b.set(x + 51 - i, y + 1 + j, S('sand', 2));
  b.ellipse(x + 44, y + 12, 5, 5, S('roofR', 4)).set(x + 45, y + 13, S('roofR', 6));
}

/** The bottles on their ledges: x, row, the light inside, and how tall. */
const BOTTLES = [
  [5, 0, 'lagoon', 10], [16, 0, 'gold', 9], [27, 0, 'lagoon', 11], [39, 0, 'violet', 9],
  [5, 1, 'violet', 10], [15, 1, 'lagoon', 11], [25, 1, 'lagoon', 9], [36, 1, 'gold', 10],
  [6, 2, 'lagoon', 9], [18, 2, 'violet', 11], [30, 2, 'lagoon', 10], [40, 2, 'lagoon', 9],
] as const;
const GLINTS = 6;

/** The Drift Bottles: ledges of rock where the glade keeps the messages that came ashore, each with a note inside. */
const driftBottles = (k: number) => (b: PixelBuffer) => {
  for (let i = 0; i < 3; i++) {
    const y = 14 + i * 14;
    for (let x = 0; x < 52; x++) {
      const h = 2 + Math.floor(valueNoise(x, i * 9, 6, 90) * 3);
      for (let yy = y - 13; yy < y; yy++) if (x > 1 - i && x < 50 + i) b.set(x, yy, S('stone', valueNoise(x, yy, 5, 91) > 0.62 ? 1 : 0));
      for (let yy = y; yy < y + h && yy < 44; yy++) b.set(x, yy, S('stone', yy === y ? 6 : yy === y + 1 ? 4 : 2));
      if (valueNoise(x, i * 5, 7, 92) > 0.64) b.set(x, y, S('leaf', 4)).set(x, y + 1, S('leaf', 3)).set(x, y + 2, S('leaf', 2));
    }
  }
  // The rock it is hollowed from: a rough brow and two shoulders.
  for (let y = 0; y < 44; y++)
    for (let x = 0; x < 52; x++) {
      const side = 1.5 + valueNoise(y, x < 26 ? 1 : 9, 6, 93) * 2.5;
      const e = Math.min(x, 51 - x);
      if (y < 1.5 + valueNoise(x, 3, 7, 94) * 2 && e > 2) b.set(x, y, S('stone', y === 0 ? 5 : 3));
      else if (e < side) b.set(x, y, S('stone', x < 26 ? (e < 1 ? 3 : 5) : e < 1 ? 2 : 4));
    }
  BOTTLES.forEach(([x, row, ramp, h], i) => {
    const base = 14 + row * 14;
    const top = base - h;
    const on = i % GLINTS === k;
    const c = ramp === 'gold' ? 2 : 3;
    b.rect(x + 1, top + 3, 5, h - 3, S(ramp, c)).rect(x, top + 5, 7, h - 6, S(ramp, c));
    b.vline(x, top + 5, h - 6, S(ramp, c + 2)).vline(x + 6, top + 5, h - 6, S(ramp, c - 1)).hline(x + 1, base - 1, 5, S(ramp, c - 1));
    b.rect(x + 2, top + 1, 3, 3, S(ramp, c + 1)).rect(x + 2, top - 1, 3, 2, S('wood', 5)).hline(x + 2, top, 3, S('wood', 3));
    // The note, and the glint that goes from bottle to bottle.
    b.rect(x + 2, top + 5, 3, h - 7, S('plaster', on ? 5 : 4)).hline(x + 2, top + 6, 2, S('ink', 2));
    if (on) b.set(x + 1, top + 5, S('neon', 6)).set(x, top + 4, S('neon', 5)).set(x + 5, top + 3, S('neon', 6)).set(x + 6, top + 2, S('neon', 5));
  });
};

/** The Rope Desk: a plank on trestles, a coil, a splicing half done, an open book and a lamp of well water. */
function ropeDesk(b: PixelBuffer): void {
  for (const x of [5, 37]) {
    line(b, x + 3, 15, x, 27, S('wood', 3));
    line(b, x + 4, 15, x + 1, 27, S('wood', 2));
    line(b, x + 3, 15, x + 7, 27, S('wood', 2));
    line(b, x + 4, 15, x + 8, 27, S('wood', 1));
    b.hline(x + 1, 22, 6, S('wood', 3));
  }
  b.rect(0, 7, 48, 7, S('wood', 4)).hline(0, 7, 48, S('wood', 6)).hline(0, 10, 48, S('wood', 3)).rect(0, 14, 48, 3, S('wood', 2)).hline(0, 14, 48, S('wood', 5)).hline(0, 16, 48, S('wood', 1));
  // The coil, turn on turn.
  for (const [i, y] of [[0, 8], [1, 6], [2, 4]] as const) b.ellipse(1 + i, y, 14 - i * 2, 6, S('sand', 1)).ellipse(1 + i, y - 1, 14 - i * 2, 6, S('sand', 3)).ellipse(2 + i, y, 12 - i * 2, 4, S('sand', 2));
  b.ellipse(5, 4, 6, 3, S('wood', 1)).hline(4, 3, 6, S('sand', 5));
  // The loose end, unlaid in three strands over the edge.
  line(b, 14, 11, 19, 13, S('sand', 3));
  for (const x of [19, 21, 23]) b.vline(x, 13, 6 + (x % 4), S('sand', x === 21 ? 4 : 2));
  // The book.
  b.rect(18, 3, 19, 9, S('roofB', 1)).rect(19, 2, 8, 9, S('plaster', 5)).rect(28, 2, 8, 9, S('plaster', 4)).vline(27, 2, 9, S('plaster', 2));
  for (let i = 0; i < 3; i++) b.hline(20, 4 + i * 2, 6, S('ink', 2)).hline(29, 4 + i * 2, i === 2 ? 3 : 6, S('ink', 2));
  // The lamp: a jar of water from the well.
  b.rect(40, 3, 6, 8, S('neon', 3)).rect(41, 4, 4, 6, S('neon', 4)).rect(42, 5, 2, 3, S('neon', 6)).hline(40, 2, 6, S('metal', 5)).hline(41, 1, 4, S('metal', 6)).hline(40, 11, 6, S('metal', 3)).vline(40, 3, 8, S('neon', 5));
}

/** The Mooring Slab: a worn flat rock with an iron bollard, a rope made fast to it, and two soundings chalked side by side. */
function mooringSlab(b: PixelBuffer): void {
  blob(b, 0, 8, 48, 20, 'stone', 3);
  for (let y = 5; y < 21; y++)
    for (let x = 1; x < 47; x++) {
      if (!inEllipse(x, y, 24, 13, 23, 8)) continue;
      b.set(x, y, S('stone', 5 + (y < 8 ? 1 : 0) - (valueNoise(x, y, 5, 95) > 0.68 ? 1 : 0)));
    }
  for (let x = 4; x < 44; x++) if (valueNoise(x, 0, 6, 96) > 0.5) b.set(x, 24, S('leaf', 3)).set(x, 25, S('leaf', 2));
  // The bollard and its rope.
  b.rect(7, 2, 6, 12, S('metal', 3)).vline(7, 2, 12, S('metal', 6)).vline(8, 2, 12, S('metal', 5)).vline(12, 2, 12, S('metal', 1));
  b.rect(5, 0, 10, 3, S('metal', 5)).hline(5, 0, 10, S('metal', 7)).hline(5, 2, 10, S('metal', 2)).ellipse(5, 12, 10, 4, S('metal', 2));
  for (const y of [6, 8, 10]) b.hline(6, y, 8, S('sand', 3)).hline(6, y + 1, 8, S('sand', 1));
  line(b, 13, 11, 5, 19, S('sand', 3));
  line(b, 5, 19, 2, 27, S('sand', 2));
  // The chalk: two lines from one point, the new water falling and the old one rising.
  b.rect(18, 7, 23, 11, S('stone', 2)).hline(18, 7, 23, S('stone', 1)).vline(20, 8, 9, S('plaster', 3)).hline(20, 16, 19, S('plaster', 3));
  for (let x = 0; x < 17; x++) {
    b.set(22 + x, 9 + Math.round(5 * (1 - Math.exp(-x / 5))), S('neon', 4));
    b.set(22 + x, 13 - Math.round(4 * (1 - Math.exp(-x / 9))), S('gold', 4));
  }
  b.hline(42, 15, 3, S('plaster', 5));
}

const ECHO_FRAMES = 6;

/** The Echo Stone: a standing stone with a hollow worn in it, and the rings that spread from whatever is said there. */
const echoStone = (k: number) => (b: PixelBuffer) => {
  for (let y = 0; y < 38; y++) {
    const t = y / 37;
    const half = 14.5 * Math.min(1, Math.sqrt(t * 3.4 + 0.08)) - (t > 0.5 ? (t - 0.5) * 2 : 0);
    for (let x = Math.ceil(16 - half); x < 16 + half; x++) {
      const u = (x + 0.5 - 16) / half;
      const n = valueNoise(x, y, 6, 97);
      b.set(x, y, S('stone', (u < -0.75 ? 6 : u < -0.2 ? 5 : u < 0.5 ? 4 : u < 0.82 ? 3 : 2) - (n > 0.66 ? 1 : 0) + (y < 3 ? 1 : 0)));
    }
  }
  // The rings: grooves always, and light passing outward through them.
  for (let y = 4; y < 32; y++)
    for (let x = 3; x < 29; x++) {
      const r = Math.hypot(x + 0.5 - 16, y + 0.5 - 17);
      const ring = Math.round((r - 4) / 3);
      if (r < 3.6) {
        b.set(x, y, S('neon', r < 1.6 ? (k < 2 ? 6 : 4) : k < 2 ? 4 : 3));
        continue;
      }
      if (ring < 1 || ring > 3 || Math.abs(r - 4 - ring * 3) > 0.55) continue;
      const lit = k - ring;
      b.set(x, y, lit === 0 ? S('neon', 5) : lit === 1 ? S('neon', 3) : S('stone', 1));
    }
  for (let x = 2; x < 30; x++) {
    const h = Math.floor(valueNoise(x, 0, 5, 98) * 6);
    for (let i = 0; i < h; i++) if (b.isSolid(x, 37 - i)) b.set(x, 37 - i, S('leaf', i === h - 1 ? 4 : 2));
  }
};

export function buildWell(d: Interior): InteriorArt {
  const b = new PixelBuffer(d.width, d.height);
  const box = (id: string): Rect => d.points.find((p) => p.id === id)!.box;
  ground(b, d);
  forest(b, d);
  edges(b, d);
  const pool = box('moon-pool');
  shadow(b, pool.x - 5, pool.y + 12, pool.w + 10, pool.h);
  channel(b);
  tideShelf(b, box('tide-shelf'));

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
  moving({ x: pool.x, y: pool.y - RISE, w: pool.w, h: pool.h + RISE + 4 }, 100, well, WELL_FRAMES, 190);
  at('silver-cup', silverCup, CUP_FRAMES, 170);
  at('drift-bottles', driftBottles, GLINTS, 520);
  at('echo-stone', echoStone, ECHO_FRAMES, 260);
  at('bucket-winch', () => bucketWinch);
  at('rope-desk', () => ropeDesk);
  at('mooring-slab', () => mooringSlab);
  // The Well Keeper's own shadow, where they stand.
  shadow(b, 87, 99, 20, 7);

  const cup = box('silver-cup');
  const lights: Light[] = [
    // The well, twice: a wide wash and a bright heart. Then the cup, and the small waters.
    { x: POOL.x, y: POOL.y + 6, radius: 190, intensity: 0.62, color: WATER },
    { x: POOL.x, y: POOL.y, radius: 84, intensity: 0.5, color: WATER },
    { x: cup.x + 16, y: cup.y + 10, radius: 58, intensity: 0.75, color: AMBER },
    { x: box('bucket-winch').x + 20, y: box('bucket-winch').y + 28, radius: 34, intensity: 0.35, color: WATER },
    { x: box('rope-desk').x + 43, y: box('rope-desk').y + 6, radius: 40, intensity: 0.5, color: WATER },
    { x: box('echo-stone').x + 16, y: box('echo-stone').y + 17, radius: 40, intensity: 0.4, color: WATER },
    { x: box('drift-bottles').x + 26, y: box('drift-bottles').y + 24, radius: 46, intensity: 0.35, color: WATER },
    { x: box('tide-shelf').x + 26, y: box('tide-shelf').y + 26, radius: 48, intensity: 0.4, color: WATER },
  ];
  return { base: b, props, lights, grade: { ambient: -1, tint: [0.92, 1, 1.08], lightSteps: 2, glow: 0.17 } };
}

// ── The Well Keeper (18×28) ───────────────────────────────────────────────

/**
 * Whoever minds the rope: a deep blue hood closed by a silver crescent, a
 * long pale braid, an oilskin apron wet at the hem, and a coil over the arm.
 */
const LEGEND: Readonly<Record<string, readonly [string, number]>> = {
  k: ['ink', 1], o: ['ink', 0], E: ['ink', 0],
  H: ['skin', 3], h: ['skin', 2], s: ['skin', 1],
  L: ['roofB', 6], B: ['roofB', 4], b: ['roofB', 3], d: ['roofB', 2], n: ['roofB', 1],
  W: ['plaster', 5], w: ['plaster', 4], v: ['plaster', 2],
  R: ['sand', 4], r: ['sand', 2], q: ['sand', 1],
  A: ['cloth', 4], a: ['cloth', 3], c: ['cloth', 2],
  M: ['metal', 7], m: ['metal', 4], G: ['gold', 4], g: ['neon', 5],
  t: ['wood', 3], T: ['wood', 1],
};

const STAND = [
  '......kkkkkk......',
  '....kkBBBBBBkk....',
  '...kBLLBBBBBbbk...',
  '..kBLBbbbbbbbbdk..',
  '..kBBbnnnnnnbbdk..',
  '..kBbnWWWWWWnbdk..',
  '..kBbnWHHHHWnbdk..',
  '..kBnWHHHHHHWndk..',
  '..kBnHEHHHHEHndk..',
  '..kBnHEHHHHEHndk..',
  '..kbnhHHssHHhndk..',
  '...kbnhHHHHhndk...',
  '...kdbnkMMknbdk...',
  '..kBbdbMWWbdbbdk..',
  '.kBLbbbbMMbbbWbdk.',
  '.kBbbkaaaaaakWwdk.',
  '.kBbdkAaaaackwWdk.',
  '.kBbdkAaaaackWvdk.',
  '.kbRRRRaaaackwkdk.',
  '.kRrqqrRaaackWkdk.',
  '.kRqkkqrHhackkbdk.',
  '.kRqkkqrHhaackbdk.',
  '.kRrqqrraaaackbdk.',
  '..krrrrqaaaackdk..',
  '..kbdkAaaaaackdk..',
  '..kndkcacgcacknk..',
  '...kkkttk.kttkk...',
  '.....kTTk.kTTk....',
];

/** Sounding: one hand high, the marked line hanging from it, its lead still wet and shining. */
const SOUND = STAND.map(
  (row, y) =>
    ({
      8: '..kBnHEHHHHEHnkkk.',
      9: '..kBnHEHHHHEHkHHk.',
      10: '..kbnhHHssHHhkHhk.',
      11: '...kbnhHHHHhnkRbk.',
      12: '...kdbnkMMknbbRbk.',
      13: '..kBbdbMWWbdbbRdk.',
      14: '.kBLbbbbMMbbbkGkk.',
      15: '.kBbbkaaaaaakWRk..',
      16: '.kBbdkAaaaackwRk..',
      17: '.kBbdkAaaaackWGk..',
      18: '.kbRRRRaaaackvRk..',
      19: '.kRrqqrRaaackkRk..',
      20: '.kRqkkqrHhackkGk..',
      21: '.kRqkkqrHhaackRk..',
      22: '.kRrqqrraaaackMMk.',
      23: '..krrrrqaaaackMmk.',
      24: '..kbdkAaaaaackggk.',
      25: '..kndkcacgcacknk..',
    })[y] ?? row,
);

function grid(rows: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(18, 28);
  if (rows.length !== 28) throw new Error(`well-keeper has ${rows.length} rows`);
  rows.forEach((row, y) => {
    if (row.length !== 18) throw new Error(`well-keeper row ${y} is ${row.length} wide`);
    [...row].forEach((ch, x) => {
      const ink = LEGEND[ch];
      if (ink) b.set(x, y, R(ink[0], ink[1]));
    });
  });
  return b;
}

/** Idle frames: standing, breathing, blinking, and sounding with the marked line. */
export function wellKeeperFrames(): PixelBuffer[] {
  const breathe = ['..................', ...STAND.slice(0, 23), ...STAND.slice(24)];
  const blink = STAND.map((r, i) => (i === 8 ? '..kBnHHHHHHHHndk..' : i === 9 ? '..kBnHsHHHHsHndk..' : r));
  return [STAND, breathe, STAND, blink, STAND, breathe, SOUND, SOUND, SOUND, STAND].map(grid);
}
