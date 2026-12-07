import type { Interior, Rect } from '../../../content/interiors';
import { bayer } from '../../noise';
import { PixelBuffer } from '../../pixel';
import type { Light } from '../compose';
import { clump, line, R } from '../kit';
import type { InteriorArt, InteriorProp } from './library';

/**
 * The Lantern Grove (docs/proposals/w2-camp-adaptive.md, §5 to §7; ADR 0027).
 *
 * A clearing at the edge of the neural forest at dusk. A violet sky going
 * rose at the horizon behind two layers of forest closes the north, with
 * the synapse trees of the First Lantern, the Twin Lanterns and Echo Hollow
 * among them and the Hollow Log at the corner; dense undergrowth closes the
 * sides and the south, where the trail from the Guardian's gate opens. The
 * floor is dark moss and leaf litter, crossed by roots that glow cyan — the
 * axons of the World 02 map — running from the lantern trees, the bench, the
 * desk and the banner to the campfire in the middle.
 *
 * The fire's warm light, the lanterns' cyan glow and the dusk over the
 * clearing are the lights. Three things move: pulses run along the roots to
 * the fire, fireflies drift along the tree line, and the fire burns (its
 * light flickers too). Every piece of furniture is drawn at its point's box
 * (interiors.ts), so the art and the stage line up.
 */
const FIRE = [255, 170, 90] as const;
const LANTERN = [110, 235, 225] as const;
const DUSK = [170, 140, 230] as const;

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

/** A lantern 5 wide and 8 tall hanging from (x, y): a ring, a cap, glass lit cyan with a bright core, a base, and a halo. */
function lantern(b: PixelBuffer, x: number, y: number): void {
  for (const [dx, dy] of [
    [-1, 2],
    [5, 2],
    [-1, 5],
    [5, 5],
    [2, -1],
    [-2, 4],
    [6, 4],
  ] as const)
    if (bayer(x + dx, y + dy) < 0.6) b.set(x + dx, y + dy, R('neon', 2));
  b.set(x + 2, y, R('metal', 4));
  b.hline(x + 1, y + 1, 3, R('metal', 5));
  b.rect(x, y + 2, 5, 5, R('metal', 2));
  b.rect(x + 1, y + 2, 3, 5, R('neon', 4));
  b.vline(x + 2, y + 3, 3, R('neon', 5));
  b.set(x + 2, y + 4, R('neon', 6));
  b.set(x + 3, y + 2, R('neon', 6));
  b.hline(x, y + 7, 5, R('metal', 3));
}

/**
 * A synapse tree: a trunk with bark, lit on its right by the fire and the
 * dusk, flaring into roots at the foot and forking into dendrite branches
 * under a violet crown of clumps.
 */
function synapseTree(b: PixelBuffer, cx: number, foot: number, crownY: number, crownR: number, seed: number): void {
  const top = crownY + 2;
  for (let y = top; y < foot; y++) {
    const w = 5 + (y > foot - 6 ? Math.round((y - (foot - 6)) / 2) : 0);
    const x0 = cx - (w >> 1);
    for (let x = x0; x < x0 + w; x++) {
      const t = (x + 0.5 - x0) / w;
      let step = t < 0.3 ? 1 : t > 0.7 ? 3 : 2;
      if (hash(x, y >> 1, seed) < 0.18) step -= 1;
      b.set(x, y, R('wood', step));
    }
    b.set(x0 - 1, y, R('ink', 1)).set(x0 + w, y, R('ink', 1));
  }
  // Roots splaying at the foot, a lit cyan thread in the outer ones.
  for (const [dx, len] of [
    [-1, -8],
    [1, 8],
    [-1, -4],
    [1, 5],
  ] as const) {
    const sx = cx + dx * 2;
    line(b, sx, foot - 3, sx + len, foot, R('wood', 1));
    line(b, sx, foot - 4, sx + len, foot - 1, R('wood', 2));
  }
  b.set(cx - 9, foot - 1, R('neon', 3)).set(cx + 9, foot - 1, R('neon', 3));
  // Dendrites: branches forking up out of the trunk into the crown.
  const branches: readonly (readonly [number, number, number])[] = [
    [-1, crownR, 8],
    [1, crownR, 7],
    [-1, crownR - 4, 12],
    [1, crownR - 3, 11],
  ];
  for (const [side, reach, dy] of branches) {
    const ex = cx + side * reach;
    const ey = crownY - dy + crownR;
    line(b, cx, top + 6, ex, ey, R('wood', 2));
    line(b, ex, ey, ex + side * 3, ey - 3, R('wood', 3));
    line(b, ex, ey, ex - side, ey - 4, R('wood', 3));
  }
  // The crown: clumps of violet leaves, lit from the sky above.
  const clumps: readonly (readonly [number, number, number])[] = [
    [0, -crownR * 0.55, crownR * 0.62],
    [-crownR * 0.62, -crownR * 0.1, crownR * 0.5],
    [crownR * 0.62, -crownR * 0.05, crownR * 0.5],
    [-crownR * 0.3, crownR * 0.25, crownR * 0.45],
    [crownR * 0.32, crownR * 0.28, crownR * 0.42],
  ];
  clumps.forEach(([dx, dy, r], i) => clump(b, cx + dx, crownY + dy, r, 'violet', 3, seed * 7 + i));
  // A few lighter leaves and pale buds catching the dusk.
  for (let i = 0; i < 10; i++) {
    const x = Math.round(cx + (hash(i, seed, 41) - 0.5) * crownR * 1.8);
    const y = Math.round(crownY + (hash(i, seed, 42) - 0.7) * crownR * 1.2);
    if (b.isSolid(x, y)) b.set(x, y, R('violet', i % 3 ? 5 : 6));
  }
}

