import type { Interior } from '../../../content/interiors';
import { bayer, hash2, valueNoise } from '../../noise';
import { PixelBuffer } from '../../pixel';
import type { Light } from '../compose';
import { clump, finish, line, R } from '../kit';
import type { InteriorArt, InteriorProp, RoomState } from './library';

/**
 * The Hollow of Many Layers (docs/proposals/w2-hydra-adaptive.md §5 to §7;
 * ADR 0036): a cavern under the forest, where the roots of every tree meet.
 *
 * The north wall is cut through the strata of the earth, and the Titan grows
 * out of it: the map's three necks of living root, seen close. Before it, the
 * floor is one great cut trunk, five root rings round a pith, one per
 * criterion of the rubric; each lights with the last fight's rating: dark,
 * its rune lit (Meets the bar), or the whole ring (Strong). To the south, the
 * cave's mouth with its fangs of stone lets the cold night in.
 *
 * Light: the Titan's eyes and two lanterns (gold), the caps and runes in the
 * walls (neon), the night at the mouth. After the Titan is defeated its heads
 * rest on the floor, eyes open and calm; the roof opens a crack, the first
 * day of World 02 comes down, and the Attention Core hangs over the rings.
 *
 * Every piece of furniture is drawn at its point's box (interiors.ts), so the
 * art and the stage line up.
 */
const NIGHT = [140, 170, 240] as const;
const RUNE = [95, 230, 215] as const;
const EYES = [255, 200, 110] as const;
const DAWN = [255, 236, 200] as const;

const WALL = 60;
const RINGS = { x: 176, y: 126 } as const;
/** Each ring's half-width and half-height, from the pith out. */
const RING = [0, 1, 2, 3, 4].map((k) => ({ rx: 17 + k * 11.5, ry: 7.5 + k * 5.2 }));

/** A step of a ramp, never below 0 (a negative step would count from the top of the ramp). */
const S = (ramp: string, step: number) => R(ramp, Math.max(0, Math.floor(step)));
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const inEllipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;

/** Darken softly under something standing: one step at the rim, two in the core. */
function shadow(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  for (const [rx, ry] of [
    [w / 2, h / 2],
    [w * 0.36, h * 0.32],
  ] as const)
    for (let yy = Math.floor(y); yy < y + h; yy++) for (let xx = Math.floor(x); xx < x + w; xx++) if (inEllipse(xx, yy, x + w / 2, y + h / 2, rx, ry)) b.shift(xx, yy, -1);
}

// ── Roots: a limb along a smooth curve ────────────────────────────────────

interface P {
  readonly x: number;
  readonly y: number;
}
interface Spot {
  /** Along the limb: 0..1, and in pixels. */
  readonly t: number;
  readonly s: number;
  /** Across it: −1..1, positive to the right of its direction. */
  readonly v: number;
  /** How much the light from the top left falls on it, about −1..1. */
  readonly lit: number;
}

/** A smooth curve through the points, sampled every half pixel. */
function curve(pts: readonly P[]): { x: number; y: number; s: number }[] {
  const at = (i: number) => pts[clamp(i, 0, pts.length - 1)]!;
  const out: { x: number; y: number; s: number }[] = [];
  let s = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const n = Math.ceil(Math.hypot(c.x - b.x, c.y - b.y) * 2.4);
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const f = (p: number, q: number, r: number, u: number) => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - u) * t * t + (3 * q - p - 3 * r + u) * t ** 3);
      const p = { x: f(a.x, b.x, c.x, d.x), y: f(a.y, b.y, c.y, d.y) };
      const q = out.at(-1);
      if (q) s += Math.hypot(p.x - q.x, p.y - q.y);
      out.push({ ...p, s });
    }
  }
  return out;
}

/** Paint a limb: each pixel belongs to the nearest point of its curve, so rings and grain follow every bend. */
function limb(b: PixelBuffer, pts: readonly P[], radius: (t: number) => number, paint: (p: Spot, x: number, y: number) => number | null): void {
  const c = curve(pts);
  const long = c.at(-1)!.s;
  const best = new Map<number, { q: number; i: number }>();
  c.forEach((p, i) => {
    const r = radius(p.s / long);
    for (let y = Math.floor(p.y - r); y <= p.y + r; y++)
      for (let x = Math.floor(p.x - r); x <= p.x + r; x++) {
        if (x < 0 || y < 0 || x >= b.width || y >= b.height) continue;
        const q = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) / r;
        const was = best.get(y * b.width + x);
        if (q <= 1 && (!was || q < was.q)) best.set(y * b.width + x, { q, i });
      }
  });
  for (const [key, { i }] of best) {
    const [x, y] = [key % b.width, Math.floor(key / b.width)];
    const p = c[i]!;
    const [m, n] = [c[Math.max(0, i - 2)]!, c[Math.min(c.length - 1, i + 2)]!];
    const len = Math.hypot(n.x - m.x, n.y - m.y) || 1;
    const [nx, ny] = [-(n.y - m.y) / len, (n.x - m.x) / len];
    const v = clamp(((x + 0.5 - p.x) * nx + (y + 0.5 - p.y) * ny) / radius(p.s / long), -1, 1);
    const ink = paint({ t: p.s / long, s: p.s, v, lit: -v * (nx * 0.62 + ny * 0.78) + Math.sqrt(1 - v * v) * 0.3 }, x, y);
    if (ink !== null) b.set(x, y, ink);
  }
}

/** Bark: long grooves that follow the limb, a lit back, a dark underside. */
const bark = (base: number, seed: number, ramp = 'wood') => (p: Spot, x: number, y: number): number => {
  const groove = valueNoise(p.s * 0.16 + seed * 9, (p.v + 1) * 3.2, 1, seed);
  const step = base + Math.floor(p.lit * 2.1 + 0.35 + (bayer(x, y) - 0.5) * 0.5) - (groove > 0.66 ? 1 : 0) + (groove < 0.2 && p.lit > 0 ? 1 : 0);
  return S(ramp, step);
};
const root = (b: PixelBuffer, pts: readonly (readonly [number, number])[], r0: number, r1: number, base: number, seed: number) =>
  limb(b, pts.map(([x, y]) => ({ x, y })), (t) => r0 + (r1 - r0) * t, bark(base, seed));

/** A cluster of glowing caps. */
function caps(b: PixelBuffer, x: number, y: number, n: number, seed: number): void {
  for (let i = 0; i < n; i++) {
    const px = x + i * 4 + Math.floor(hash2(i, seed, 1) * 2);
    const h = 2 + Math.floor(hash2(i, seed, 2) * 4);
    b.vline(px + 1, y - h, h, S('plaster', 2)).hline(px, y - h, 3, S('neon', 4)).hline(px - (i % 2), y - h, 1, S('neon', 3)).set(px + 1, y - h - 1, S('neon', 5));
  }
}

// ── The cavern ────────────────────────────────────────────────────────────

/** How far each edge of the cavern bites into the floor. */
const rough = (v: number, seed: number) => valueNoise(v, 3, 17, seed) * 8 + valueNoise(v, 8, 5, seed + 5) * 4;
const biteW = (y: number) => 3 + rough(y, 60);
const biteE = (y: number) => 3 + rough(y, 61);
const biteS = (x: number) => 6 + rough(x, 62);

