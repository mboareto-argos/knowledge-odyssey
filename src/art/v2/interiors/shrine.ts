import type { Interior, Rect } from '../../../content/interiors';
import { bayer } from '../../noise';
import { PixelBuffer } from '../../pixel';
import type { Light } from '../compose';
import { clump, line, R } from '../kit';
import type { InteriorArt, InteriorProp } from './library';

/**
 * The Perceptron Shrine (docs/proposals/w2-shrine-adaptive.md, §5 and §6; ADR 0028).
 *
 * An open-roofed stone shrine deeper in the neural forest, at dusk: the sky
 * and the forest's crowns over a carved back wall, with the Scroll Niche, the
 * Layer Stele and the Whispering Alcove set into it, and the altar on its dais
 * with the Shrinekeeper behind it. Three rows of fluted columns, one per layer,
 * stand either side of a violet runner from the door to the altar, and cyan
 * roots join every column of a row to every column of the next: the dense
 * network, seen. The signal enters at the door and climbs the rows to the
 * altar. The Folding Glass faces the Four Flames across the rows.
 *
 * Three things move: pulses climb the roots from the door to the altar, the
 * four flames burn (their light flickers too), and motes drift in the dusk
 * falling through the open roof. Every piece of furniture is drawn at its
 * point's box (interiors.ts), so the art and the stage line up.
 */
const FLAME = [255, 170, 90] as const;
const ROOT = [110, 235, 225] as const;
const DUSK = [170, 140, 230] as const;

/** The columns' rows (back, middle, front) and their x, as in interiors.ts. */
const ROWS = [104, 124, 144] as const;
const COLS = [112, 134, 180, 202] as const;
/** The four flames, left to right: ReLU, sigmoid, tanh and GELU. */
const FLAMES = ['molten', 'gold', 'rose', 'neon'] as const;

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

type Pt = readonly [number, number];

/** The pixels of a smooth curve through the points (Catmull-Rom), one per step, without repeats. */
function curve(pts: readonly Pt[]): Pt[] {
  const out: Pt[] = [];
  const p = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))]!;
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    const n = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * 2);
    for (let s = 0; s < n; s++) {
      const t = s / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const at = (k: 0 | 1) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
      const q: Pt = [Math.round(at(0)), Math.round(at(1))];
      const last = out[out.length - 1];
      if (!last || last[0] !== q[0] || last[1] !== q[1]) out.push(q);
    }
  }
  const end = pts[pts.length - 1]!;
  const last = out[out.length - 1];
  if (!last || last[0] !== end[0] || last[1] !== end[1]) out.push([Math.round(end[0]), Math.round(end[1])]);
  return out;
}

function prop(r: Rect, baseY: number, paint: (b: PixelBuffer) => void): InteriorProp {
  const buf = new PixelBuffer(r.w, r.h);
  paint(buf);
  return { buf, x: r.x, y: r.y, baseY };
}

/** Darken softly under something standing: one step at the rim, two in the core. */
function shadow(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  for (const [rx, ry] of [
    [w / 2, h / 2],
    [w * 0.32, h * 0.3],
  ] as const) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    for (let yy = Math.floor(y); yy < y + h; yy++)
      for (let xx = Math.floor(x); xx < x + w; xx++) if (((xx + 0.5 - cx) / rx) ** 2 + ((yy + 0.5 - cy) / ry) ** 2 <= 1) b.shift(xx, yy, -1);
  }
}

/** A carved arch of voussoirs over a dark recess, its sill below: the shell of the niche and the alcove. */
function archRecess(b: PixelBuffer, w: number, h: number, inner: (b: PixelBuffer, x: number, y: number, w: number, h: number) => void): void {
  const cx = w / 2;
  const top = 2;
  const spring = 16;
  // The frame: a stone surround, lit on its left, an arch on top.
  for (let y = top; y < h - 3; y++)
    for (let x = 0; x < w; x++) {
      const dy = y < spring ? (spring - y) / (spring - top) : 0;
      const half = cx * Math.sqrt(Math.max(0, 1 - dy * dy));
      if (Math.abs(x + 0.5 - cx) > half) continue;
      b.set(x, y, R('stone', x < 3 ? 5 : x > w - 4 ? 3 : 4));
    }
  // Voussoir joints round the arch.
  for (let i = 1; i < 8; i++) {
    const a = Math.PI * (i / 8);
    const x0 = cx - Math.cos(a) * (cx - 0.5);
    const y0 = spring - Math.sin(a) * (spring - top);
    const x1 = cx - Math.cos(a) * (cx - 5);
    const y1 = spring - Math.sin(a) * (spring - top - 4);
    line(b, Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), R('stone', 2));
  }
  // The recess: dark, lighter at the bottom where the dusk reaches.
  const ix = 5;
  const iw = w - 10;
  for (let y = top + 5; y < h - 4; y++)
    for (let x = ix; x < ix + iw; x++) {
      const dy = y < spring ? (spring - y) / (spring - top - 5) : 0;
      const half = (iw / 2) * Math.sqrt(Math.max(0, 1 - dy * dy));
      if (Math.abs(x + 0.5 - cx) > half) continue;
      const t = (y - top) / (h - top);
      b.set(x, y, t > 0.7 && bayer(x, y) < (t - 0.7) * 3 ? R('stone', 1) : R('ink', 2));
    }
  inner(b, ix, top + 5, iw, h - 9 - top);
  // The keystone with a cyan rune, and the sill.
  b.rect(cx - 3, top - 2, 6, 6, R('stone', 5));
  b.hline(cx - 3, top - 2, 6, R('stone', 6));
  b.vline(cx + 2, top - 1, 5, R('stone', 3));
  b.set(cx - 1, top, R('neon', 4)).set(cx, top + 1, R('neon', 5)).set(cx - 1, top + 2, R('neon', 4));
  b.rect(0, h - 4, w, 4, R('stone', 4));
  b.hline(0, h - 4, w, R('stone', 6));
  b.hline(0, h - 1, w, R('stone', 2));
}

