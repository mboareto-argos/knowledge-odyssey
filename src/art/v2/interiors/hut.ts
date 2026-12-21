import type { Interior, Rect } from '../../../content/interiors';
import { bayer } from '../../noise';
import { PixelBuffer } from '../../pixel';
import type { Light } from '../compose';
import { line, R } from '../kit';
import type { InteriorArt, InteriorProp } from './library';

/**
 * The Hermit's Toadstool (docs/proposals/w2-hut-adaptive.md, §5 and §6; ADR 0033).
 *
 * The inside of a giant mushroom. Overhead, the underside of the cap: cream
 * gills fanning out from the stem, each lit on one side and shadowed on the
 * other, with two mushroom lamps hanging from them. The walls are the stem's
 * pale flesh, its fibres running up; the floor is packed earth, with pebbles
 * and small toadstools at the foot of the walls, and a round rug woven in
 * rings. The great loom stands against the north wall with the Word-Weaver in
 * front of it; the Merge Loom (a hanging frame where single threads are knotted
 * in pairs into wider ribbons) and the Spore Field (a planter of moss under
 * cyan spores) face each other across the rug. The Shelf of Spools and the
 * Listening Horn sit in arched niches; the Thread Basket, the Spore Satchel,
 * the Mushroom Desk and the Pattern Board line the south, either side of the
 * door.
 *
 * Three things move: the great loom's shuttle runs across its warp, a knot of
 * amber travels down the Merge Loom joining pairs of threads, and the spores
 * rise from the field in clusters, near in meaning, near in space, with one
 * violet stray. The desk's candle flickers. Every piece of furniture is drawn
 * at its point's box (interiors.ts), so the art and the stage line up.
 */
const LAMP = [255, 190, 110] as const;
const SPORE = [110, 235, 225] as const;
const CANDLE = [255, 170, 80] as const;

/** The spools' threads, one colour each. */
const SPOOLS = ['molten', 'neon', 'rose', 'gold', 'cloth', 'violet'] as const;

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

const inEllipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;

// ── The cap, the walls and the floor ──────────────────────────────────────

const CAP_BOTTOM = 56;

/** The underside of the cap: gills fanning out from the stem, lit from the room below. */
function gills(b: PixelBuffer, d: Interior): void {
  for (let y = 0; y < CAP_BOTTOM - 6; y++)
    for (let x = 0; x < d.width; x++) {
      const ang = Math.atan2((x - 160) / 1.7, y + 70);
      const f = (((ang / (2 * Math.PI)) * 84) % 1 + 1) % 1;
      // Deeper toward the stem overhead, lighter where the room's light reaches the rim.
      const depth = y < 14 ? -1 : y > 34 ? 1 : 0;
      if (f < 0.58) {
        // A gill: cream, its lit face toward the left, its shadowed face toward the right.
        const lit = f < 0.14 ? 3 : f < 0.42 ? 2 : 1;
        b.set(x, y, S('wheat', lit + depth));
        if (f >= 0.42 && f < 0.5 && bayer(x, y) < 0.5) b.set(x, y, S('wheat', depth));
      } else b.set(x, y, S('dirt', (f > 0.86 ? 2 : 1) + (depth > 0 ? 1 : 0)));
    }
  // The cap's inner rim: a band of cap flesh, its red lip and the shadow it casts on the wall below.
  for (let x = 0; x < d.width; x++) {
    const wave = Math.round(Math.sin(x / 9) * 1.2 + hash(x, 1, 2));
    b.vline(x, CAP_BOTTOM - 6 + wave, 4 - wave, S('wheat', 4));
    b.set(x, CAP_BOTTOM - 6 + wave, S('wheat', 5));
    b.vline(x, CAP_BOTTOM - 3, 2, S('roofR', 3));
    b.set(x, CAP_BOTTOM - 1, S('roofR', 1));
  }
}

/** A hanging lamp: a thread from the gills and a small glowing mushroom. */
function lamp(b: PixelBuffer, x: number, top: number, len: number): void {
  b.vline(x, top, len, S('wood', 1));
  const y = top + len;
  b.rect(x - 4, y, 9, 2, S('roofR', 3)).hline(x - 3, y - 1, 7, S('roofR', 4)).hline(x - 2, y - 2, 5, S('roofR', 5));
  b.set(x - 2, y - 1, S('plaster', 5)).set(x + 2, y, S('plaster', 5));
  b.rect(x - 2, y + 2, 5, 3, S('gold', 5)).hline(x - 1, y + 2, 3, S('gold', 6)).hline(x - 2, y + 4, 5, S('gold', 4));
}

