import type { Interior, Rect } from '../../../content/interiors';
import { bayer } from '../../noise';
import { PixelBuffer } from '../../pixel';
import type { Light } from '../compose';
import { line, R } from '../kit';
import type { InteriorArt, InteriorProp } from './library';

/**
 * The Standing Stones (docs/proposals/w1-stones-adaptive.md, §5 and §6; ADR 0021).
 *
 * The stone circle of the World 01 map at dusk, its walls the stones
 * themselves. The far arc closes the north under a violet sky going orange at
 * the horizon, with the moon up on the right and the Lens Stone (a trilithon
 * of glowing runes) in the middle; side stones and four corner stones close
 * the rest, with the opening to the south. Turf and heather underfoot, a worn
 * path from the opening to the Sorting Ring, and pebbles lying in three loose
 * groups: the metaphor is on the floor.
 *
 * Moonlight from the upper right, so every stone is lit on its right side;
 * the runes' teal glow and the lantern's warm light are the two local lights.
 * Three things move: the runes pulse, fireflies drift over the far bank, and
 * the lantern flickers.
 *
 * Every piece of furniture is drawn at its point's box (interiors.ts), so the
 * art and the stage line up.
 */
const MOON = [190, 210, 255] as const;
const RUNE = [120, 230, 200] as const;
const LAMP = [255, 170, 90] as const;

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

/**
 * A standing stone: rounded shoulders, a ragged outline, lit on the right by
 * the moon, speckled, with a crack or two, lichen, and moss at its foot.
 */
function megalith(b: PixelBuffer, x: number, y: number, w: number, h: number, seed: number, base = 3): void {
  const r = Math.min(4, Math.floor(w / 3));
  for (let yy = y; yy < y + h; yy++) {
    const ragL = hash(yy >> 2, seed, 1) < 0.3 ? 1 : 0;
    const ragR = hash(yy >> 2, seed, 2) < 0.3 ? 1 : 0;
    for (let xx = x + ragL; xx < x + w - ragR; xx++) {
      // Rounded shoulders.
      const top = yy - y;
      if (top < r) {
        const dx = xx < x + r ? x + r - xx - 0.5 : xx > x + w - r - 1 ? xx - (x + w - r - 1) + 0.5 : 0;
        if (dx * dx + (r - top - 0.5) ** 2 > r * r) continue;
      }
      const t = (xx + 0.5 - x) / w;
      let step = base + (t > 0.72 ? 1 : t < 0.22 ? -1 : 0);
      if (top < 2) step += 1;
      if (xx === x + ragL) step = base - 2;
      if (xx === x + w - ragR - 1) step = base + 2;
      const n = hash(xx, yy, seed + 3);
      if (n < 0.08) step -= 1;
      else if (n > 0.95) step += 1;
      b.set(xx, yy, R('stone', step));
      // Lichen in patches, moss at the foot.
      if (hash(xx >> 1, yy >> 1, seed + 7) < 0.06 && top > 3) b.set(xx, yy, R(hash(xx, yy, seed) < 0.5 ? 'wheat' : 'leaf', 2));
      if (y + h - yy <= 3 && bayer(xx, yy) < (4 - (y + h - yy)) / 5) b.set(xx, yy, R('leaf', 2 + (t > 0.6 ? 1 : 0)));
    }
  }
  // A crack down the face.
  if (h > 14) {
    let cx = x + 2 + Math.floor(hash(seed, 0, 4) * (w - 4));
    for (let yy = y + 3 + Math.floor(hash(seed, 1, 4) * 4); yy < y + h - 4; yy++) {
      if (hash(yy, seed, 5) < 0.3) cx += hash(yy, seed, 6) < 0.5 ? -1 : 1;
      if (cx > x + 1 && cx < x + w - 2 && hash(yy, seed, 8) < 0.8) b.set(cx, yy, R('stone', base - 2));
    }
  }
}

// ── The sky and the far bank ────────────────────────────────────────────────