// ── The sky, the back wall, the floor and the walls ─────────────────────────

const WALL_TOP = 22;
const WALL_FOOT = 56;

function sky(b: PixelBuffer, d: Interior): void {
  const bands: readonly [number, string, number][] = [
    [0, 'violet', 1],
    [6, 'violet', 2],
    [11, 'violet', 3],
    [15, 'rose', 2],
    [18, 'rose', 3],
    [20, 'rose', 4],
  ];
  for (let y = 0; y < WALL_TOP; y++) {
    let i = 0;
    while (i + 1 < bands.length && y >= bands[i + 1]![0]) i++;
    const next = bands[i + 1];
    for (let x = 0; x < d.width; x++) {
      let [, ramp, step] = bands[i]!;
      if (next && next[0] - y <= 2 && bayer(x, y) < (3 - (next[0] - y)) / 3) [, ramp, step] = next;
      b.set(x, y, R(ramp, step));
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(hash(i, 3, 9) * d.width);
    const y = Math.floor(hash(i, 4, 9) * 9);
    b.set(x, y, R(i % 5 ? 'violet' : 'plaster', i % 5 ? 6 : 5));
  }
  b.set(236, 4, R('plaster', 6)).set(235, 4, R('violet', 5)).set(237, 4, R('violet', 5)).set(236, 3, R('violet', 5)).set(236, 5, R('violet', 5));
  // The forest's crowns over the wall: a far violet layer, then dark pines.
  for (let i = 0; i < 24; i++) clump(b, i * 14 + hash(i, 0, 5) * 6, 14 + hash(i, 1, 5) * 3, 6 + hash(i, 2, 5) * 3, 'violet', 1, i + 40);
  for (let i = 0; i < 30; i++) clump(b, i * 11.4 + hash(i, 3, 5) * 5, 19 + hash(i, 4, 5) * 3, 4 + hash(i, 5, 5) * 2, 'violet', 0, i + 80);
}

/** Ivy hanging from the cornice: a few dark strands with lit leaves. */
function ivy(b: PixelBuffer, x: number, len: number, seed: number): void {
  for (let y = 0; y < len; y++) {
    const xx = x + Math.round(Math.sin(y * 0.5 + seed) * 1.2);
    b.set(xx, WALL_TOP + 3 + y, R('pine', 2));
    if (hash(y, seed, 31) < 0.55) b.set(xx + (y % 2 ? 1 : -1), WALL_TOP + 3 + y, R('leaf', hash(y, seed, 32) < 0.4 ? 4 : 3));
  }
}

/** The back wall: a cornice, a frieze of carved neurons, ashlar courses and a plinth. */
function backWall(b: PixelBuffer, d: Interior): void {
  // Ashlar: blocks of their own shade, each lit on its top edge.
  for (let row = 0; row < 5; row++) {
    const y = WALL_TOP + 10 + row * 5;
    const off = row % 2 ? 7 : 0;
    for (let x = -off; x < d.width; x += 14) {
      const shade = hash(x, row, 11) < 0.2 ? 2 : hash(x, row, 12) < 0.25 ? 4 : 3;
      b.rect(x, y, 13, 4, R('stone', shade));
      b.hline(x, y, 13, R('stone', shade + 1));
      b.hline(x, y + 4, 14, R('stone', 1));
      b.vline(x + 13, y, 5, R('stone', 1));
      if (hash(x, row, 13) < 0.3) b.set(x + 4 + Math.floor(hash(x, row, 14) * 6), y + 2, R('stone', shade - 1));
    }
  }
  // The cornice, lit on top, a shadow under it.
  b.rect(0, WALL_TOP, d.width, 4, R('stone', 4));
  b.hline(0, WALL_TOP, d.width, R('stone', 6));
  b.hline(0, WALL_TOP + 1, d.width, R('stone', 5));
  for (let x = 0; x < d.width; x += 6) b.rect(x, WALL_TOP + 3, 3, 1, R('stone', 2));
  // The frieze: carved neurons, each joined to the next.
  b.rect(0, WALL_TOP + 4, d.width, 6, R('stone', 2));
  b.hline(0, WALL_TOP + 9, d.width, R('stone', 1));
  for (let x = 6; x < d.width; x += 16) {
    line(b, x + 2, WALL_TOP + 6, x + 14, WALL_TOP + 7, R('stone', 4));
    line(b, x + 2, WALL_TOP + 7, x + 14, WALL_TOP + 6, R('stone', 4));
    b.rect(x, WALL_TOP + 5, 3, 3, R('stone', 4));
    b.set(x + 1, WALL_TOP + 6, R('neon', 3));
  }
  // The plinth along the floor.
  b.rect(0, WALL_FOOT - 4, d.width, 4, R('stone', 2));
  b.hline(0, WALL_FOOT - 4, d.width, R('stone', 4));
  b.hline(0, WALL_FOOT - 1, d.width, R('stone', 1));
  for (const [x, len, s] of [
    [76, 14, 1],
    [122, 9, 2],
    [198, 16, 3],
    [232, 8, 4],
    [314, 20, 5],
  ] as const)
    ivy(b, x, len, s);
}

/** The dais the altar stands on, a step up from the floor. */
const DAIS: Rect = { x: 134, y: WALL_FOOT, w: 52, h: 22 };

function floor(b: PixelBuffer, d: Interior): void {
  // Flagstones in a running bond, each its own quiet shade, joints dark, a few lit on their top edge; darker towards the walls.
  for (let y = WALL_FOOT; y < d.height; y++)
    for (let x = 0; x < d.width; x++) {
      const row = Math.floor((y - WALL_FOOT) / 10);
      const sx = x + (row % 2) * 8;
      const col = Math.floor(sx / 16);
      const jx = sx % 16;
      const jy = (y - WALL_FOOT) % 10;
      const edge = Math.min(1, Math.hypot((x - 160) / 170, (y - 120) / 95));
      const n = hash(col, row, 2) * 0.45 + smooth(x, y, 40, 3) * 0.25 - edge * 0.3 + 0.3;
      let step = n > 0.5 ? 3 : 2;
      if (jx === 0 || jy === 0) step = 1;
      else if (jy === 1 && hash(col, row, 9) < 0.5) step += 1;
      else if (bayer(x, y) < 0.06) step -= 1;
      b.set(x, y, R('stone', step));
      // Moss in the joints near the walls.
      if ((jx === 0 || jy === 0) && edge > 0.75 && hash(x, y, 4) < 0.45) b.set(x, y, R('pine', hash(x, y, 5) < 0.5 ? 2 : 3));
    }
  // A few cracks.
  for (let i = 0; i < 9; i++) {
    let x = 20 + Math.floor(hash(i, 0, 6) * 280);
    let y = 80 + Math.floor(hash(i, 1, 6) * 100);
    for (let s = 0; s < 6; s++) {
      b.set(x, y, R('stone', 1));
      x += hash(i, s, 7) < 0.5 ? 1 : -1;
      y += 1;
    }
  }
  // The dais: a raised floor of smooth slabs, its front step lit.
  b.rect(DAIS.x, DAIS.y, DAIS.w, DAIS.h - 3, R('stone', 4));
  for (let x = DAIS.x; x < DAIS.x + DAIS.w; x += 13) b.vline(x, DAIS.y, DAIS.h - 3, R('stone', 3));
  b.hline(DAIS.x, DAIS.y + DAIS.h - 3, DAIS.w, R('stone', 6));
  b.rect(DAIS.x, DAIS.y + DAIS.h - 2, DAIS.w, 2, R('stone', 2));
  b.vline(DAIS.x, DAIS.y, DAIS.h, R('stone', 5));
  b.vline(DAIS.x + DAIS.w - 1, DAIS.y, DAIS.h, R('stone', 2));
  // The runner from the door to the dais: violet, a border with diamonds, a fringe at the dais.
  const top = DAIS.y + DAIS.h;
  b.rect(146, top, 28, d.height - top, R('violet', 2));
  for (let y = top; y < d.height; y++) {
    for (const x of [148, 171]) b.set(x, y, R('violet', 4));
    if (hash(150, y, 8) < 0.2) b.set(150 + Math.floor(hash(y, 1, 8) * 20), y, R('violet', 1));
    if ((y - top) % 8 === 4) for (const x of [148, 171]) b.set(x - 1, y, R('gold', 3)).set(x + 1, y, R('gold', 3)).set(x, y, R('gold', 4));
  }
  b.vline(146, top, d.height - top, R('violet', 1));
  b.vline(173, top, d.height - top, R('violet', 1));
  for (let x = 147; x < 173; x += 2) b.set(x, top, R('gold', 3));
}

/** The side walls seen from above, their inner edge lit; the south wall either side of the door, and the steps down. */
function walls(b: PixelBuffer, d: Interior): void {
  for (const s of d.solid.slice(1, 5)) {
    for (let y = s.y; y < s.y + s.h; y++)
      for (let x = s.x; x < s.x + s.w; x++) {
        const course = Math.floor(y / 6) % 2;
        const joint = y % 6 === 0 || (x + course * 4) % 9 === 0;
        b.set(x, y, R('stone', joint ? 1 : hash(x >> 2, y >> 2, 21) < 0.3 ? 3 : 2));
      }
  }
  // The inner faces of the side walls, lit by the dusk.
  b.vline(10, WALL_TOP, d.height - WALL_TOP, R('stone', 4));
  b.vline(9, WALL_TOP, d.height - WALL_TOP, R('stone', 3));
  b.vline(309, WALL_TOP, d.height - WALL_TOP, R('stone', 2));
  b.hline(0, 189, 146, R('stone', 4));
  b.hline(174, 189, 146, R('stone', 4));
  // The steps down to the forest, darker as they go.
  for (let y = 190; y < d.height; y++) b.hline(146, y, 28, R('stone', y % 3 === 0 ? 1 : 190 + 6 - y > 3 ? 3 : 2));
  b.vline(145, 190, 10, R('stone', 4));
  b.vline(174, 190, 10, R('stone', 2));
}

// ── The roots, and the pulses climbing them ─────────────────────────────────

/** Where a root meets a column: the middle of its foot. */
const foot = (x: number, y: number): Pt => [x + 3, y + 6];
const DOOR: Pt = [160, 188];
const ALTAR: Pt = [160, DAIS.y + DAIS.h - 1];

/**
 * Every root as its pixels from the front end to the back end, so a pulse
 * runs along it the way the signal goes: from the door to the front row,
 * from each row to every column of the row behind it, and from the back row
 * to the altar.
 */
const ROOT_PIXELS: readonly Pt[][] = (() => {
  const sag = (a: Pt, c: Pt): Pt => [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + 1.5];
  const roots: Pt[][] = [];
  for (const c of COLS) roots.push(curve([DOOR, sag(DOOR, foot(c, ROWS[2])), foot(c, ROWS[2])]));
  for (let r = ROWS.length - 1; r > 0; r--) for (const a of COLS) for (const c of COLS) roots.push(curve([foot(a, ROWS[r]!), sag(foot(a, ROWS[r]!), foot(c, ROWS[r - 1]!)), foot(c, ROWS[r - 1]!)]));
  for (const c of COLS) roots.push(curve([foot(c, ROWS[0]), sag(foot(c, ROWS[0]), ALTAR), ALTAR]));
  return roots;
})();

function roots(b: PixelBuffer): void {
  for (const px of ROOT_PIXELS) px.forEach(([x, y], i) => b.set(x, y, R('neon', hash(i >> 2, x, 61) < 0.25 ? 2 : 1)));
  // A synapse where the roots gather: at every column's foot, at the door and at the altar.
  for (const [x, y] of [...ROWS.flatMap((r) => COLS.map((c) => foot(c, r))), DOOR, ALTAR]) {
    b.hline(x - 2, y, 5, R('neon', 2));
    b.hline(x - 1, y, 3, R('neon', 3));
    b.set(x, y, R('neon', 5));
  }
}

const PULSE_FRAMES = 8;
const PULSES: Rect = { x: 100, y: DAIS.y + DAIS.h - 4, w: 120, h: 200 - (DAIS.y + DAIS.h - 4) };

/** A bright spark on every root, climbing from the door to the altar, each layer a step behind the one before. */
function pulses(k: number): PixelBuffer {
  const b = new PixelBuffer(PULSES.w, PULSES.h);
  ROOT_PIXELS.forEach((px, r) => {
    const layer = r < 4 ? 0 : r < 20 ? 1 : r < 36 ? 2 : 3;
    const t = ((k + layer * 2 + (r % 4)) % PULSE_FRAMES) / PULSE_FRAMES;
    const at = Math.floor(t * px.length);
    for (let j = 0; j < 3; j++) {
      const p = px[at - j];
      if (!p) continue;
      b.set(p[0] - PULSES.x, p[1] - PULSES.y, R('neon', j === 0 ? 6 : j === 1 ? 5 : 4));
    }
  });
  return b;
}

// ── Motes in the dusk ───────────────────────────────────────────────────────

const MOTE_FRAMES = 6;
const MOTES: Rect = { x: 70, y: WALL_TOP + 8, w: 180, h: 56 };

/** Motes drifting up slowly in the light from the open roof, twinkling as they turn. */
function motes(k: number): PixelBuffer {
  const b = new PixelBuffer(MOTES.w, MOTES.h);
  for (let i = 0; i < 22; i++) {
    const phase = (k + i) % MOTE_FRAMES;
    const x = Math.round(hash(i, 0, 71) * (MOTES.w - 4) + 2 + Math.sin((k / MOTE_FRAMES) * Math.PI * 2 + i) * 1.5);
    const y = Math.round(((hash(i, 1, 71) * MOTES.h - k * 1.5) % MOTES.h + MOTES.h) % MOTES.h);
    if (phase === 0) b.set(x, y, R('plaster', 5));
    else if (phase < 3) b.set(x, y, R('violet', 6));
    else if (phase === 3) b.set(x, y, R('violet', 5));
  }
  return b;
}

// ── The columns ─────────────────────────────────────────────────────────────

const COLUMN_H = 19;

/** A fluted column on its 6×6 footprint: a base and a capital a pixel wider, a cyan rune halfway up. */
function column(x: number, y: number, seed: number): InteriorProp {
  const h = COLUMN_H;
  return prop({ x: x - 1, y: y + 6 - h, w: 8, h }, y + 6, (b) => {
    // The capital: an abacus lit on top, an echinus, a shadow under it.
    b.rect(0, 0, 8, 2, R('stone', 5));
    b.hline(0, 0, 8, R('stone', 6));
    b.rect(1, 2, 6, 1, R('stone', 4));
    // The shaft: flutes lit from the left, shaded on the right.
    const shades = [3, 5, 4, 5, 4, 2];
    for (let i = 0; i < 6; i++) b.vline(1 + i, 3, h - 6, R('stone', shades[i]!));
    b.hline(1, 3, 6, R('stone', 2));
    // The rune: a small neuron, its two dendrites, glowing.
    const ry = 7 + Math.floor(hash(seed, 0, 41) * 3);
    b.set(3, ry, R('neon', 5)).set(4, ry, R('neon', 4)).set(2, ry - 1, R('neon', 3)).set(5, ry + 1, R('neon', 3));
    // The base: a torus and a plinth.
    b.rect(0, h - 3, 8, 3, R('stone', 3));
    b.hline(0, h - 3, 8, R('stone', 5));
    b.hline(0, h - 1, 8, R('stone', 2));
    // Some carry ivy.
    if (hash(seed, 1, 42) < 0.35)
      for (let yy = 4; yy < h - 4; yy++) if (hash(yy, seed, 43) < 0.5) b.set(yy % 2 ? 6 : 5, yy, R('leaf', hash(yy, seed, 44) < 0.4 ? 4 : 2));
  });
}

// ── The points' furniture ───────────────────────────────────────────────────

/** The altar on the dais: a carved block, a cyan neuron in its front, a candle at each corner. */
const altar = (w: number, h: number) => (b: PixelBuffer) => {
  const top = h - 11;
  b.rect(0, top, w, 3, R('stone', 6));
  b.hline(0, top, w, R('stone', 7));
  b.hline(0, top + 2, w, R('stone', 4));
  b.rect(1, top + 3, w - 2, 7, R('stone', 4));
  b.vline(1, top + 3, 7, R('stone', 5));
  b.vline(w - 2, top + 3, 7, R('stone', 2));
  b.hline(0, h - 1, w, R('stone', 2));
  // The carved panel and its neuron: a body, three dendrites, an axon.
  b.rect(4, top + 4, w - 8, 5, R('stone', 2));
  const cx = w / 2;
  const cy = top + 6;
  b.rect(cx - 1, cy - 1, 2, 2, R('neon', 5));
  b.set(cx - 3, cy - 1, R('neon', 3)).set(cx - 2, cy - 1, R('neon', 4)).set(cx - 3, cy + 1, R('neon', 3)).set(cx - 2, cy, R('neon', 4));
  b.hline(cx + 1, cy, 4, R('neon', 4));
  b.set(cx + 5, cy - 1, R('neon', 3)).set(cx + 5, cy + 1, R('neon', 3));
  // Candles with a cyan flame on the corners.
  for (const x of [1, w - 3]) {
    b.rect(x, top - 3, 2, 3, R('plaster', 5));
    b.set(x, top - 4, R('neon', 5)).set(x + 1, top - 5, R('neon', 4)).set(x, top - 5, R('neon', 6));
  }
};

const scrollNiche = (w: number, h: number) => (b: PixelBuffer) =>
  archRecess(b, w, h, (q, x, y, iw, ih) => {
    // Three shelves of scrolls and books, a candle on the top one.
    for (let s = 0; s < 3; s++) {
      const sy = y + 9 + s * 10;
      if (sy + 2 > y + ih + 2) break;
      q.hline(x, sy + 1, iw, R('wood', 3));
      q.hline(x, sy + 2, iw, R('wood', 1));
      for (let i = 0; i < Math.floor((iw - 2) / 5); i++) {
        const bx = x + 1 + i * 5;
        const kind = hash(i, s, 51);
        if (kind < 0.55) {
          // A scroll seen end-on: a round roll with its dark core.
          const ramp = kind < 0.3 ? 'wheat' : 'plaster';
          q.rect(bx, sy - 3, 4, 4, R(ramp, 4));
          q.hline(bx, sy - 3, 4, R(ramp, 5));
          q.set(bx + 1, sy - 2, R(ramp, 2)).set(bx + 2, sy - 1, R(ramp, 2));
          if (hash(i, s, 52) < 0.4) q.set(bx + 1, sy - 4, R('crimson', 4));
        } else {
          // A standing book.
          const ramp = kind < 0.75 ? 'violet' : kind < 0.9 ? 'cloth' : 'crimson';
          const bh = 6 + Math.floor(hash(i, s, 53) * 2);
          q.rect(bx, sy + 1 - bh, 3, bh, R(ramp, 3));
          q.vline(bx, sy + 1 - bh, bh, R(ramp, 4));
          q.set(bx + 1, sy - bh + 3, R('gold', 4));
        }
      }
    }
    const cx = x + iw - 5;
    const cy = y + 9;
    q.rect(cx, cy - 4, 2, 4, R('plaster', 5));
    q.set(cx, cy - 5, R('molten', 6)).set(cx, cy - 6, R('molten', 5)).set(cx + 1, cy - 5, R('molten', 4));
  });

const whisperingAlcove = (w: number, h: number) => (b: PixelBuffer) =>
  archRecess(b, w, h, (q, x, y, iw, ih) => {
    const cx = x + iw / 2;
    // The shell behind the seat: rings that carry a voice.
    for (let r = 4; r < iw / 2; r += 4)
      for (let a = 0; a <= Math.PI; a += 0.04) {
        const px = Math.round(cx - Math.cos(a) * r);
        const py = Math.round(y + ih - 10 - Math.sin(a) * r * 0.9);
        if (py >= y) q.set(px, py, R('violet', r % 8 ? 2 : 3));
      }
    // Curtains tied back on both sides.
    for (let yy = y; yy < y + ih; yy++) {
      const t = (yy - y) / ih;
      const wdt = Math.round(5 - Math.sin(t * Math.PI) * 3);
      q.hline(x, yy, wdt, R('violet', 3));
      q.set(x + wdt - 1, yy, R('violet', 4));
      q.hline(x + iw - wdt, yy, wdt, R('violet', 2));
    }
    q.set(x + 3, y + ih / 2, R('gold', 4)).set(x + iw - 3, y + ih / 2, R('gold', 4));
    // The bench and its cushion.
    q.rect(x + 4, y + ih - 5, iw - 8, 5, R('stone', 4));
    q.hline(x + 4, y + ih - 5, iw - 8, R('stone', 6));
    q.rect(x + 8, y + ih - 7, iw - 16, 2, R('violet', 4));
    q.hline(x + 8, y + ih - 7, iw - 16, R('violet', 5));
  });

/** A stele with a rounded top: three bands of runes, one per layer, joined like a small network. */
const layerStele = (w: number, h: number) => (b: PixelBuffer) => {
  for (let y = 0; y < h - 4; y++)
    for (let x = 2; x < w - 2; x++) {
      const dy = y < 6 ? (6 - y) / 6 : 0;
      if (Math.abs(x + 0.5 - w / 2) > ((w - 4) / 2) * Math.sqrt(Math.max(0, 1 - dy * dy))) continue;
      b.set(x, y, R('stone', x < 4 ? 5 : x > w - 5 ? 3 : 4));
    }
  b.rect(0, h - 4, w, 4, R('stone', 3));
  b.hline(0, h - 4, w, R('stone', 5));
  b.hline(0, h - 1, w, R('stone', 1));
  b.rect(5, 8, w - 10, h - 15, R('stone', 2));
  const layers = [2, 4, 2];
  const nodes = layers.map((n, i) => Array.from({ length: n }, (_, j): Pt => [Math.round(5 + ((j + 0.5) * (w - 10)) / n), 12 + i * 11]));
  for (let i = 1; i < nodes.length; i++) for (const a of nodes[i - 1]!) for (const c of nodes[i]!) line(b, a[0], a[1], c[0], c[1], R('neon', 2));
  for (const [x, y] of nodes.flat()) {
    b.rect(x - 1, y - 1, 3, 3, R('neon', 3));
    b.set(x, y, R('neon', 6));
  }
  // Carved lines of text under the network.
  for (let i = 0; i < 2; i++) for (let x = 6; x < w - 6; x++) if (hash(x, i, 55) < 0.7) b.set(x, h - 9 + i * 2, R('stone', 1));
};

/** The Folding Glass: a pane in a carved stone frame on a plinth, a grid on it folded by a ReLU. */
const foldingGlass = (w: number, h: number) => (b: PixelBuffer) => {
  const gx = 6;
  const gy = 7;
  const gw = w - 12;
  const gh = h - 20;
  // The frame and its pediment.
  b.rect(1, 3, w - 2, h - 12, R('stone', 4));
  for (let x = 4; x < w - 4; x++) {
    const peak = Math.round(Math.abs(x + 0.5 - w / 2) / (w / 2 - 4) * 4);
    b.vline(x, peak, 4 - peak + 1, R('stone', 5));
    b.set(x, peak, R('stone', 6));
  }
  b.vline(1, 3, h - 12, R('stone', 5));
  b.vline(w - 2, 3, h - 12, R('stone', 2));
  b.rect(gx - 2, gy - 2, gw + 4, gh + 4, R('stone', 2));
  b.set(w / 2, 2, R('neon', 5)).set(w / 2 - 1, 3, R('neon', 3)).set(w / 2 + 1, 3, R('neon', 3));
  // The glass: deep blue, lighter at the top, a dither between.
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw; x++) {
      const t = y / gh;
      b.set(gx + x, gy + y, R('roofB', t < 0.35 || (t < 0.5 && bayer(x, y) < (0.5 - t) * 6) ? 2 : 1));
    }
  // The grid, folded: a ReLU lays the left half onto the axis, and the lines bend where it folds.
  const map = (u: number, v: number): Pt => {
    const fy = u < 0.45 ? v : 0.5 + (v - 0.5) * (1 - (u - 0.45) * 1.25);
    return [gx + 1 + u * (gw - 3), gy + 1 + fy * (gh - 3)];
  };
  for (let i = 0; i <= 5; i++) {
    const pts: Pt[] = [];
    for (let s = 0; s <= 16; s++) pts.push(map(s / 16, i / 5));
    for (let s = 0; s < pts.length - 1; s++) line(b, Math.round(pts[s]![0]), Math.round(pts[s]![1]), Math.round(pts[s + 1]![0]), Math.round(pts[s + 1]![1]), R('neon', 3));
  }
  for (let j = 0; j <= 6; j++) {
    const u = j / 6;
    const a = map(u, 0);
    const c = map(u, 1);
    line(b, Math.round(a[0]), Math.round(a[1]), Math.round(c[0]), Math.round(c[1]), R('neon', 2));
  }
  // The fold itself, bright, and a glint on the glass.
  const f0 = map(0.45, 0);
  const f1 = map(0.45, 1);
  line(b, Math.round(f0[0]), Math.round(f0[1]), Math.round(f1[0]), Math.round(f1[1]), R('neon', 5));
  for (let i = 0; i < 6; i++) b.set(gx + 3 + i, gy + 6 - i, R('roofB', 5)).set(gx + 5 + i, gy + 6 - i, R('roofB', 4));
  // The plinth.
  b.rect(0, h - 10, w, 10, R('stone', 3));
  b.hline(0, h - 10, w, R('stone', 5));
  b.hline(0, h - 9, w, R('stone', 4));
  b.rect(3, h - 7, w - 6, 4, R('stone', 2));
  for (let x = 6; x < w - 6; x += 8) b.set(x, h - 5, R('neon', 3));
  b.hline(0, h - 1, w, R('stone', 1));
};