/** An arched niche in the gill wall. */
function niche(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) {
      const top = yy - y < w / 2 ? inEllipse(xx, yy, x + w / 2, y + w / 2, w / 2, w / 2) : true;
      const rim = yy - y < w / 2 ? !inEllipse(xx, yy, x + w / 2, y + w / 2, w / 2 - 2, w / 2 - 2) : xx < x + 2 || xx >= x + w - 2;
      if (!top) continue;
      b.set(xx, yy, rim ? S('plaster', xx < x + w / 2 ? 4 : 2) : S('roofR', yy < y + 10 ? 0 : 1));
    }
  // Its sill.
  b.hline(x - 1, y + h, w + 2, S('plaster', 4)).hline(x - 1, y + h + 1, w + 2, S('plaster', 2));
}

/** A spool: two wooden flanges and the wound thread between, lit from the left. */
function spool(b: PixelBuffer, x: number, y: number, ramp: string): void {
  b.hline(x, y, 6, S('wood', 4)).hline(x, y + 7, 6, S('wood', 3));
  for (let yy = y + 1; yy < y + 7; yy++) {
    b.hline(x + 1, yy, 4, S(ramp, (yy - y) % 2 ? 4 : 3));
    b.set(x + 1, yy, S(ramp, 5)).set(x + 4, yy, S(ramp, 2));
  }
}

function shelfOfSpools(b: PixelBuffer, r: Rect): void {
  niche(b, r.x, r.y, r.w, r.h - 2);
  for (const [i, y] of [24, 36, 48].entries()) {
    b.hline(r.x + 3, y, r.w - 6, S('wood', 4)).hline(r.x + 3, y + 1, r.w - 6, S('wood', 2));
    SPOOLS.forEach((_, k) => {
      if ((i * 3 + k) % 7 === 5) return; // a gap where a spool is out
      spool(b, r.x + 5 + k * 7, y - 8, SPOOLS[(k + i * 2) % SPOOLS.length]!);
    });
  }
  // A loose thread hanging over the lowest shelf.
  b.vline(r.x + 20, 49, 4, S('rose', 4)).set(r.x + 21, 52, S('rose', 4));
}

function listeningHorn(b: PixelBuffer, r: Rect): void {
  niche(b, r.x, r.y, r.w, r.h - 2);
  const cx = r.x + 22;
  const cy = r.y + 22;
  // The bell, in rings of brass, darker toward the throat.
  for (const [rad, step] of [
    [13, 3],
    [12, 4],
    [10, 3],
    [8, 2],
    [6, 1],
    [3, 0],
  ] as const)
    b.ellipse(cx - rad, cy - rad, rad * 2, rad * 2, S('gold', step));
  b.hline(cx - 9, cy - 11, 8, S('gold', 6)).set(cx - 11, cy - 7, S('gold', 6)).set(cx - 12, cy - 5, S('gold', 5));
  // The tube curling down to a small wooden box.
  for (let t = 0; t < 14; t++) {
    const x = cx + 8 + Math.round(t * 0.9);
    const y = cy + 6 + Math.round((t * t) / 18);
    b.rect(x, y, 3, 3, S('gold', 3)).set(x, y, S('gold', 5));
  }
  b.rect(r.x + 30, r.y + 36, 16, 10, S('wood', 3)).hline(r.x + 30, r.y + 36, 16, S('wood', 5)).rect(r.x + 36, r.y + 40, 4, 3, S('gold', 4));
}

