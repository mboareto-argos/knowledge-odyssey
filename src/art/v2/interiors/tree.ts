import type { Interior, Rect } from '../../../content/interiors';
import { TREE_DATA } from '../../../content/treeData.data';
import { bayer } from '../../noise';
import { PixelBuffer } from '../../pixel';
import type { Light } from '../compose';
import { clump, line, R } from '../kit';
import type { InteriorArt, InteriorProp } from './library';

/**
 * The Great Neuron Tree (docs/proposals/w2-tree-adaptive.md, §5 and §6; ADR 0029).
 *
 * A clearing round a great tree at dusk. The trunk rises in the middle of the
 * north under a violet crown that fills the sky; its roots leave the foot in
 * two raised rings, and thinner roots run on over the moss to the furniture.
 * Every root carries two grooves: cyan for the signal, which climbs from the
 * edges to the crown, and amber for the blame, which comes back down. One
 * root on the west never lit, and carries neither: grey-violet, it gets no
 * blame. The Roots of Blame (a carved slab) and the Three Winds (a sand tank)
 * face each other across the roots; the Hollow Archive and the Knothole are
 * old trunks in the forest wall; the Seed Shelf, the Potting Bench, the Bark
 * Desk and the Ring Stump line the south, either side of the trail.
 *
 * Five things move: pulses run along the roots (cyan up, amber down), leaves
 * fall slowly from the crown, fireflies drift at the forest's edge, the amber
 * comes down the slab's graph knot by knot (its glow flickers), and three
 * leaves race down the sand. Every piece of furniture is drawn at its point's
 * box (interiors.ts), so the art and the stage line up.
 */
const DUSK = [170, 140, 230] as const;
const BLAME = [255, 190, 90] as const;
const SIGNAL = [110, 235, 225] as const;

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

/** A step of a ramp, never below 0 (a negative step would count from the top of the ramp). */
const S = (ramp: string, step: number) => R(ramp, Math.max(0, step));

// ── The sky, the forest wall and the floor ─────────────────────────────────

const SKY_BOTTOM = 32;
const FLOOR_TOP = 56;

function sky(b: PixelBuffer, d: Interior): void {
  // Violet overhead, rose then ember at the horizon, banded with a dither between steps.
  const bands: readonly [number, string, number][] = [
    [0, 'violet', 1],
    [7, 'violet', 2],
    [13, 'violet', 3],
    [19, 'violet', 4],
    [24, 'rose', 2],
    [28, 'rose', 3],
    [30, 'molten', 4],
  ];
  for (let y = 0; y < SKY_BOTTOM; y++) {
    let i = 0;
    while (i + 1 < bands.length && y >= bands[i + 1]![0]) i++;
    const next = bands[i + 1];
    for (let x = 0; x < d.width; x++) {
      let [, ramp, step] = bands[i]!;
      if (next && next[0] - y <= 2 && bayer(x, y) < (3 - (next[0] - y)) / 3) [, ramp, step] = next;
      b.set(x, y, R(ramp, step));
    }
  }
  for (let i = 0; i < 24; i++) {
    const x = Math.floor(hash(i, 3, 9) * d.width);
    const y = Math.floor(hash(i, 4, 9) * 12);
    b.set(x, y, R(i % 6 ? 'violet' : 'plaster', i % 6 ? 6 : 5));
  }
  b.set(300, 4, R('plaster', 6)).set(299, 4, R('violet', 5)).set(301, 4, R('violet', 5)).set(300, 3, R('violet', 5)).set(300, 5, R('violet', 5));
}

/** The forest wall to the north: a far layer of violet crowns, a near one of dark pines, trunks, and ferns at its foot. */
function forest(b: PixelBuffer, d: Interior): void {
  for (let i = 0; i < 26; i++) clump(b, i * 13.5 + hash(i, 0, 5) * 6, 26 + hash(i, 1, 5) * 5, 9 + hash(i, 2, 5) * 4, 'violet', 1, i + 50);
  for (let x = 0; x < d.width; x++) for (let y = 32; y < FLOOR_TOP; y++) if (!b.isSolid(x, y) || y > 36) b.set(x, y, R('pine', 0));
  for (let i = 0; i < 30; i++) clump(b, i * 11.6 + hash(i, 3, 5) * 5, 36 + hash(i, 4, 5) * 5, 7 + hash(i, 5, 5) * 3, 'pine', 1, i + 90);
  for (let i = 0; i < 22; i++) {
    const x = 4 + Math.floor(i * 15.3 + hash(i, 6, 5) * 6);
    b.rect(x, 40 + Math.floor(hash(i, 7, 5) * 4), 2, 16, R('wood', 0));
  }
  // Ferns along the foot of the forest.
  for (let x = 0; x < d.width; x++) {
    const h = 2 + Math.floor(smooth(x, 0, 6, 7) * 5);
    for (let y = FLOOR_TOP - h; y < FLOOR_TOP; y++) if (bayer(x, y) < 0.55 + (y - (FLOOR_TOP - h)) / (2 * h)) b.set(x, y, R('pine', y < FLOOR_TOP - h + 2 ? 3 : 2));
  }
}

const TRAIL_TOP = 112;

function ground(b: PixelBuffer, d: Interior): void {
  // Moss and leaf litter in soft patches; lighter round the tree, darker under the forest.
  for (let y = FLOOR_TOP; y < d.height; y++)
    for (let x = 0; x < d.width; x++) {
      const edge = Math.min(1, Math.hypot((x - 160) / 185, (y - 110) / 105));
      const n = smooth(x, y, 18, 20) * 0.8 + smooth(x, y, 6, 21) * 0.2 + (bayer(x, y) - 0.5) * 0.12 - edge * 0.38 + 0.14;
      const step = n > 0.6 ? 4 : n > 0.4 ? 3 : n > 0.2 ? 2 : 1;
      b.set(x, y, R('pine', step));
      const m = hash(x, y, 22);
      if (m < 0.006) b.set(x, y, R('violet', 3));
      else if (m < 0.02) b.set(x, y, R('leaf', step > 2 ? 4 : 3));
    }
  // Fallen leaves in small drifts: violet from the crown, a few turned amber.
  for (let i = 0; i < 60; i++) {
    const x = 14 + Math.floor(hash(i, 0, 23) * 292);
    const y = 60 + Math.floor(hash(i, 1, 23) * 128);
    const amber = i % 5 === 0;
    b.set(x, y, R(amber ? 'gold' : 'violet', amber ? 2 : 3)).set(x + 1, y, R(amber ? 'gold' : 'violet', amber ? 1 : 2));
  }
  // The trail from the south opening to the Rootwarden: trodden earth with ragged edges and a few flat stones.
  for (let y = TRAIL_TOP; y < d.height; y++) {
    const half = 7 + Math.round((y - TRAIL_TOP) / 11) + (hash(y >> 1, 0, 26) < 0.4 ? 1 : 0);
    for (let x = 160 - half; x < 160 + half; x++) {
      const edge = Math.min(x - (160 - half), 160 + half - 1 - x);
      if (edge < 2 && bayer(x, y) > edge * 0.5 + 0.25) continue;
      b.set(x, y, R('dirt', edge < 2 ? 1 : hash(x >> 1, y >> 1, 27) < 0.3 ? 1 : 2));
    }
  }
  for (const [x, y, w] of [
    [155, 122, 8],
    [161, 136, 8],
    [153, 150, 9],
    [162, 164, 9],
    [154, 178, 9],
  ] as const) {
    b.rect(x, y, w, 4, R('stone', 2));
    b.hline(x, y, w, R('stone', 4));
    b.hline(x, y + 3, w, R('stone', 1));
  }
  // Mushrooms that glow faintly, in small rings.
  for (const [cx, cy] of [
    [80, 66],
    [244, 70],
    [130, 128],
    [196, 140],
    [52, 186],
    [300, 136],
  ] as const)
    for (let i = 0; i < 4; i++) {
      const x = cx + Math.round(Math.cos(i * 1.7) * 4);
      const y = cy + Math.round(Math.sin(i * 1.7) * 2);
      b.set(x, y + 1, R('plaster', 2)).set(x, y, R('lagoon', 5)).set(x + 1, y, R('lagoon', 4));
    }
  b.rect(d.exit.x, d.exit.y, d.exit.w, d.exit.h, R('dirt', 1));
}