/** The Four Flames: four braziers on tripods, each flame its own colour and its own sway; frame `k`. */
const fourFlames = (w: number, h: number) => (k: number) => {
  const b = new PixelBuffer(w, h);
  FLAMES.forEach((ramp, i) => {
    const x = 1 + i * 13;
    const cx = x + 6;
    const bowl = h - 20;
    const top = ramp === 'neon' ? 1 : 2;
    const tip = rampTop(ramp);
    // A halo round the flame.
    for (let y = top + 2; y < bowl; y++)
      for (let xx = x - 1; xx < x + 14; xx++) {
        const e = ((xx + 0.5 - cx) / 7) ** 2 + ((y + 0.5 - (bowl - 7)) / 10) ** 2;
        if (e < 1 && bayer(xx, y + k) < 0.22 * (1 - e)) b.set(xx, y, R(ramp, 2));
      }
    // The flame: a column that sways with the frame, its heart the brightest step.
    for (let y = top; y < bowl; y++) {
      const rise = (bowl - y) / (bowl - top);
      const sway = Math.sin(y * 0.7 + k * 1.6 + i * 1.3) * (0.4 + rise * 1.4);
      const half = (1 - rise) * 4.2 + 0.6 - (hash(y, k + i * 7, 81) < 0.25 ? 0.6 : 0);
      if (rise > 0.88 && hash(y, k + i * 5, 82) < 0.5) continue;
      for (let xx = Math.round(cx - half + sway); xx < cx + half + sway; xx++) {
        const core = Math.abs(xx + 0.5 - cx - sway) / half;
        const step = rise > 0.7 ? tip - 2 : core < 0.35 ? (rise < 0.4 ? tip : tip - 1) : core < 0.75 ? tip - 2 : tip - 3;
        b.set(xx, y, R(ramp, step));
      }
    }
    // A spark above each flame, somewhere else every frame.
    b.set(Math.round(cx - 2 + hash(i, k, 83) * 4), Math.floor(hash(i, k, 84) * 3), R(ramp, tip - 1));
    // The bowl: a rim lit by its flame, embers inside, a dark belly.
    b.hline(x, bowl, 13, R('metal', 6));
    for (let xx = x + 2; xx < x + 11; xx++) if (hash(xx, k, 85) < 0.6) b.set(xx, bowl, R(ramp, tip - 1));
    b.hline(x, bowl + 1, 13, R('metal', 6));
    b.hline(x + 1, bowl + 2, 11, R('metal', 5));
    b.hline(x + 2, bowl + 3, 9, R('metal', 4));
    b.hline(x + 3, bowl + 4, 7, R('metal', 3));
    b.set(x + 1, bowl + 1, R('metal', 7)).set(x + 2, bowl + 2, R('metal', 6));
    // The tripod: three legs, a ring, and their feet.
    line(b, cx - 1, bowl + 5, x + 1, h - 2, R('metal', 5));
    line(b, cx + 1, bowl + 5, x + 11, h - 2, R('metal', 4));
    b.vline(cx, bowl + 5, h - bowl - 6, R('metal', 5));
    b.hline(x + 3, h - 8, 7, R('metal', 5));
    for (const fx of [x + 1, cx, x + 11]) b.hline(fx - 1, h - 1, 2, R('metal', 3));
  });
  return b;
};