/** The stem's pale flesh at the sides and the south, its fibres running up. */
function walls(b: PixelBuffer, d: Interior): void {
  const flesh = (x: number, y: number) => {
    const fibre = hash(x, 0, 5) > 0.8 ? 1 : hash(x, 0, 6) < 0.12 ? -1 : 0;
    const n = smooth(x, y, 12, 3) > 0.62 ? 1 : 0;
    return S('plaster', 3 + fibre + n);
  };
  for (let y = CAP_BOTTOM; y < d.height; y++) {
    for (let x = 0; x < 10; x++) b.set(x, y, flesh(x, y));
    for (let x = 310; x < 320; x++) b.set(x, y, flesh(x, y));
  }
  for (let y = 198; y < d.height; y++) for (let x = 10; x < 310; x++) b.set(x, y, S('plaster', 3 + (smooth(x, y, 9, 4) > 0.64 ? 1 : 0) - (hash(x, y, 8) < 0.06 ? 1 : 0)));
  // The inner edges in shadow, and a lit lip along the top of the south wall.
  b.vline(9, CAP_BOTTOM, 142, S('plaster', 1)).vline(310, CAP_BOTTOM, 142, S('plaster', 1));
  b.hline(10, 198, 300, S('plaster', 5)).hline(10, 199, 300, S('plaster', 4));
  // The door: a round-topped opening to the forest, a wooden frame, grass and dusk light outside.
  for (let y = 196; y < d.height; y++)
    for (let x = 144; x < 176; x++) {
      const inside = x >= 147 && x < 173;
      if (!inside) b.set(x, y, S('wood', x === 144 || x === 175 ? 1 : 3));
      else b.set(x, y, y > 204 ? S('grass', 2 + (bayer(x, y) < 0.4 ? 1 : 0)) : S('ink', y > 200 ? 2 : 1));
    }
  b.hline(144, 196, 32, S('wood', 4));
  // Grass leaning in over the threshold.
  for (const x of [149, 153, 158, 164, 170]) b.set(x, 203, S('grass', 4)).set(x + 1, 204, S('grass', 3));
}

/** Packed earth, darker toward the walls, with pebbles and small toadstools at the foot of the walls. */
function floor(b: PixelBuffer): void {
  for (let y = CAP_BOTTOM; y < 198; y++)
    for (let x = 10; x < 310; x++) {
      const n = smooth(x, y, 10, 1) * 0.7 + smooth(x, y, 3, 2) * 0.3;
      let step = n > 0.6 ? 3 : 2;
      if (n > 0.52 && n <= 0.6 && bayer(x, y) < 0.5) step = 3;
      if (n > 0.72 && bayer(x, y) < 0.25) step = 4;
      const edge = Math.min(x - 10, 309 - x, (y - CAP_BOTTOM) * 1.6, 197 - y);
      if (edge < 4) step -= 1;
      if (edge < 1.5) step -= 1;
      b.set(x, y, S('dirt', step));
    }
  // The cap's rim casts a soft shadow on the floor below it.
  for (let x = 10; x < 310; x++) for (let y = CAP_BOTTOM; y < CAP_BOTTOM + 4; y++) if (y < CAP_BOTTOM + 2 || bayer(x, y) < 0.5) b.shift(x, y, -1);
  for (let i = 0; i < 70; i++) {
    const x = 12 + Math.floor(hash(i, 1, 21) * 296);
    const y = CAP_BOTTOM + 4 + Math.floor(hash(i, 2, 21) * 136);
    if (inEllipse(x, y, 160, 140, 92, 50)) continue;
    b.set(x, y, S('stone', 4)).set(x + 1, y, S('stone', 2));
    if (i % 3 === 0) b.set(x, y - 1, S('stone', 5));
  }
  // Toadstools sprouting where the floor meets the walls.
  for (const [x, y, big] of [
    [12, 96, 1],
    [14, 100, 0],
    [303, 132, 1],
    [300, 138, 0],
    [118, 194, 0],
    [190, 194, 1],
    [306, 74, 0],
  ] as const) {
    const w = big ? 5 : 3;
    b.vline(x + Math.floor(w / 2), y, big ? 3 : 2, S('plaster', 5));
    b.hline(x, y - 1, w, S('roofR', 4)).hline(x + 1, y - 2, w - 2, S('roofR', 5));
    if (big) b.set(x + 1, y - 2, S('plaster', 5));
  }
}

/** The round rug, woven in rings, each ring stitched, with tassels at both ends. */
function rug(b: PixelBuffer): void {
  const rings = [
    [88, 46, 'wheat', 2],
    [80, 40, 'crimson', 3],
    [70, 34, 'wheat', 3],
    [60, 28, 'cloth', 3],
    [48, 22, 'wheat', 4],
    [38, 16, 'gold', 4],
  ] as const;
  for (let y = 92; y < 188; y++)
    for (let x = 70; x < 250; x++) {
      let ring = -1;
      rings.forEach(([rx, ry], i) => {
        if (inEllipse(x, y, 160, 140, rx, ry)) ring = i;
      });
      if (ring < 0) continue;
      const [, , ramp, step] = rings[ring]!;
      // A stitch: every third pixel along the weave sits a step lower, and a ring's edge is a step darker.
      const edge = ring < rings.length - 1 ? 0 : 0;
      const stitch = (x * 2 + y) % 4 === 0 ? -1 : 0;
      const [nrx, nry] = rings[ring]!;
      const atEdge = !inEllipse(x, y, 160, 140, nrx - 1.5, nry - 1.2) ? -1 : 0;
      b.set(x, y, S(ramp, step + stitch + atEdge + edge));
    }
  // A woven motif in the middle ring: small diamonds of crimson.
  for (let a = 0; a < 16; a++) {
    const t = (a / 16) * Math.PI * 2;
    const x = Math.round(160 + Math.cos(t) * 54);
    const y = Math.round(140 + Math.sin(t) * 25);
    b.set(x, y, S('crimson', 4)).set(x - 1, y, S('crimson', 3)).set(x + 1, y, S('crimson', 3)).set(x, y - 1, S('crimson', 3)).set(x, y + 1, S('crimson', 3));
  }
  for (let y = 133; y < 148; y += 2) {
    b.hline(67, y, 4, S('wheat', 4)).set(66, y, S('wheat', 3));
    b.hline(249, y, 4, S('wheat', 4)).set(253, y, S('wheat', 3));
  }
}