// ── The sky, the forest and the floor ──────────────────────────────────────

const SKY_BOTTOM = 34;

function sky(b: PixelBuffer, d: Interior): void {
  // Violet overhead, rose then ember at the horizon, banded with a dither between steps.
  const bands: readonly [number, string, number][] = [
    [0, 'violet', 1],
    [7, 'violet', 2],
    [13, 'violet', 3],
    [19, 'violet', 4],
    [24, 'rose', 2],
    [28, 'rose', 3],
    [31, 'molten', 4],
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
  // Stars in the dark top, one of them bright.
  for (let i = 0; i < 30; i++) {
    const x = Math.floor(hash(i, 3, 9) * d.width);
    const y = Math.floor(hash(i, 4, 9) * 14);
    b.set(x, y, R(i % 6 ? 'violet' : 'plaster', i % 6 ? 6 : 5));
  }
  b.set(70, 5, R('plaster', 6)).set(69, 5, R('violet', 5)).set(71, 5, R('violet', 5)).set(70, 4, R('violet', 5)).set(70, 6, R('violet', 5));
}

/** The forest wall to the north: a far layer of violet crowns, a near one of dark pines, trunks, and ferns at its foot. */
function forest(b: PixelBuffer, d: Interior): void {
  for (let i = 0; i < 26; i++) {
    const cx = i * 13.5 + hash(i, 0, 5) * 6;
    clump(b, cx, 24 + hash(i, 1, 5) * 6, 9 + hash(i, 2, 5) * 4, 'violet', 1, i + 50);
  }
  for (let x = 0; x < d.width; x++) for (let y = 30; y < 54; y++) if (!b.isSolid(x, y) || y > 34) b.set(x, y, R('pine', 0));
  for (let i = 0; i < 30; i++) {
    const cx = i * 11.6 + hash(i, 3, 5) * 5;
    clump(b, cx, 34 + hash(i, 4, 5) * 5, 7 + hash(i, 5, 5) * 3, 'pine', 1, i + 90);
  }
  for (let i = 0; i < 22; i++) {
    const x = 4 + Math.floor(i * 15.3 + hash(i, 6, 5) * 6);
    b.rect(x, 38 + Math.floor(hash(i, 7, 5) * 4), 2, 16, R('wood', 0));
  }
  // Ferns along the foot of the forest: fronds against the clearing.
  for (let x = 0; x < d.width; x++) {
    const h = 2 + Math.floor(smooth(x, 0, 6, 7) * 5);
    for (let y = 54 - h; y < 54; y++) if (bayer(x, y) < 0.55 + (y - (54 - h)) / (2 * h)) b.set(x, y, R('pine', y < 54 - h + 2 ? 3 : 2));
  }
}

const TRAIL_TOP = 146;

function ground(b: PixelBuffer, d: Interior): void {
  // Moss and leaf litter in soft patches, dithered into each other.
  for (let y = 54; y < d.height; y++)
    for (let x = 0; x < d.width; x++) {
      // Lighter towards the middle of the clearing, darker under the forest.
      const edge = Math.min(1, Math.hypot((x - 168) / 190, (y - 124) / 110));
      const n = smooth(x, y, 18, 20) * 0.8 + smooth(x, y, 6, 21) * 0.2 + (bayer(x, y) - 0.5) * 0.12 - edge * 0.35 + 0.12;
      const step = n > 0.6 ? 4 : n > 0.4 ? 3 : n > 0.2 ? 2 : 1;
      b.set(x, y, R('pine', step));
      const m = hash(x, y, 22);
      if (m < 0.006) b.set(x, y, R('rose', 2));
      else if (m < 0.011) b.set(x, y, R('violet', 3));
      else if (m < 0.026) b.set(x, y, R('leaf', step > 2 ? 4 : 3));
    }
  // Fallen leaves in small drifts.
  for (let i = 0; i < 40; i++) {
    const x = 16 + Math.floor(hash(i, 0, 23) * 304);
    const y = 60 + Math.floor(hash(i, 1, 23) * 132);
    b.set(x, y, R(i % 3 ? 'rose' : 'wheat', i % 3 ? 2 : 1)).set(x + 1, y, R(i % 3 ? 'rose' : 'wheat', 1));
  }
  // The trail from the south opening to the fire: trodden earth with ragged edges and a few flat stones.
  for (let y = TRAIL_TOP; y < d.height; y++) {
    const half = 9 + Math.round((y - TRAIL_TOP) / 9) + (hash(y >> 1, 0, 26) < 0.4 ? 1 : 0);
    for (let x = 168 - half; x < 168 + half; x++) {
      const edge = Math.min(x - (168 - half), 168 + half - 1 - x);
      if (edge < 2 && bayer(x, y) > edge * 0.5 + 0.25) continue;
      b.set(x, y, R('dirt', edge < 2 ? 1 : hash(x >> 1, y >> 1, 27) < 0.3 ? 1 : 2));
    }
  }
  for (const [x, y, w] of [
    [161, 152, 8],
    [170, 163, 8],
    [159, 175, 9],
    [171, 186, 9],
  ] as const) {
    b.rect(x, y, w, 4, R('stone', 2));
    b.hline(x, y, w, R('stone', 4));
    b.hline(x, y + 3, w, R('stone', 1));
  }
  // Mushrooms that glow faintly, in small rings near the edges.
  for (const [cx, cy] of [
    [86, 66],
    [252, 92],
    [96, 186],
    [236, 176],
    [300, 116],
  ] as const)
    for (let i = 0; i < 4; i++) {
      const x = cx + Math.round(Math.cos(i * 1.7) * 4);
      const y = cy + Math.round(Math.sin(i * 1.7) * 2);
      b.set(x, y + 1, R('plaster', 2)).set(x, y, R('lagoon', 5)).set(x + 1, y, R('lagoon', 4));
    }
  // The opening: trodden earth.
  b.rect(d.exit.x, d.exit.y, d.exit.w, d.exit.h, R('dirt', 1));
}

/**
 * The roots that glow: the axons of the floor, each from something in the
 * clearing to the fire. The pulses run along these same paths.
 */
const ROOTS: readonly (readonly Pt[])[] = [
  [
    [126, 52],
    [130, 72],
    [140, 98],
    [154, 124],
  ],
  [
    [222, 52],
    [214, 74],
    [198, 100],
    [184, 124],
  ],
  [
    [56, 53],
    [80, 58],
    [102, 55],
    [116, 53],
  ],
  [
    [284, 53],
    [262, 58],
    [244, 55],
    [234, 53],
  ],
  [
    [74, 114],
    [104, 118],
    [128, 128],
    [148, 134],
  ],
  [
    [74, 164],
    [104, 156],
    [128, 146],
    [150, 140],
  ],
  [
    [282, 168],
    [252, 156],
    [218, 146],
    [188, 140],
  ],
];
const ROOT_PIXELS = ROOTS.map(curve);

function roots(b: PixelBuffer): void {
  for (const px of ROOT_PIXELS) {
    px.forEach(([x, y], i) => {
      b.set(x, y + 1, R('wood', 1));
      b.set(x, y, R('neon', hash(i >> 2, x, 61) < 0.25 ? 3 : 2));
    });
    // A swelling where the root meets something: a synapse.
    for (const [x, y] of [px[0]!, px[px.length - 1]!]) {
      b.rect(x - 1, y - 1, 3, 3, R('neon', 2));
      b.set(x, y, R('neon', 4));
    }
  }
}

/** The pulses: a bright spark running along every root towards the fire, each at its own phase. */
const PULSE_FRAMES = 8;
const PULSES: Rect = { x: 40, y: 48, w: 260, h: 126 };

function pulses(k: number): PixelBuffer {
  const b = new PixelBuffer(PULSES.w, PULSES.h);
  ROOT_PIXELS.forEach((px, r) => {
    const t = ((k + r * 3) % PULSE_FRAMES) / PULSE_FRAMES;
    const at = Math.floor(t * px.length);
    for (let j = 0; j < 4; j++) {
      const p = px[at - j];
      if (!p) continue;
      b.set(p[0] - PULSES.x, p[1] - PULSES.y, R('neon', j === 0 ? 6 : j === 1 ? 5 : 4));
    }
  });
  return b;
}

/** The forest closing the sides and the south, and the four thickets: dense dark clumps, ferns at their feet. */
function walls(b: PixelBuffer, d: Interior): void {
  const bush = (x: number, y: number, r: number, seed: number) => clump(b, x, y, r, 'pine', 1, seed);
  for (let y = 58; y < d.height; y += 9) {
    bush(4 + hash(y, 0, 31) * 3, y, 6 + hash(y, 1, 31) * 2, y);
    bush(d.width - 5 - hash(y, 2, 31) * 3, y, 6 + hash(y, 3, 31) * 2, y + 300);
  }
  for (const [x0, x1] of [
    [0, d.exit.x],
    [d.exit.x + d.exit.w, d.width],
  ] as const)
    for (let x = x0 + 5; x < x1 - 2; x += 10) bush(x + hash(x, 4, 31) * 3, 202 + hash(x, 5, 31) * 2, 6 + hash(x, 6, 31) * 2, x + 600);
  for (const s of d.solid.slice(5, 9)) {
    bush(s.x + s.w / 2, s.y + s.h / 2 + 1, Math.min(s.w, s.h) / 2 + 2, s.x + s.y);
    bush(s.x + s.w / 2 + 3, s.y + 4, 5, s.x + s.y + 1);
  }
}

// ── The points ───────────────────────────────────────────────────────────────

const firstLantern = (w: number, h: number) => (b: PixelBuffer) => {
  synapseTree(b, w / 2 - 2, h, 14, 13, 1);
  // One branch reaching out to the right, with the lantern hanging from it.
  line(b, w / 2, 26, w / 2 + 14, 21, R('wood', 2));
  line(b, w / 2, 27, w / 2 + 14, 22, R('wood', 1));
  b.vline(w / 2 + 12, 22, 2, R('metal', 3));
  lantern(b, w / 2 + 10, 24);
};

const twinLanterns = (w: number, h: number) => (b: PixelBuffer) => {
  synapseTree(b, w / 2, h, 13, 13, 2);
  // Two lanterns on the lower branches, each feeding the third, higher up, by a glowing thread.
  line(b, w / 2 - 2, 30, w / 2 - 18, 25, R('wood', 2));
  line(b, w / 2 + 2, 30, w / 2 + 18, 25, R('wood', 2));
  lantern(b, w / 2 - 20, 26);
  lantern(b, w / 2 + 16, 26);
  line(b, w / 2 - 16, 27, w / 2 - 2, 19, R('neon', 3));
  line(b, w / 2 + 17, 27, w / 2 + 3, 19, R('neon', 3));
  lantern(b, w / 2 - 2, 12);
};

const echoHollow = (w: number, h: number) => (b: PixelBuffer) => {
  synapseTree(b, w / 2, h, 13, 12, 3);
  // A wide trunk with a hollow, its lip lit, and the rings of a voice coming back out of it.
  for (let y = h - 24; y < h - 2; y++) b.hline(w / 2 - 6, y, 12, R('wood', y < h - 20 ? 2 : 1));
  b.vline(w / 2 + 5, h - 24, 22, R('wood', 3));
  b.ellipse(w / 2 - 4, h - 21, 8, 13, R('ink', 0));
  b.set(w / 2 - 4, h - 15, R('wood', 3)).set(w / 2 + 3, h - 15, R('wood', 3));
  for (const [r, step] of [
    [6, 4],
    [9, 3],
    [12, 2],
  ] as const)
    for (let a = -0.9; a <= 0.9; a += 0.12) {
      const x = Math.round(w / 2 + 6 + Math.cos(a) * r * 0.5);
      const y = Math.round(h - 15 + Math.sin(a) * r * 0.6);
      if (x < w) b.set(x, y, R('neon', step));
    }
};

const hollowLog = (w: number, h: number) => (b: PixelBuffer) => {
  // A great hollow trunk seen end-on: bark, the cut rings, and the shelf of books inside.
  const cx = w / 2;
  const cy = h / 2 + 5;
  for (let y = 8; y < h; y++)
    for (let x = 0; x < w; x++) {
      const e = ((x + 0.5 - cx) / (w / 2)) ** 2 + ((y + 0.5 - cy) / (h / 2 - 4)) ** 2;
      if (e > 1) continue;
      const lit = x > cx + 6 && y < cy;
      let step = e > 0.86 ? (lit ? 3 : 1) : e > 0.62 ? (hash(x >> 1, y, 71) < 0.5 ? 4 : 5) : 0;
      if (e > 0.62 && e <= 0.86) step = Math.round(Math.sqrt(e) * 10) % 2 ? 4 : 3;
      if (e > 0.86 && hash(x, y >> 1, 72) < 0.2) step -= 1;
      b.set(x, y, R(e <= 0.62 ? 'ink' : 'wood', e <= 0.62 ? 1 : step));
    }
  // Moss and a mushroom on top.
  for (let x = 8; x < w - 8; x++) if (bayer(x, 0) < 0.6) b.set(x, 9 + Math.round(Math.abs(x - cx) / 6), R('leaf', 3));
  b.rect(w - 14, 7, 5, 2, R('rose', 3)).set(w - 12, 9, R('plaster', 3));
  // The books, upright on the floor of the hollow, lit warm, and a scroll.
  const spines = ['crimson', 'roofB', 'wheat', 'lagoon', 'violet', 'gold', 'crimson'] as const;
  spines.forEach((c, i) => {
    const bh = 9 + (i % 3);
    b.rect(11 + i * 4, cy + 6 - bh, 3, bh, R(c, 3));
    b.vline(11 + i * 4, cy + 6 - bh, bh, R(c, 4));
    b.set(12 + i * 4, cy + 3 - bh + 4, R('wheat', 4));
  });
  b.rect(11, cy + 6, w - 22, 2, R('wood', 2));
  b.rect(w - 15, cy + 2, 6, 4, R('plaster', 4));
  b.vline(w - 9, cy + 2, 4, R('plaster', 2));
};

/** The campfire, one frame of its four: a ring of stones, crossed logs, flames that change, sparks. */
const EMBER_FRAMES = 4;
const embers = (w: number, h: number) => (k: number) => {
  const b = new PixelBuffer(w, h);
  const cx = w / 2;
  const cy = h - 9;
  // The ash bed and its glow.
  for (let y = cy - 6; y < cy + 6; y++)
    for (let x = 4; x < w - 4; x++) {
      const e = ((x + 0.5 - cx) / (w / 2 - 5)) ** 2 + ((y + 0.5 - cy) / 6) ** 2;
      if (e <= 1) b.set(x, y, e < 0.35 ? R('molten', 3) : R('stone', e < 0.7 ? 1 : 0));
    }
  // The ring of stones round it, each lit on its top by the fire: the far half behind the logs and the flames, the near half in front.
  const stones = (back: boolean) => {
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      if (Math.sin(a) < 0 !== back) continue;
      const sx = Math.round(cx + Math.cos(a) * (w / 2 - 5) - 3);
      const sy = Math.round(cy + Math.sin(a) * 6 - 2);
      b.rect(sx, sy, 6, 4, R('stone', back ? 2 : 3));
      b.hline(sx + 1, sy, 4, R('stone', back ? 3 : 5));
      b.hline(sx, sy + 3, 6, R('stone', 1));
    }
  };
  stones(true);
  // Crossed logs, lit on top.
  for (const [x0, y0, x1, y1] of [
    [8, cy + 2, w - 10, cy - 4],
    [10, cy - 4, w - 8, cy + 2],
  ] as const) {
    line(b, x0, y0 + 1, x1, y1 + 1, R('wood', 1));
    line(b, x0, y0, x1, y1, R('wood', 3));
    line(b, x0, y0 - 1, x1, y1 - 1, R('wood', 2));
  }
  // The flames: a column whose edge sways with the frame, white at the heart.
  for (let y = 2; y < cy; y++) {
    const rise = (cy - y) / (cy - 2);
    const sway = Math.sin(y * 0.6 + k * 1.7) * (1 + rise * 1.5);
    const half = (1 - rise) * 9 + 1 - (hash(y, k, 81) < 0.3 ? 1 : 0);
    if (rise > 0.9 && hash(y, k, 82) < 0.5) continue;
    for (let x = Math.round(cx - half + sway); x < cx + half + sway; x++) {
      const core = Math.abs(x + 0.5 - cx - sway) / half;
      const step = rise > 0.75 ? 5 : core < 0.3 ? (rise < 0.35 ? 7 : 6) : core < 0.7 ? 5 : 4;
      b.set(x, y, R('molten', step));
    }
  }
  // Sparks above the flames, in other places each frame.
  for (let i = 0; i < 3; i++) b.set(Math.round(cx - 6 + hash(i, k, 83) * 12), Math.floor(hash(i, k, 84) * 6), R('molten', 6));
  stones(false);
  return b;
};