function floor(b: PixelBuffer, d: Interior): void {
  for (let y = WALL - 4; y < d.height; y++)
    for (let x = 0; x < d.width; x++) {
      const n = valueNoise(x, y * 1.7, 30, 20) * 0.55 + valueNoise(x, y * 1.6, 9, 21) * 0.45 + (bayer(x, y) - 0.5) * 0.14;
      const moss = valueNoise(x, y * 1.6, 26, 24) * 0.7 + valueNoise(x, y, 6, 25) * 0.3 + (bayer(x, y) - 0.5) * 0.1;
      const edge = Math.min(x, d.width - x, d.height - y) / 60;
      let c = S('dirt', n > 0.6 ? 3 : n > 0.36 ? 2 : 1);
      const bare = ((x - RINGS.x) / 120) ** 2 + ((y - 130) / 62) ** 2 < 1 ? 0.12 : inEllipse(x, y, 314, 112, 34, 34) ? 0.4 : 0;
      if (moss - Math.min(1, edge) * 0.17 - bare > 0.55) c = S('pine', moss > 0.74 ? 4 : hash2(x, y, 26) < 0.12 ? 4 : 3);
      b.set(x, y, c);
    }
  // Stones trodden into the earth, each with a lit top and a dark foot.
  for (let i = 0; i < 90; i++) {
    const x = 14 + Math.floor(hash2(i, 1, 30) * (d.width - 30));
    const y = 66 + Math.floor(hash2(i, 2, 30) * 138);
    if (((x - RINGS.x) / 74) ** 2 + ((y - RINGS.y) / 36) ** 2 < 1) continue;
    const w = 2 + Math.floor(hash2(i, 3, 30) * 4);
    b.hline(x, y, w, S('stone', 5)).hline(x, y + 1, w + 1, S('stone', 3)).hline(x + 1, y + 2, w, S('dirt', 0));
  }
  // Fine roots creep out from the wall and the corners.
  const creep: readonly (readonly (readonly [number, number])[])[] = [
    [[126, 84], [104, 92], [92, 86], [74, 96]],
    [[228, 84], [250, 92], [262, 88], [276, 96]],
    [[130, 88], [112, 104], [96, 108], [82, 142]],
    [[222, 88], [242, 104], [258, 112], [262, 146]],
    [[10, 150], [22, 146], [30, 152]],
    [[342, 152], [328, 148], [320, 154], [306, 150]],
    [[120, 212], [128, 198], [142, 194]],
    [[232, 212], [222, 200], [212, 198]],
  ];
  creep.forEach((pts, i) => {
    for (const [x, y] of pts) b.shift(x, y + 3, -1);
    root(b, pts, 2.6, 0.8, 3, 40 + i);
  });
}

/** The five rings of the cut trunk, and what the last fight lit in them. */
function rings(b: PixelBuffer, glow: readonly number[]): void {
  const out = RING[4]!;
  // The trunk's face, sunk in the floor: pale heartwood at the pith, darker sapwood out, a rim of bark.
  for (let y = RINGS.y - 36; y <= RINGS.y + 38; y++)
    for (let x = RINGS.x - 76; x <= RINGS.x + 76; x++) {
      const a = Math.atan2((y - RINGS.y) / out.ry, (x - RINGS.x) / out.rx);
      const wob = 1 + (valueNoise(Math.cos(a) * 5 + 9, Math.sin(a) * 5 + 9, 1, 70) - 0.5) * 0.06;
      const r = Math.hypot((x + 0.5 - RINGS.x) / (out.rx + 7), (y + 0.5 - RINGS.y) / (out.ry + 4)) / wob;
      if (r > 1.05) continue;
      if (r > 1) {
        b.set(x, y, S('dirt', 0));
        continue;
      }
      if (r > 0.94) {
        b.set(x, y, S('wood', y < RINGS.y ? 2 : 4));
        continue;
      }
      // The year's rings, fine and uneven, and the cracks that run out from the pith.
      const year = valueNoise(r * 34, a * 1.2 + 8, 1, 71);
      const crack = Math.abs(((a * 7) / Math.PI + valueNoise(r * 8, 2, 1, 72) * 0.5 + 20) % 2 - 1) < 0.035 && r > 0.3;
      const step = 2.6 - r * 1.2 + (year > 0.6 ? 0.8 : 0) + (bayer(x, y) - 0.5) * 0.6;
      b.set(x, y, crack ? S('wood', 0) : S('wood', clamp(step, 1, 3)));
    }
  RING.forEach(({ rx, ry }, k) => {
    const g = glow[k] ?? 0;
    // A raised root, laid in a ring: a lit crest, a dark foot, and grain.
    for (let y = Math.floor(RINGS.y - ry - 3); y <= RINGS.y + ry + 4; y++)
      for (let x = Math.floor(RINGS.x - rx - 4); x <= RINGS.x + rx + 4; x++) {
        const [dx, dy] = [x + 0.5 - RINGS.x, y + 0.5 - RINGS.y];
        const a = Math.atan2(dy / ry, dx / rx);
        const wob = 1 + (valueNoise(Math.cos(a) * 5 + 20, Math.sin(a) * 5 + 20, 1, 73 + k) - 0.5) * 0.07;
        const e = (Math.hypot(dx / rx, dy / ry) / wob - 1) * (rx * Math.cos(a) ** 2 + ry * Math.sin(a) ** 2);
        const w = 1.9;
        if (e > w + 1 || e < -w) continue;
        const up = dy > 0 ? -e : e;
        if (e > w) b.shift(x, y, -1);
        else if (g === 2 && Math.abs(e) < 1.1) b.set(x, y, S('neon', Math.abs(e) < 0.6 ? 5 : 4));
        else b.set(x, y, S('wood', (up > 0.7 ? 5 : up > -0.6 ? 4 : 2) - (hash2(Math.floor(a * 14), k, 74) > 0.7 ? 1 : 0)));
      }
    // Its rune, on a small stone set in the ring.
    const [rx0, ry0] = runeAt(k);
    b.ellipse(rx0 - 4, ry0 - 3, 9, 8, S('stone', 1)).ellipse(rx0 - 4, ry0 - 4, 9, 7, S('stone', 5)).ellipse(rx0 - 3, ry0 - 3, 7, 5, S('stone', 3));
    const ink = g === 0 ? S('ink', 0) : S('neon', g === 2 ? 6 : 4);
    RUNES[k]!.forEach((row, j) => [...row].forEach((c, i) => c === '#' && b.set(rx0 - 1 + i, ry0 - 2 + j, ink)));
  });
  // The pith.
  const all = glow.length >= 5 && glow.slice(0, 5).every((g) => g > 0);
  b.ellipse(RINGS.x - 4, RINGS.y - 2, 9, 5, S(all ? 'neon' : 'wood', all ? 4 : 1)).ellipse(RINGS.x - 2, RINGS.y - 1, 5, 3, S(all ? 'neon' : 'wood', all ? 6 : 0));
}
const RUNES: readonly (readonly string[])[] = [
  ['#.#', '.#.', '#.#'],
  ['###', '..#', '.#.'],
  ['.#.', '###', '.#.'],
  ['#.#', '###', '#.#'],
  ['##.', '#.#', '.##'],
];
/** Where each ring's rune lies: in turn round the trunk, clear of the Regrowth Bed. */
const RUNE_TURN = [0.5, -0.12, 0.92, 0.1, -0.88];
function runeAt(k: number): readonly [number, number] {
  const a = RUNE_TURN[k]! * Math.PI;
  return [Math.round(RINGS.x + Math.cos(a) * RING[k]!.rx), Math.round(RINGS.y + Math.sin(a) * RING[k]!.ry)];
}