// ── The furniture ─────────────────────────────────────────────────────────

/** A wooden post with a lit left edge. */
function post(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  b.rect(x, y, w, h, S('wood', 3)).vline(x, y, h, S('wood', 5)).vline(x + w - 1, y, h, S('wood', 1));
}

/** A wooden beam with a lit top edge and knobbed ends. */
function beam(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  b.rect(x, y, w, h, S('wood', 3)).hline(x, y, w, S('wood', 5)).hline(x, y + h - 1, w, S('wood', 1));
}

const LOOM_FRAMES = 8;

/** The great loom against the north wall: carved posts, an amber warp, a shuttle running across, the cloth growing at the bottom. */
const greatLoom = (k: number) => (b: PixelBuffer) => {
  const w = b.width;
  const h = b.height;
  beam(b, 0, 0, w, 4);
  b.rect(0, 0, 3, 3, S('wood', 5)).rect(w - 3, 0, 3, 3, S('wood', 5));
  post(b, 2, 2, 4, h - 2);
  post(b, w - 6, 2, 4, h - 2);
  // The warp: amber threads, alternate ones a step darker.
  for (let x = 8; x < w - 8; x += 2) b.vline(x, 4, h - 18, S('gold', x % 4 ? 3 : 4));
  // The heddle bar, and the shed it opens.
  beam(b, 6, 14, w - 12, 2);
  // The cloth: bands of colour, a row of token blocks woven into it.
  b.rect(6, h - 15, w - 12, 9, S('crimson', 3));
  b.hline(6, h - 15, w - 12, S('crimson', 5));
  for (let x = 8; x < w - 9; x += 6) b.rect(x, h - 12, 4, 3, S(SPOOLS[(x / 6) % SPOOLS.length | 0]!, 4));
  b.hline(6, h - 7, w - 12, S('wheat', 4));
  beam(b, 4, h - 6, w - 8, 4);
  // The shuttle, crossing the shed: a wooden boat trailing a bright thread.
  // One crossing, left to right, a step further each frame.
  const sx = 8 + Math.round(((w - 26) * k) / (LOOM_FRAMES - 1));
  b.hline(8, h - 17, sx - 8, S('gold', 6));
  b.rect(sx, h - 19, 10, 3, S('wood', 4)).hline(sx + 1, h - 19, 8, S('wood', 6)).set(sx, h - 18, S('wood', 2)).set(sx + 9, h - 18, S('wood', 2));
  b.set(sx + 4, h - 18, S('gold', 6));
};

const KNOT_FRAMES = 8;