/** The forest closing the sides and the south: dense dark clumps. */
function walls(b: PixelBuffer, d: Interior): void {
  const bush = (x: number, y: number, r: number, seed: number) => clump(b, x, y, r, 'pine', 1, seed);
  for (let y = 60; y < d.height; y += 9) {
    bush(4 + hash(y, 0, 31) * 3, y, 6 + hash(y, 1, 31) * 2, y);
    bush(d.width - 5 - hash(y, 2, 31) * 3, y, 6 + hash(y, 3, 31) * 2, y + 300);
  }
  for (const [x0, x1] of [
    [0, d.exit.x],
    [d.exit.x + d.exit.w, d.width],
  ] as const)
    for (let x = x0 + 5; x < x1 - 2; x += 10) bush(x + hash(x, 4, 31) * 3, 202 + hash(x, 5, 31) * 2, 6 + hash(x, 6, 31) * 2, x + 600);
}

// ── The great tree: trunk and crown ────────────────────────────────────────

const TRUNK_X = 160;
const TRUNK_TOP = 30;
const TRUNK_FOOT = 80;
/** The trunk's half-width at a row: straight under the crown, flaring into the roots. */
const trunkHalf = (y: number) => (y < 58 ? 16 : 16 + ((y - 58) / (TRUNK_FOOT - 58)) ** 1.6 * 10);
/** The two grooves up the trunk: the signal's on the west, the blame's on the east. */
const TRUNK_SIGNAL_X = 153;
const TRUNK_BLAME_X = 167;

function trunk(b: PixelBuffer): void {
  for (let y = TRUNK_TOP; y < TRUNK_FOOT; y++) {
    const half = trunkHalf(y);
    const x0 = Math.round(TRUNK_X - half);
    const x1 = Math.round(TRUNK_X + half);
    for (let x = x0; x < x1; x++) {
      const t = (x + 0.5 - x0) / (x1 - x0);
      // Bark in vertical plates: lit on the west by the dusk, dark on the east.
      let step = t < 0.12 ? 4 : t < 0.35 ? 3 : t < 0.75 ? 2 : 1;
      const plate = Math.floor((x - x0) / 4 + smooth(x, y, 9, 5) * 1.5);
      if ((x - x0 + Math.round(smooth(0, y, 7, plate) * 2)) % 4 === 0) step -= 1;
      if (hash(plate, y >> 2, 6) < 0.12) step -= 1;
      if (hash(x, y, 7) < 0.04) step += 1;
      b.set(x, y, S('wood', step));
    }
    b.set(x0 - 1, y, R('ink', 1)).set(x1, y, R('ink', 1));
  }
  // Knots in the bark, and moss climbing the west side.
  for (const [x, y] of [
    [149, 44],
    [172, 52],
    [158, 64],
  ] as const) {
    b.ellipse(x - 2, y - 2, 5, 4, R('wood', 1));
    b.set(x, y - 1, R('wood', 3));
  }
  for (let y = 50; y < TRUNK_FOOT; y++) {
    const x0 = Math.round(TRUNK_X - trunkHalf(y));
    const len = Math.round(2 + smooth(0, y, 5, 8) * 4);
    for (let x = x0; x < x0 + len; x++) if (bayer(x, y) < 0.6) b.set(x, y, R('leaf', hash(x, y, 9) < 0.3 ? 4 : 3));
  }
  // The two grooves, dim until a pulse runs through them.
  for (let y = TRUNK_TOP + 6; y < TRUNK_FOOT; y++) {
    b.set(TRUNK_SIGNAL_X + Math.round(Math.sin(y * 0.22) * 0.8), y, R('neon', 2));
    b.set(TRUNK_BLAME_X + Math.round(Math.sin(y * 0.22 + 2) * 0.8), y, R('gold', 1));
  }
}

/** The crown: clumps of violet leaves in a wide dome, lit from the sky, its underside in shadow; buds of cyan and turning amber leaves. */
function crown(b: PixelBuffer): void {
  const cx = 160;
  const cy = 18;
  // Branches forking out of the trunk into the crown.
  for (const [ex, ey] of [
    [96, 26],
    [122, 16],
    [160, 8],
    [198, 16],
    [224, 26],
  ] as const) {
    line(b, TRUNK_X + Math.sign(ex - TRUNK_X) * 6, TRUNK_TOP + 6, ex, ey, R('wood', 2));
    line(b, TRUNK_X + Math.sign(ex - TRUNK_X) * 6, TRUNK_TOP + 7, ex, ey + 1, R('wood', 1));
  }
  const clumps: [number, number, number, number][] = [];
  for (let i = 0; i < 14; i++) {
    const a = Math.PI * (i / 13);
    clumps.push([cx - Math.cos(a) * 80, cy + 18 - Math.sin(a) * 26, 12 + hash(i, 0, 61) * 4, 2]);
  }
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * ((i + 0.5) / 9);
    clumps.push([cx - Math.cos(a) * 50, cy + 8 - Math.sin(a) * 14, 14 + hash(i, 1, 61) * 4, 3]);
  }
  clumps.push([cx, cy - 6, 18, 3], [cx - 24, cy - 2, 14, 3], [cx + 24, cy - 2, 14, 3]);
  clumps.forEach(([x, y, r, base], i) => clump(b, x, y, r, 'violet', base, i * 13 + 7));
  // The underside: a band of shade where the crown meets the trunk.
  for (let x = 86; x < 236; x++)
    for (let y = 28; y < 48; y++) {
      if (!b.isSolid(x, y)) continue;
      const e = ((x - cx) / 76) ** 2 + ((y - 12) / 30) ** 2;
      if (e > 0.85 && e < 1.25 && bayer(x, y) < 0.6) b.shift(x, y, -1);
    }
  // Buds of signal, and leaves turning amber with the blame.
  for (let i = 0; i < 22; i++) {
    const x = Math.round(cx + (hash(i, 2, 62) - 0.5) * 168);
    const y = Math.round(4 + hash(i, 3, 62) * 36);
    if (((x - cx) / 86) ** 2 + ((y - 20) / 26) ** 2 > 1) continue;
    if (i % 3 === 0) b.set(x, y, R('neon', 4)).set(x, y - 1, R('neon', 5));
    else b.set(x, y, R('gold', 3)).set(x + 1, y, R('gold', 2));
  }
  for (let i = 0; i < 16; i++) {
    const x = Math.round(cx + (hash(i, 4, 63) - 0.5) * 150);
    const y = Math.round(hash(i, 5, 63) * 20);
    if (b.isSolid(x, y)) b.set(x, y, R('violet', i % 3 ? 5 : 6));
  }
}