/** The strata: each its own earth, its edge waving, with what lies buried in it. */
const STRATA = [
  { to: 9, ramp: 'wood', base: 1 },
  { to: 20, ramp: 'dirt', base: 2 },
  { to: 29, ramp: 'crimson', base: 1 },
  { to: 41, ramp: 'stone', base: 2 },
  { to: 50, ramp: 'dirt', base: 3 },
  { to: 99, ramp: 'wood', base: 2 },
] as const;
function northWall(b: PixelBuffer, d: Interior, done: boolean): void {
  const wave = (x: number, k: number) => Math.sin(x / 31 + k) * 2.4 + (valueNoise(x, k * 7, 14, 80 + k) - 0.5) * 6;
  for (let x = 0; x < d.width; x++) {
    const foot = WALL - 3 + Math.round(valueNoise(x, 1, 7, 86) * 4);
    for (let y = 0; y < foot; y++) {
      const k = STRATA.findIndex((s, i) => y < s.to + wave(x, i));
      const { ramp, base } = STRATA[k]!;
      const top = k > 0 && y < STRATA[k - 1]!.to + wave(x, k - 1) + 1.2;
      const low = y + 1.5 >= STRATA[k]!.to + wave(x, k);
      const n = valueNoise(x, y * 2.4, 8, 81 + k);
      let step = base + (top ? 1 : 0) - (low ? 1 : 0) + (n > 0.7 ? 1 : n < 0.25 ? -1 : 0);
      // The niche the Titan grows from: the wall falls away into the dark.
      const hole = Math.hypot((x - 176) / 66, (y - 50) / 50) + (valueNoise(x, y, 9, 87) - 0.5) * 0.22;
      if (hole < 1) step = hole < 0.86 ? -9 : base - 1;
      b.set(x, y, hole < 0.86 ? S('ink', hole < 0.6 ? 0 : bayer(x, y) < 0.5 ? 1 : 0) : S(ramp, step));
    }
    b.set(x, foot, S('wood', 0)).set(x, foot + 1, S('wood', 0));
  }
  // Buried stones, a fossil shell, and runes cut in the band of rock.
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(hash2(i, 1, 90) * d.width);
    const y = 10 + Math.floor(hash2(i, 2, 90) * 42);
    if (Math.hypot((x - 176) / 72, (y - 50) / 54) < 1) continue;
    const w = 3 + Math.floor(hash2(i, 3, 90) * 5);
    b.ellipse(x, y, w, Math.max(2, w - 2), S('stone', 3)).hline(x + 1, y, w - 2, S('stone', 5)).hline(x + 1, y + Math.max(2, w - 2), w - 2, S('ink', 1));
  }
  for (const [x, y] of [
    [98, 40],
    [258, 38],
  ] as const)
    for (let i = 0; i < 46; i++) {
      const a = i * 0.32;
      b.set(Math.round(x + Math.cos(a) * i * 0.13), Math.round(y + Math.sin(a) * i * 0.12), S('plaster', i % 5 === 0 ? 2 : 4));
    }
  for (const [x, k] of [
    [84, 0],
    [112, 2],
    [240, 3],
    [268, 4],
  ] as const) RUNES[k]!.forEach((row, j) => [...row].forEach((c, i) => c === '#' && b.set(x + i, 30 + j, S('neon', 3))));
  caps(b, 80, 58, 4, 3);
  caps(b, 246, 58, 4, 5);
  caps(b, 4, 59, 3, 6);
  caps(b, 336, 59, 3, 8);
  // Roots of the trees above, down through every layer.
  root(b, [[14, -4], [10, 14], [17, 34], [10, 60]], 4.5, 2, 3, 1);
  root(b, [[88, -4], [82, 12], [90, 28], [80, 46], [84, 60]], 4.5, 1.6, 3, 2);
  root(b, [[104, -4], [110, 14], [101, 26], [106, 44]], 3, 0.8, 3, 3);
  root(b, [[262, -4], [270, 12], [262, 30], [272, 46], [268, 60]], 4.5, 1.6, 3, 4);
  root(b, [[246, -4], [240, 14], [250, 28], [245, 42]], 3, 0.8, 3, 5);
  root(b, [[338, -4], [343, 16], [336, 36], [342, 60]], 4.5, 2, 3, 6);
  // The great arch of root round the niche.
  root(b, [[112, 62], [106, 44], [118, 20], [140, 6], [160, 2]], 6, 3.5, 2, 7);
  root(b, [[240, 62], [246, 44], [234, 20], [212, 6], [192, 2]], 6, 3.5, 2, 8);
  root(b, [[132, -3], [152, 8], [176, 3], [202, 9], [224, -3]], 4.5, 4, 1, 9);
  // Threads hang from the roof.
  for (let i = 0; i < 26; i++) {
    const x = 6 + i * 13 + Math.floor(hash2(i, 1, 95) * 6);
    if (x > 20 && x < 76) continue;
    if (x > 276 && x < 332) continue;
    const h = 5 + Math.floor(hash2(i, 2, 95) * 12);
    for (let y = 0; y < h; y++) b.set(x + Math.round(Math.sin(y / 4 + i) * 0.8), y, S('wood', y > h - 3 ? 4 : 2));
    if (i % 4 === 0) b.set(x, h, S('neon', 4));
  }
  if (done) crack(b);
}

/** After the victory: the roof has opened, dawn stands in the gap, and its light falls across the hollow. */
function crack(b: PixelBuffer): void {
  const left = (y: number) => 116 + y * 0.5 + (valueNoise(y, 4, 4, 96) - 0.5) * 9;
  const right = (y: number) => 152 - y * 0.62 + (valueNoise(y, 6, 4, 97) - 0.5) * 9;
  for (let y = 0; y < 33; y++) {
    const [l, r] = [left(y), right(y)];
    if (l >= r) break;
    for (let x = Math.floor(l) - 2; x <= r + 2; x++) {
      const e = Math.min(x - l, r - x);
      b.set(x, y, e < 0 ? S('dirt', x < l ? 5 : 3) : e < 1.5 ? S('gold', 4) : y + bayer(x, y) * 8 > 15 ? S('gold', 5) : y + bayer(x, y) * 8 > 7 ? S('gold', 6) : S('water', 8));
    }
  }
  // Threads of root across the gap.
  root(b, [[114, 6], [128, 9], [140, 5], [154, 8]], 1.2, 1, 2, 48);
  root(b, [[134, -2], [131, 8], [136, 18]], 1.1, 0.7, 2, 49);
}
/** The shaft of dawn, from the gap to the rings: the floor and wall a step lighter inside it, thinner at its edges. */
function shaft(b: PixelBuffer): void {
  for (let y = 4; y < 158; y++) {
    const t = y / 158;
    const [l, r] = [116 + t * 6, 150 + t * 98];
    for (let x = Math.floor(l); x < r; x++) {
      const u = (x - l) / (r - l);
      const beam = Math.sin(u * Math.PI) * 0.85 + Math.sin(u * 19) * 0.22;
      const foot = ((x - 188) / 70) ** 2 + ((y - 126) / 34) ** 2;
      if (y > 126 && foot > 1) continue;
      if (beam > 0.35 + bayer(x, y) * 0.5) b.shift(x, y, beam > 0.62 + bayer(x, y) * 0.45 ? 2 : 1);
    }
  }
}

/** The near edges, seen from above: broken earth, a lit lip, roots over it, and the mouth with its fangs. */
function edges(b: PixelBuffer, d: Interior): void {
  const mouth = (x: number) => x >= 160 && x < 192;
  for (let y = WALL - 4; y < d.height; y++)
    for (let x = 0; x < d.width; x++) {
      const inW = biteW(y) - x;
      const inE = biteE(y) - (d.width - 1 - x);
      const inS = mouth(x) ? -9 : biteS(x) - (d.height - 1 - y);
      const deep = Math.max(inW, inE, inS);
      if (deep > 0) {
        const n = valueNoise(x, y, 6, 64);
        b.set(x, y, deep < 1.3 ? S('dirt', n > 0.45 ? 4 : 2) : deep < 3 ? S('dirt', n > 0.3 ? 2 : 1) : S(n > 0.6 ? 'dirt' : 'wood', n > 0.75 ? 1 : 0));
      }
      else if (deep > -3) b.shift(x, y, -1);
    }
  root(b, [[-3, 84], [7, 92], [5, 108], [10, 124], [3, 146]], 4, 2, 3, 11);
  root(b, [[355, 80], [345, 92], [348, 110], [342, 130], [350, 150]], 4, 2, 3, 12);
  root(b, [[-3, 196], [10, 204], [30, 214], [60, 213], [92, 220]], 5, 2, 3, 13);
  root(b, [[355, 196], [342, 205], [320, 214], [290, 213], [262, 220]], 5, 2, 3, 14);
  caps(b, 100, 217, 4, 9);
  caps(b, 238, 217, 4, 11);
  // The night beyond the mouth, and its light on the ground.
  for (let y = 196; y < d.height; y++)
    for (let x = 146; x < 206; x++) {
      if (y >= 213 && mouth(x)) b.set(x, y, S('stone', bayer(x, y) < (y - 212) / 12 ? 6 : 5));
      else if (y < 213 && Math.abs(x + 0.5 - 176) < 9 + (y - 196) * 0.7 && bayer(x, y) < (y - 194) / 22) b.shift(x, y, 1);
    }
  // Fangs of stone each side, and two broken ones between.
  for (const [x, w, h] of [
    [150, 9, 24],
    [193, 9, 24],
    [143, 6, 14],
    [203, 6, 14],
  ] as const)
    for (let y = 0; y < h; y++) {
      const half = (w / 2) * ((y + 1) / h) ** 0.7;
      const cx = x + w / 2 + (x < 176 ? 1 : -1) * (1 - y / h) * 3;
      for (let i = Math.floor(cx - half); i < cx + half; i++) {
        const u = (i + 0.5 - cx) / half;
        b.set(i, d.height - h + y, S('stone', (u < -0.3 ? 7 : u < 0.35 ? 6 : 4) - (hash2(i, y, 98) < 0.1 ? 1 : 0) - (y > h - 4 ? 1 : 0)));
      }
      b.set(Math.ceil(cx + half), d.height - h + y, S('ink', 1));
    }
}