/** The Merge Loom: single threads come in at the top, knotted in pairs into ribbons, and the ribbons in pairs into wider bands. */
const mergeLoom = (k: number) => (b: PixelBuffer) => {
  const w = b.width;
  const h = b.height;
  // The frame: a top bar on two posts with feet, a base box.
  beam(b, 0, 0, w, 4);
  post(b, 2, 2, 4, h - 10);
  post(b, w - 6, 2, 4, h - 10);
  b.rect(0, h - 4, 8, 4, S('wood', 2)).rect(w - 8, h - 4, 8, 4, S('wood', 2));
  // Sixteen single threads, one letter each.
  const xs = Array.from({ length: 16 }, (_, i) => 9 + i * 2 + Math.floor(i / 2) * 1);
  xs.forEach((x, i) => b.vline(x, 4, 9, S(SPOOLS[i % SPOOLS.length]!, 4)));
  // Knotted in pairs: eight ribbons of three.
  for (let p = 0; p < 8; p++) {
    const x = xs[p * 2]!;
    b.rect(x, 13, 3, 2, S('gold', 3));
    b.rect(x, 15, 3, 7, S(SPOOLS[(p * 2) % SPOOLS.length]!, 3)).vline(x, 15, 7, S(SPOOLS[(p * 2) % SPOOLS.length]!, 5));
  }
  // Knotted again: four bands of seven, then the cloth.
  for (let q = 0; q < 4; q++) {
    const x = xs[q * 4]!;
    b.rect(x, 22, 8, 2, S('gold', 3));
    const ramp = ['crimson', 'cloth', 'violet', 'crimson'][q]!;
    b.rect(x, 24, 8, 8, S(ramp, 3)).hline(x, 24, 8, S(ramp, 5)).vline(x + 7, 24, 8, S(ramp, 1));
  }
  beam(b, 6, 32, w - 12, 4);
  // The base: a low box with the corpus's words on cards.
  b.rect(6, h - 8, w - 12, 6, S('wood', 2)).hline(6, h - 8, w - 12, S('wood', 4));
  for (let i = 0; i < 4; i++) b.rect(10 + i * 10, h - 7, 6, 3, S('plaster', 5)).hline(11 + i * 10, h - 6, 4, S('ink', 2));
  // The travelling knot: it lights a pair of threads, then their ribbon, then their band.
  const pair = k % 8;
  const x = xs[pair * 2]!;
  if (k < 8) {
    b.rect(x - 1, 12, 5, 4, S('gold', 6)).rect(x, 13, 3, 2, S('gold', 5));
    b.vline(x, 4, 8, S('gold', 6)).vline(x + 2, 4, 8, S('gold', 6));
    const band = xs[Math.floor(pair / 2) * 4]!;
    b.hline(band, 22, 8, S('gold', 5));
  }
};

const SPORE_FRAMES = 10;
/** Three clusters of spores, near in meaning and in space, and one stray. */
const CLUSTERS: readonly { readonly x: number; readonly phase: number }[] = [
  { x: 10, phase: 0 },
  { x: 28, phase: 3 },
  { x: 46, phase: 6 },
];

/** The Spore Field: a planter of moss with small glowing toadstools, and cyan spores rising in clusters. */
const sporeField = (k: number) => (b: PixelBuffer) => {
  const w = b.width;
  const h = b.height;
  // The planter: planks with a lit rim.
  b.rect(0, h - 12, w, 12, S('wood', 2));
  for (let x = 0; x < w; x += 10) b.vline(x, h - 12, 12, S('wood', 1));
  b.hline(0, h - 12, w, S('wood', 4)).hline(0, h - 11, w, S('wood', 3));
  // Moss heaped over it.
  for (let x = 1; x < w - 1; x++) {
    const top = h - 15 - Math.round(smooth(x, 0, 6, 9) * 3);
    for (let y = top; y < h - 11; y++) b.set(x, y, S('leaf', y === top ? 5 : (x + y) % 3 ? 3 : 4));
  }
  // Toadstools glowing in the moss.
  for (const [x, tall] of [
    [9, 4],
    [27, 5],
    [33, 3],
    [45, 4],
    [52, 3],
  ] as const) {
    const y = h - 14 - tall;
    b.vline(x + 1, y + 1, tall, S('plaster', 5));
    b.hline(x, y, 3, S('neon', 4)).set(x + 1, y - 1, S('neon', 5)).set(x + 1, y, S('neon', 6));
  }
  // Rising spores: each cluster drifts up and fades, then starts again.
  for (const c of CLUSTERS) {
    const t = (k + c.phase) % SPORE_FRAMES;
    const cy = h - 20 - t * 2;
    const step = t < 6 ? 6 : t < 8 ? 5 : 4;
    for (const [dx, dy] of [
      [0, 0],
      [3, 1],
      [-2, 3],
      [2, 4],
      [-1, -2],
    ] as const) {
      const y = cy + dy;
      if (y >= 0 && y < h - 16) b.set(c.x + dx + (t % 3 === 2 ? 1 : 0), y, S('neon', step - (dx === 3 ? 1 : 0)));
    }
  }
  const stray = (k + 5) % SPORE_FRAMES;
  b.set(w - 4, Math.max(0, h - 24 - stray * 2), S('violet', 5));
};