const fireflyBench = (w: number, h: number) => (b: PixelBuffer) => {
  // A split log on two stumps: bark on the front, the pale split face on top.
  for (const x of [5, w - 13]) {
    b.rect(x, h - 9, 8, 9, R('wood', 2));
    b.vline(x + 7, h - 9, 9, R('wood', 3));
    b.hline(x, h - 1, 8, R('wood', 1));
  }
  b.rect(0, h - 14, w, 6, R('wood', 2));
  b.hline(0, h - 14, w, R('wood', 5));
  b.hline(0, h - 13, w, R('wood', 4));
  for (let x = 0; x < w; x++) if (hash(x, 0, 91) < 0.2) b.set(x, h - 11 + (x % 2), R('wood', 1));
  b.hline(0, h - 9, w, R('wood', 1));
  // A glass jar of fireflies, glowing, and a closed book beside it.
  const jx = w / 2 - 4;
  b.rect(jx, h - 25, 9, 11, R('neon', 1));
  b.rect(jx + 1, h - 26, 7, 2, R('metal', 4));
  b.vline(jx, h - 25, 11, R('neon', 2));
  b.vline(jx + 8, h - 25, 11, R('neon', 3));
  for (const [x, y] of [
    [2, 3],
    [5, 5],
    [3, 8],
    [6, 2],
  ] as const)
    b.set(jx + x, h - 25 + y, R('wheat', 5));
  b.rect(jx + 13, h - 18, 10, 4, R('roofB', 3));
  b.hline(jx + 13, h - 18, 10, R('roofB', 4));
  b.hline(jx + 14, h - 15, 8, R('plaster', 4));
};