const SKY_BOTTOM = 44;

function sky(b: PixelBuffer, d: Interior): void {
  // Violet overhead, warming to orange at the horizon, banded with a dither between steps.
  const bands: readonly [number, string, number][] = [
    [0, 'violet', 1],
    [8, 'violet', 2],
    [17, 'violet', 3],
    [25, 'violet', 4],
    [31, 'roofR', 4],
    [36, 'roofR', 5],
    [40, 'molten', 5],
  ];
  for (let y = 0; y < SKY_BOTTOM; y++) {
    let i = 0;
    while (i + 1 < bands.length && y >= bands[i + 1]![0]) i++;
    const next = bands[i + 1];
    for (let x = 0; x < d.width; x++) {
      let [, ramp, step] = bands[i]!;
      // Dither the two rows above each change.
      if (next && next[0] - y <= 2 && bayer(x, y) < (3 - (next[0] - y)) / 3) [, ramp, step] = next;
      b.set(x, y, R(ramp, step));
    }
  }
  // Stars in the dark top.
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(hash(i, 3, 11) * d.width);
    const y = Math.floor(hash(i, 4, 11) * 18);
    b.set(x, y, R(i % 5 ? 'violet' : 'plaster', i % 5 ? 6 : 5));
  }
  // The moon, lit from its own right, with two darker seas.
  const mx = 302;
  const my = 10;
  for (let y = my - 6; y <= my + 6; y++)
    for (let x = mx - 6; x <= mx + 6; x++) {
      const dx = x + 0.5 - mx;
      const dy = y + 0.5 - my;
      if (dx * dx + dy * dy > 36) continue;
      b.set(x, y, R('plaster', dx > 1.5 ? 5 : dx < -3 ? 3 : 4));
    }
  b.rect(mx - 3, my - 2, 2, 2, R('plaster', 3)).set(mx + 1, my + 2, R('plaster', 3)).set(mx + 2, my + 2, R('plaster', 3));
  // Low hills on the horizon.
  for (let x = 0; x < d.width; x++) {
    const h = 3 + Math.round(2.5 * Math.sin(x / 23) + 1.5 * Math.sin(x / 9 + 1));
    b.vline(x, SKY_BOTTOM - h, h, R('violet', 1));
  }
}

/** The far arc's stones (x, width, height), standing on the bank at y = 54. */
const FAR: readonly (readonly [number, number, number])[] = [
  [10, 14, 40],
  [72, 18, 36],
  [104, 20, 44],
  [214, 20, 44],
  [244, 18, 36],
  [312, 14, 40],
];

function farArc(b: PixelBuffer, d: Interior): void {
  FAR.forEach(([x, w, h], i) => megalith(b, x, 54 - h, w, h, 10 + i));
  // A low turf bank along the foot of the arc, with tufts against the sky line.
  for (let x = 0; x < d.width; x++) {
    const top = 46 + Math.round(hash(x >> 2, 0, 12) * 2);
    for (let y = top; y < 54; y++) b.set(x, y, R('leaf', y === top ? 3 : y < top + 3 ? 2 : 1));
    if (hash(x, 1, 13) < 0.25) b.set(x, top - 1, R('leaf', 3));
  }
}

// ── Ground ─────────────────────────────────────────────────────────────────

/** The three pebble groups on the floor (centre and spread), and their colour. */
const GROUPS = [
  { x: 92, y: 96, r: 14 },
  { x: 236, y: 132, r: 12 },
  { x: 112, y: 176, r: 10 },
] as const;