// ── Furniture ─────────────────────────────────────────────────────────────

/** A book, spine out: its cloth, a lit edge and a gilt band. */
function book(q: PixelBuffer, x: number, foot: number, w: number, h: number, ramp: string): void {
  q.rect(x, foot - h, w, h, S(ramp, 3)).vline(x, foot - h, h, S(ramp, 5)).vline(x + w - 1, foot - h, h, S(ramp, 1)).hline(x, foot - h, w, S(ramp, 5)).hline(x, foot - h + 2, w, S('gold', 4));
}
/** A scroll, end out or lying. */
function scroll(q: PixelBuffer, x: number, y: number, w: number): void {
  q.rect(x, y, w, 4, S('sand', 3)).hline(x, y, w, S('sand', 5)).hline(x, y + 3, w, S('sand', 1)).rect(x, y, 2, 4, S('sand', 4)).set(x, y + 1, S('sand', 0)).vline(x + Math.floor(w / 2), y, 4, S('crimson', 3));
}
/** A small oil lamp and its flame. */
function lamp(q: PixelBuffer, x: number, y: number, frame = 0): void {
  q.hline(x, y, 5, S('metal', 5)).hline(x + 1, y + 1, 3, S('metal', 3)).set(x + 2, y - 1, S('molten', 5)).vline(x + 2, y - 3, 2, S('molten', 6)).set(x + 2 + (frame % 3) - 1, y - 4, S('molten', frame % 2 ? 5 : 6));
}

/** Three shed scales of the Titan, tall as tablets, in a cradle of root. */
const scales = (w: number, h: number) => (q: PixelBuffer) => {
  const one = (cx: number, top: number, foot: number, half: number, seed: number) => {
    for (let y = top; y < foot; y++) {
      const t = (y - top) / (foot - top);
      const wide = half * Math.sin(Math.min(1, t * 1.35 + 0.02) * Math.PI * 0.5) * (t > 0.8 ? 1 - (t - 0.8) * 0.9 : 1);
      for (let x = Math.floor(cx - wide); x < cx + wide; x++) {
        const u = (x + 0.5 - cx) / wide;
        // Growth lines, chevrons that follow the scale's edge; a keel down the middle.
        const grow = (y + Math.abs(u) * half * 0.9 + seed) % 6;
        let s = u < -0.45 ? 5 : u < 0.05 ? 4 : u < 0.6 ? 3 : 2;
        if (grow < 1) s -= 1;
        else if (grow < 2) s += 1;
        if (Math.abs(u) > 0.86) s = u < 0 ? 5 : 1;
        if (t > 0.88) s -= 1;
        q.set(x, y, S('wheat', clamp(s, 1, 5)));
      }
    }
    // Working, scratched in rows.
    for (let y = top + 11; y < foot - 7; y += 4) {
      const n = 3 + Math.floor(hash2(y, seed, 101) * (half - 3));
      for (let i = 0; i < n; i++) if (hash2(i, y, 102 + seed) > 0.22) q.set(Math.round(cx - half * 0.55) + i, y, S('wood', 1));
    }
  };
  one(24, 0, h - 4, 9, 1);
  one(9, 7, h - 3, 8, 2);
  one(38.5, 6, h - 3, 8, 3);
  root(q, [[1, h - 10], [6, h - 4], [18, h - 5], [28, h - 3], [40, h - 5], [47, h - 11]], 3.2, 2.6, 3, 21);
  root(q, [[0, h - 2], [14, h - 2], [30, h - 1], [47, h - 3]], 2, 2, 2, 22);
  clump(q, 3, h - 6, 2.6, 'pine', 4, 5);
  clump(q, w - 6, h - 5, 2.2, 'pine', 4, 6);
};

/** Two carved heads on one stone, jaw to jaw, a cord of light between them. */
const duel = (frame: number) => (w: number, h: number) => (q: PixelBuffer) => {
  // The stone: a dressed block with a carved band.
  const top = h - 15;
  q.rect(1, top, w - 2, 15, S('stone', 3)).hline(1, top, w - 2, S('stone', 7)).hline(1, top + 1, w - 2, S('stone', 5)).vline(1, top + 1, 13, S('stone', 5)).vline(w - 2, top, 15, S('stone', 1)).hline(1, h - 1, w - 2, S('stone', 0));
  q.rect(5, top + 4, w - 10, 6, S('stone', 1));
  for (let x = 7; x < w - 8; x += 4) q.set(x, top + 6, S('gold', 4)).set(x + 1, top + 7, S('gold', 4)).set(x + 2, top + 6, S('gold', 3));
  for (let i = 0; i < 12; i++) q.set(2 + Math.floor(hash2(i, 1, 110) * (w - 4)), top + 2 + Math.floor(hash2(i, 2, 110) * 12), S('stone', 2));
  const head = new PixelBuffer(23, 28);
  // One carved head, facing right: a neck post, a round skull, a long snout over an open jaw.
  const over = [10, 7, 5, 4, 3, 3, 2, 2, 2, 3, 4, 5, 7, 8, 8, 9, 9, 9, 8, 9, 11];
  for (let y = 12; y < 28; y++) for (let x = 2; x < 12; x++) if (y > 14 || x < 10) head.set(x, y, S('wood', (x < 5 ? 4 : x < 9 ? 3 : 2) - ((x + (y >> 2)) % 5 === 0 ? 1 : 0)));
  over.forEach((y0, u) => {
    const y1 = u < 3 ? 14 : u < 9 ? 15 : 13;
    for (let y = y0; y < y1; y++) head.set(u, y, S('wood', y === y0 ? 6 : y < y0 + 3 ? 5 : y < y1 - 2 ? 4 : 3));
  });
  for (let u = 8; u < 18; u++) head.rect(u, 16, 1, u < 14 ? 3 : 2, S('wood', 3)).set(u, 16, S('wood', 5));
  head.rect(9, 13, 10, 3, S('crimson', 1)).hline(9, 13, 11, S('wood', 1));
  for (let x = 11; x < 20; x += 3) head.vline(x, 13, 2, S('plaster', 5));
  head.rect(9, 6, 4, 3, S('gold', 5)).vline(11, 6, 3, S('ink', 0)).hline(8, 5, 6, S('wood', 1)).set(18, 10, S('ink', 0));
  for (let i = 0; i < 4; i++) head.rect(i * 2, 6 - i * 2 + (i > 2 ? 1 : 0), 2, 4, S(i % 2 ? 'crimson' : 'lagoon', 4)).hline(i * 2, 6 - i * 2 + (i > 2 ? 1 : 0), 2, S(i % 2 ? 'crimson' : 'lagoon', 5));
  for (const y of [18, 22]) head.hline(2, y + 1, 10, S('gold', 4)).hline(2, y + 2, 10, S('wood', 1));
  const done = finish(head);
  q.blit(done, 1, top - 27);
  q.blit(done.flipX(), w - 24, top - 27);
  // The spark where they meet, a little different each beat.
  const y0 = top - 16 + (frame % 2);
  q.set(w / 2 - 1, y0, S('neon', 6)).set(w / 2, y0 - 1, S('neon', 5));
  if (frame) q.set(w / 2 - 2 + frame, y0 - 3, S('neon', 5)).set(w / 2 + 1 - frame, y0 + 3, S('neon', 4));
};