// ── The roots ──────────────────────────────────────────────────────────────

interface Root {
  /** The points, from the outer end to the trunk: the way the signal runs. */
  readonly pts: readonly Pt[];
  /** The radius at the outer end and at the trunk's end: a root thickens towards the tree. */
  readonly r: readonly [number, number];
  /** A root that never lit: grey-violet, no grooves, no pulses. */
  readonly dead?: boolean;
}

/** Raised roots carry two grooves; the thin ones on the moss carry the pulses in their middle. */
const thick = (root: Root) => Math.max(...root.r) > 2.4;
const mirror = (root: Root): Root => ({ ...root, pts: root.pts.map(([x, y]) => [320 - x, y] as Pt) });

const WEST: readonly Root[] = [
  // The first ring, raised, into the trunk's foot.
  { pts: [[108, 76.5], [117, 76], [127, 75.5], [136, 74], [142, 73]], r: [3.2, 4.4] },
  // The second ring, raised, and on up to the trunk over the moss.
  { pts: [[88, 103.5], [98, 103], [110, 102.5], [122, 101.5], [129, 99]], r: [2.6, 3.4] },
  { pts: [[129, 99], [133, 91], [139, 82]], r: [1.8, 2.2] },
  // From the old trunk of the Archive to the first ring.
  { pts: [[42, 57], [58, 63], [80, 71], [96, 75.5], [108, 76.5]], r: [1.2, 2.2] },
  // From the slab to the second ring.
  { pts: [[70, 113], [78, 108], [88, 104]], r: [1.5, 2.2] },
  // From under the Potting Bench, winding up to the second ring.
  { pts: [[86, 150], [83, 138], [90, 124], [97, 109]], r: [1.3, 2] },
];

const ROOTS: readonly Root[] = [
  ...WEST,
  ...WEST.map(mirror),
  // The root that never lit: grey-violet, no blame.
  { pts: [[40, 141], [50, 133], [60, 130], [70, 122], [80, 114], [89, 108]], r: [1.1, 1.8], dead: true },
];
const ROOT_PIXELS = ROOTS.map((r) => curve(r.pts));
const radiusAt = (root: Root, j: number, n: number) => root.r[0] + (root.r[1] - root.r[0]) * (n > 1 ? j / (n - 1) : 0);

function roots(b: PixelBuffer, d: Interior): void {
  // Paint each root as a mask, then shade it: lit along its top, dark underneath, a shadow on the moss below.
  for (const [i, root] of ROOTS.entries()) {
    const mask = new Uint8Array(d.width * d.height);
    const px = ROOT_PIXELS[i]!;
    px.forEach(([x, y], j) => {
      const r = radiusAt(root, j, px.length) + (hash(j >> 2, i, 39) - 0.5) * 0.5;
      const rr = Math.ceil(r);
      for (let dy = -rr; dy <= rr; dy++)
        for (let dx = -rr; dx <= rr; dx++) if (dx * dx + dy * dy <= r * r && x + dx >= 0 && x + dx < d.width && y + dy >= 0 && y + dy < d.height) mask[(y + dy) * d.width + x + dx] = 1;
    });
    const on = (x: number, y: number) => x >= 0 && y >= 0 && x < d.width && y < d.height && mask[y * d.width + x] === 1;
    const ramp = root.dead ? 'smoke' : 'wood';
    for (let y = 0; y < d.height; y++)
      for (let x = 0; x < d.width; x++) {
        if (!on(x, y)) {
          if (on(x, y - 1) || (thick(root) && on(x, y - 2))) b.shift(x, y, on(x, y - 1) ? -2 : -1);
          continue;
        }
        let step = !on(x, y - 1) ? 4 : !on(x, y - 2) ? 3 : !on(x, y + 1) ? 1 : 2;
        if (step >= 2 && step <= 3 && hash(x >> 1, y, 40 + i) < 0.18) step -= 1;
        if (root.dead) step = Math.min(step, 3);
        b.set(x, y, S(ramp, step));
      }
    // The grooves of a raised root: cyan just above its middle, amber just below.
    if (!root.dead && thick(root))
      for (const [x, y] of px) {
        b.set(x, y - 1, R('neon', 2));
        b.set(x, y + 1, R('gold', 2));
      }
  }
}

// ── The pulses: signal up, blame down ──────────────────────────────────────

const PULSE_FRAMES = 8;
const PULSES: Rect = { x: 36, y: TRUNK_TOP, w: 248, h: 126 };

/** Every live root's grooves as two paths, plus the trunk's: the signal's from the edges to the crown, the blame's back. */
const PULSE_PATHS: readonly { readonly px: readonly Pt[]; readonly ramp: 'neon' | 'gold'; readonly phase: number }[] = (() => {
  const out: { px: Pt[]; ramp: 'neon' | 'gold'; phase: number }[] = [];
  ROOTS.forEach((root, i) => {
    if (root.dead) return;
    const [up, down] = thick(root) ? [-1, 1] : [0, 0];
    const px = ROOT_PIXELS[i]!;
    out.push({ px: px.map(([x, y]) => [x, y + up] as Pt), ramp: 'neon', phase: i });
    out.push({ px: px.map(([x, y]) => [x, y + down] as Pt).reverse(), ramp: 'gold', phase: i * 3 + 1 });
  });
  const up: Pt[] = [];
  for (let y = TRUNK_FOOT - 1; y >= TRUNK_TOP + 6; y--) up.push([TRUNK_SIGNAL_X + Math.round(Math.sin(y * 0.22) * 0.8), y]);
  const down: Pt[] = [];
  for (let y = TRUNK_TOP + 6; y < TRUNK_FOOT; y++) down.push([TRUNK_BLAME_X + Math.round(Math.sin(y * 0.22 + 2) * 0.8), y]);
  out.push({ px: up, ramp: 'neon', phase: 0 }, { px: down, ramp: 'gold', phase: 4 });
  return out;
})();