function ground(b: PixelBuffer, d: Interior): void {
  // Turf in soft patches of three greens, dithered into each other.
  for (let y = 54; y < d.height; y++)
    for (let x = 0; x < d.width; x++) {
      const n = smooth(x, y, 14, 20) * 0.75 + smooth(x, y, 5, 21) * 0.25 + (bayer(x, y) - 0.5) * 0.16;
      const step = n > 0.64 ? 3 : n > 0.36 ? 2 : 1;
      b.set(x, y, R('grass', step));
      if (hash(x, y, 22) < 0.035) b.set(x, y, R('grass', 4));
    }
  // Heather in clumps: dark stems, violet flowers.
  for (let i = 0; i < 22; i++) {
    const cx = 30 + Math.floor(hash(i, 0, 23) * 280);
    const cy = 62 + Math.floor(hash(i, 1, 23) * 124);
    const rr = 3 + Math.floor(hash(i, 2, 23) * 3);
    for (let y = cy - rr; y <= cy + rr; y++)
      for (let x = cx - rr * 2; x <= cx + rr * 2; x++) {
        const e = ((x - cx) / (rr * 2)) ** 2 + ((y - cy) / rr) ** 2;
        if (e > 1 || hash(x, y, 24) > 0.65) continue;
        b.set(x, y, hash(x, y, 25) < 0.45 ? R('violet', y < cy ? 5 : 4) : R('pine', 2));
      }
  }
  // A worn path from the opening to the ring: bare earth with ragged edges and a few flat stones.
  for (let y = 144; y < d.height; y++) {
    const half = 11 + Math.round((y - 144) / 14) + (hash(y >> 1, 0, 26) < 0.4 ? 1 : 0);
    for (let x = 168 - half; x < 168 + half; x++) {
      const edge = Math.min(x - (168 - half), 168 + half - 1 - x);
      if (edge < 2 && bayer(x, y) > edge * 0.5 + 0.25) continue;
      b.set(x, y, R('dirt', edge < 2 ? 2 : hash(x >> 1, y >> 1, 27) < 0.25 ? 2 : 3));
    }
  }
  for (const [x, y, w] of [
    [160, 150, 9],
    [170, 160, 8],
    [158, 171, 10],
    [171, 182, 9],
  ] as const) {
    b.rect(x, y, w, 5, R('stone', 4));
    b.hline(x, y, w, R('stone', 5));
    b.hline(x, y + 4, w, R('stone', 2));
  }
  // Pebbles: three loose groups, each pebble lit on the right with a shadow below; and a few strays.
  const pebble = (x: number, y: number, s: number) => {
    b.set(x, y + 2, R('grass', 0)).set(x + 1, y + 2, R('grass', 0));
    b.rect(x, y, 2, 2, R('stone', 4 + s));
    b.set(x + 1, y, R('stone', 6 + s));
  };
  GROUPS.forEach((g, gi) =>
    Array.from({ length: 14 }, (_, i) => {
      const a = hash(i, gi, 1) * Math.PI * 2;
      const r = hash(i, gi, 2) * g.r;
      pebble(Math.round(g.x + Math.cos(a) * r * 1.4), Math.round(g.y + Math.sin(a) * r * 0.8), i % 3 === 0 ? 1 : 0);
    }),
  );
  for (let i = 0; i < 6; i++) pebble(40 + Math.floor(hash(i, 9) * 250), 70 + Math.floor(hash(i, 8) * 110), 0);
  // Tiny white flowers here and there.
  for (let i = 0; i < 14; i++) b.set(26 + Math.floor(hash(i, 5, 28) * 284), 58 + Math.floor(hash(i, 6, 28) * 134), R('wheat', 4));
  // The opening: trodden earth.
  b.rect(d.exit.x, d.exit.y, d.exit.w, d.exit.h, R('dirt', 2));
}

function walls(b: PixelBuffer, d: Interior): void {
  // The side stones, each with its shadow on the turf, and moss where they meet it.
  for (const x of [0, d.width - 10]) for (let y = 54; y < d.height; y += 26) megalith(b, x, y, 10, 22, 30 + y + x, 3);
  // The near stones on each side of the opening: seen from above, their tops and faces.
  for (const [x, w] of [
    [0, d.exit.x],
    [d.exit.x + d.exit.w, d.width - d.exit.x - d.exit.w],
  ] as const)
    for (let xx = x; xx < x + w; xx += 22) megalith(b, xx, 196, Math.min(20, x + w - xx), 12, 40 + xx, 2);
  // The four corner stones, taller and darker.
  megalith(b, 10, 52, 14, 24, 50, 3);
  megalith(b, 312, 52, 14, 24, 51, 3);
  megalith(b, 10, 174, 14, 22, 52, 2);
  megalith(b, 312, 174, 14, 22, 53, 2);
}