/** Ledges cut in the strata, held by two roots: books and scrolls, layer on layer. */
const shelf = (w: number, h: number) => (q: PixelBuffer) => {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) q.set(x, y, S('ink', valueNoise(x, y, 5, 120) > 0.6 ? 2 : 1));
  const cloth = ['crimson', 'gold', 'violet', 'lagoon', 'roofB', 'pine'];
  for (let r = 0; r < 3; r++) {
    const foot = 16 + r * 15;
    const ramp = ['dirt', 'stone', 'dirt'][r]!;
    for (let x = 0; x < w; x++) {
      const dip = Math.round(valueNoise(x, r, 9, 121) * 1.6);
      q.vline(x, foot + dip - 1, 4, S(ramp, 3)).set(x, foot + dip - 1, S(ramp, 6)).set(x, foot + dip + 2, S(ramp, 1));
    }
    let x = 6;
    for (let k = 0; x < w - 9; k++) {
      const n = hash2(r, k, 122);
      if (n < 0.24 && x < w - 16) {
        scroll(q, x, foot - 4, 9);
        if (n < 0.12) scroll(q, x + 1, foot - 8, 7);
        x += 10;
      } else {
        const bw = 3 + (n > 0.7 ? 1 : 0);
        book(q, x, foot, bw, 8 + Math.floor(hash2(r, k, 123) * 4), cloth[Math.floor(hash2(r, k, 124) * cloth.length)]!);
        x += bw;
      }
    }
  }
  root(q, [[1, -2], [4, 12], [1, 26], [5, 40], [1, 52]], 3.2, 2.8, 3, 23);
  root(q, [[w - 1, -2], [w - 5, 14], [w - 1, 28], [w - 5, 40], [w - 2, 52]], 3.2, 2.8, 3, 24);
  root(q, [[-2, 2], [14, 3], [30, 1], [w + 2, 3]], 3, 2.6, 3, 25);
  clump(q, 9, 3, 2.6, 'pine', 4, 7);
  clump(q, w - 12, 3, 2.2, 'pine', 4, 9);
};

/** A web of root holding every fight's record in its meshes: rolled leaves, seeds of amber, and room for more. */
const archive = (done: boolean) => (w: number, h: number) => (q: PixelBuffer) => {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) q.set(x, y, S('ink', valueNoise(x, y, 6, 130) > 0.62 ? 2 : 1));
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++) {
      const [cx, cy] = [8 + c * 12 + (r % 2 ? 1 : 0), 10 + r * 15];
      q.ellipse(cx - 4, cy - 4, 9, 10, S('ink', 0));
      const n = hash2(r, c, 132);
      if (n < 0.42) {
        // A rolled leaf, sealed.
        q.rect(cx - 3, cy + 1, 7, 4, S('sand', 3)).hline(cx - 3, cy + 1, 7, S('sand', 5)).hline(cx - 3, cy + 4, 7, S('sand', 1)).set(cx, cy + 2, S('crimson', 4)).set(cx, cy + 3, S('crimson', 3));
      } else if (n < 0.8 || (done && r === 1 && c === 1)) {
        // A seed of amber with something kept in it.
        q.ellipse(cx - 2, cy - 1, 6, 7, S('gold', 3)).ellipse(cx - 1, cy, 3, 4, S('gold', 5)).set(cx - 1, cy, S('gold', 6)).set(cx + 1, cy + 3, S('wood', 1));
      }
    }
  for (let c = 0; c <= 4; c++) root(q, [[2 + c * 12, -2], [4 + c * 12 - (c % 2) * 4, 14], [1 + c * 12 + (c % 2) * 2, 30], [3 + c * 12, h + 2]].map(([x, y]) => [clamp(x!, 1, w - 2), y!] as const), 2, 1.7, 3, 26 + c);
  for (let r = 0; r < 4; r++) root(q, [[-2, 2 + r * 15], [14, 4 + r * 15 - (r % 2) * 2], [34, 1 + r * 15], [w + 2, 3 + r * 15]], 1.9, 1.7, 3, 32 + r);
  clump(q, 5, 3, 2.6, 'pine', 4, 11);
  clump(q, w - 7, 4, 2.4, 'pine', 4, 13);
};

/** A cut stump as a table: its rings on top, a page of questions, a quill, a lamp. */
const stump = (frame: number) => (w: number, h: number) => (q: PixelBuffer) => {
  const [cx, cy, rx, ry] = [w / 2, 13, w / 2 - 2, 8];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const flare = y > h - 9 ? (y - h + 9) * 0.35 : 0;
      const u = (x + 0.5 - cx) / (rx + Math.min(2, flare));
      if (Math.abs(u) > 1) continue;
      const lip = cy + ry * Math.sqrt(1 - u * u);
      if (y >= lip && y < h - Math.abs(Math.sin(x * 0.62)) * 2.5) {
        const groove = valueNoise(x * 1.7, y * 0.28, 2, 140);
        q.set(x, y, S('wood', (u < -0.35 ? 4 : u < 0.4 ? 3 : 2) - (groove > 0.6 ? 1 : 0) - (y > h - 5 ? 1 : 0) - (y < lip + 1.2 ? 2 : 0)));
      }
      const e = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
      if (e <= 1) q.set(x, y, e > 0.92 ? S('wood', 3) : S('wood', (e * 6.5) % 1 < 0.24 ? 4 : 5 + (y < cy ? 1 : 0)));
    }
  // The page, its questions, the quill in its ink.
  for (let y = 0; y < 9; y++) q.hline(17 - (y >> 2), 8 + y, 14, S('plaster', y === 0 ? 5 : 4));
  for (const y of [10, 12, 14]) q.hline(18 - (y > 12 ? 1 : 0), y, 7 + (y % 3), S('ink', 2));
  q.set(28, 14, S('crimson', 4)).set(28, 12, S('crimson', 4));
  q.rect(34, 11, 4, 4, S('metal', 3)).hline(34, 11, 4, S('metal', 6));
  line(q, 36, 11, 40, 1, S('plaster', 5));
  line(q, 37, 11, 41, 2, S('plaster', 3));
  lamp(q, 8, 11, frame);
  clump(q, 4, h - 5, 2.6, 'pine', 4, 15);
  clump(q, w - 6, h - 6, 2, 'pine', 4, 17);
};

/** A bed of dark soil in woven root, and the cut neck in it that grows back: one stub, three new heads in leaf. */
const bed = (frame: number) => (w: number, h: number) => (q: PixelBuffer) => {
  const top = h - 12;
  for (let y = top; y < h; y++) for (let x = 2; x < w - 2; x++) if (inEllipse(x, y, w / 2, top, w / 2 - 1, 12)) q.set(x, y, S('wood', valueNoise(x, y * 0.4, 3, 151) > 0.5 ? 2 : 1));
  q.ellipse(1, top - 5, w - 2, 12, S('wood', 1)).ellipse(2, top - 4, w - 4, 10, S('dirt', 3)).ellipse(4, top - 3, w - 8, 8, S('dirt', 2));
  for (let i = 0; i < 26; i++) q.set(5 + Math.floor(hash2(i, 1, 150) * (w - 10)), top - 2 + Math.floor(hash2(i, 2, 150) * 5), S('dirt', i % 3 ? 4 : 1));
  // The stub, cut clean, and the shoots that rise from it.
  root(q, [[20, top + 3], [20, top - 5]], 3.6, 3.2, 4, 40);
  q.ellipse(17, top - 8, 7, 4, S('wood', 5)).ellipse(18, top - 7, 4, 2, S('wood', 3));
  const sway = [0, 1, 0, -1][frame % 4]!;
  for (const [x0, x1, y1, f] of [
    [18, 10, 5, -1],
    [20, 20, 1, 1],
    [22, 30, 5, 1],
  ] as const) {
    const tip = x1 + (y1 < 4 ? sway : 0);
    limb(q, [{ x: x0, y: top - 7 }, { x: (x0 + tip) / 2 + (x1 === 20 ? 3 : 0), y: top - 10 }, { x: tip, y: y1 + 3 }], () => 1.1, (p) => S('leaf', p.v < 0 ? 5 : 3));
    // A bud shaped like a small head, with one eye open.
    q.ellipse(tip - 3, y1, 7, 5, S('leaf', 4)).hline(tip - 2, y1, 4, S('leaf', 6)).rect(f > 0 ? tip + 3 : tip - 5, y1 + 2, 3, 2, S('leaf', 5)).set(tip + f, y1 + 1, S('gold', 5));
  }
  root(q, [[0, top + 4], [10, top + 8], [22, top + 6], [32, top + 8], [w, top + 3]], 3.2, 3.2, 3, 41);
  root(q, [[0, top - 1], [7, top + 6], [20, top + 10], [34, top + 5], [w, top - 1]], 2.2, 2.2, 4, 42);
};