function pulses(k: number): PixelBuffer {
  const b = new PixelBuffer(PULSES.w, PULSES.h);
  for (const { px, ramp, phase } of PULSE_PATHS) {
    const t = ((k + phase) % PULSE_FRAMES) / PULSE_FRAMES;
    const at = Math.floor(t * px.length);
    for (let j = 0; j < 3; j++) {
      const p = px[at - j];
      if (p) b.set(p[0] - PULSES.x, p[1] - PULSES.y, R(ramp, 6 - j));
    }
  }
  return b;
}

// ── Falling leaves and fireflies ───────────────────────────────────────────

const LEAF_FRAMES = 12;
const LEAVES: Rect = { x: 68, y: 10, w: 184, h: 88 };

/** Leaves falling slowly from the crown, swaying as they go: violet, and now and then one turned amber. */
function leaves(k: number): PixelBuffer {
  const b = new PixelBuffer(LEAVES.w, LEAVES.h);
  for (let i = 0; i < 14; i++) {
    const x0 = 8 + hash(i, 0, 71) * (LEAVES.w - 16);
    const fall = ((hash(i, 1, 71) * LEAVES.h + k * (LEAVES.h / LEAF_FRAMES) * (0.5 + (i % 2) * 0.5)) % LEAVES.h + LEAVES.h) % LEAVES.h;
    const sway = Math.sin(k * ((2 * Math.PI) / LEAF_FRAMES) * (1 + (i % 2)) + i) * 2.5;
    const x = Math.round(x0 + sway);
    const y = Math.round(fall);
    const amber = i % 4 === 0;
    const ramp = amber ? 'gold' : 'violet';
    // A leaf two pixels long, tipped the way it sways.
    b.set(x, y, R(ramp, amber ? 4 : 5)).set(x + (sway > 0 ? 1 : -1), y + (k % 2), R(ramp, amber ? 3 : 4));
  }
  return b;
}

const FLY_FRAMES = 6;
const FLIES: Rect = { x: 10, y: 30, w: 300, h: 24 };

function flies(k: number): PixelBuffer {
  const b = new PixelBuffer(FLIES.w, FLIES.h);
  for (let i = 0; i < 18; i++) {
    const phase = (k + i) % FLY_FRAMES;
    const x = Math.round(hash(i, 0, 81) * (FLIES.w - 4) + 2 + Math.sin((k / FLY_FRAMES) * Math.PI * 2 + i) * 2);
    const y = Math.round(hash(i, 1, 81) * (FLIES.h - 4) + 2 + Math.cos((k / FLY_FRAMES) * Math.PI * 2 + i * 2) * 1.5);
    if (x > 116 && x < 204) continue; // not over the trunk
    if (phase < 2) b.set(x, y, R('lagoon', 6)).set(x + 1, y, R('lagoon', 4));
    else if (phase < 4) b.set(x, y, R('lagoon', 5));
  }
  return b;
}

// ── The points' furniture ──────────────────────────────────────────────────

/** An old trunk standing in the forest wall, its foot on the floor's edge: the shell of the Archive and the Knothole. */
function oldTrunk(b: PixelBuffer, w: number, h: number, seed: number): void {
  // Its crown merges with the forest.
  for (let i = 0; i < 4; i++) clump(b, 6 + i * ((w - 12) / 3), 5 + hash(i, seed, 91) * 3, 7 + hash(i, seed, 92) * 2, i % 2 ? 'pine' : 'violet', i % 2 ? 2 : 2, seed * 5 + i);
  for (let y = 6; y < h; y++) {
    const flare = y > h - 9 ? Math.round(((y - (h - 9)) / 9) ** 1.5 * 5) : 0;
    const x0 = 4 - flare;
    const x1 = w - 4 + flare;
    for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) {
      const t = (x + 0.5 - x0) / (x1 - x0);
      let step = t < 0.12 ? 4 : t < 0.4 ? 3 : t < 0.8 ? 2 : 1;
      if ((x + Math.round(smooth(0, y, 6, x >> 2) * 2)) % 4 === 0) step -= 1;
      if (hash(x >> 1, y >> 2, seed) < 0.1) step -= 1;
      b.set(x, y, S('wood', step));
    }
  }
  // Moss on its west side and roots at its foot.
  for (let y = 10; y < h; y++) for (let x = 4; x < 4 + Math.round(1 + smooth(0, y, 5, seed) * 3); x++) if (bayer(x, y) < 0.55) b.set(x, y, R('leaf', 3));
  for (const dx of [-1, 1]) {
    line(b, w / 2 + dx * 8, h - 4, w / 2 + dx * (w / 2 - 1), h - 1, R('wood', 1));
    line(b, w / 2 + dx * 8, h - 5, w / 2 + dx * (w / 2 - 2), h - 2, R('wood', 3));
  }
}

/** The Hollow Archive: an old trunk hollowed out, shelves of rolled bark and books inside, a candle. */
const hollowArchive = (w: number, h: number) => (b: PixelBuffer) => {
  oldTrunk(b, w, h, 3);
  const hx = 10;
  const hy = 13;
  const hw = w - 20;
  const hh = h - 22;
  // The hollow's lip, then its dark inside, warmer near the candle.
  b.ellipse(hx - 2, hy - 2, hw + 4, hh + 4, R('wood', 1));
  b.ellipse(hx - 1, hy - 1, hw + 2, hh + 2, R('wood', 4));
  b.ellipse(hx, hy, hw, hh, R('ink', 1));
  for (let y = hy; y < hy + hh; y++) for (let x = hx; x < hx + hw; x++) if (b.get(x, y) === R('ink', 1) && bayer(x, y) < 0.25 && y > hy + hh / 2) b.set(x, y, R('ink', 2));
  for (const [s, sy] of [
    [0, hy + 12],
    [1, hy + 22],
  ] as const) {
    b.hline(hx + 2, sy + 1, hw - 4, R('wood', 3));
    b.hline(hx + 2, sy + 2, hw - 4, R('wood', 1));
    for (let i = 0; i < Math.floor((hw - 6) / 4); i++) {
      const bx = hx + 3 + i * 4;
      const kind = hash(i, s, 93);
      if (kind < 0.5) {
        // Rolled bark, end-on.
        b.rect(bx, sy - 2, 3, 3, R('sand', 3));
        b.hline(bx, sy - 2, 3, R('sand', 4));
        b.set(bx + 1, sy - 1, R('wood', 2));
      } else {
        const ramp = kind < 0.7 ? 'violet' : kind < 0.85 ? 'cloth' : 'crimson';
        const bh = 5 + Math.floor(hash(i, s, 94) * 3);
        b.rect(bx, sy + 1 - bh, 3, bh, R(ramp, 3));
        b.vline(bx, sy + 1 - bh, bh, R(ramp, 4));
        b.set(bx + 1, sy - bh + 3, R('gold', 4));
      }
    }
  }
  // The candle on the top shelf, and its glow.
  const cx = hx + hw - 6;
  const cy = hy + 12;
  b.rect(cx, cy - 4, 2, 4, R('plaster', 5));
  b.set(cx, cy - 5, R('molten', 6)).set(cx, cy - 6, R('molten', 5)).set(cx + 1, cy - 5, R('molten', 4));
  for (let y = cy - 9; y < cy + 2; y++) for (let x = cx - 4; x < cx + 6; x++) if (b.get(x, y) === R('ink', 1) && bayer(x, y) < 0.3) b.set(x, y, R('gold', 0));
};