// ── Furniture ──────────────────────────────────────────────────────────────

/** A carved rune: a short stroke pattern picked by its index. */
function rune(b: PixelBuffer, x: number, y: number, k: number, c: number): void {
  const shapes = [
    [[0, 0], [0, 1], [0, 2], [1, 0], [2, 1]],
    [[0, 0], [1, 1], [2, 2], [2, 0], [0, 2]],
    [[1, 0], [1, 1], [1, 2], [0, 1], [2, 1]],
    [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]],
    [[0, 2], [1, 1], [2, 0], [0, 0]],
  ] as const;
  for (const [dx, dy] of shapes[k % shapes.length]!) b.set(x + dx, y + dy, c);
}

/** The runes' glow by frame: dim, waking, bright, waking. */
const RUNE_STEPS = [3, 4, 6, 5] as const;

const lensStone = (w: number, h: number) => (k: number) => {
  const b = new PixelBuffer(w, h);
  const glow = RUNE_STEPS[k % RUNE_STEPS.length]!;
  // Two uprights and a lintel; the arch stays open, so the sky shows through.
  megalith(b, 2, 9, 16, h - 9, 61, 3);
  megalith(b, w - 18, 9, 16, h - 9, 62, 3);
  for (let y = 0; y < 11; y++)
    for (let x = 0; x < w; x++) {
      const t = x / w;
      let step = 3 + (t > 0.7 ? 1 : t < 0.15 ? -1 : 0) + (y < 2 ? 1 : 0);
      if (y === 10) step = 1;
      if (hash(x, y, 63) < 0.07) step -= 1;
      b.set(x, y, R('stone', step));
    }
  b.hline(0, 0, w, R('stone', 5));
  // A ring of runes on the lintel, and a column on each upright.
  for (let i = 0; i < 8; i++) rune(b, 10 + i * 7, 4, i, R('lagoon', glow - (i % 2)));
  for (let i = 0; i < 5; i++) {
    rune(b, 7, 15 + i * 6, i + 2, R('lagoon', glow - 1));
    rune(b, w - 13, 16 + i * 6, i + 4, R('lagoon', glow - 1));
  }
  // The lens itself: a ring hung in the arch, catching the runes' light.
  const cx = w / 2;
  const cy = 22;
  for (let a = 0; a < 64; a++) {
    const t = (a / 64) * Math.PI * 2;
    b.set(Math.round(cx + Math.cos(t) * 5 - 0.5), Math.round(cy + Math.sin(t) * 5 - 0.5), R('gold', Math.sin(t) < 0 ? 5 : 3));
  }
  line(b, cx, 11, cx, cy - 6, R('wood', 2));
  if (glow >= 5) b.set(cx - 2, cy - 2, R('lagoon', 7));
  // The worn ground between the uprights.
  b.rect(18, h - 2, w - 36, 2, R('dirt', 2));
  return b;
};