function threadBasket(b: PixelBuffer): void {
  const w = b.width;
  const h = b.height;
  // Yarn balls heaped above the rim, each lit from the upper left, a strand wound round.
  for (const [x, y, r, ramp] of [
    [4, 8, 6, 'rose'],
    [15, 5, 6, 'neon'],
    [22, 11, 5, 'gold'],
    [10, 13, 4, 'violet'],
  ] as const) {
    b.ellipse(x - r + 4, y - r + 4, r * 2, r * 2, S(ramp, 3));
    b.ellipse(x - r + 5, y - r + 5, r, r, S(ramp, 4));
    b.set(x - r + 6, y - r + 6, S(ramp, 5));
    line(b, x - r + 5, y + 2, x + r + 1, y + 1, S(ramp, 2));
  }
  // The basket: a woven body, wider at the rim.
  for (let y = 16; y < h; y++) {
    const inset = Math.round(((y - 16) / (h - 16)) * 3);
    for (let x = 1 + inset; x < w - 1 - inset; x++) {
      const weave = ((x >> 1) + (y >> 1)) % 2 ? 3 : 2;
      b.set(x, y, S('wheat', weave - (x === 1 + inset || x === w - 2 - inset ? 1 : 0)));
    }
  }
  b.hline(0, 15, w, S('wheat', 4)).hline(0, 16, w, S('wheat', 5)).hline(1, 17, w - 2, S('wheat', 2));
  // A thread trailing over the rim to the floor.
  line(b, w - 6, 14, w - 2, 22, S('rose', 4));
  b.vline(w - 2, 22, 8, S('rose', 4));
}

function sporeSatchel(b: PixelBuffer): void {
  const w = b.width;
  // A low bench.
  beam(b, 0, 16, w, 4);
  b.rect(2, 20, 3, 6, S('wood', 2)).rect(w - 5, 20, 3, 6, S('wood', 2));
  // The satchel: leather, a flap with a brass buckle, a strap thrown over.
  b.rect(3, 5, 20, 11, S('brick', 3)).hline(3, 5, 20, S('brick', 5)).vline(3, 5, 11, S('brick', 4)).vline(22, 5, 11, S('brick', 1));
  b.rect(3, 5, 20, 5, S('brick', 4)).hline(3, 10, 20, S('brick', 2));
  b.rect(11, 8, 4, 4, S('gold', 4)).set(12, 9, S('gold', 6)).set(13, 10, S('brick', 1));
  line(b, 4, 5, 9, 0, S('brick', 2));
  line(b, 9, 0, 18, 0, S('brick', 2));
  line(b, 18, 0, 22, 5, S('brick', 2));
  // Three glass vials of spores, corked, one glowing.
  for (const [i, x] of [26, 32, 38].entries()) {
    b.rect(x, 7, 4, 9, S('plaster', 2)).rect(x + 1, 10, 2, 5, S('neon', i === 1 ? 5 : 3));
    b.set(x + 1, 11, S('neon', 6)).vline(x, 8, 7, S('plaster', 4));
    b.rect(x + 1, 5, 2, 2, S('wood', 4));
  }
}

const CANDLE_FRAMES = 4;

/** The Mushroom Desk: a toadstool for a table, an open book and a candle. */
const mushroomDesk = (k: number) => (b: PixelBuffer) => {
  const w = b.width;
  // The stem, lit on the left.
  for (let y = 15; y < 26; y++) {
    const half = 4 + (y > 22 ? y - 22 : 0);
    b.hline(w / 2 - half, y, half * 2, S('plaster', 4));
    b.set(w / 2 - half, y, S('plaster', 5)).set(w / 2 + half - 1, y, S('plaster', 2));
  }
  // The cap: red with pale spots, lighter on top, its gills in shadow underneath.
  b.ellipse(0, 5, w, 13, S('crimson', 3));
  b.ellipse(3, 5, w - 6, 8, S('crimson', 4));
  b.hline(6, 6, w - 12, S('crimson', 5));
  b.hline(4, 16, w - 8, S('roofR', 1)).hline(8, 17, w - 16, S('wheat', 2));
  for (const [x, y] of [
    [6, 10],
    [36, 11],
    [30, 14],
    [12, 14],
  ] as const)
    b.rect(x, y, 2, 1, S('plaster', 5)).set(x, y + 1, S('plaster', 4));
  // The open book.
  b.rect(12, 3, 9, 6, S('plaster', 5)).rect(21, 3, 9, 6, S('plaster', 4)).vline(21, 3, 6, S('plaster', 2));
  for (let i = 0; i < 2; i++) b.hline(13, 5 + i * 2, 6, S('ink', 2)).hline(23, 5 + i * 2, 6, S('ink', 2));
  // The candle, its flame moving.
  b.rect(34, 2, 3, 6, S('wheat', 5)).set(34, 2, S('plaster', 5));
  const flame = [
    [0, 0],
    [1, 0],
    [0, 1],
    [-1, 0],
  ][k % CANDLE_FRAMES]!;
  b.set(35 + flame[0]!, 1 - flame[1]!, S('gold', 6)).set(35, 0, S('molten', 6));
};