/** The Knothole: an old trunk with a great knot, its rings round a dark hole where a voice comes back. */
const knothole = (w: number, h: number) => (b: PixelBuffer) => {
  oldTrunk(b, w, h, 7);
  const cx = w / 2;
  const cy = h / 2 + 2;
  for (let r = 13; r >= 5; r--) {
    const step = r === 13 ? 1 : r % 2 ? 4 : 3;
    for (let a = 0; a < Math.PI * 2; a += 0.03) b.set(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 0.9), R('wood', step));
  }
  b.ellipse(cx - 5, cy - 5, 10, 9, R('ink', 0));
  b.hline(cx - 3, cy - 5, 6, R('ink', 2));
  // Rings of a voice, coming back out of the hole.
  for (const [r, step] of [
    [8, 4],
    [12, 3],
    [16, 2],
  ] as const)
    for (let a = -0.7; a <= 0.7; a += 0.05) {
      const x = Math.round(cx + Math.cos(a) * r);
      const y = Math.round(cy + Math.sin(a) * r * 0.9);
      if (x < w - 2 && Math.abs(x - cx) > 6) b.set(x, y, R('rose', step));
    }
  // A small carved sign under the knot.
  b.rect(cx - 7, h - 12, 14, 5, R('wood', 4));
  b.hline(cx - 7, h - 12, 14, R('wood', 5));
  b.hline(cx - 5, h - 10, 10, R('wood', 2));
};

const SLAB_FRAMES = 5;
/** The slab's graph, L = (a·b + c)²: its knots by level, from the loss down, and who each hangs from. */
const KNOTS: readonly { readonly at: Pt; readonly level: number; readonly from?: number }[] = [
  { at: [28, 6], level: 0 },
  { at: [28, 13], level: 1, from: 0 },
  { at: [20, 20], level: 2, from: 1 },
  { at: [36, 20], level: 2, from: 1 },
  { at: [14, 27], level: 3, from: 2 },
  { at: [26, 27], level: 3, from: 2 },
];

/** The Roots of Blame, one frame of five: a carved slab, the blame lighting its graph one level at a time down from the loss, and roots gripping its foot. */
const rootsOfBlame = (w: number, h: number) => (k: number) => {
  const b = new PixelBuffer(w, h);
  const top = 0;
  const foot = h - 12;
  // The slab: rounded top, lit on the west.
  for (let y = top; y < foot; y++)
    for (let x = 5; x < w - 5; x++) {
      const dy = y < 6 ? (6 - y) / 6 : 0;
      if (Math.abs(x + 0.5 - w / 2) > ((w - 10) / 2) * Math.sqrt(Math.max(0, 1 - dy * dy))) continue;
      const step = x < 8 ? 5 : x > w - 9 ? 2 : hash(x >> 2, y >> 2, 95) < 0.2 ? 3 : 4;
      b.set(x, y, R('stone', step));
    }
  // The carved face, a little darker, and moss on the top.
  b.rect(9, 3, w - 18, foot - 7, R('stone', 2));
  for (let x = 8; x < w - 8; x++) if (hash(x, 0, 96) < 0.6) b.set(x, 1 + (hash(x, 1, 96) < 0.5 ? 1 : 0), R('leaf', hash(x, 2, 96) < 0.4 ? 4 : 3));
  const ox = Math.round((w - 56) / 2);
  const lit = k < 4 ? k : -1;
  // The edges, cut into the stone and inlaid with amber; the one the blame just came down, bright.
  for (const [i, n] of KNOTS.entries()) {
    if (n.from === undefined) continue;
    const p = KNOTS[n.from]!.at;
    const bright = n.level === lit;
    line(b, ox + p[0], p[1] + 1, ox + n.at[0], n.at[1] + 1, R('stone', 1));
    line(b, ox + p[0], p[1], ox + n.at[0], n.at[1], R('gold', bright ? 5 : n.level < lit ? 3 : 2));
    if (bright && i % 2 === 0) b.set(ox + Math.round((p[0] + n.at[0]) / 2), Math.round((p[1] + n.at[1]) / 2), R('gold', 6));
  }
  // The knots: those the blame has reached glow, the one it is at now brightest, with a halo.
  for (const n of KNOTS) {
    const [x, y] = [ox + n.at[0], n.at[1]];
    const now = n.level === lit;
    const reached = lit >= 0 && n.level < lit;
    if (now) for (let yy = y - 3; yy <= y + 3; yy++) for (let xx = x - 3; xx <= x + 3; xx++) if (Math.hypot(xx - x, yy - y) < 3.5 && bayer(xx, yy) < 0.5 && b.get(xx, yy) === R('stone', 2)) b.set(xx, yy, R('gold', 1));
    b.rect(x - 1, y - 1, 3, 3, R('gold', now ? 5 : reached ? 4 : 2));
    b.set(x, y, R('gold', now ? 6 : reached ? 5 : 3));
  }
  // Carved lines of text under the graph.
  for (let i = 0; i < 2; i++) for (let x = 12; x < w - 12; x++) if (hash(x, i, 97) < 0.7) b.set(x, foot - 5 + i * 2, R('stone', 1));
  // The plinth.
  b.rect(1, foot, w - 2, 12, R('stone', 3));
  b.hline(1, foot, w - 2, R('stone', 5));
  b.hline(1, foot + 1, w - 2, R('stone', 4));
  b.hline(1, h - 1, w - 2, R('stone', 1));
  for (let x = 4; x < w - 4; x += 11) b.vline(x, foot + 2, 9, R('stone', 2));
  // Roots climbing over the plinth's corners from the moss; the amber groove of the east one runs on to the floor root.
  for (const [x0, x1, x2] of [
    [0, 4, 9],
    [w - 1, w - 5, w - 10],
  ] as const) {
    line(b, x0, h - 1, x1, foot + 3, R('wood', 1));
    line(b, x1, foot + 3, x2, foot, R('wood', 1));
    line(b, x0 + Math.sign(x1 - x0), h - 1, x1 + Math.sign(x1 - x0), foot + 3, R('wood', 3));
    line(b, x1 + Math.sign(x1 - x0), foot + 2, x2, foot - 1, R('wood', 4));
  }
  line(b, w - 5, foot + 4, w - 2, h - 2, R('gold', lit === 3 ? 5 : 2));
  return b;
};