const cairn = (w: number, h: number) => (b: PixelBuffer) => {
  // A cairn of flat stones, each lit on top and on its right, narrowing upwards.
  for (let i = 0; i < 6; i++) {
    const sw = w - 8 - i * 4;
    const sx = 4 + i * 2 + (i % 2 ? 1 : -1);
    const sy = h - 8 - i * 6;
    b.rect(sx, sy, sw, 6, R('stone', 3 + (i % 2)));
    b.hline(sx + 1, sy, sw - 2, R('stone', 5 + (i % 2)));
    b.vline(sx + sw - 1, sy + 1, 5, R('stone', 5));
    b.hline(sx, sy + 5, sw, R('stone', 1));
  }
  // Two clay tablets leaning on it, each with incised lines.
  for (const [x, y, tw, th, step] of [
    [1, h - 22, 11, 20, 2],
    [w - 13, h - 19, 11, 17, 2],
  ] as const) {
    b.rect(x, y, tw, th, R('sand', step));
    b.hline(x, y, tw, R('sand', step + 1));
    b.vline(x + tw - 1, y, th, R('sand', step - 1));
    for (let yy = y + 3; yy < y + th - 2; yy += 3) b.hline(x + 2, yy, tw - 4 - (yy % 2), R('sand', step - 2));
  }
  b.rect(16, h - 3, w - 32, 3, R('grass', 1));
};

const lanternStone = (w: number, h: number) => (b: PixelBuffer) => {
  // A broad standing stone with a niche cut into it, and a lantern in the niche.
  megalith(b, 1, 2, w - 2, h - 2, 71, 3);
  const nx = 9;
  const ny = 13;
  const nw = w - 18;
  b.rect(nx, ny, nw, 18, R('ink', 1));
  b.hline(nx, ny - 1, nw, R('stone', 1));
  b.vline(nx + nw, ny, 18, R('stone', 5));
  b.hline(nx, ny + 18, nw + 1, R('stone', 5));
  // The lantern: a metal cap and ring, glass panes, the flame.
  const lx = w / 2 - 4;
  b.rect(lx + 2, ny + 1, 4, 2, R('metal', 3));
  b.rect(lx, ny + 3, 8, 1, R('metal', 5));
  b.rect(lx, ny + 4, 8, 10, R('gold', 2));
  b.vline(lx, ny + 4, 10, R('metal', 4)).vline(lx + 7, ny + 4, 10, R('metal', 2));
  b.rect(lx + 2, ny + 6, 4, 6, R('molten', 6));
  b.rect(lx + 3, ny + 7, 2, 3, R('molten', 7));
  b.rect(lx, ny + 14, 8, 2, R('metal', 3));
};

const sortingRing = (w: number, h: number) => (b: PixelBuffer) => {
  // A low round slab: a lit rim, a darker carved channel, and a smooth floor inside it.
  const cx = w / 2;
  const cy = 10 + (h - 10) / 2;
  const rx = w / 2;
  const ry = (h - 10) / 2;
  for (let y = 10; y < h; y++)
    for (let x = 0; x < w; x++) {
      const e = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
      if (e > 1) continue;
      let step = e > 0.82 ? (y < cy ? 5 : 3) : e > 0.7 ? 2 : 4 + (hash(x >> 1, y, 81) < 0.15 ? -1 : 0);
      if (e <= 0.68 && x > cx + rx * 0.3 && y < cy) step += 1;
      b.set(x, y, R('stone', step));
    }
  // The slab's front face.
  for (let x = 0; x < w; x++) {
    const e = ((x + 0.5 - cx) / rx) ** 2;
    if (e > 1) continue;
    const yb = Math.round(cy + ry * Math.sqrt(1 - e));
    b.vline(x, yb - 1, 2, R('stone', 1));
  }
  // Three groups of pebbles, each in its colour, lit on the right.
  const colours = ['crimson', 'gold', 'lagoon'] as const;
  for (let i = 0; i < 30; i++) {
    const g = i % 3;
    const px = [22, 40, 58][g]! + Math.round((hash(i, 1) - 0.5) * 16);
    const py = [22, 30, 20][g]! + Math.round((hash(i, 2) - 0.5) * 8);
    b.rect(px, py, 2, 2, R(colours[g]!, 3));
    b.set(px + 1, py, R(colours[g]!, 5));
  }
  // Three marker stones, standing at the rim.
  for (const [x, y] of [
    [20, 5],
    [38, 3],
    [58, 5],
  ] as const) {
    b.rect(x, y, 4, 9, R('stone', 5));
    b.vline(x + 3, y, 9, R('stone', 6));
    b.vline(x, y, 9, R('stone', 3));
    b.hline(x, y, 4, R('stone', 7));
  }
};