/** The Pattern Board: an easel holding a cloth woven with the place's pattern of tokens. */
function patternBoard(b: PixelBuffer): void {
  const w = b.width;
  // The easel's legs, behind and in front.
  line(b, 6, 2, 2, b.height - 1, S('wood', 2));
  line(b, w - 7, 2, w - 3, b.height - 1, S('wood', 2));
  b.vline(w / 2, 20, b.height - 20, S('wood', 1));
  // The board and its cloth.
  b.rect(4, 0, w - 8, 22, S('wood', 3)).hline(4, 0, w - 8, S('wood', 5)).hline(4, 21, w - 8, S('wood', 1));
  b.rect(6, 2, w - 12, 18, S('wheat', 4));
  // Rows of tokens, each row a merge further: longer runs of one colour lower down.
  const rows = [1, 1, 2, 2, 4];
  rows.forEach((run, r) => {
    for (let c = 0; c < 7; c++) {
      const ramp = SPOOLS[(Math.floor(c / run) + r) % SPOOLS.length]!;
      b.rect(8 + c * 4, 4 + r * 3, 3, 2, S(ramp, 3)).set(8 + c * 4, 4 + r * 3, S(ramp, 5));
    }
  });
  // Pins at the corners.
  b.set(7, 3, S('gold', 6)).set(w - 8, 3, S('gold', 6));
}

export function buildHut(d: Interior): InteriorArt {
  const b = new PixelBuffer(d.width, d.height);
  gills(b, d);
  const box = (id: string) => d.points.find((p) => p.id === id)!.box;
  shelfOfSpools(b, box('shelf-of-spools'));
  listeningHorn(b, box('listening-horn'));
  lamp(b, 96, 0, 30);
  lamp(b, 224, 0, 26);
  floor(b);
  rug(b);
  walls(b, d);

  const props: InteriorProp[] = [];
  const at = (id: string, paint: (b: PixelBuffer) => void) => {
    const r = box(id);
    shadow(b, r.x - 2, r.y + r.h - 5, r.w + 4, 9);
    props.push(prop(r, r.y + r.h, paint));
  };
  const moving = (r: Rect, baseY: number, paint: (k: number) => (b: PixelBuffer) => void, n: number, frameMs: number) => {
    shadow(b, r.x - 2, baseY - 5, r.w + 4, 9);
    const frames = Array.from({ length: n }, (_, k) => {
      const f = new PixelBuffer(r.w, r.h);
      paint(k)(f);
      return f;
    });
    props.push({ buf: frames[0]!, frames, frameMs, x: r.x, y: r.y, baseY });
  };
  moving({ x: 124, y: 40, w: 72, h: 34 }, 74, greatLoom, LOOM_FRAMES, 220);
  moving(box('merge-loom'), box('merge-loom').y + box('merge-loom').h, mergeLoom, KNOT_FRAMES, 300);
  moving(box('spore-field'), box('spore-field').y + box('spore-field').h, sporeField, SPORE_FRAMES, 260);
  moving(box('mushroom-desk'), box('mushroom-desk').y + box('mushroom-desk').h, mushroomDesk, CANDLE_FRAMES, 180);
  at('thread-basket', threadBasket);
  at('spore-satchel', sporeSatchel);
  at('pattern-board', patternBoard);
  // The Word-Weaver's own shadow, where they stand.
  shadow(b, 151, 78, 18, 6);

  const field = box('spore-field');
  const loom = box('merge-loom');
  const desk = box('mushroom-desk');
  const candle = { x: desk.x + 35, y: desk.y + 2, radius: 30, intensity: 0.4, color: CANDLE };
  const lights: Light[] = [
    // The two hanging lamps, the great loom's warm glow, the Merge Loom's knots, the spores' cold light, the candle.
    { x: 96, y: 34, radius: 120, intensity: 0.32, color: LAMP },
    { x: 224, y: 30, radius: 120, intensity: 0.32, color: LAMP },
    { x: 160, y: 58, radius: 50, intensity: 0.2, color: LAMP },
    { x: loom.x + loom.w / 2, y: loom.y + 14, radius: 36, intensity: 0.3, color: LAMP },
    { x: field.x + field.w / 2, y: field.y + 12, radius: 56, intensity: 0.45, color: SPORE },
    candle,
  ];
  return { base: b, props, lights, flicker: [candle], grade: { ambient: -1, tint: [1.04, 0.98, 0.96], lightSteps: 2, glow: 0.2 } };
}