const stumpDesk = (w: number, h: number) => (b: PixelBuffer) => {
  // A broad stump: its cut top with rings, bark down the front, roots into the moss.
  const cx = w / 2;
  for (let y = h - 22; y < h - 12; y++)
    for (let x = 1; x < w - 1; x++) {
      const e = ((x + 0.5 - cx) / (w / 2 - 1)) ** 2 + ((y + 0.5 - (h - 17)) / 5) ** 2;
      if (e > 1) continue;
      b.set(x, y, R('wood', e > 0.8 ? 3 : Math.round(Math.sqrt(e) * 6) % 2 ? 5 : 4));
    }
  for (let y = h - 17; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      const t = (x - 2) / (w - 4);
      b.set(x, y, R('wood', (t < 0.25 ? 1 : t > 0.75 ? 3 : 2) - (hash(x, y >> 1, 93) < 0.2 ? 1 : 0)));
    }
  line(b, 2, h - 3, -1, h, R('wood', 1));
  line(b, w - 3, h - 3, w, h, R('wood', 2));
  // The open journal, the quill in the inkwell, a stub of candle.
  b.rect(9, h - 22, 18, 7, R('plaster', 4));
  b.vline(18, h - 22, 7, R('plaster', 2));
  for (let y = h - 20; y < h - 16; y += 2) {
    b.hline(11, y, 5, R('stone', 3));
    b.hline(20, y, 5, R('stone', 3));
  }
  b.rect(29, h - 21, 3, 3, R('ink', 1));
  line(b, 30, h - 21, 34, h - 27, R('plaster', 5));
  b.rect(4, h - 23, 2, 4, R('plaster', 5));
  b.set(4, h - 24, R('molten', 6));
};