const surveySlab = (w: number, h: number) => (b: PixelBuffer) => {
  // A thick slab on two squat stones.
  for (const x of [4, w - 14]) {
    b.rect(x, h - 13, 10, 13, R('stone', 2));
    b.vline(x + 9, h - 13, 13, R('stone', 3));
    b.hline(x, h - 1, 10, R('stone', 1));
  }
  b.rect(0, 6, w, 13, R('stone', 4));
  b.hline(0, 6, w, R('stone', 6));
  b.hline(0, 7, w, R('stone', 5));
  b.hline(0, 18, w, R('stone', 1));
  b.rect(0, 15, w, 3, R('stone', 3));
  // A survey sheet pinned by a pebble: a scatter in three marks.
  b.rect(8, 7, 24, 8, R('sand', 5));
  b.hline(8, 14, 24, R('sand', 3));
  for (let i = 0; i < 12; i++) b.set(10 + Math.floor(hash(i, 1, 91) * 20), 8 + Math.floor(hash(i, 2, 91) * 5), R(['crimson', 'gold', 'lagoon'][i % 3]!, 3));
  b.rect(30, 6, 3, 2, R('stone', 6));
  // A rubbing in charcoal, chalk and a stick of charcoal.
  b.rect(36, 8, 10, 6, R('plaster', 4));
  rune(b, 39, 9, 2, R('ink', 1));
  b.rect(48, 10, 5, 2, R('plaster', 5));
  b.rect(48, 13, 4, 1, R('ink', 1));
};

const messageStone = (w: number, h: number) => (b: PixelBuffer) => {
  // A smoothed stone with a slate set into its face, a few lines in chalk.
  megalith(b, 2, 0, w - 4, h - 4, 101, 3);
  b.rect(6, 8, w - 12, 15, R('pine', 1));
  b.hline(6, 7, w - 12, R('stone', 1));
  b.vline(w - 6, 8, 15, R('stone', 5));
  b.hline(6, 23, w - 11, R('stone', 5));
  for (let y = 11; y < 21; y += 3) b.hline(8, y, w - 18 + ((y >> 1) % 3), R('plaster', 4));
  b.set(w - 9, 19, R('plaster', 5));
  b.rect(0, h - 4, w, 4, R('stone', 2));
  b.hline(0, h - 4, w, R('stone', 4));
};

const memoryCairn = (w: number, h: number) => (b: PixelBuffer) => {
  // A smaller cairn, ribbons tied round its top stone: what has been recorded.
  for (let i = 0; i < 4; i++) {
    const sw = w - 4 - i * 6;
    const sx = 2 + i * 3;
    const sy = h - 8 - i * 7;
    b.rect(sx, sy, sw, 7, R('stone', 3 + (i % 2)));
    b.hline(sx + 1, sy, sw - 2, R('stone', 5));
    b.vline(sx + sw - 1, sy + 1, 6, R('stone', 5));
    b.hline(sx, sy + 6, sw, R('stone', 1));
  }
  const ribbons = [R('gold', 4), R('plaster', 5), R('crimson', 4), R('lagoon', 4)];
  ribbons.forEach((c, i) => {
    b.hline(w / 2 - 4, 6 + i * 2, 8, c);
    line(b, w / 2 + 4, 6 + i * 2, w / 2 + 7 + (i % 2), 9 + i * 3, c);
  });
};

// ── Fireflies over the far bank ─────────────────────────────────────────────

const FLIES: Rect = { x: 26, y: 30, w: 290, h: 26 };
const FLY_FRAMES = 6;
/** Where the fireflies may not be drawn: in front of the furniture on the bank. */
const CLEAR: readonly Rect[] = [
  { x: 132 - FLIES.x, y: 0, w: 72, h: 26 },
  { x: 26 - FLIES.x, y: 0, w: 44, h: 26 },
  { x: 268 - FLIES.x, y: 0, w: 36, h: 26 },
];