/** A hollow trunk lying mouth to the room; what you say in it comes back as rings of light. */
const hollow = (frame: number) => (w: number, h: number) => (q: PixelBuffer) => {
  const [cx, cy] = [24, 19];
  // The trunk, running back to the right.
  limb(q, [{ x: 28, y: 18 }, { x: 36, y: 17.5 }, { x: 43, y: 17 }], (t) => 15 - t * 3.6, bark(3, 43));
  root(q, [[42, 28], [48, 33], [55, 34]], 3, 1.4, 3, 44);
  root(q, [[34, 30], [30, 34], [22, 35]], 2.4, 1.2, 3, 45);
  // Its mouth: a rim of bark, pale wood, and the dark.
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const a = Math.atan2(y - cy, x - cx);
      const e = Math.hypot((x + 0.5 - cx) / 21, (y + 0.5 - cy) / 16.5) / (1 + (valueNoise(Math.cos(a) * 3 + 7, Math.sin(a) * 3 + 7, 1, 160) - 0.5) * 0.14);
      if (e > 1) continue;
      const up = y < cy - 4 || x < cx - 12;
      let c = S('wood', e > 0.9 ? (up ? 5 : 2) : e > 0.78 ? (up ? 6 : 4) : e > 0.7 ? 1 : 0);
      if (e <= 0.7) c = S('ink', e > 0.55 ? 1 : 0);
      q.set(x, y, c);
    }
  // The echo: rings that open from the dark.
  for (let k = 0; k < 2; k++) {
    const r = ((frame + k * 3) % 6) / 6;
    if (r === 0) continue;
    for (let a = 0; a < 120; a++) {
      const t = (a / 60) * Math.PI;
      if (Math.sin(t * 5 + k) > 0.55) continue;
      q.set(Math.round(cx + Math.cos(t) * r * 14), Math.round(cy + Math.sin(t) * r * 11), S('neon', r > 0.7 ? 2 : r > 0.4 ? 3 : 5));
    }
  }
  clump(q, 38, 5, 3, 'pine', 4, 19);
  clump(q, 46, 6, 2.4, 'pine', 4, 21);
  for (const [x, y] of [[33, 3], [50, 7]] as const) q.vline(x, y - 2, 3, S('plaster', 3)).hline(x - 1, y - 3, 3, S('neon', 4));
};

/** A standing lantern of root, its gold swinging a little. */
function lantern(frame: number): PixelBuffer {
  const q = new PixelBuffer(18, 38);
  root(q, [[5, 37], [4, 24], [5, 10], [10, 3], [14, 6]], 2, 1, 4, 46);
  root(q, [[1, 37], [5, 34], [10, 37]], 1.4, 1.2, 3, 47);
  const s = [0, 0, 1, 0][frame % 4]!;
  q.vline(13, 6, 3, S('metal', 4));
  q.rect(10 + s, 9, 7, 9, S('metal', 2)).rect(11 + s, 10, 5, 7, S('gold', 4)).rect(12 + s, 11, 3, 5, S('gold', 5)).rect(13 + s, 12 + (frame % 2), 1, 3, S('gold', 6)).hline(10 + s, 9, 7, S('metal', 6)).hline(10 + s, 18, 7, S('metal', 1));
  return finish(q);
}

/** The Attention Core, won from the Titan: a heart of light in three turning rings. */
function core(frame: number): PixelBuffer {
  const q = new PixelBuffer(29, 34);
  const [cx, cy] = [14, 14 + [0, 1, 1, 0, -1, -1][frame % 6]!];
  for (let k = 0; k < 3; k++) {
    const tilt = (k * Math.PI) / 3 + 0.3;
    for (let a = 0; a < 90; a++) {
      const t = (a / 45) * Math.PI;
      const [u, v] = [Math.cos(t) * 12, Math.sin(t) * 4];
      const spark = (a + frame * 15 + k * 30) % 90 < 8;
      q.set(Math.round(cx + u * Math.cos(tilt) - v * Math.sin(tilt)), Math.round(cy + u * Math.sin(tilt) + v * Math.cos(tilt)), S(spark ? 'neon' : 'gold', spark ? 6 : v > 0 ? 5 : 3));
    }
  }
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (Math.hypot(x, y) < 5) q.set(cx + x, cy + y, S('neon', Math.hypot(x + 1, y + 1) < 2.2 ? 6 : Math.hypot(x, y) < 3.8 ? 5 : 4));
  return q;
}

export function buildHollow(d: Interior, s: RoomState): InteriorArt {
  const b = new PixelBuffer(d.width, d.height);
  floor(b, d);
  rings(b, s.glow);
  northWall(b, d, s.done);
  if (s.done) shaft(b);
  edges(b, d);
  const props: InteriorProp[] = [];
  const at = (id: string, paint: (frame: number) => (w: number, h: number) => (q: PixelBuffer) => void, frames = 1, frameMs = 0, shade = true) => {
    const r = d.points.find((p) => p.id === id)!.box;
    if (shade) shadow(b, r.x - 4, r.y + r.h - 7, r.w + 8, 12);
    const bufs = Array.from({ length: frames }, (_, k) => {
      const q = new PixelBuffer(r.w, r.h);
      paint(k)(r.w, r.h)(q);
      return finish(q);
    });
    props.push({ buf: bufs[0]!, ...(frames > 1 ? { frames: bufs, frameMs } : {}), x: r.x, y: r.y, baseY: r.y + r.h });
  };
  // The Titan's coils darken the floor before it.
  shadow(b, 112, 74, 128, 24);
  at('shed-scales', () => scales);
  at('duelling-heads', duel, 3, 260);
  at('strata-shelf', () => shelf, 1, 0, false);
  at('root-archive', () => archive(s.done), 1, 0, false);
  at('questioning-stump', stump, 4, 200);
  at('regrowth-bed', bed, 4, 420);
  at('whispering-hollow', hollow, 6, 240);
  const lamps: Light[] = [];
  for (const [x, y, flip] of [
    [84, 74, true],
    [250, 74, false],
  ] as const) {
    shadow(b, x - 2, y + 33, 22, 7);
    const frames = [0, 1, 2, 3].map((k) => (flip ? lantern(k).flipX() : lantern(k)));
    props.push({ buf: frames[0]!, frames, frameMs: 340, x, y, baseY: y + 38 });
    lamps.push({ x: x + (flip ? 5 : 13), y: y + 14, radius: 58, intensity: 0.5, color: EYES });
  }
  if (s.done) {
    // It hangs in the air: the explorer walks under it, and is drawn before it once past the pith.
    const frames = [0, 1, 2, 3, 4, 5].map(core);
    props.push({ buf: frames[0]!, frames, frameMs: 220, x: RINGS.x - 14, y: RINGS.y - 32, baseY: RINGS.y + 1 });
  }
  const lit: Light[] = s.glow.slice(0, 5).flatMap((g, k): Light[] => {
    const [x, y] = runeAt(k);
    return g === 0 ? [] : [{ x, y, radius: g === 2 ? 26 : 16, intensity: g === 2 ? 0.45 : 0.3, color: RUNE }];
  });
  const lights: Light[] = [
    ...(s.done
      ? [{ x: 134, y: 10, radius: 90, intensity: 0.6, color: DAWN }, { x: 158, y: 70, radius: 74, intensity: 0.5, color: DAWN }, { x: 176, y: 118, radius: 84, intensity: 0.6, color: DAWN }]
      : [{ x: 176, y: 40, radius: 84, intensity: 0.32, color: EYES }, { x: RINGS.x, y: RINGS.y, radius: 84, intensity: 0.42, color: EYES }]),
    { x: 176, y: 224, radius: 78, intensity: 0.55, color: NIGHT },
    { x: 48, y: 40, radius: 56, intensity: 0.45, color: EYES },
    { x: 304, y: 40, radius: 56, intensity: 0.45, color: EYES },
    { x: 38, y: 112, radius: 50, intensity: 0.42, color: EYES },
    { x: 314, y: 114, radius: 50, intensity: 0.42, color: EYES },
    { x: 50, y: 168, radius: 50, intensity: 0.45, color: EYES },
    { x: 282, y: 174, radius: 50, intensity: 0.42, color: RUNE },
    { x: 86, y: 56, radius: 28, intensity: 0.3, color: RUNE },
    { x: 254, y: 56, radius: 28, intensity: 0.3, color: RUNE },
    { x: 108, y: 214, radius: 30, intensity: 0.32, color: RUNE },
    { x: 246, y: 214, radius: 30, intensity: 0.32, color: RUNE },
    ...lit,
    ...lamps,
  ];
  return { base: b, props, lights, flicker: lamps, grade: { ambient: -1, tint: s.done ? [1.03, 1.01, 0.98] : [1, 0.99, 1.02], lightSteps: 2, glow: 0.14 }, looks: s.done ? { titan: 'titanResting' } : undefined };
}