const rampTop = (ramp: string) => ({ molten: 7, gold: 6, rose: 5, neon: 6 })[ramp] ?? 5;

/** The Reading Plinth: a lectern of stone with an open book and a candle, a cushion before it. */
const readingPlinth = (w: number, h: number) => (b: PixelBuffer) => {
  const cx = Math.floor(w / 2);
  // The pedestal on its base.
  b.rect(cx - 9, h - 4, 18, 4, R('stone', 3));
  b.hline(cx - 9, h - 4, 18, R('stone', 5));
  b.hline(cx - 9, h - 1, 18, R('stone', 1));
  b.rect(cx - 4, 10, 8, h - 14, R('stone', 4));
  b.vline(cx - 4, 10, h - 14, R('stone', 5));
  b.vline(cx + 3, 10, h - 14, R('stone', 2));
  b.vline(cx - 1, 12, h - 18, R('stone', 3));
  // The slanted top and the open book, a faint cyan glow off its pages.
  for (let y = 4; y < 11; y++) b.hline(cx - 11 + (10 - y) / 3, y, 22 - ((10 - y) * 2) / 3, R('stone', y === 4 ? 6 : 5));
  b.rect(cx - 9, 1, 8, 6, R('plaster', 5));
  b.rect(cx + 1, 1, 8, 6, R('plaster', 4));
  b.vline(cx, 1, 7, R('plaster', 2));
  for (let i = 0; i < 3; i++) {
    b.hline(cx - 8, 2 + i * 2, 6, R('ink', 2));
    b.hline(cx + 2, 2 + i * 2, 6, R('ink', 2));
  }
  b.set(cx - 5, 0, R('neon', 4)).set(cx + 4, 0, R('neon', 4));
  b.vline(cx - 1, 7, 3, R('crimson', 4));
  // A candle on a little stand to the right.
  b.rect(w - 9, h - 10, 4, 10, R('metal', 3));
  b.hline(w - 10, h - 10, 6, R('metal', 5));
  b.rect(w - 8, h - 15, 2, 5, R('plaster', 5));
  b.set(w - 8, h - 16, R('molten', 6)).set(w - 8, h - 17, R('molten', 5)).set(w - 7, h - 16, R('molten', 4));
  // A cushion to kneel on.
  b.rect(1, h - 7, 10, 5, R('violet', 3));
  b.hline(1, h - 7, 10, R('violet', 5));
  b.hline(2, h - 6, 8, R('violet', 4));
  b.hline(1, h - 3, 10, R('violet', 2));
  b.set(1, h - 7, R('gold', 4)).set(10, h - 7, R('gold', 4));
};