function flies(k: number): PixelBuffer {
  const b = new PixelBuffer(FLIES.w, FLIES.h);
  for (let i = 0; i < 14; i++) {
    const phase = (k + i * 2) % FLY_FRAMES;
    const x = Math.round(hash(i, 0, 111) * (FLIES.w - 4) + 2 + Math.sin((phase / FLY_FRAMES) * Math.PI * 2 + i) * 2);
    const y = Math.round(hash(i, 1, 111) * (FLIES.h - 6) + 3 + Math.cos((phase / FLY_FRAMES) * Math.PI * 2 + i * 1.7) * 2);
    if (CLEAR.some((c) => x >= c.x - 1 && x < c.x + c.w + 1 && y >= c.y && y < c.y + c.h)) continue;
    // Each one glows for half the cycle and rests for the rest.
    if (phase < 3) b.set(x, y, R('wheat', phase === 1 ? 5 : 4));
    else if (phase === 3) b.set(x, y, R('wheat', 2));
  }
  return b;
}

export function buildStones(d: Interior): InteriorArt {
  const b = new PixelBuffer(d.width, d.height);
  sky(b, d);
  ground(b, d);
  farArc(b, d);
  walls(b, d);

  const box = (id: string) => d.points.find((p) => p.id === id)!.box;
  const props: InteriorProp[] = [];
  const at = (id: string, paint: (w: number, h: number) => (q: PixelBuffer) => void, shade = true) => {
    const r = box(id);
    if (shade) shadow(b, r.x - 2, r.y + r.h - 5, r.w + 4, 9);
    props.push(prop(r, r.y + r.h, paint(r.w, r.h)));
  };

  // The ones that move: the runes on the Lens Stone, and the fireflies.
  const lens = box('lens-stone');
  const runes = RUNE_STEPS.map((_, k) => lensStone(lens.w, lens.h)(k));
  props.push({ buf: runes[0]!, frames: runes, frameMs: 340, x: lens.x, y: lens.y, baseY: lens.y + lens.h });
  const fly = Array.from({ length: FLY_FRAMES }, (_, k) => flies(k));
  props.push({ buf: fly[0]!, frames: fly, frameMs: 240, x: FLIES.x, y: FLIES.y, baseY: FLIES.y + FLIES.h });

  at('cairn', cairn, false);
  at('lantern-stone', lanternStone, false);
  at('sorting-ring', sortingRing);
  at('survey-slab', surveySlab);
  at('message-stone', messageStone);
  at('memory-cairn', memoryCairn);
  // The Stone Reader's own shadow, where they stand.
  shadow(b, 214, 80, 16, 6);

  const lamp = box('lantern-stone');
  const flame = { x: lamp.x + lamp.w / 2, y: lamp.y + 22, radius: 60, intensity: 0.5, color: LAMP };
  const lights: Light[] = [
    // Moonlight from the upper right over the whole circle, the runes' glow, and the lantern.
    { x: 300, y: 30, radius: 230, intensity: 0.32, color: MOON },
    { x: lens.x + lens.w / 2, y: lens.y + 30, radius: 70, intensity: 0.4, color: RUNE },
    flame,
  ];
  return { base: b, props, lights, flicker: [flame], grade: { ambient: -1, tint: [0.98, 0.98, 1.05], lightSteps: 2, glow: 0.15 } };
}

// ── The Stone Reader (18×28) ────────────────────────────────────────────────

/**
 * A sceptical reader of runes: grey hair in a knot, a violet wool cloak with
 * an ochre hem, the Vector Lens on its cord, a lantern in the right hand and
 * charcoal in the left.
 */