// ── The Titan (124×88) ────────────────────────────────────────────────────

const TW = 124;
const TH = 88;

/** A neck: bark on the back with moss in its grooves, a belly of pale plates on the side it bends towards. */
function neck(b: PixelBuffer, pts: readonly P[], r0: number, r1: number, belly: 1 | -1, seed: number): void {
  const wood = bark(3, seed);
  limb(b, pts, (t) => r0 + (r1 - r0) * t ** 0.8, (p, x, y) => {
    const side = p.v * belly;
    if (side > 0.28 && p.t > 0.12) {
      const plate = (p.s + side * 1.5) % 4.6;
      const step = 3 + Math.floor(p.lit * 1.7 + 0.4);
      return S('wheat', plate < 1.1 ? Math.min(1, step - 2) : clamp(step + (plate < 2.1 ? 1 : 0), 1, 5));
    }
    if (side > 0.14 && p.t > 0.12) return S('wood', 1);
    const moss = valueNoise(p.s * 0.22, p.v * 2 + seed * 5, 1, seed + 30);
    if (side < -0.38 && moss > 0.42) return S('leaf', 3 + Math.floor(p.lit * 1.6 + (bayer(x, y) - 0.5)));
    return wood(p, x, y);
  });
}

/** Leaves down the back of a neck, like a mane. */
function mane(b: PixelBuffer, spots: readonly (readonly [number, number, number])[], seed: number): void {
  spots.forEach(([x, y, r], i) => clump(b, x, y, r, 'leaf', 3 + (i % 2), seed + i * 3));
}

type Eyes = 'open' | 'shut' | 'calm';

/** A head in profile, facing right; the skull's joint is at (17, 23) of its 50×40. */
function profile(eyes: Eyes, jaw: number, bright: boolean): PixelBuffer {
  const b = new PixelBuffer(50, 40);
  const [ox, oy] = [10, 9];
  const top = [9, 7, 5, 4, 3, 3, 2, 2, 2, 2, 2, 1, 1, 2, 4, 6, 7, 7, 8, 8, 8, 9, 9, 9, 8, 8, 8, 9, 10, 12];
  // The horns, back over the neck: the far one first.
  limb(b, [{ x: ox + 8, y: oy + 4 }, { x: ox + 3, y: oy - 3 }, { x: ox - 5, y: oy - 6 }], (t) => 2 - t * 1.2, bark(2, 60));
  // The lower jaw, dropped by `jaw` at its tip.
  for (let u = 4; u < 27; u++) {
    const fall = Math.round(((u - 4) / 22) * jaw);
    const y0 = 16 + fall;
    const y1 = (u < 10 ? 22 : u < 20 ? 21 : 20 - (u > 24 ? 1 : 0)) + fall;
    for (let y = y0; y < y1; y++) b.set(ox + u, oy + y, S('wood', y === y1 - 1 ? 1 : y === y0 ? 4 : 2 + (u < 12 ? 1 : 0)));
    if (y1 - 2 > y0 && u % 4 === 1) b.set(ox + u, oy + y1 - 2, S('wheat', 3));
  }
  // The dark of the mouth, and a tongue.
  if (jaw > 0) for (let u = 7; u < 27; u++) for (let y = 15; y < 16 + Math.round(((u - 4) / 22) * jaw); y++) b.set(ox + u, oy + y, S('crimson', y > 15 + ((u - 4) / 22) * jaw * 0.5 ? 3 : 1));
  // The skull and the long snout.
  for (let u = 0; u < 30; u++) {
    const y0 = top[u]!;
    const y1 = u < 4 ? 17 + (u >> 1) : u < 8 ? 18 - (u - 4) * 0.5 : u > 28 ? 15 : 16;
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / (y1 - y0);
      let s = t < 0.12 ? 6 : t < 0.35 ? 5 : t < 0.66 ? 4 : 3;
      if (u < 7 && t > 0.5) s -= 1;
      // Grain along the snout, and the cheek's hollow.
      if (valueNoise(u * 0.5, y * 1.6, 2, 61) > 0.66 && t > 0.15) s -= 1;
      if (inEllipse(u, y, 9, 13, 3.4, 2.6)) s -= 1;
      b.set(ox + u, oy + y, S('wood', s));
    }
  }
  // Teeth: long at the front, small behind.
  for (let u = 10; u < 29; u += 3) b.vline(ox + u, oy + 16, u > 20 ? 3 : 2, S('plaster', 5)).set(ox + u + 1, oy + 16, S('plaster', 3));
  if (jaw === 0) b.hline(ox + 8, oy + 16, 2, S('crimson', 1));
  // The brow, the eye under it, the nostril.
  b.hline(ox + 9, oy + 4, 8, S('wood', 1)).hline(ox + 8, oy + 3, 7, S('wood', 6));
  const gold = bright ? 6 : 5;
  if (eyes === 'shut') b.hline(ox + 11, oy + 7, 5, S('wood', 0));
  else if (eyes === 'calm') b.hline(ox + 11, oy + 5, 5, S('wood', 2)).hline(ox + 11, oy + 6, 5, S('gold', 5)).hline(ox + 12, oy + 7, 3, S('gold', 4)).set(ox + 13, oy + 6, S('ink', 0));
  else b.rect(ox + 11, oy + 5, 5, 3, S('gold', gold)).set(ox + 11, oy + 5, S('gold', 3)).set(ox + 15, oy + 7, S('gold', 3)).vline(ox + 13, oy + 5, 3, S('ink', 0)).set(ox + 12, oy + 5, S('plaster', 5));
  b.rect(ox + 26, oy + 10, 2, 2, S('ink', 0)).set(ox + 26, oy + 9, S('wood', 6));
  // The near horn, and leaves where it leaves the skull.
  limb(b, [{ x: ox + 6, y: oy + 5 }, { x: ox + 1, y: oy }, { x: ox - 7, y: oy + 1 }], (t) => 2.5 - t * 1.7, bark(5, 62));
  mane(b, [[ox + 1, oy + 8, 3.4], [ox - 1, oy + 13, 3.2], [ox + 1, oy + 18, 3]], 7);
  return b;
}