/** The Rune Table: a long stone table with rune tiles, a slate with a matrix in chalk, a scroll and an inkwell. */
const runeTable = (w: number, h: number) => (b: PixelBuffer) => {
  const top = 9;
  // Legs and stretcher.
  for (const x of [3, w - 8]) {
    b.rect(x, top + 6, 5, h - top - 6, R('stone', 3));
    b.vline(x, top + 6, h - top - 6, R('stone', 4));
    b.hline(x - 1, h - 2, 7, R('stone', 3));
    b.hline(x - 1, h - 1, 7, R('stone', 1));
  }
  b.rect(8, top + 11, w - 16, 3, R('stone', 2));
  // The slab: lit edge, front face.
  b.rect(0, top, w, 4, R('stone', 5));
  b.hline(0, top, w, R('stone', 6));
  b.rect(0, top + 4, w, 3, R('stone', 3));
  b.hline(0, top + 6, w, R('stone', 2));
  for (let x = 4; x < w - 4; x += 9) b.set(x, top + 5, R('neon', 2));
  // Rune tiles on top, some lit.
  for (let i = 0; i < 5; i++) {
    const x = 3 + i * 5;
    const y = top - 2 - (i % 2);
    b.rect(x, y, 4, 3, R('stone', 6));
    b.hline(x, y + 2, 4, R('stone', 3));
    const lit = i % 3 !== 1;
    b.set(x + 1, y + 1, R('neon', lit ? 5 : 2)).set(x + 2, y, R('neon', lit ? 4 : 2));
  }
  // The slate with a matrix and its brackets.
  const sx = w - 22;
  b.rect(sx, top - 8, 14, 9, R('wood', 2));
  b.rect(sx + 1, top - 7, 12, 7, R('ink', 2));
  b.vline(sx + 2, top - 6, 5, R('plaster', 4));
  b.vline(sx + 11, top - 6, 5, R('plaster', 4));
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) b.set(sx + 4 + c * 2, top - 5 + r * 2, R('plaster', 5));
  // A scroll and an inkwell with its quill.
  b.rect(w - 7, top - 2, 6, 2, R('wheat', 4));
  b.hline(w - 7, top - 2, 6, R('wheat', 5));
  b.rect(28, top - 3, 3, 3, R('ink', 1));
  line(b, 30, top - 3, 33, top - 9, R('plaster', 5));
  b.set(33, top - 9, R('plaster', 6));
};