const campBanner = (w: number, h: number) => (b: PixelBuffer) => {
  // The checkpoint's pole with a crossbar, a violet banner with a cyan neuron, stones at its foot.
  const px = 8;
  b.rect(px, 2, 3, h - 6, R('wood', 2));
  b.vline(px + 2, 2, h - 6, R('wood', 4));
  b.hline(px - 2, 4, w - 6, R('wood', 3));
  b.set(px + 1, 0, R('neon', 5)).set(px + 1, 1, R('metal', 4));
  for (let y = 5; y < 27; y++) {
    const x0 = px + 4;
    const len = w - 9 - (y > 23 ? (y - 23) * 2 : 0);
    for (let x = x0; x < x0 + len; x++) b.set(x, y, R('violet', x > x0 + len - 3 ? 4 : bayer(x, y) < 0.2 ? 2 : 3));
  }
  // The neuron: a body, three dendrites, one axon down to its terminal.
  const nx = px + 11;
  b.rect(nx - 1, 13, 3, 3, R('neon', 5)).set(nx, 14, R('neon', 6));
  line(b, nx - 1, 13, nx - 5, 9, R('neon', 4));
  line(b, nx + 1, 13, nx + 5, 9, R('neon', 4));
  line(b, nx - 1, 14, nx - 5, 15, R('neon', 3));
  line(b, nx, 16, nx, 22, R('neon', 4));
  b.hline(nx - 2, 22, 5, R('neon', 3));
  // Stones heaped at the foot.
  for (const [x, y, sw] of [
    [2, h - 6, 9],
    [11, h - 7, 9],
    [6, h - 10, 8],
    [17, h - 5, 8],
  ] as const) {
    b.rect(x, y, sw, 5, R('stone', 3));
    b.hline(x + 1, y, sw - 2, R('stone', 5));
    b.hline(x, y + 4, sw, R('stone', 1));
  }
};