/** The middle head, face on: a long wedge of a skull, its two eyes on you. 46×44; the chin at (23, 41). */
function front(eyes: Eyes, jaw: number, bright: boolean): PixelBuffer {
  const b = new PixelBuffer(46, 46);
  const cx = 23;
  const oy = 9;
  for (const f of [-1, 1] as const) {
    limb(b, [{ x: cx + f * 7, y: oy + 5 }, { x: cx + f * 14, y: oy }, { x: cx + f * 17, y: oy - 7 }], (t) => 3 - t * 2.1, bark(f < 0 ? 5 : 4, 63));
    limb(b, [{ x: cx + f * 9, y: oy + 9 }, { x: cx + f * 17, y: oy + 8 }, { x: cx + f * 21, y: oy + 4 }], (t) => 2.4 - t * 1.6, bark(f < 0 ? 4 : 3, 64));
    mane(b, [[cx + f * 12, oy + 12, 3.6], [cx + f * 12.5, oy + 18, 3.4], [cx + f * 9.5, oy + 23, 3]], 11 + f);
  }
  // The lower jaw, under the snout.
  for (let y = 0; y < 6; y++) {
    const half = 6.5 - y * 0.55;
    for (let x = Math.ceil(cx - half); x < cx + half; x++) b.set(x, oy + 26 + jaw + y, S('wood', y === 5 ? 1 : x < cx - 2 ? 3 : 2));
  }
  for (let y = 0; y < jaw; y++) b.hline(cx - 6, oy + 26 + y, 12, S('crimson', y ? 2 : 1));
  // The face, row by row: half its width, from the crown to the muzzle.
  const half = [5, 7, 8.5, 9.5, 10.5, 11, 11.5, 12, 12, 12, 11.5, 11, 10, 9, 8.2, 7.6, 7.2, 7, 7, 7.2, 7.6, 8, 8.2, 8.2, 7.8, 7, 5.5];
  half.forEach((w, y) => {
    for (let x = Math.ceil(cx - w); x < cx + w; x++) {
      const u = (x + 0.5 - cx) / w;
      // Three planes: the lit ridge down the middle, the left cheek, the shaded right one.
      let s = Math.abs(u) < 0.2 ? 6 : u < 0 ? 5 : 4;
      if (Math.abs(u) > 0.62) s -= 1;
      if (u > 0.82) s -= 1;
      if (y > 12 && y < 18 && Math.abs(u) > 0.45) s -= 1;
      if (y > 22) s -= 1;
      if (valueNoise(x * 1.7, y * 0.7, 2, 65) > 0.68) s -= 1;
      b.set(x, oy + y, S('wood', clamp(s, 1, 6)));
    }
  });
  // Rings of the wood on its brow, like the trunk it grew from.
  for (const [r, s] of [[4, 3], [2, 2]] as const) for (let a = 0; a < 40; a++) b.set(Math.round(cx - 0.5 + Math.cos((a / 20) * Math.PI) * r), Math.round(oy + 4.5 + Math.sin((a / 20) * Math.PI) * r * 0.7), S('wood', s));
  b.set(cx - 1, oy + 4, S('neon', bright ? 6 : 4)).set(cx, oy + 4, S('neon', bright ? 6 : 4)).set(cx - 1, oy + 5, S('neon', 3)).set(cx, oy + 5, S('neon', 3));
  for (const f of [-1, 1] as const) {
    const X = (k: number) => (f > 0 ? cx + k : cx - 1 - k);
    // The brow, slanting to the nose; the eye under it.
    for (let k = 2; k < 11; k++) b.set(X(k), oy + 10 - Math.floor(k / 3), S('wood', 1)).set(X(k), oy + 9 - Math.floor(k / 3), S('wood', 6));
    for (let k = 3; k < 9; k++) {
      const y = oy + 11 - Math.floor(k / 3);
      if (eyes === 'shut') b.set(X(k), y + 1, S('wood', 0)).set(X(k), y, S('wood', 3));
      else {
        b.set(X(k), y, eyes === 'calm' ? S('wood', 3) : S('gold', bright ? 6 : 5)).set(X(k), y + 1, S('gold', bright ? 6 : 5));
        if (k < 8) b.set(X(k), y + 2, S('gold', 3));
      }
    }
    if (eyes !== 'shut') b.vline(X(5), oy + 10 + (eyes === 'calm' ? 1 : 0), eyes === 'calm' ? 2 : 3, S('ink', 0));
    // The nostril, the lip, a fang.
    b.rect(f > 0 ? cx + 2 : cx - 4, oy + 20, 2, 2, S('ink', 0)).set(f > 0 ? cx + 2 : cx - 4, oy + 19, S('wood', 6));
    b.vline(X(5), oy + 25, 3, S('plaster', 5)).set(X(3), oy + 26, S('plaster', 4)).set(X(1), oy + 26, S('plaster', 4));
  }
  b.hline(cx - 5, oy + 24, 10, S('wood', 1));
  return b;
}

interface Pose {
  readonly eyes: Eyes;
  /** Which head speaks: left, middle, right. */
  readonly speaks?: 0 | 1 | 2;
}

/** The heap of root it grows from, and its feet in the floor. */
function mound(b: PixelBuffer): void {
  const R0 = (pts: readonly (readonly [number, number])[], r0: number, r1: number, base: number, seed: number) => root(b, pts, r0, r1, base, seed);
  R0([[18, 86], [34, 72], [62, 66], [90, 72], [106, 86]], 9, 9, 2, 70);
  R0([[30, 82], [48, 76], [70, 80], [94, 78]], 8, 7, 3, 71);
  R0([[40, 76], [22, 80], [8, 85], [0, 86]], 5, 1.6, 3, 72);
  R0([[84, 76], [102, 80], [116, 85], [124, 86]], 5, 1.6, 3, 73);
  R0([[52, 80], [42, 85], [28, 87]], 4, 1.8, 4, 74);
  R0([[74, 80], [84, 85], [98, 87]], 4, 1.8, 4, 75);
}

function awakeFrame(p: Pose): PixelBuffer {
  const b = new PixelBuffer(TW, TH);
  const jaw = (k: number) => (p.speaks === k ? 4 : 0);
  mound(b);
  neck(b, [{ x: 40, y: 82 }, { x: 24, y: 72 }, { x: 20, y: 58 }, { x: 32, y: 47 }, { x: 35, y: 34 }], 10, 6.5, -1, 1);
  neck(b, [{ x: 84, y: 82 }, { x: 100, y: 72 }, { x: 104, y: 58 }, { x: 92, y: 47 }, { x: 89, y: 34 }], 10, 6.5, 1, 2);
  mane(b, [[41, 38, 3], [38.5, 45, 3]], 21);
  mane(b, [[83, 38, 3], [85.5, 45, 3]], 25);
  b.blit(finish(profile(p.eyes, jaw(0), p.speaks === 0)).flipX(), 3, 11);
  b.blit(finish(profile(p.eyes, jaw(2), p.speaks === 2)), 71, 11);
  // The middle neck stands before the others: its whole belly shows.
  limb(b, [{ x: 62, y: 86 }, { x: 57, y: 72 }, { x: 64, y: 58 }, { x: 62, y: 38 }], (t) => 12 - t * 4, (q, x, y) => {
    if (Math.abs(q.v + 0.05) < 0.52) {
      const plate = (q.s + (1 - q.v * q.v) * 2) % 5;
      return S('wheat', plate < 1.1 ? 1 : clamp(3 + Math.floor(q.lit * 1.4 + 0.3) + (plate < 2.2 ? 1 : 0), 2, 5));
    }
    if (Math.abs(q.v + 0.05) < 0.62) return S('wood', 1);
    return bark(4, 3)(q, x, y);
  });
  mane(b, [[54.5, 48, 3], [71, 49, 3], [56, 55, 2.6], [73.5, 57, 2.6]], 31);
  b.blit(finish(front(p.eyes, jaw(1), p.speaks === 1)), 39, 0);
  return finish(b);
}

/** After the victory: three chins on the floor, eyes open and calm. */
function restingFrame(eyes: Eyes): PixelBuffer {
  const b = new PixelBuffer(TW, TH);
  mound(b);
  neck(b, [{ x: 50, y: 74 }, { x: 40, y: 50 }, { x: 24, y: 44 }, { x: 17, y: 56 }, { x: 27, y: 70 }], 10, 6.5, -1, 1);
  neck(b, [{ x: 74, y: 74 }, { x: 84, y: 50 }, { x: 100, y: 44 }, { x: 107, y: 56 }, { x: 97, y: 70 }], 10, 6.5, 1, 2);
  neck(b, [{ x: 62, y: 78 }, { x: 54, y: 58 }, { x: 62, y: 42 }, { x: 70, y: 52 }, { x: 62, y: 66 }], 10, 8, 1, 3);
  mane(b, [[30, 41, 3], [38, 45, 3], [94, 41, 3], [86, 45, 3], [58, 40, 3], [66, 40, 3]], 41);
  b.blit(finish(profile(eyes, 0, false)).flipX(), -4, 57 - 0);
  b.blit(finish(profile(eyes, 0, false)), 78, 57);
  b.blit(finish(front(eyes, 0, false)), 39, 47);
  return finish(b);
}

/** Awake; each head in turn has its say; a blink: the first picture is the last. */
export function titanFrames(): PixelBuffer[] {
  const awake = awakeFrame({ eyes: 'open' });
  return [awake, awake, awakeFrame({ eyes: 'open', speaks: 0 }), awake, awakeFrame({ eyes: 'open', speaks: 1 }), awake, awakeFrame({ eyes: 'open', speaks: 2 }), awake, awakeFrame({ eyes: 'shut' }), awake];
}

/** At rest: a slow blink. */
export function titanRestingFrames(): PixelBuffer[] {
  const calm = restingFrame('calm');
  return [calm, calm, calm, calm, restingFrame('shut'), calm];
}