const WIND_FRAMES = 10;
const WINDS = ['molten', 'neon', 'rose'] as const;

/** The Three Winds, one frame of ten: a sand tank raked into a narrow valley, three leaves racing down it on their real paths, three vanes behind. */
const threeWinds = (w: number, h: number) => (k: number) => {
  const b = new PixelBuffer(w, h);
  const top = 9;
  // The vanes, on posts behind the tank, their pennants flapping.
  WINDS.forEach((ramp, i) => {
    const x = 9 + i * 19;
    b.vline(x, 1, top + 1, R('wood', 2));
    b.vline(x + 1, 1, top + 1, R('wood', 3));
    b.set(x, 0, R('metal', 5)).set(x + 1, 0, R('metal', 6));
    const flap = (k + i) % 2;
    for (let j = 0; j < 5; j++) b.hline(x + 2, 1 + j + (j > 1 ? flap : 0), Math.max(1, 5 - j + (flap && j < 2 ? 1 : 0)), R(ramp, j < 2 ? 5 : 4));
  });
  // The tank: a wooden frame lit on its rim, sand inside.
  b.rect(0, top, w, h - top, R('wood', 2));
  b.hline(0, top, w, R('wood', 4));
  b.hline(0, top + 1, w, R('wood', 3));
  b.hline(0, h - 1, w, R('wood', 1));
  b.vline(0, top, h - top, R('wood', 3));
  b.vline(w - 1, top, h - top, R('wood', 1));
  for (let x = 4; x < w - 4; x += 9) b.set(x, h - 3, R('wood', 1));
  const sx0 = 3;
  const sx1 = w - 3;
  const sy0 = top + 3;
  const sy1 = h - 4;
  for (let y = sy0; y < sy1; y++) for (let x = sx0; x < sx1; x++) b.set(x, y, R('sand', y < sy0 + 2 ? 2 : bayer(x, y) < 0.08 ? 4 : 3));
  // The valley on the sand, seen from above at a slant: x from −4.5 to 0.7, and y drawn taller than it is, so the rings show.
  const v = TREE_DATA.valley;
  const ux = (sx1 - sx0) / 5.2;
  const uy = 7;
  const cx = sx0 + 4.5 * ux;
  const cy = (sy0 + 1 + sy1) / 2;
  const X = (vx: number) => cx + vx * ux;
  const Y = (vy: number) => cy - vy * uy;
  const inSand = (x: number, y: number) => x >= sx0 && x < sx1 && y >= sy0 + 1 && y < sy1;
  // Raked rings of equal height: f = ½(x² + 25y²) at √(2f) = 1 … 5, deeper towards the floor.
  for (let r = 1; r <= 5; r++)
    for (let a = 0; a < Math.PI * 2; a += 0.01) {
      const x = Math.round(X((Math.cos(a) * r) / Math.sqrt(v.a)));
      const y = Math.round(Y((Math.sin(a) * r) / Math.sqrt(v.b)) * 1);
      if (inSand(x, y)) b.set(x, y, R('sand', r <= 2 ? 1 : 2));
    }
  b.rect(Math.round(cx) - 1, Math.round(cy), 3, 1, R('sand', 0));
  // The leaves, and the trails they have left in the sand.
  TREE_DATA.winds.forEach((wnd, i) => {
    const path = wnd.run.path;
    const at = Math.round((k / (WIND_FRAMES - 1)) * (path.length - 1));
    for (let j = Math.max(0, at - 12); j < at; j++) {
      const x = Math.round(X(path[j]![0]));
      const y = Math.round(Y(path[j]![1]));
      if (inSand(x, y)) b.set(x, y, R(WINDS[i]!, j > at - 6 ? 3 : 2));
    }
    const x = Math.min(sx1 - 2, Math.max(sx0, Math.round(X(path[at]![0]))));
    const y = Math.min(sy1 - 1, Math.max(sy0 + 1, Math.round(Y(path[at]![1]))));
    b.set(x, y, R(WINDS[i]!, 5)).set(x + 1, y, R(WINDS[i]!, 4)).set(x, y - 1, R(WINDS[i]!, 4));
  });
  return b;
};

/** The Seed Shelf: a little open cupboard of jars of seeds, a pot with a sprout on top. */
const seedShelf = (w: number, h: number) => (b: PixelBuffer) => {
  b.rect(1, 6, w - 2, h - 6, R('wood', 2));
  b.vline(1, 6, h - 6, R('wood', 4));
  b.vline(w - 2, 6, h - 6, R('wood', 1));
  b.rect(3, 8, w - 6, h - 12, R('wood', 0));
  b.hline(0, 6, w, R('wood', 4));
  b.hline(0, 7, w, R('wood', 3));
  for (const [s, sy] of [
    [0, 17],
    [1, 26],
  ] as const) {
    b.hline(3, sy, w - 6, R('wood', 3));
    b.hline(3, sy + 1, w - 6, R('wood', 1));
    for (let i = 0; i < 4; i++) {
      const x = 4 + i * 6;
      const seeds = (['wheat', 'gold', 'leaf', 'brick'] as const)[(i + s) % 4]!;
      b.rect(x, sy - 6, 5, 6, R('plaster', 4));
      b.rect(x + 1, sy - 4, 3, 4, R(seeds, 3));
      b.set(x + 1, sy - 4, R(seeds, 4));
      b.hline(x, sy - 7, 5, R('wood', 3));
      b.vline(x, sy - 6, 6, R('plaster', 5));
      b.set(x + 2, sy - 2, R('plaster', 3));
    }
  }
  b.rect(1, h - 4, w - 2, 4, R('wood', 1));
  // A pot on top, a sprout in it.
  b.rect(w - 11, 2, 7, 4, R('brick', 4));
  b.hline(w - 12, 1, 9, R('brick', 5));
  b.vline(w - 8, -2, 3, R('leaf', 4));
  b.set(w - 9, 0, R('leaf', 6)).set(w - 7, 0, R('leaf', 5));
  b.rect(4, 3, 8, 3, R('sand', 3));
  b.hline(4, 3, 8, R('sand', 4));
};