// ── Fireflies along the tree line ───────────────────────────────────────────

const FLIES: Rect = { x: 10, y: 28, w: 316, h: 26 };
const FLY_FRAMES = 6;
/** Where the fireflies may not be drawn: over the lanterns and the hollow. */
const CLEAR: readonly Rect[] = [
  { x: 96 - FLIES.x, y: 0, w: 46, h: 26 },
  { x: 198 - FLIES.x, y: 0, w: 60, h: 26 },
];

function flies(k: number): PixelBuffer {
  const b = new PixelBuffer(FLIES.w, FLIES.h);
  for (let i = 0; i < 18; i++) {
    const phase = (k + i * 2) % FLY_FRAMES;
    const x = Math.round(hash(i, 0, 111) * (FLIES.w - 4) + 2 + Math.sin((phase / FLY_FRAMES) * Math.PI * 2 + i) * 2);
    const y = Math.round(hash(i, 1, 111) * (FLIES.h - 6) + 3 + Math.cos((phase / FLY_FRAMES) * Math.PI * 2 + i * 1.7) * 2);
    if (CLEAR.some((c) => x >= c.x - 1 && x < c.x + c.w + 1)) continue;
    if (phase < 3) b.set(x, y, R('wheat', phase === 1 ? 5 : 4));
    else if (phase === 3) b.set(x, y, R('wheat', 2));
  }
  return b;
}