export function buildShrine(d: Interior): InteriorArt {
  const b = new PixelBuffer(d.width, d.height);
  sky(b, d);
  backWall(b, d);
  floor(b, d);
  roots(b);
  walls(b, d);

  const box = (id: string) => d.points.find((p) => p.id === id)!.box;
  const props: InteriorProp[] = [];
  const at = (id: string, paint: (w: number, h: number) => (q: PixelBuffer) => void, shade = true) => {
    const r = box(id);
    if (shade) shadow(b, r.x - 2, r.y + r.h - 5, r.w + 4, 9);
    props.push(prop(r, r.y + r.h, paint(r.w, r.h)));
  };

  // The ones that move: the pulses on the roots (under everything that stands), the motes in the dusk, and the flames.
  const pulse = Array.from({ length: PULSE_FRAMES }, (_, k) => pulses(k));
  props.push({ buf: pulse[0]!, frames: pulse, frameMs: 160, x: PULSES.x, y: PULSES.y, baseY: 0 });
  const mote = Array.from({ length: MOTE_FRAMES }, (_, k) => motes(k));
  props.push({ buf: mote[0]!, frames: mote, frameMs: 260, x: MOTES.x, y: MOTES.y, baseY: WALL_FOOT });
  const fl = box('four-flames');
  shadow(b, fl.x - 2, fl.y + fl.h - 6, fl.w + 4, 9);
  const flame = Array.from({ length: 4 }, (_, k) => fourFlames(fl.w, fl.h)(k));
  props.push({ buf: flame[0]!, frames: flame, frameMs: 180, x: fl.x, y: fl.y, baseY: fl.y + fl.h });

  at('scroll-niche', scrollNiche, false);
  at('layer-stele', layerStele, false);
  at('whispering-alcove', whisperingAlcove, false);
  at('folding-glass', foldingGlass);
  at('reading-plinth', readingPlinth);
  at('rune-table', runeTable);
  // The altar stands in front of the Shrinekeeper, on its own footprint; her shadow on the dais.
  shadow(b, 152, 68, 16, 6);
  props.push(prop({ x: 150, y: 56, w: 20, h: 16 }, 72, altar(20, 16)));
  ROWS.forEach((y, r) =>
    COLS.forEach((x, c) => {
      shadow(b, x - 2, y + 3, 10, 5);
      props.push(column(x, y, r * 4 + c));
    }),
  );

  const glass = box('folding-glass');
  const light = { x: fl.x + fl.w / 2, y: fl.y + 14, radius: 96, intensity: 0.55, color: FLAME };
  const lights: Light[] = [
    // Dusk from the open roof over the whole shrine, the four flames, the roots' glow along the rows, the glass and the altar.
    { x: 160, y: 0, radius: 240, intensity: 0.22, color: DUSK },
    light,
    { x: 160, y: 126, radius: 70, intensity: 0.35, color: ROOT },
    { x: glass.x + glass.w / 2, y: glass.y + 18, radius: 40, intensity: 0.35, color: ROOT },
    { x: 160, y: 62, radius: 30, intensity: 0.4, color: ROOT },
  ];
  return { base: b, props, lights, flicker: [light], grade: { ambient: -1, tint: [0.97, 0.96, 1.06], lightSteps: 2, glow: 0.2 } };
}