// ── The Word-Weaver (18×28) ───────────────────────────────────────────────

/**
 * The hermit who weaves words from smaller threads: a toadstool cap with pale
 * spots, a long white beard, a teal robe with threads of every colour woven
 * into it, a belt of spools, and a spool of amber thread in hand.
 */
const LEGEND: Readonly<Record<string, readonly [string, number]>> = {
  k: ['ink', 1], o: ['ink', 0], E: ['ink', 0],
  R: ['crimson', 4], r: ['crimson', 3], d: ['crimson', 2], P: ['plaster', 5], u: ['roofR', 1],
  h: ['skin', 2], H: ['skin', 3],
  B: ['plaster', 5], b: ['plaster', 4], s: ['plaster', 2],
  c: ['cloth', 2], C: ['cloth', 3], T: ['cloth', 4],
  w: ['wood', 2], g: ['gold', 4], Y: ['gold', 6], y: ['gold', 5], n: ['neon', 4], v: ['rose', 4],
};

const STAND = [
  '......kkkkkk......',
  '....kkRRPRRRkk....',
  '...kRRPRRRRRPRk...',
  '..kRRRRRRRRPRRRk..',
  '.kRPRRRRRRRRRRPRk.',
  '.krrrRRRRRRRRrrrk.',
  '..kkuuuuuuuuuukk..',
  '....khHHHHHHhk....',
  '....khEHHHHEhk....',
  '....khHHhhHHhk....',
  '....kbBBhhBBbk....',
  '...kbBBBBBBBBbk...',
  '..kcbBBBBBBBBbck..',
  '.kcCcbBBBBBBbcCck.',
  '.kcCcsbBBBBbscCck.',
  '.kCCcCsbBBbsCcCCk.',
  '.khCcCcsbbsCcCchk.',
  '.kHkwgwwnwwvwwkgk.',
  '..kcCcCyCcCnCcky..',
  '..kcCcvCcCcCcCck..',
  '..kcCcCcCcCyCcCk..',
  '..kcCnCcCcCcCcCk..',
  '..kcCcCcCvCcCcCk..',
  '..kcCcCcCcCcCcCk..',
  '..kTcTcTcTcTcTck..',
  '...kkkkkkkkkkkk...',
  '....kook..kook....',
  '....kkkk..kkkk....',
];

/** Weaving: the right hand raised with the spool, an amber thread falling from it to the left hand. */
const WEAVE = STAND.map((r, i) =>
  i === 9 ? '....khHHhhHHhk.Yy.' :
  i === 10 ? '....kbBBhhBBbkkgY.' :
  i === 11 ? '...kbBBBBBBBBbkHk.' :
  i === 12 ? '..kcbBBBBBBBBbCk..' :
  i === 13 ? '.kcCcbBBBBBBbcCky.' :
  i === 14 ? '.kcCcsbBBBBbscCy..' :
  i === 15 ? '.kCCcCsbBBbsCcyk..' :
  i === 16 ? '.khCcCcsbbsCcyCk..' :
  i === 17 ? '.kHyyyyywwvwwwkk..' :
  r,
);

function grid(rows: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(18, 28);
  if (rows.length !== 28) throw new Error(`word-weaver has ${rows.length} rows`);
  rows.forEach((row, y) => {
    if (row.length !== 18) throw new Error(`word-weaver row ${y} is ${row.length} wide`);
    [...row].forEach((ch, x) => {
      const ink = LEGEND[ch];
      if (ink) b.set(x, y, R(ink[0], ink[1]));
    });
  });
  return b;
}

/** Idle frames: standing, breathing, blinking, and weaving, the spool raised and the thread running down. */
export function wordWeaverFrames(): PixelBuffer[] {
  const breathe = ['..................', ...STAND.slice(0, 18), ...STAND.slice(19)];
  const blink = STAND.map((r, i) => (i === 8 ? '....khHHHHHHhk....' : r));
  return [STAND, breathe, STAND, blink, STAND, STAND, WEAVE, WEAVE, WEAVE, STAND].map(grid);
}