/** The Potting Bench: a workbench with clay pots and seedlings, a watering can and a little lantern with an ember flame. */
const pottingBench = (w: number, h: number) => (b: PixelBuffer) => {
  const top = h - 13;
  for (const x of [2, w - 6]) {
    b.rect(x, top + 3, 4, h - top - 3, R('wood', 2));
    b.vline(x, top + 3, h - top - 3, R('wood', 3));
  }
  b.rect(6, h - 6, w - 12, 2, R('wood', 1));
  // A sack of soil under it.
  b.ellipse(10, h - 9, 12, 9, R('sand', 2));
  b.hline(12, h - 9, 8, R('sand', 3));
  b.rect(0, top, w, 3, R('wood', 4));
  b.hline(0, top, w, R('wood', 5));
  b.hline(0, top + 3, w, R('wood', 1));
  // The pots and their seedlings, each a little taller.
  [4, 13, 22].forEach((x, i) => {
    b.rect(x, top - 6, 7, 6, R('brick', 4));
    b.hline(x - 1, top - 7, 9, R('brick', 5));
    b.vline(x, top - 6, 6, R('brick', 5));
    b.vline(x + 6, top - 6, 6, R('brick', 3));
    b.hline(x + 1, top - 7, 5, R('dirt', 2));
    const sh = 3 + i * 2;
    b.vline(x + 3, top - 7 - sh, sh, R('leaf', 4));
    b.set(x + 2, top - 7 - sh, R('leaf', 6)).set(x + 4, top - 6 - sh, R('leaf', 5));
    if (i === 2) b.set(x + 2, top - 9, R('leaf', 5)).set(x + 4, top - 10, R('leaf', 6));
  });
  // The watering can.
  b.rect(31, top - 5, 6, 5, R('metal', 5));
  b.hline(31, top - 5, 6, R('metal', 6));
  line(b, 37, top - 3, 40, top - 6, R('metal', 4));
  b.hline(32, top - 7, 3, R('metal', 4));
  // The lantern: an ember flame behind glass.
  const lx = w - 7;
  b.rect(lx, top - 8, 5, 7, R('metal', 3));
  b.rect(lx + 1, top - 7, 3, 5, R('molten', 4));
  b.set(lx + 2, top - 6, R('molten', 6)).set(lx + 2, top - 5, R('molten', 5));
  b.hline(lx, top - 9, 5, R('metal', 5));
  b.set(lx + 2, top - 10, R('metal', 4));
};

/** The Bark Desk: a split log on two stumps, sheets of bark with lines of ink, an inkwell and a quill, a candle. */
const barkDesk = (w: number, h: number) => (b: PixelBuffer) => {
  const top = h - 13;
  for (const x of [3, w - 10]) {
    b.rect(x, top + 4, 7, h - top - 4, R('wood', 2));
    b.vline(x, top + 4, h - top - 4, R('wood', 4));
    b.hline(x, top + 4, 7, R('wood', 3));
  }
  // The split log: its flat face up, the bark on its edge.
  b.rect(0, top, w, 2, R('wood', 5));
  for (let x = 0; x < w; x += 5) b.set(x + 2, top, R('wood', 4));
  b.rect(0, top + 2, w, 3, R('wood', 1));
  for (let x = 1; x < w; x += 3) b.set(x, top + 3, R('wood', 2));
  // Sheets of bark with lines of ink.
  b.rect(7, top - 4, 14, 4, R('sand', 4));
  b.hline(7, top - 4, 14, R('sand', 5));
  for (let i = 0; i < 2; i++) for (let x = 8; x < 20; x++) if (hash(x, i, 98) < 0.6) b.set(x, top - 3 + i * 2, R('ink', 2));
  b.rect(22, top - 2, 8, 2, R('sand', 3));
  // The inkwell, the quill, the candle.
  b.rect(31, top - 3, 3, 3, R('ink', 1));
  b.set(32, top - 3, R('violet', 3));
  line(b, 33, top - 3, 36, top - 9, R('plaster', 5));
  b.set(36, top - 9, R('plaster', 6)).set(35, top - 8, R('plaster', 4));
  b.rect(w - 5, top - 5, 2, 5, R('plaster', 5));
  b.set(w - 5, top - 6, R('molten', 6)).set(w - 5, top - 7, R('molten', 5)).set(w - 4, top - 6, R('molten', 4));
};

/** The Ring Stump: a broad stump, its rings showing, roots at its foot, an open journal with a ribbon. */
const ringStump = (w: number, h: number) => (b: PixelBuffer) => {
  const top = h - 24;
  // The sides: bark in plates, lit on the west.
  for (let y = top + 5; y < h - 3; y++)
    for (let x = 2; x < w - 2; x++) {
      const t = (x - 2) / (w - 4);
      let step = t < 0.15 ? 4 : t < 0.45 ? 3 : t < 0.8 ? 2 : 1;
      if ((x + (y >> 3)) % 5 === 0) step -= 1;
      b.set(x, y, S('wood', step));
    }
  // The top: a cut face with its rings.
  b.ellipse(1, top, w - 2, 11, R('wood', 4));
  for (let r = 1; r <= 4; r++) {
    const rx = (w / 2 - 2) * (1 - r / 5);
    const ry = 5 * (1 - r / 5);
    for (let a = 0; a < Math.PI * 2; a += 0.05) b.set(Math.round(w / 2 + Math.cos(a) * rx), Math.round(top + 5 + Math.sin(a) * ry), R('wood', r % 2 ? 5 : 3));
  }
  b.set(w / 2, top + 5, R('wood', 2));
  // Roots at its foot.
  for (const [x0, x1] of [
    [6, -2],
    [w - 6, w + 1],
    [w / 2 - 3, w / 2 - 8],
  ] as const) {
    line(b, x0, h - 6, x1, h - 1, R('wood', 3));
    line(b, x0, h - 5, x1, h, R('wood', 1));
  }
  // The open journal, a ribbon hanging down the side.
  b.rect(w / 2 - 9, top + 1, 8, 6, R('plaster', 5));
  b.rect(w / 2 + 1, top + 1, 8, 6, R('plaster', 4));
  b.vline(w / 2, top + 1, 7, R('plaster', 2));
  for (let i = 0; i < 2; i++) {
    b.hline(w / 2 - 8, top + 2 + i * 2, 6, R('ink', 2));
    b.hline(w / 2 + 2, top + 2 + i * 2, 6, R('ink', 2));
  }
  b.vline(w / 2 + 6, top + 7, 5, R('crimson', 4));
};