export function buildGrove(d: Interior): InteriorArt {
  const b = new PixelBuffer(d.width, d.height);
  sky(b, d);
  forest(b, d);
  ground(b, d);
  roots(b);
  walls(b, d);

  const box = (id: string) => d.points.find((p) => p.id === id)!.box;
  const props: InteriorProp[] = [];
  const at = (id: string, paint: (w: number, h: number) => (q: PixelBuffer) => void, shade = true) => {
    const r = box(id);
    if (shade) shadow(b, r.x - 2, r.y + r.h - 5, r.w + 4, 9);
    props.push(prop(r, r.y + r.h, paint(r.w, r.h)));
  };

  // The ones that move: the pulses on the roots (under everything that stands), the fireflies, and the fire.
  const pulse = Array.from({ length: PULSE_FRAMES }, (_, k) => pulses(k));
  props.push({ buf: pulse[0]!, frames: pulse, frameMs: 160, x: PULSES.x, y: PULSES.y, baseY: PULSES.y });
  const fly = Array.from({ length: FLY_FRAMES }, (_, k) => flies(k));
  props.push({ buf: fly[0]!, frames: fly, frameMs: 240, x: FLIES.x, y: FLIES.y, baseY: FLIES.y + FLIES.h });
  const fire = box('embers');
  shadow(b, fire.x - 2, fire.y + fire.h - 8, fire.w + 4, 10);
  const flame = Array.from({ length: EMBER_FRAMES }, (_, k) => embers(fire.w, fire.h)(k));
  props.push({ buf: flame[0]!, frames: flame, frameMs: 180, x: fire.x, y: fire.y, baseY: fire.y + fire.h });

  at('first-lantern', firstLantern, false);
  at('twin-lanterns', twinLanterns, false);
  at('hollow-log', hollowLog, false);
  at('echo-hollow', echoHollow, false);
  at('firefly-bench', fireflyBench);
  at('stump-desk', stumpDesk);
  at('camp-banner', campBanner);
  // The Lamplighter's own shadow, where they stand.
  shadow(b, 160, 80, 16, 6);

  const first = box('first-lantern');
  const twins = box('twin-lanterns');
  const light = { x: fire.x + fire.w / 2, y: fire.y + 16, radius: 96, intensity: 0.6, color: FIRE };
  const lights: Light[] = [
    // Dusk from the sky over the whole clearing, the fire, and the lit lanterns.
    { x: 168, y: 0, radius: 240, intensity: 0.22, color: DUSK },
    light,
    { x: first.x + first.w / 2 + 10, y: first.y + 28, radius: 44, intensity: 0.5, color: LANTERN },
    { x: twins.x + twins.w / 2, y: twins.y + 24, radius: 56, intensity: 0.5, color: LANTERN },
  ];
  return { base: b, props, lights, flicker: [light], grade: { ambient: -1, tint: [0.97, 0.96, 1.06], lightSteps: 2, glow: 0.2 } };
}