// ── The Shrinekeeper (18×28) ────────────────────────────────────────────────

/**
 * The keeper who lights the rows in order: dark hair in a knot, a long
 * stone-coloured robe with a violet stole and sash, a cyan clasp, and a
 * staff with a small cyan flame at its tip.
 */
const LEGEND: Readonly<Record<string, readonly [string, number]>> = {
  k: ['ink', 1], o: ['ink', 0], c: ['ink', 2], C: ['violet', 2], h: ['skin', 2], H: ['skin', 3], E: ['ink', 0],
  L: ['plaster', 4], R: ['plaster', 3], r: ['plaster', 2], v: ['violet', 3], V: ['violet', 4], q: ['neon', 5],
  n: ['neon', 4], N: ['neon', 6], S: ['neon', 5], t: ['metal', 4], w: ['wood', 3], W: ['wood', 4],
};

/** The body, 14 wide; the staff and the hand are drawn in the four columns beside it. */
const BODY = [
  '..............',
  '..............',
  '......kkk.....',
  '.....kcCck....',
  '....kkcCckk...',
  '...kcCCCCCck..',
  '...kcHHHHHck..',
  '...kcHEHEHck..',
  '...kchHHHhck..',
  '....kchHhck...',
  '...kkLRqRLkk..',
  '..kLRRvRvRRLk.',
  '..kLRRvRvRRRk.',
  '..kVVVVVVVVVk.',
  '..kLRRvRvRRrk.',
  '..kLRrvRvrRrk.',
  '..kLRRvRvRRrk.',
  '..kLRrvRvrRrk.',
  '..kLRRvRvRRrk.',
  '..kLRrvRvrRrk.',
  '..kLRRvRvRRrk.',
  '.kLRRrvRvrRRrk',
  '.kLRRRvRvRRRrk',
  '.kLRRrvRvrRRrk',
  '.kLRRRvRvRRRrk',
  '.kVVVVVVVVVVVk',
  '..krrrrrrrrrk.',
  '...kook.kook..',
];