const LEGEND: Readonly<Record<string, readonly [string, number]>> = {
  k: ['ink', 1], g: ['smoke', 4], G: ['smoke', 5], h: ['skin', 2], H: ['skin', 3], E: ['ink', 0],
  c: ['violet', 3], C: ['violet', 4], v: ['violet', 2], o: ['wheat', 3], m: ['gold', 4], M: ['gold', 5],
  l: ['molten', 6], L: ['molten', 5], t: ['metal', 4], d: ['wood', 1], D: ['wood', 2], p: ['plaster', 4],
};

const STAND = [
  '.......kkk........',
  '......kgGgk.......',
  '.....kgGGggk......',
  '....kgGgggggk.....',
  '....kgHHHHhgk.....',
  '....kHEHHEhhk.....',
  '....kHHHHHhhk.....',
  '.....kHHHhhk......',
  '...kkvkhhhkvkk....',
  '..kvcCcCmCcCcvk...',
  '..kvcCcmMmcccvk...',
  '..kvcCcmcMcccvk...',
  '..kvcCcmmmcccvktk.',
  '..khcCccccccckLk..',
  '..khcCccccccckLlk.',
  '..kvcCcccccccktk..',
  '..kvcCccccccccvk..',
  '..kvcCccccccccvk..',
  '..kvcCccccccccvk..',
  '..kvcCccccccccvk..',
  '..kvcCccccccccvk..',
  '...kvcCccccccvk...',
  '...kvcCccccccvk...',
  '...koooooooooook..',
  '....kooooooooook..',
  '.....kddkkddk.....',
  '....kdDdkkdDdk....',
  '....kkkkk.kkkk....',
];

/** Kneeling at a stone, the charcoal pressed to a sheet over a rune; the lantern set down beside. */
const KNEEL = [
  '..................',
  '..................',
  '..................',
  '..................',
  '.........kkk......',
  '........kgGgk.....',
  '.......kgGGggk....',
  '......kgGgggggk...',
  '......kgHHHHhgk...',
  '......kHEHHEhhk...',
  '......kHHHHHhhk...',
  '.......kHHHhhk....',
  '.....kkvkhhhkvk...',
  '....kvcCcCmCcCvk..',
  'kpppkvcCcmMmccvk..',
  'kpEpkhcCcmcMccvk..',
  'kpppHhcCcmmmccvk..',
  'kpppkvcCcccccccvk.',
  '.kkkkvcCcccccccvk.',
  '....kvcCcccccccvk.',
  '...kvcCccccccccvk.',
  '...kvcCcccccccccvk',
  '..kooooooooooooook',
  '..kdDdkooooooooook',
  '..kddddkkkkkkkkkk.',
  '..kkkkk...........',
  '..................',
  '..................',
];

/** The cloak lit from the right: its highlight fold moves from the left side to the right. */
const moonlit = (rows: readonly string[]) =>
  rows.map((r) => {
    const i = r.indexOf('C');
    if (i < 0) return r;
    const j = r.lastIndexOf('c');
    return j > i + 3 ? r.slice(0, i) + 'c' + r.slice(i + 1, j) + 'C' + r.slice(j + 1) : r;
  });

function grid(rows: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(18, 28);
  rows.forEach((row, y) => {
    if (row.length !== 18) throw new Error(`stone reader row ${y} is ${row.length} wide`);
    [...row].forEach((ch, x) => {
      const ink = LEGEND[ch];
      if (ink) b.set(x, y, R(ink[0], ink[1]));
    });
  });
  return b;
}

/** Idle frames: standing, breathing, blinking, and kneeling to take a rubbing of a rune. */
export function stoneReaderFrames(): PixelBuffer[] {
  const breathe = ['..................', ...STAND.slice(0, 9), ...STAND.slice(10)];
  const blink = STAND.map((r, i) => (i === 5 ? '....kHHHHHhhk.....' : r));
  return [STAND, breathe, STAND, blink, STAND, STAND, KNEEL, KNEEL, KNEEL, STAND].map((f) => grid(moonlit(f)));
}