export function buildTree(d: Interior): InteriorArt {
  const b = new PixelBuffer(d.width, d.height);
  sky(b, d);
  forest(b, d);
  ground(b, d);
  crown(b);
  trunk(b);
  roots(b, d);
  walls(b, d);

  const box = (id: string) => d.points.find((p) => p.id === id)!.box;
  const props: InteriorProp[] = [];
  const at = (id: string, paint: (w: number, h: number) => (q: PixelBuffer) => void, shade = true) => {
    const r = box(id);
    if (shade) shadow(b, r.x - 2, r.y + r.h - 5, r.w + 4, 9);
    props.push(prop(r, r.y + r.h, paint(r.w, r.h)));
  };
  const moving = (id: string, paint: (w: number, h: number) => (k: number) => PixelBuffer, n: number, frameMs: number) => {
    const r = box(id);
    shadow(b, r.x - 2, r.y + r.h - 5, r.w + 4, 9);
    const frames = Array.from({ length: n }, (_, k) => paint(r.w, r.h)(k));
    props.push({ buf: frames[0]!, frames, frameMs, x: r.x, y: r.y, baseY: r.y + r.h });
  };

  // The ones that move on their own: the pulses (under everything that stands), the fireflies at the forest's edge, the falling leaves.
  const pulse = Array.from({ length: PULSE_FRAMES }, (_, k) => pulses(k));
  props.push({ buf: pulse[0]!, frames: pulse, frameMs: 170, x: PULSES.x, y: PULSES.y, baseY: 0 });
  const fly = Array.from({ length: FLY_FRAMES }, (_, k) => flies(k));
  props.push({ buf: fly[0]!, frames: fly, frameMs: 260, x: FLIES.x, y: FLIES.y, baseY: FLOOR_TOP - 2 });
  const leaf = Array.from({ length: LEAF_FRAMES }, (_, k) => leaves(k));
  props.push({ buf: leaf[0]!, frames: leaf, frameMs: 240, x: LEAVES.x, y: LEAVES.y, baseY: FLOOR_TOP });

  at('hollow-archive', hollowArchive, false);
  at('knothole', knothole, false);
  moving('roots-of-blame', rootsOfBlame, SLAB_FRAMES, 420);
  moving('three-winds', threeWinds, WIND_FRAMES, 320);
  at('seed-shelf', seedShelf);
  at('potting-bench', pottingBench);
  at('bark-desk', barkDesk);
  at('ring-stump', ringStump);
  // The Rootwarden's own shadow, where they stand.
  shadow(b, 151, 96, 18, 6);

  const slab = box('roots-of-blame');
  const archive = box('hollow-archive');
  const glow = { x: slab.x + slab.w / 2, y: slab.y + 16, radius: 52, intensity: 0.45, color: BLAME };
  const lights: Light[] = [
    // Dusk over the clearing, the blame glowing on the slab, the signal at the trunk's foot, the Archive's candle.
    { x: 160, y: 0, radius: 240, intensity: 0.22, color: DUSK },
    glow,
    { x: 160, y: 86, radius: 64, intensity: 0.32, color: SIGNAL },
    { x: archive.x + archive.w - 16, y: archive.y + 22, radius: 28, intensity: 0.3, color: BLAME },
  ];
  return { base: b, props, lights, flicker: [glow], grade: { ambient: -1, tint: [0.97, 0.96, 1.06], lightSteps: 2, glow: 0.2 } };
}

// ── The Rootwarden (18×28) ─────────────────────────────────────────────────

/**
 * The keeper of the tree, who follows the blame down the roots: a moss hood
 * over a grey beard, a bark-brown mantle bound with a cord, an amber clasp,
 * and a staff of root with an amber fruit at its tip.
 */
const LEGEND: Readonly<Record<string, readonly [string, number]>> = {
  k: ['ink', 1], o: ['ink', 0], h: ['skin', 2], H: ['skin', 3], E: ['ink', 0],
  g: ['leaf', 2], G: ['leaf', 3], M: ['leaf', 4], b: ['plaster', 2], B: ['plaster', 3],
  c: ['wood', 1], C: ['wood', 2], D: ['wood', 3], y: ['wheat', 3], a: ['gold', 5],
  w: ['wood', 3], W: ['wood', 4], A: ['gold', 6], f: ['gold', 4], l: ['leaf', 4], S: ['gold', 6], s: ['gold', 4],
};

/** The body, 14 wide; the staff and the hand are drawn in the four columns beside it. */
const BODY = [
  '..............',
  '..............',
  '.....kkkk.....',
  '....kgGGMk....',
  '...kgGGMMGk...',
  '...kgGGGGGgk..',
  '...kgHHHHHgk..',
  '...kgHEHEHgk..',
  '...kghHHHhgk..',
  '...kgBhHhBgk..',
  '..kggBBBBBggk.',
  '.kgGgkBBBkgGgk',
  '.kCDCCkBkCCCck',
  '.kCDCCCaCCCCck',
  '.kCDCCCCCCCcck',
  '.kyyyyyyyyyyyk',
  '.kCDCCCCCCCcck',
  '.kCDCCcCCCCcck',
  '.kCDCCcCCCCcck',
  '.kCDCCcCCCCcck',
  '.kCDCCcCCCCcck',
  'kCDCCCcCCCCCck',
  'kCDCCCcCCCCCck',
  'kCDCCCcCCCCCck',
  'kgGgGgGgGgGgGk',
  '.kccccccccccck',
  '..kcccc.ccccc.',
  '...kook.kook..',
];

/** Standing: the root staff held at the side, its foot on the ground, the fruit at its tip. */
const STAND_STAFF = ['.l..', 'fAf.', '.fl.', '.w..', 'Ww..', '.w..', '.W..', '.w..', '.w..', '.w..', '.w..', '.w..', 'hW..', 'HW..', ...Array<string>(13).fill('.w..'), '.W..'];

/** Planting the staff: the arm pressing down, the fruit bright, a spark of amber where the staff meets the roots. */
const PLANT_STAFF = ['....', '.l..', 'SAS.', 'fAf.', '.fl.', '.w..', 'Ww..', '.w..', '.W..', '.w..', '.w..', '.w..', '.w..', 'hW..', 'HW..', ...Array<string>(11).fill('.w..'), 'sWs.', 'SWS.'];
const PLANT_BODY = BODY.map((r, i) => (i === 12 ? '.kCDCCkBkCCCCk' : i === 13 ? '.kCDCCCaCCCCCC' : i === 14 ? '.kCDCCCCCCCcCC' : r));

const join = (body: readonly string[], staff: readonly string[]) => body.map((r, i) => r + staff[i]!);
const STAND = join(BODY, STAND_STAFF);
const PLANT = join(PLANT_BODY, PLANT_STAFF);

function grid(rows: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(18, 28);
  if (rows.length !== 28) throw new Error(`rootwarden has ${rows.length} rows`);
  rows.forEach((row, y) => {
    if (row.length !== 18) throw new Error(`rootwarden row ${y} is ${row.length} wide`);
    [...row].forEach((ch, x) => {
      const ink = LEGEND[ch];
      if (ink) b.set(x, y, R(ink[0], ink[1]));
    });
  });
  return b;
}

/** Idle frames: standing, breathing, blinking, and planting the staff to send the blame down the roots. */
export function rootwardenFrames(): PixelBuffer[] {
  const breathe = ['..................', ...STAND.slice(0, 18), ...STAND.slice(19)];
  const blink = STAND.map((r, i) => (i === 7 ? '...kgHHHHHgk..' + r.slice(14) : r));
  return [STAND, breathe, STAND, blink, STAND, STAND, PLANT, PLANT, PLANT, STAND].map(grid);
}