/** Standing: the staff held at the side, its foot on the ground. */
const STAND_STAFF = ['....', '.n..', 'nNn.', '.n..', 'ktk.', '.w..', '.w..', '.w..', '.w..', '.w..', '.w..', 'hW..', 'HW..', ...Array<string>(15).fill('.w..')];

/** Raising the staff to light the next row: the arm up, the staff lifted, the flame bright with sparks. */
const RAISE_STAFF = ['SnS.', 'nNnS', 'SNn.', 'ktk.', '.w..', '.w..', '.w..', 'hW..', 'HW..', ...Array<string>(15).fill('.w..'), '....', '....', '....', '....'];
const RAISE_BODY = BODY.map((r, i) =>
  i === 7 ? '...kcHEHEHck.R' : i === 8 ? '...kchHHHhckRR' : i === 9 ? '....kchHhck.RR' : i === 10 ? '...kkLRqRLkkR.' : i === 11 ? '..kLRRvRvRRLR.' : r,
);

const join = (body: readonly string[], staff: readonly string[]) => body.map((r, i) => r + staff[i]!);
const STAND = join(BODY, STAND_STAFF);
const RAISE = join(RAISE_BODY, RAISE_STAFF);

function grid(rows: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(18, 28);
  if (rows.length !== 28) throw new Error(`shrinekeeper has ${rows.length} rows`);
  rows.forEach((row, y) => {
    if (row.length !== 18) throw new Error(`shrinekeeper row ${y} is ${row.length} wide`);
    [...row].forEach((ch, x) => {
      const ink = LEGEND[ch];
      if (ink) b.set(x, y, R(ink[0], ink[1]));
    });
  });
  return b;
}

/** Idle frames: standing, breathing, blinking, and raising the staff to light the next row. */
export function shrinekeeperFrames(): PixelBuffer[] {
  const breathe = ['..................', ...STAND.slice(0, 16), ...STAND.slice(17)];
  const blink = STAND.map((r, i) => (i === 7 ? '...kcHHHHHck..' + r.slice(14) : r));
  return [STAND, breathe, STAND, blink, STAND, STAND, RAISE, RAISE, RAISE, STAND].map(grid);
}