// ── The Lamplighter (18×28) ─────────────────────────────────────────────────

/**
 * The keeper of the forest's lanterns: a hooded violet cloak lit at the hem
 * by the fire, the face in the hood's shadow, a cyan clasp, a bundle of
 * wicks at the belt, and a lighting pole with a cyan tip.
 */
const LEGEND: Readonly<Record<string, readonly [string, number]>> = {
  k: ['ink', 1], o: ['ink', 0], c: ['violet', 1], C: ['violet', 2], V: ['violet', 4], h: ['skin', 2], H: ['skin', 3], E: ['ink', 0],
  q: ['neon', 4], b: ['wood', 1], m: ['wheat', 3], M: ['wheat', 4], d: ['wood', 1], w: ['wood', 3], W: ['wood', 4],
  n: ['neon', 4], N: ['neon', 6], t: ['metal', 4], S: ['neon', 5],
};

/** The body, 14 wide; the pole and the hand are drawn in the four columns beside it. */
const BODY = [
  '..............',
  '..............',
  '..............',
  '......kkkk....',
  '.....kcCCck...',
  '....kcCCCCck..',
  '....kcooooock.',
  '....kohHHHhok.',
  '....kohEHEhok.',
  '....kchHHHhck.',
  '...kccCCqCCcck',
  '..kcCCcCCCCCck',
  '..kcCCcCCCCCck',
  '..kcbbbbbqbbck',
  '..kcCmMCcCCCck',
  '..kcCmMCcCCCck',
  '..kcCmCCcCCCck',
  '..kcCCCcCCcCck',
  '..kcCCCcCCcCck',
  '..kcCCCcCCcCck',
  '..kcCCCcCCcCck',
  '..kcCCCcCCcCck',
  '..kcCCCcCCcCck',
  '.kcCCCcCCCcCck',
  '.kVVVVVVVVVVVk',
  '..kVVVVVVVVVk.',
  '....kddkkddk..',
  '...kkkk..kkkk.',
];

/** Standing: the pole held at the side, its foot on the ground. */
const STAND_POLE = ['....', '....', '....', '....', 'kNk.', 'knk.', 'ktk.', ...Array<string>(4).fill('.w..'), 'hW..', 'HW..', ...Array<string>(15).fill('.w..')];

/** Raising the pole to light a lantern: the arm up, the pole lifted off the ground, the tip bright with sparks. */
const RAISE_POLE = ['kNkS', 'knk.', 'ktkS', '.w..', '.w..', '.w..', '.w..', '.w..', 'hW..', 'HW..', ...Array<string>(14).fill('.w..'), '....', '....', '....', '....'];
const RAISE_BODY = BODY.map((r, i) => (i === 8 ? '....kohEHEhokC' : i === 9 ? '....kchHHHhckC' : i === 10 ? '...kccCCqCCcCC' : i === 11 ? '..kcCCcCCCCCC.' : r));

const join = (body: readonly string[], pole: readonly string[]) => body.map((r, i) => r + pole[i]!);
const STAND = join(BODY, STAND_POLE);
const RAISE = join(RAISE_BODY, RAISE_POLE);

function grid(rows: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(18, 28);
  if (rows.length !== 28) throw new Error(`lamplighter has ${rows.length} rows`);
  rows.forEach((row, y) => {
    if (row.length !== 18) throw new Error(`lamplighter row ${y} is ${row.length} wide`);
    [...row].forEach((ch, x) => {
      const ink = LEGEND[ch];
      if (ink) b.set(x, y, R(ink[0], ink[1]));
    });
  });
  return b;
}

/** Idle frames: standing, breathing, blinking, and raising the pole to light a lantern. */
export function lamplighterFrames(): PixelBuffer[] {
  const breathe = ['..................', ...STAND.slice(0, 10), ...STAND.slice(11)];
  const blink = STAND.map((r, i) => (i === 8 ? '....kohHHHhok.' + r.slice(14) : r));
  return [STAND, breathe, STAND, blink, STAND, STAND, RAISE, RAISE, RAISE, STAND].map(grid);
}
