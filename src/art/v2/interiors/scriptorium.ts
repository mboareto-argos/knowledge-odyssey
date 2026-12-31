import type { Interior, Rect } from '../../../content/interiors';
import { bayer, fbm, hash2, valueNoise } from '../../noise';
import { PixelBuffer } from '../../pixel';
import type { Light } from '../compose';
import { blob, clump, finish, line, orb, R, tube } from '../kit';
import type { InteriorArt, InteriorProp } from './library';

/**
 * The Scriptorium (docs/proposals/w3-scriptorium-adaptive.md §5 and §6; ADR
 * 0038): the hall of scribes inside the domed building on the map.
 *
 * Three striped arches open the north to the golden city; the sun through them
 * lies in long pale shapes on the floor. From the dome, unseen above, a circle
 * of light falls on a star of tiles before the door, with dust turning in it.
 * Two arms of blue water cross the hall. The Great Library is dark and its
 * books are finished; here it is day, and everything is still being written.
 * Crimson is kept for the seals.
 *
 * What moves: the dust, the water, the two scribes, a hanging scroll, the
 * press, and the pigeon at the Courier's Window. Every piece of furniture is
 * drawn at its point's box (interiors.ts).
 */
const SUN = [255, 214, 150] as const;
const DAY = [255, 240, 205] as const;
const LAMP = [255, 195, 105] as const;

type Paint = (b: PixelBuffer) => void;
/** A step of a ramp, never below 0 (a negative step would count from the light end). */
const S = (ramp: string, step: number) => R(ramp, Math.max(0, Math.floor(step)));

/** Where the wall meets the floor. */
const EDGE = 58;
const ARCHES = [132, 192, 252] as const;
const HALF = 19;
const SPRING = 35;
const TOP = 17;
const SILL = 54;
/** The circle of light, and the star of tiles that lies in it. */
const LIGHT = { x: 192, y: 160, rx: 36, ry: 21 } as const;

/** A pointed arch: half its width at a height, or -1 above its point. */
const span = (y: number, half: number, top: number, spring: number): number => {
  if (y >= spring) return half;
  if (y < top) return -1;
  const t = (spring - y) / (spring - top);
  return half * (1 - t ** 1.75) ** 0.72;
};

// ── The city beyond the arches ────────────────────────────────────────────

function view(b: PixelBuffer): void {
  const sky = [S('molten', 5), S('gold', 4), S('gold', 5), S('gold', 6)];
  const far = new PixelBuffer(b.width, EDGE);
  for (let y = 0; y < EDGE; y++)
    for (let x = 0; x < b.width; x++) {
      const t = Math.max(0, Math.min(2.99, (y - 8) / 11 + valueNoise(x, y * 3, 22, 4) * 0.9 - 0.45));
      far.set(x, y, sky[Math.floor(t) + (t % 1 > bayer(x, y) ? 1 : 0)]!);
    }
  // Thin clouds, and birds going home.
  for (const [cx, cy, w] of [[124, 20, 13], [146, 26, 9], [186, 22, 12], [246, 17, 14], [262, 27, 10]] as const) for (let x = -w; x <= w; x++) far.set(cx + x, cy, S('gold', 6)).set(cx + Math.round(x * 0.6), cy - 1, S('plaster', 5));
  for (const [x, y] of [[201, 24], [206, 21], [139, 32]] as const) far.set(x, y, S('brick', 3)).set(x - 1, y - 1, S('brick', 3)).set(x + 1, y - 1, S('brick', 3));
  // Towers and domes in two rows, the far one lost in haze.
  for (let x = 100; x < 290; x++) far.vline(x, 40 - Math.floor(valueNoise(x >> 2, 0, 2, 7) * 7), 20, S('brick', 6));
  const tower = (x: number, w: number, top: number, cap: 'dome' | 'spire' | 'flat', tone: number) => {
    for (let i = 0; i < w; i++) far.vline(x + i, top, EDGE - top, S('brick', tone + (i > w * 0.6 ? 1 : i < 1 ? -1 : 0)));
    const mid = x + w / 2;
    if (cap === 'dome') {
      const r = w / 2 + 0.7;
      for (let yy = -Math.ceil(r * 1.3); yy < 0; yy++) for (let xx = -Math.ceil(r); xx <= r; xx++) if ((xx / r) ** 2 + (yy / (r * 1.3)) ** 2 <= 1) far.set(Math.round(mid + xx - 0.5), top + yy, S('lagoon', xx > r * 0.3 ? 6 : xx > -r * 0.4 ? 4 : 3));
      far.vline(Math.round(mid - 0.5), top - Math.ceil(r * 1.3) - 2, 3, S('gold', 3));
    } else if (cap === 'spire') for (let yy = 0; yy < 8; yy++) far.hline(Math.round(x + (yy * w) / 16), top - yy, Math.max(1, Math.round(w - (yy * w) / 8)), S('roofR', yy > 4 ? 5 : 4));
    else for (let i = 0; i < w; i += 2) far.set(x + i, top - 1, S('brick', tone + 1));
    for (let yy = top + 3; yy < SILL - 8; yy += 4) for (let xx = x + 2; xx < x + w - 1; xx += 3) if (hash2(xx, yy, 6) > 0.4) far.set(xx, yy, S('gold', 6)).set(xx, yy + 1, S('gold', 3));
  };
  for (const [x, w, top, cap, tone] of [[113, 8, 40, 'flat', 4], [122, 11, 37, 'dome', 5], [134, 6, 33, 'spire', 4], [141, 10, 41, 'dome', 4], [173, 7, 40, 'spire', 5], [181, 5, 43, 'flat', 4], [203, 7, 41, 'spire', 4], [185, 16, 40, 'dome', 5], [232, 9, 38, 'dome', 4], [242, 7, 42, 'flat', 5], [250, 13, 39, 'dome', 5], [264, 7, 34, 'spire', 4]] as const) tower(x, w, top, cap, tone);
  for (const cx of ARCHES)
    for (let y = TOP; y < SILL; y++) {
      const w = span(y, HALF, TOP, SPRING);
      for (let x = Math.ceil(cx - w); x < cx + w; x++) b.set(x, y, far.get(x, y));
      // The depth of the wall, on the side away from the sun.
      if (w > 3) b.set(Math.ceil(cx - w), y, S('sand', 1)).set(Math.ceil(cx - w) + 1, y, S('sand', 2)).set(Math.ceil(cx + w) - 1, y, S('sand', 5));
    }
}

// ── The wall ──────────────────────────────────────────────────────────────

/** An eight-pointed star tile, twelve pixels square, as a step of light. */
const star = (x: number, y: number, n: number): 'star' | 'cross' | 'seam' | 'heart' => {
  const u = Math.abs((((x % n) + n) % n) - (n - 1) / 2);
  const v = Math.abs((((y % n) + n) % n) - (n - 1) / 2);
  const k = Math.min(Math.max(u, v) * 1.38, u + v);
  return k < n * 0.14 ? 'heart' : k < n * 0.42 ? 'star' : k < n * 0.52 ? 'seam' : 'cross';
};

function wall(b: PixelBuffer, d: Interior): void {
  for (let y = 0; y < EDGE; y++)
    for (let x = 0; x < d.width; x++) {
      const row = Math.floor(y / 7);
      const u = x + (row % 2) * 9;
      const joint = y % 7 === 6 || u % 18 === 17;
      const tone = 3.5 + (hash2(Math.floor(u / 18), row, 12) - 0.5) * 1.3 - (y > 36 ? 0.4 : 0);
      b.set(x, y, S('sand', joint ? 2 : y % 7 === 0 ? Math.min(5, tone + 1) : tone));
    }
  // The frieze: gold, a band of star tiles, gold, and a row of little niches under it.
  for (let x = 0; x < d.width; x++) {
    for (let y = 1; y < 8; y++) {
      const t = star(x, y - 1, 8);
      b.set(x, y, t === 'star' ? S('lagoon', 5) : t === 'heart' ? S('gold', 5) : t === 'seam' ? S('lagoon', 1) : S('lagoon', 3));
    }
    b.set(x, 0, S('gold', 3)).set(x, 8, S('gold', x % 4 ? 5 : 3)).set(x, 9, S('gold', 2));
    const n = Math.abs((x % 6) - 2.5);
    b.set(x, 10, S('sand', n < 2 ? 1 : 5)).set(x, 11, S('sand', n < 1 ? 1 : 4));
  }
  // The arches: striped stone in turn, light and brick, with a thin blue line round them.
  for (const cx of ARCHES)
    for (let y = TOP - 5; y < SILL; y++) {
      const [inner, outer, rim] = [span(y, HALF, TOP, SPRING), span(y, HALF + 5, TOP - 6, SPRING), span(y, HALF + 6.4, TOP - 8, SPRING)];
      for (let x = Math.ceil(cx - HALF - 7); x < cx + HALF + 7; x++) {
        const at = Math.abs(x + 0.5 - cx);
        if (y < 9 || at <= inner) continue;
        const k = y >= SPRING ? Math.floor((y - SPRING) / 5) + 1 : Math.floor((Math.atan2(at, SPRING - y + 3) / (Math.PI / 2)) * 7) + 1;
        if (at <= outer) b.set(x, y, k % 2 ? S('plaster', x > cx ? 5 : 4) : S('brick', x > cx ? 5 : 4));
        else if (at <= rim) b.set(x, y, S('lagoon', 3));
      }
    }
  // The dado: tiles between the arches and along the wall, over a dark plinth.
  for (let y = 43; y < EDGE; y++)
    for (let x = 0; x < d.width; x++) {
      if (ARCHES.some((cx) => Math.abs(x + 0.5 - cx) < HALF + 5)) continue;
      const t = star(x + 3, y - 44, 10);
      b.set(x, y, y === 43 || y === 54 ? S('gold', y === 43 ? 5 : 3) : y > 54 ? S('sand', y === 55 ? 4 : y === 57 ? 0 : 2) : t === 'star' ? S('plaster', 4) : t === 'heart' ? S('gold', 4) : t === 'seam' ? S('lagoon', 1) : S('lagoon', (x + y) % 9 === 0 ? 5 : 3));
    }
  // The parapets under the arches: turned balusters in pale stone.
  for (const cx of ARCHES)
    for (let x = cx - HALF; x < cx + HALF; x++) {
      const u = (((x - cx) % 5) + 5) % 5;
      for (let y = 45; y < 55; y++) {
        const wide = y < 48 || y > 51 ? 1.4 : 2;
        if (Math.abs(u - 2) < wide) b.set(x, y, S('plaster', u < 2 ? 2 : u > 2 ? 5 : 4));
      }
      b.set(x, 43, S('plaster', 5)).set(x, 44, S('plaster', 5)).set(x, 45, S('plaster', 2)).set(x, 54, S('plaster', 4)).set(x, 55, S('plaster', 3)).set(x, 56, S('sand', 2)).set(x, 57, S('sand', 0));
    }
}

/** The side walls and the front one, seen from above: a coping of pale stone, a blue line, and piers. */
function sides(b: PixelBuffer, d: Interior): void {
  const front = d.exit;
  for (let y = EDGE; y < d.height; y++)
    for (let i = 0; i < 12; i++) {
      const block = Math.floor((y + 4) / 22);
      const v = i > 9 ? 1 : i === 9 ? 5 : (y + 4) % 22 === 0 ? 2 : 3 + (hash2(block, 1, 14) > 0.5 ? 1 : 0);
      for (const [x, side] of [[i, 0], [d.width - 1 - i, 1]] as const) b.set(x, y, i === 6 || i === 5 ? S('lagoon', (y + i) % 6 < 3 ? 3 : 5) : S('sand', v - (side && i < 9 ? 1 : 0)));
    }
  for (let x = 0; x < d.width; x++) {
    if (x >= front.x && x < front.x + front.w) continue;
    for (let y = 212; y < d.height; y++) {
      const i = y - 212;
      b.set(x, y, i === 0 ? S('sand', 5) : i === 1 ? S('sand', 4) : i === 5 || i === 6 ? S('lagoon', (x + i) % 6 < 3 ? 3 : 5) : (x + 6) % 26 === 0 ? S('sand', 1) : S('sand', 3 - (i > 8 ? 1 : 0)));
    }
  }
  // The gateposts, with a brass ball on each.
  for (const x of [front.x - 7, front.x + front.w]) {
    b.rect(x, 206, 7, 18, S('sand', 3)).vline(x, 206, 18, S('sand', 1)).vline(x + 6, 206, 18, S('sand', 5)).hline(x, 206, 7, S('sand', 5)).hline(x, 211, 7, S('lagoon', 3)).hline(x, 212, 7, S('lagoon', 5));
    orb(b, x + 3, 203, 3, 'gold', false);
  }
}

// ── The floor ─────────────────────────────────────────────────────────────

/** How much sun an arch throws on a spot of the floor: its own shape, leaning to the west. */
function sunAt(x: number, y: number): number {
  if (y < EDGE || y > 116) return 0;
  const down = (y - EDGE) / 58;
  for (const cx of ARCHES) {
    const w = span(TOP + (1 - down) * 43, HALF - 2, TOP, SPRING);
    if (Math.abs(x + 0.5 - (cx - 5 - down * 26)) < w * (1 + down * 0.15)) return 1 - down * 0.35;
  }
  return 0;
}

function floor(b: PixelBuffer, d: Interior): void {
  const N = 16;
  for (let y = EDGE; y < d.height; y++)
    for (let x = 0; x < d.width; x++) {
      // Octagons of pale stone, a small blue tile where four of them meet.
      const [u, v] = [(x + 8) % N, (y - EDGE + 4) % N];
      const [du, dv] = [Math.min(u, N - u), Math.min(v, N - v)];
      const cell = Math.floor((x + 8) / N) * 31 + Math.floor((y - EDGE + 4) / N);
      const sun = sunAt(x, y);
      const lamp = 1 - Math.hypot((x - LIGHT.x) / 90, (y - LIGHT.y) / 54);
      if (du + dv < 4) {
        b.set(x, y, du + dv > 2 ? S('sand', 1) : S('lagoon', (du + dv < 1 ? 5 : 3) + (sun > 0 ? 1 : 0)));
        continue;
      }
      const seam = du === 0 || dv === 0;
      let v0 = 3.1 + (hash2(cell, 3, 21) - 0.5) * 0.7 + (fbm(x, y, 60, 22) - 0.5) * 0.5 + Math.max(0, lamp) * 0.55;
      if (y < EDGE + 5) v0 -= 0.9 - (y - EDGE) * 0.15;
      if (x < 17 || x > d.width - 18) v0 -= 0.5;
      if (seam) v0 -= 0.9;
      else if (du === 1 || dv === 1) v0 += 0.35;
      v0 += sun * 1.35;
      b.set(x, y, S('sand', Math.max(1, Math.min(5, v0 + (bayer(x, y) - 0.5) * 0.16))));
    }
}

/** The star of tiles under the dome: rings of blue and gold round a sixteen-pointed star, all of it foreshortened. */
function medallion(b: PixelBuffer): void {
  const { x: cx, y: cy, rx, ry } = LIGHT;
  for (let y = cy - ry - 6; y < cy + ry + 6; y++)
    for (let x = cx - rx - 8; x < cx + rx + 8; x++) {
      const [dx, dy] = [(x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry];
      const r = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      const lit = r < 1 ? 1 : 0;
      if (r > 1.17) continue;
      const wave = (n: number) => Math.abs((((a / (Math.PI * 2)) * n + 0.5) % 1 + 1) % 1 - 0.5) * 2;
      let c: number | string;
      if (r > 1.13) c = S('gold', 3);
      else if (r > 1.02) c = S('lagoon', wave(40) > 0.5 ? 3 : 2);
      else if (r > 0.97) c = S('gold', 5);
      else if (r > 0.82) c = wave(24) < (r - 0.8) * 5 ? S('lagoon', 5) : S('plaster', 5);
      else if (r > 0.78) c = S('gold', 4);
      else {
        const p8 = 0.42 + 0.34 * (1 - wave(8));
        const p16 = 0.24 + 0.2 * (1 - wave(8 + 0));
        c = r < 0.12 ? S('gold', 6) : r < p16 * 0.62 ? S('lagoon', 6) : r < p16 ? S('plaster', 5) : r < p8 - 0.05 ? S('lagoon', dx > 0 ? 5 : 4) : r < p8 ? S('gold', 5) : S('sand', 5);
      }
      b.set(x, y, c);
      if (lit && bayer(x, y) > 0.9) b.shift(x, y, 1);
    }
}

/** The runner from the door to the star: blue, with gold at its edges. */
function runner(b: PixelBuffer): void {
  for (let y = 187; y < 224; y++)
    for (let x = 180; x < 204; x++) {
      const e = Math.min(x - 180, 203 - x);
      const u = Math.abs(x - 191.5) + Math.abs(((y - 187) % 12) - 6);
      b.set(x, y, e === 0 ? S('lagoon', 1) : e === 1 || e === 3 ? S('gold', 4) : e === 2 ? S('lagoon', 1) : u < 2.6 ? S('gold', 5) : u < 5.6 && u > 4.4 ? S('gold', 3) : S('lagoon', (x + y) % 2 ? 2 : 3));
    }
  for (let x = 180; x < 204; x++) b.set(x, 187, S('gold', 5)).set(x, 186, x % 2 ? S('gold', 4) : S('sand', 2));
}

/** What stands on the floor throws a short shade to the south-west. */
function cast(b: PixelBuffer, buf: PixelBuffer, x: number, y: number, baseY: number, reach: number): void {
  const dark = new Set<number>();
  for (let yy = 0; yy < buf.height; yy++)
    for (let xx = 0; xx < buf.width; xx++) {
      if (!buf.isSolid(xx, yy)) continue;
      const h = baseY - (y + yy);
      if (h < 0) continue;
      const gx = Math.round(x + xx - h * 0.5 * reach);
      const gy = Math.round(baseY - 1 + h * 0.16 * reach);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]] as const) if (gx + dx >= 12 && gx + dx < b.width && gy + dy < 212) dark.add((gy + dy) * b.width + gx + dx);
    }
  for (const i of dark) b.shift(i % b.width, Math.floor(i / b.width), -1);
}

// ── What hangs, grows and flows ───────────────────────────────────────────

export const SCROLL_FRAMES = 8;
/** A long hanging scroll: lines of writing under a painted capital. It sways from its rod. */
const hanging = (k: number, tone: number, moving: boolean): Paint => (b) => {
  const t = (k / SCROLL_FRAMES) * Math.PI * 2;
  for (let y = 3; y < 31; y++) {
    const off = moving ? Math.round(Math.sin(t - y * 0.09) * 1.7 * (y / 31)) : 0;
    for (let x = 0; x < 11; x++) {
      const edge = x === 0 || x === 10;
      const text = y > 13 && y < 27 && y % 3 === 2 && x > 1 && x < 9 && !(y === 26 && x > 5) && hash2(x, y, tone) > 0.16;
      const capital = y > 5 && y < 12 && x > 1 && x < 9;
      const c = capital ? (star(x - 2, y - 5, 7) === 'star' ? S('gold', 5) : S('lagoon', tone)) : text ? S('stone', 2) : S('plaster', edge ? 3 : moving && Math.sin(t - y * 0.09 + x * 0.3) < -0.55 ? 4 : 5);
      b.set(2 + x + off, y, c);
    }
  }
  const foot = moving ? Math.round(Math.sin(t - 2.8) * 1.7) : 0;
  b.rect(1 + foot, 31, 13, 2, S('wood', 4)).hline(1 + foot, 32, 13, S('wood', 1)).set(foot, 31, S('gold', 5)).set(14 + foot, 31, S('gold', 5));
  b.rect(1, 1, 13, 2, S('wood', 4)).hline(1, 1, 13, S('wood', 6)).set(0, 1, S('gold', 5)).set(14, 1, S('gold', 5)).set(7, 0, S('gold', 3));
};

/** A brass lamp on its chain. */
const lamp: Paint = (b) => {
  b.vline(6, 0, 6, S('gold', 2));
  b.rect(5, 5, 3, 2, S('gold', 4)).rect(3, 7, 7, 2, S('gold', 3)).hline(3, 7, 7, S('gold', 5));
  for (let y = 9; y < 17; y++) {
    const w = y < 13 ? 2 + (y - 9) : 5 - (y - 13);
    for (let x = -w; x <= w; x++) b.set(6 + x, y, S(Math.abs(x) === w || (x + y) % 3 === 0 ? 'gold' : 'molten', Math.abs(x) === w ? 3 : (x + y) % 3 === 0 ? 4 : 7));
  }
  b.rect(5, 17, 3, 1, S('gold', 3)).set(6, 18, S('gold', 5));
};

/** An orange tree in a tiled pot. */
const tree = (seed: number): Paint => (b) => {
  b.rect(9, 18, 3, 13, S('wood', 3)).vline(11, 18, 13, S('wood', 5));
  clump(b, 10.5, 12, 9, 'leaf', 3, seed);
  clump(b, 6, 9, 5, 'leaf', 4, seed + 1);
  clump(b, 14, 8, 5, 'leaf', 5, seed + 2);
  for (const [x, y] of [[5, 13], [12, 16], [15, 11], [9, 7], [16, 6]] as const) b.rect(x, y, 2, 2, S('molten', 5)).set(x + 1, y, S('molten', 7));
  for (let y = 29; y < 38; y++) {
    const w = 7 - Math.floor((y - 29) / 3);
    for (let x = -w; x < w; x++) b.set(10 + x, y, y === 29 ? S('sand', 5) : y > 31 && y < 35 ? S('lagoon', (x + y) % 3 ? 3 : 5) : S('sand', x > w * 0.3 ? 4 : x < -w * 0.4 ? 1 : 3));
  }
};

export const WATER_FRAMES = 8;
const RILL = [60, 236] as const;
const RILL_W = 88;
/** One arm of the rill: a stone kerb, tiles under the water, and light running along it from a brass spout. */
const rill = (k: number, side: 0 | 1): Paint => (b) => {
  const [w, t] = [RILL_W, k / WATER_FRAMES];
  b.rect(0, 0, w, 9, S('sand', 4)).hline(1, 0, w - 2, S('sand', 5)).hline(0, 8, w, S('sand', 1));
  for (let x = 0; x < w; x += 11) b.set(x, 0, S('sand', 2)).set(x, 1, S('sand', 2)).set(x, 7, S('sand', 2));
  for (let y = 2; y < 7; y++)
    for (let x = 2; x < w - 2; x++) {
      const flow = side ? w - x : x;
      const wave = Math.sin((flow / 11 - t * 2 + y * 0.35) * Math.PI) + Math.sin((flow / 5.5 - t * 2 - y * 0.6) * Math.PI) * 0.5;
      b.set(x, y, y === 2 ? S('water', 2) : wave > 1.05 ? S('water', 8) : wave > 0.55 ? S('water', 6) : (x >> 2) % 2 === y % 2 ? S('water', 4) : S('water', 5));
    }
  const at = side ? w - 6 : 1;
  b.rect(at, 0, 5, 7, S('gold', 3)).rect(at + 1, 0, 3, 5, S('gold', 5)).set(at + 2, 1, S('gold', 6)).set(at + 2, 6, S('water', 8));
};

export const DUST_FRAMES = 12;
/** Dust turning in the light of the dome. */
const dust = (k: number): Paint => (b) => {
  for (let i = 0; i < 26; i++) {
    const a = hash2(i, 1, 50) * Math.PI * 2;
    const r = Math.sqrt(hash2(i, 2, 50)) * 32;
    const rise = (hash2(i, 3, 50) + k / DUST_FRAMES) % 1;
    const x = 36 + Math.cos(a + (k / DUST_FRAMES) * 0.6) * r;
    const y = 74 - rise * 60 + Math.sin(a) * 7;
    if (Math.sin(rise * Math.PI) > 0.35) b.set(Math.round(x), Math.round(y), S(i % 3 ? 'plaster' : 'gold', i % 3 ? 5 : 6));
  }
};

// ── The furniture ─────────────────────────────────────────────────────────

/** The Scroll Wall: a carved case of pigeonholes, a scroll in almost every one. */
const scrollWall: Paint = (b) => {
  b.rect(0, 3, 56, 33, S('wood', 2)).rect(1, 4, 54, 31, S('wood', 1));
  b.rect(0, 1, 56, 3, S('wood', 4)).hline(0, 1, 56, S('wood', 6)).hline(0, 3, 56, S('wood', 1));
  for (let x = 2; x < 56; x += 6) b.rect(x, 0, 3, 1, S('gold', 4)).set(x + 1, 0, S('gold', 6));
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 7; col++) {
      const [x, y] = [2 + col * 7.5, 5 + row * 7.5].map(Math.floor) as [number, number];
      b.rect(x, y, 7, 7, S('wood', 3)).hline(x, y, 7, S('wood', 5)).vline(x, y, 7, S('wood', 4));
      b.rect(x + 1, y + 1, 6, 6, S('ink', 1));
      const what = hash2(col, row, 60);
      if (what < 0.12) continue;
      if (what < 0.28) {
        // Books laid flat.
        for (const [i, ramp] of (['lagoon', 'gold', 'violet'] as const).entries()) b.rect(x + 1, y + 1 + i * 2, 5, 2, S(ramp, 3)).hline(x + 1, y + 1 + i * 2, 5, S(ramp, 5));
        continue;
      }
      if (what > 0.74) {
        // Slim scrolls stood on end, each tied with a ribbon.
        for (const [i, h] of [[0, 5], [2, 4], [4, 5]] as const) b.vline(x + 1 + i, y + 7 - h, h, S('plaster', 5)).set(x + 1 + i, y + 5, S((['lagoon', 'gold', 'violet'] as const)[(row + i) % 3]!, 4));
        continue;
      }
      // One thick scroll, seen from its end: a spiral of paper.
      b.ellipse(x + 1, y + 1, 6, 6, S('plaster', 4)).rect(x + 2, y + 1, 3, 1, S('plaster', 5)).ellipse(x + 2, y + 2, 4, 4, S('sand', 2)).rect(x + 3, y + 3, 2, 2, S('plaster', 5));
      if ((col + row) % 3 === 0) b.vline(x + 5, y + 4, 3, S(row % 2 ? 'lagoon' : 'gold', 4));
    }
  b.rect(0, 34, 56, 2, S('wood', 4)).hline(0, 34, 56, S('wood', 5)).hline(0, 35, 56, S('wood', 0));
};

export const PIGEON_FRAMES = 6;
/** The Courier's Window: an arched hatch on the street, lattice shutters folded back, letters on the sill and a pigeon waiting. */
const courier = (k: number): Paint => (b) => {
  // The shutters.
  for (const x0 of [0, 42]) {
    b.rect(x0, 5, 10, 24, S('wood', 3)).hline(x0, 5, 10, S('wood', 6)).vline(x0, 5, 24, S('wood', x0 ? 1 : 4)).vline(x0 + 9, 5, 24, S('wood', x0 ? 5 : 1));
    for (let y = 7; y < 27; y++) for (let x = x0 + 2; x < x0 + 8; x++) b.set(x, y, (x + y) % 4 === 0 || (x - y + 40) % 4 === 0 ? S('wood', 5) : S('ink', 1));
  }
  // The frame and the street: sunset over a stair of roofs.
  for (let y = 0; y < 30; y++) {
    const [o, i] = [span(y, 17, 0, 14), span(y, 14, 3, 14)];
    for (let x = 0; x < 52; x++) {
      const at = Math.abs(x + 0.5 - 26);
      if (at <= i) b.set(x, y, y < 9 ? S('molten', 5) : y < 13 + bayer(x, y) * 4 ? S('gold', 4) : S('gold', 5));
      else if (at <= o) b.set(x, y, at > o - 1 ? S('wood', x > 26 ? 6 : 1) : S('wood', 4));
    }
  }
  for (const [x, w, top, tone] of [[13, 7, 18, 4], [20, 5, 14, 5], [31, 9, 17, 4], [26, 5, 20, 5]] as const) for (let xx = x; xx < x + w; xx++) for (let y = top; y < 28; y++) if (Math.abs(xx + 0.5 - 26) < 13.5) b.set(xx, y, S('brick', tone + (xx > x + w * 0.6 ? 1 : 0)));
  b.ellipse(19, 9, 7, 9, S('lagoon', 4)).rect(20, 14, 5, 4, S('brick', 5)).vline(22, 7, 3, S('gold', 3)).set(24, 11, S('lagoon', 6)).set(33, 20, S('gold', 6)).set(36, 22, S('gold', 6)).set(22, 21, S('gold', 6));
  // The counter.
  b.rect(1, 28, 50, 4, S('wood', 5)).hline(1, 28, 50, S('wood', 6)).hline(1, 31, 50, S('wood', 2));
  b.rect(3, 32, 46, 6, S('wood', 3)).hline(3, 32, 46, S('wood', 1)).hline(3, 37, 46, S('wood', 0));
  for (let x = 6; x < 48; x += 8) b.rect(x, 33, 5, 3, S('lagoon', 3)).hline(x, 33, 5, S('lagoon', 5)).set(x + 2, 34, S('gold', 5));
  // Letters with their seals, a brass bell, and the pigeon.
  b.rect(12, 25, 10, 4, S('plaster', 5)).hline(12, 28, 10, S('plaster', 2)).rect(14, 23, 9, 3, S('plaster', 4)).hline(14, 23, 9, S('plaster', 5)).rect(16, 26, 2, 2, S('crimson', 4)).set(19, 24, S('crimson', 4));
  b.rect(41, 25, 5, 3, S('gold', 4)).hline(42, 24, 3, S('gold', 5)).set(43, 23, S('gold', 6)).hline(40, 28, 7, S('gold', 2)).vline(45, 25, 3, S('gold', 6));
  const nod = [0, 0, 1, 0, 0, 0][k % PIGEON_FRAMES]!;
  const turn = k % PIGEON_FRAMES === 4;
  blob(b, 28, 21, 9, 7, 'smoke', 4);
  b.rect(26, 23, 3, 2, S('smoke', 2)).hline(30, 24, 5, S('smoke', 3)).hline(31, 26, 4, S('smoke', 2));
  b.rect(34, 18 + nod, 4, 4, S('smoke', 3)).rect(34, 21 + nod, 4, 2, S('lagoon', 4)).set(turn ? 35 : 36, 19 + nod, S('ink', 0)).set(turn ? 33 : 38, 20 + nod, S('gold', 5));
  b.set(31, 28, S('roofR', 4)).set(34, 28, S('roofR', 4)).set(33, 27, S('plaster', 5)).set(34, 27, S('plaster', 5));
};

/** The Lectern: a carved stand with a book open on it and a blue cloth, its candle lit. */
const lectern: Paint = (b) => {
  b.ellipse(3, 32, 22, 6, S('wood', 1)).rect(4, 32, 20, 3, S('wood', 4)).hline(4, 32, 20, S('wood', 6));
  b.rect(11, 15, 6, 18, S('wood', 3)).vline(16, 15, 18, S('wood', 5)).vline(11, 15, 18, S('wood', 1));
  for (const y of [24, 28]) b.rect(10, y, 8, 2, S('gold', 3)).hline(10, y, 8, S('gold', 5));
  // The desk, tilted to the reader.
  for (let y = 8; y < 18; y++) b.hline(1, y, 26, S('wood', y === 8 ? 6 : y > 15 ? 1 : 4));
  for (let y = 12; y < 24; y++) for (let x = 7; x < 21; x++) if (y < 21 + (Math.abs(x - 13.5) < 4 ? 2 : 0)) b.set(x, y, x === 7 || x === 20 || y > 19 + (Math.abs(x - 13.5) < 4 ? 2 : 0) ? S('gold', 4) : star(x, y - 12, 7) === 'star' ? S('lagoon', 5) : S('lagoon', 3));
  // The book.
  for (let x = 2; x < 26; x++) {
    const lift = Math.round(2 * Math.sin((Math.abs(x - 13.5) / 12) * Math.PI));
    b.vline(x, 4 - lift + 2, 8, S('plaster', x < 14 ? 5 : 4)).set(x, 14 - lift, S('plaster', 2));
    if (x > 3 && x < 24 && Math.abs(x - 13.5) > 2) for (const y of [7, 9, 11]) if (hash2(x, y, 70) > 0.2) b.set(x, y - lift + 1, S('stone', 2));
  }
  b.vline(13, 5, 9, S('plaster', 2)).vline(14, 5, 9, S('plaster', 3)).rect(4, 4, 3, 3, S('lagoon', 4)).set(5, 5, S('gold', 5));
};

/** The Great Ledger: an enormous book on a tiled plinth, its corners of brass. */
const ledger: Paint = (b) => {
  // The plinth.
  b.rect(2, 24, 32, 16, S('sand', 3)).vline(33, 24, 16, S('sand', 5)).vline(2, 24, 16, S('sand', 1)).hline(0, 37, 36, S('sand', 4)).rect(0, 38, 36, 2, S('sand', 2)).hline(0, 39, 36, S('sand', 0));
  for (let y = 26; y < 36; y++) for (let x = 5; x < 31; x++) {
    const t = star(x - 1, y - 26, 10);
    b.set(x, y, t === 'star' ? S('lagoon', 5) : t === 'heart' ? S('gold', 5) : t === 'seam' ? S('plaster', 4) : S('lagoon', 2));
  }
  b.rect(0, 21, 36, 4, S('sand', 5)).hline(0, 24, 36, S('sand', 1));
  // The book: cover, page block, and pages that curl to the middle.
  b.rect(0, 5, 36, 17, S('lagoon', 2)).rect(0, 20, 36, 2, S('lagoon', 1));
  for (let x = 1; x < 35; x++) {
    const lift = Math.round(3 * Math.sin((Math.abs(x - 17.5) / 17) * Math.PI));
    b.vline(x, 5 - lift, 14, S('plaster', x < 18 ? 5 : 4)).set(x, 19 - lift, S('plaster', 3)).set(x, 20 - lift, S('plaster', 2));
    if (x > 3 && x < 33 && Math.abs(x - 17.5) > 2) for (const y of [7, 9, 11, 13, 15]) if (hash2(x, y, 71) > 0.18 && !(x < 11 && y < 12)) b.set(x, y - lift + 1, S('stone', 2));
  }
  b.vline(17, 4, 16, S('plaster', 2)).vline(18, 4, 16, S('plaster', 3));
  b.rect(4, 4, 6, 7, S('lagoon', 3)).rect(5, 5, 4, 5, S('gold', 5)).rect(6, 6, 2, 3, S('lagoon', 5));
  b.vline(19, 18, 9, S('violet', 4)).vline(20, 18, 8, S('violet', 5));
  for (const [x, y] of [[0, 4], [33, 4], [0, 19], [33, 19]] as const) b.rect(x, y, 3, 3, S('gold', 4)).set(x + 1, y, S('gold', 6));
};

/** The Ink Cabinet: bottles, pigments and quills over six small drawers. */
const cabinet: Paint = (b) => {
  b.rect(1, 13, 32, 21, S('wood', 3)).vline(1, 13, 21, S('wood', 1)).vline(32, 13, 21, S('wood', 5));
  b.rect(0, 11, 34, 3, S('wood', 5)).hline(0, 11, 34, S('wood', 6)).hline(0, 13, 34, S('wood', 1));
  for (const [i, y] of [15, 21, 27].entries())
    for (const x of [3, 18]) {
      b.rect(x, y, 13, 5, S('wood', 4)).hline(x, y, 13, S('wood', 6)).hline(x, y + 4, 13, S('wood', 1)).vline(x + 12, y, 5, S('wood', 2));
      b.rect(x + 2, y + 1, 4, 2, S('plaster', 5)).set(x + 3, y + 2, S(['lagoon', 'gold', 'violet'][i]!, 3)).rect(x + 8, y + 2, 2, 1, S('gold', 5));
    }
  b.rect(1, 33, 32, 2, S('wood', 1)).rect(1, 34, 3, 1, S('wood', 0)).rect(30, 34, 3, 1, S('wood', 0));
  // Bottles with light in them.
  for (const [x, w, h, ramp] of [[1, 6, 7, 'lagoon'], [8, 5, 6, 'ink'], [14, 6, 8, 'violet'], [27, 6, 6, 'gold']] as const) {
    const y = 11 - h;
    b.rect(x, y + 1, w, h - 1, S(ramp, ramp === 'ink' ? 0 : 3)).vline(x + w - 1, y + 2, h - 3, S(ramp, ramp === 'ink' ? 1 : 5)).set(x + 1, y + 2, S('plaster', 5)).set(x + 1, y + 3, S(ramp, ramp === 'ink' ? 2 : 6));
    b.rect(x + Math.floor(w / 2) - 1, y - 2, 2, 3, S('wood', 5)).hline(x + Math.floor(w / 2) - 1, y, 3, S('gold', 4));
  }
  // The quill pot.
  b.rect(21, 6, 5, 5, S('sand', 3)).vline(25, 6, 5, S('sand', 5)).hline(21, 6, 5, S('lagoon', 4));
  for (const [x, dx] of [[22, -2], [23, 1], [24, 3]] as const) for (let i = 0; i < 6; i++) b.set(Math.round(x + (dx * i) / 6), 5 - i, S('plaster', i > 1 ? 5 : 3));
};

/** The Speaking Niche: a tiled alcove that gathers the voice, a cushion and a lamp in it. */
const niche: Paint = (b) => {
  for (let y = 0; y < 40; y++)
    for (let x = 0; x < 38; x++) {
      const [o, m, i] = [span(y, 19, 0, 17), span(y, 15.5, 3, 18), span(y, 12.5, 6, 19)];
      const at = Math.abs(x + 0.5 - 19);
      if (at > o || y > 38) continue;
      if (at > m) {
        const k = y >= 17 ? Math.floor((y - 17) / 5) + 1 : Math.floor((Math.atan2(at, 20 - y) / (Math.PI / 2)) * 7) + 1;
        b.set(x, y, at > o - 1 ? S('sand', x > 19 ? 5 : 1) : k % 2 ? S('plaster', x > 19 ? 5 : 4) : S('brick', x > 19 ? 5 : 4));
      } else if (at > i || y > 34) b.set(x, y, y > 34 ? S('sand', y === 35 ? 5 : y > 37 ? 1 : 3) : S('gold', at > m - 1 ? 3 : 5));
      else {
        const t = star(x, y - 2, 10);
        const deep = at > i - 3 || y < 12 ? -1 : x > 19 ? 1 : 0;
        b.set(x, y, t === 'star' ? S('lagoon', 4 + deep) : t === 'heart' ? S('gold', 4 + deep) : t === 'seam' ? S('lagoon', 1) : S('lagoon', 2 + deep));
      }
    }
  b.vline(18, 6, 5, S('gold', 3)).rect(17, 11, 4, 5, S('molten', 7)).hline(16, 11, 6, S('gold', 4)).hline(17, 16, 4, S('gold', 3)).set(18, 13, S('gold', 6));
  blob(b, 9, 27, 20, 9, 'violet', 4);
  for (let x = 11; x < 27; x += 3) b.set(x, 31, S('gold', 5));
  for (const x of [9, 28]) b.set(x, 31, S('gold', 5)).set(x, 32, S('gold', 3));
};

/** A long low desk: a top with a carved edge, and turned legs. */
function desk(b: PixelBuffer, w: number, h: number, y: number, deep: number): void {
  b.rect(0, y, w, deep, S('wood', 4)).hline(0, y, w, S('wood', 6)).vline(w - 1, y, deep, S('wood', 5));
  for (let x = 0; x < w; x++) for (let i = 1; i < deep; i++) if (fbm(x, (y + i) * 5, 13, 80) > 0.56) b.set(x, y + i, S('wood', 5));
  b.rect(0, y + deep, w, 4, S('wood', 3)).hline(0, y + deep, w, S('wood', 1)).hline(0, y + deep + 3, w, S('wood', 1));
  for (let x = 3; x < w - 2; x += 4) b.set(x, y + deep + 1, S('gold', 4)).set(x + 1, y + deep + 2, S('gold', 2));
  for (const x of [2, w - 6]) b.rect(x, y + deep + 4, 4, h - y - deep - 4, S('wood', 3)).vline(x + 3, y + deep + 4, h - y - deep - 4, S('wood', 5)).vline(x, y + deep + 4, h - y - deep - 4, S('wood', 1)).rect(x - 1, h - 3, 6, 2, S('wood', 4)).hline(x - 1, h - 1, 6, S('wood', 1));
}
const page = (b: PixelBuffer, x: number, y: number, w: number, h: number, seed: number, marks: readonly number[] = []) => {
  b.rect(x, y, w, h, S('plaster', 5)).hline(x, y + h - 1, w, S('plaster', 2)).vline(x, y, h, S('plaster', 3)).hline(x, y, w, S('plaster', 5));
  for (let yy = y + 2, i = 0; yy < y + h - 1; yy += 2, i++) for (let xx = x + 2; xx < x + w - 1; xx++) if (hash2(xx, yy, seed) > 0.2) b.set(xx, yy, marks.includes(i) ? S('lagoon', 4) : S('stone', 2));
};

/** The Proof Desk: two versions side by side under a lens, and beside them the half that stays sealed. */
const proofDesk: Paint = (b) => {
  desk(b, 58, 36, 9, 13);
  page(b, 3, 5, 13, 15, 81, [1, 4]);
  page(b, 18, 5, 13, 15, 82, [2, 3, 5]);
  // The lens, on the second.
  b.ellipse(23, 8, 9, 9, S('gold', 3)).ellipse(24, 9, 7, 7, S('water', 8)).set(25, 10, S('plaster', 5)).set(26, 10, S('plaster', 5)).hline(25, 12, 5, S('stone', 2)).hline(26, 14, 3, S('lagoon', 4));
  line(b, 31, 16, 34, 19, S('wood', 2));
  line(b, 31, 15, 35, 19, S('gold', 4));
  // The sealed box: brass bands, a ribbon, one crimson seal.
  b.rect(38, 5, 17, 14, S('lagoon', 2)).rect(38, 3, 17, 5, S('lagoon', 4)).hline(38, 3, 17, S('lagoon', 6)).hline(38, 8, 17, S('lagoon', 0)).hline(38, 18, 17, S('lagoon', 0));
  for (const x of [40, 51]) b.rect(x, 3, 2, 16, S('gold', 3)).vline(x + 1, 3, 16, S('gold', 5));
  b.rect(44, 7, 6, 6, S('crimson', 3)).rect(45, 6, 4, 8, S('crimson', 3)).rect(45, 8, 3, 3, S('crimson', 5)).set(47, 11, S('crimson', 1)).vline(45, 14, 3, S('crimson', 2)).vline(48, 14, 4, S('crimson', 3));
};

export const PRESS_FRAMES = 12;
/** The Stencil Press: a screw between two posts. The plate comes down on the sheet and leaves four boxes on it. */
const press = (k: number): Paint => (b) => {
  const drop = [0, 0, 1, 3, 5, 6, 6, 5, 3, 1, 0, 0][k % PRESS_FRAMES]!;
  // The bed, and the sheet with its four boxes, inked once the plate has lifted.
  b.rect(0, 31, 44, 11, S('wood', 3)).rect(0, 29, 44, 3, S('wood', 5)).hline(0, 29, 44, S('wood', 6)).hline(0, 32, 44, S('wood', 1)).hline(0, 41, 44, S('wood', 0));
  for (let x = 5; x < 40; x += 9) b.rect(x, 34, 7, 5, S('wood', 4)).hline(x, 34, 7, S('wood', 2)).set(x + 3, 36, S('gold', 5));
  b.rect(9, 25, 26, 6, S('plaster', 5)).hline(9, 30, 26, S('plaster', 2));
  const inked = k % PRESS_FRAMES > 5 || k % PRESS_FRAMES < 2;
  for (let i = 0; i < 4; i++) b.rect(11 + i * 6, 26, 4, 3, S(inked ? 'lagoon' : 'plaster', 3)).rect(12 + i * 6, 27, 2, 1, S('plaster', 5));
  // The plate, its brass stencil and the screw.
  const y = 13 + drop;
  for (let yy = 4; yy < y + 1; yy++) b.hline(20, yy, 4, S('metal', yy % 2 ? 6 : 4)).set(23, yy, S('metal', yy % 2 ? 7 : 5)).set(20, yy, S('metal', 2));
  b.rect(16, y, 12, 3, S('metal', 4)).hline(16, y, 12, S('metal', 7)).rect(8, y + 3, 28, 3, S('metal', 3)).hline(8, y + 3, 28, S('metal', 6)).hline(8, y + 5, 28, S('metal', 1));
  b.rect(9, y + 6, 26, 2, S('gold', 4)).hline(9, y + 7, 26, S('gold', 2));
  for (let i = 0; i < 4; i++) b.rect(11 + i * 6, y + 6, 4, 2, S('ink', 1));
  // The posts and the beam, and the bar that turns the screw.
  for (const x of [1, 37]) b.rect(x, 6, 6, 24, S('wood', 4)).vline(x, 6, 24, S('wood', 1)).vline(x + 5, 6, 24, S('wood', 6)).rect(x, 26, 6, 2, S('gold', 3)).hline(x, 26, 6, S('gold', 5));
  b.rect(0, 5, 44, 6, S('wood', 4)).hline(0, 5, 44, S('wood', 6)).hline(0, 10, 44, S('wood', 1)).rect(18, 4, 8, 8, S('gold', 3)).hline(18, 4, 8, S('gold', 5)).rect(20, 6, 4, 4, S('metal', 5));
  const swing = Math.round(Math.cos((k / PRESS_FRAMES) * Math.PI * 2) * 10);
  line(b, 22 - swing, 2, 22 + swing, 1, S('metal', 6));
  b.rect(20, 0, 4, 4, S('metal', 5)).set(22, 0, S('metal', 7));
  for (const e of [-swing, swing]) b.rect(21 + e, 0, 3, 3, S('gold', 5));
};

/** The Copying Bench: three places, three half-written sheets, ink and quills between them. */
const copyingBench: Paint = (b) => {
  desk(b, 60, 36, 10, 12);
  for (const [i, x] of [3, 23, 43].entries()) {
    // A sloped board under each sheet.
    b.rect(x - 1, 6, 16, 14, S('wood', 2)).hline(x - 1, 6, 16, S('wood', 6));
    page(b, x, 7, 14, 12, 90 + i);
    b.rect(x + 2, 13 + (i % 2) * 2, 11, 5 - (i % 2) * 2, S('plaster', 5)).rect(x + 1, 8, 3, 3, S(['lagoon', 'gold', 'violet'][i]!, 4));
  }
  for (const x of [18, 38]) b.rect(x, 15, 4, 4, S('ink', 1)).hline(x, 15, 4, S('lagoon', 5)).vline(x + 3, 16, 3, S('lagoon', 3));
  for (const [x, dx] of [[20, 4], [40, 3]] as const) for (let i = 0; i < 12; i++) b.set(Math.round(x + (dx * i) / 11), 14 - i, S('gold', i > 4 ? 5 : 2)).set(Math.round(x + (dx * i) / 11) + (i > 5 && i < 11 ? 1 : 0), 14 - i, S('gold', i > 5 ? 3 : i > 4 ? 5 : 2));
};

export const SCRIBE_FRAMES = 8;
/** A scribe at a low desk, writing line after line. */
const scribe = (k: number, robe: string, cap: string, beard: boolean): Paint => (b) => {
  const stroke = k % SCRIBE_FRAMES;
  const nod = stroke > 5 ? 1 : 0;
  // The shoulders and the robe.
  blob(b, 5, 11, 19, 15, robe, 3);
  b.rect(13, 12, 4, 6, S('plaster', 4));
  // The head, bent over the page.
  b.ellipse(10, 2 + nod, 10, 11, S('skin', 2)).ellipse(12, 3 + nod, 8, 9, S('skin', 3));
  b.rect(12, 7 + nod, 2, 1, S('ink', 1)).rect(16, 7 + nod, 2, 1, S('ink', 1)).set(15, 9 + nod, S('skin', 1));
  if (beard) b.rect(11, 10 + nod, 8, 4, S('stone', 5)).rect(12, 14 + nod, 6, 1, S('stone', 4)).hline(13, 10 + nod, 4, S('skin', 1));
  b.ellipse(9, nod, 12, 7, S(cap, 3)).ellipse(12, nod, 8, 4, S(cap, 5)).hline(9, 5 + nod, 12, S('gold', 4));
  // The desk, the sheet and the lines already written.
  b.rect(0, 18, 32, 5, S('wood', 4)).hline(0, 18, 32, S('wood', 6)).rect(0, 23, 32, 3, S('wood', 3)).hline(0, 23, 32, S('wood', 1));
  for (let x = 2; x < 31; x += 4) b.set(x, 24, S('gold', 4));
  for (const x of [1, 27]) b.rect(x, 26, 4, 5, S('wood', 3)).vline(x + 3, 26, 5, S('wood', 5)).hline(x, 31, 4, S('wood', 1));
  b.rect(7, 15, 15, 7, S('plaster', 5)).hline(7, 21, 15, S('plaster', 2));
  b.hline(9, 16, 11, S('stone', 3));
  const at = 9 + Math.min(stroke, 5) * 2;
  if (stroke < 6) b.hline(9, 18, at - 8, S('stone', 2));
  else b.hline(9, 18, 11, S('stone', 2));
  // The hand and the quill, moving along the line, then back.
  const hand = stroke < 6 ? at : 9 + (7 - stroke) * 6;
  const up = stroke < 6 ? stroke % 2 : 2;
  b.rect(hand + 1, 18 - up, 4, 3, S('skin', 3)).set(hand + 1, 20 - up, S('skin', 1));
  tube(b, [{ x: hand + 5, y: 19 - up }, { x: 23, y: 15 }], 1.8, robe, 3);
  for (let i = 0; i < 9; i++) b.set(hand + 2 + Math.round(i * 0.45), 17 - up - i, S('plaster', i > 3 ? 5 : 3));
  // The ink.
  b.rect(26, 15, 4, 4, S('ink', 1)).hline(26, 15, 4, S('lagoon', 5));
};
const SCRIBES: readonly { readonly box: Rect; readonly robe: string; readonly cap: string; readonly beard: boolean }[] = [
  { box: { x: 284, y: 84, w: 32, h: 32 }, robe: 'roofB', cap: 'plaster', beard: true },
  { box: { x: 246, y: 146, w: 32, h: 32 }, robe: 'leaf', cap: 'gold', beard: false },
];

export function buildScriptorium(d: Interior): InteriorArt {
  const b = new PixelBuffer(d.width, d.height);
  const box = (id: string): Rect => d.points.find((q) => q.id === id)!.box;
  wall(b, d);
  view(b);
  floor(b, d);
  medallion(b);
  runner(b);
  sides(b, d);

  const props: InteriorProp[] = [];
  const place = (r: Rect, baseY: number, paint: (k: number) => Paint, n = 1, frameMs = 0, reach = 0, solid = true) => {
    const frames = Array.from({ length: n }, (_, k) => {
      const f = new PixelBuffer(r.w, r.h);
      paint(k)(f);
      // Dust has no outline.
      return solid ? finish(f) : f;
    });
    if (reach) cast(b, frames[0]!, r.x, r.y, baseY, reach);
    props.push(n > 1 ? { buf: frames[0]!, frames, frameMs, x: r.x, y: r.y, baseY } : { buf: frames[0]!, x: r.x, y: r.y, baseY });
  };
  const at = (id: string, paint: (k: number) => Paint, n = 1, frameMs = 0, reach = 0) => {
    const r = box(id);
    place(r, r.y + r.h, paint, n, frameMs, reach);
  };
  // On the wall: the case, the window, the lamps, the trees and the scrolls, one of which sways.
  at('scroll-wall', () => scrollWall);
  at('courier-window', courier, PIGEON_FRAMES, 420);
  for (const x of [94, 278]) place({ x, y: 10, w: 13, h: 20 }, 40, () => lamp);
  for (const [i, x] of [13, 351].entries()) place({ x: i ? 352 : x, y: 20, w: 20, h: 38 }, EDGE, () => tree(i * 7 + 3));
  place({ x: 154, y: 12, w: 15, h: 34 }, 46, (k) => hanging(k, 3, true), SCROLL_FRAMES, 260);
  place({ x: 215, y: 12, w: 15, h: 34 }, 46, () => hanging(0, 4, false));
  // The water lies in the floor.
  for (const [i, x] of RILL.entries()) place({ x, y: 124, w: RILL_W, h: 9 }, 132, (k) => rill(k, i as 0 | 1), WATER_FRAMES, 150);

  at('lectern', () => lectern, 1, 0, 0.8);
  at('great-ledger', () => ledger, 1, 0, 0.8);
  at('ink-cabinet', () => cabinet, 1, 0, 0.8);
  at('speaking-niche', () => niche, 1, 0, 0.6);
  at('proof-desk', () => proofDesk, 1, 0, 0.8);
  at('stencil-press', press, PRESS_FRAMES, 190, 0.8);
  at('copying-bench', () => copyingBench, 1, 0, 0.8);
  for (const [i, s] of SCRIBES.entries()) place(s.box, s.box.y + s.box.h, (k) => scribe(k + i * 3, s.robe, s.cap, s.beard), SCRIBE_FRAMES, 240 + i * 50, 0.8);
  // The dust turns over the star, behind whoever walks through it.
  place({ x: LIGHT.x - 36, y: LIGHT.y - 66, w: 72, h: 84 }, EDGE, dust, DUST_FRAMES, 260, 0, false);
  // The Master Scribe's own shade.
  const who = new PixelBuffer(14, 26);
  who.rect(1, 0, 12, 26, 'k');
  cast(b, who, 185, 57, 83, 0.8);

  const lights: Light[] = [
    { x: LIGHT.x, y: LIGHT.y, radius: 66, intensity: 0.6, color: DAY },
    ...ARCHES.map((x) => ({ x, y: 40, radius: 62, intensity: 0.35, color: SUN })),
    { x: 326, y: 34, radius: 34, intensity: 0.4, color: SUN },
    { x: 100, y: 24, radius: 26, intensity: 0.5, color: LAMP },
    { x: 284, y: 24, radius: 26, intensity: 0.5, color: LAMP },
    { x: 353, y: 96, radius: 22, intensity: 0.5, color: LAMP },
  ];
  return { base: b, props, lights, grade: { ambient: 0, tint: [1.02, 0.98, 0.95], lightSteps: 1, glow: 0.12 } };
}

// ── The Master Scribe (18×28) ─────────────────────────────────────────────

/** A blue cap with a gold band, white brows and a long white beard, a violet robe with gold down its front, and the seal. */
const LEGEND: Readonly<Record<string, readonly [string, number]>> = {
  k: ['ink', 1], E: ['ink', 0],
  L: ['lagoon', 5], c: ['lagoon', 4], d: ['lagoon', 2],
  W: ['plaster', 5], w: ['plaster', 4], x: ['plaster', 2], P: ['plaster', 5], p: ['plaster', 3],
  H: ['skin', 3], h: ['skin', 2], s: ['skin', 1],
  V: ['violet', 6], v: ['violet', 5], u: ['violet', 4], U: ['violet', 2],
  G: ['gold', 5], g: ['gold', 3], R: ['crimson', 4], r: ['crimson', 2], b: ['wood', 4],
};
const STAND = [
  '......kkkkkk......',
  '....kkdcccLLkk....',
  '...kddcccLLLLck...',
  '...kdcccccLLLck...',
  '...kgGgGGgGGgGk...',
  '...kshhhHHHHHhk...',
  '...kswwhHHwwHhk...',
  '...kshEhHHEhHhk...',
  '...kshhhsHHHHhk...',
  '...kxwhssHhhWWk...',
  '...kxwwwWWWWWWk...',
  '...kkxwwWWWWWkk...',
  '..kukxwwWWWWWkvk..',
  '.kuvvkxwWWWWkvvVk.',
  '.kuvvukxwWWkvvVVk.',
  '.kUvuvgkxwkgvvVVk.',
  '.kUvuvvgkkgvvkvVk.',
  '.kUvkuvvGgvvvkvVk.',
  '.kUukuvvGgvvvkvVk.',
  '.kGgkgGGGGGGGkGGk.',
  '.khhkuvvGgvvvkHHk.',
  '.kshkuvvGgvvvkhHk.',
  '..kkUuvvGgvvVvkk..',
  '...kUuvvGgvvVvk...',
  '...kUuvvGgvvVvk...',
  '...kUUuvGgvvvvk...',
  '...kgGgGGGGGGGk...',
  '....kkkkkkkkkk....',
];
const withRows = (rows: Readonly<Record<number, string>>) => STAND.map((row, y) => rows[y] ?? row);
/** The seal goes up beside the sheet, comes down on it, and leaves its mark. */
const SHEET = {
  17: '.kUvkPPPPPPvvkvVk.',
  18: '.kUukPxxxxPvvkvVk.',
  19: '.kGgkPPPPPPGGkGGk.',
  20: '.khhhPxxPPPvvkHHk.',
  21: '.kshkPPPPPPvvkhHk.',
} as const;
const LIFT = withRows({
  ...SHEET,
  9: '...kxwhssHhhWWkkk.',
  10: '...kxwwwWWWWWWkbk.',
  11: '...kkxwwWWWWWkkbk.',
  12: '..kukxwwWWWWWkRRRk',
  13: '.kuvvkxwWWWWkkHHHk',
  14: '.kuvvukxwWWkvkHHhk',
  15: '.kUvuvgkxwkgvvGGk.',
  16: '.kUvuvvgkkgvvvVVk.',
  17: '.kUvkPPPPPPvvvVk..',
  18: '.kUukPxxxxPvvvk...',
  19: '.kGgkPPPPPPGGGk...',
  20: '.khhhPxxPPPvvvk...',
  21: '.kshkPPPPPPvvvk...',
  22: '..kkUuvvGgvvVvk...',
});
const PRESS = withRows({
  ...SHEET,
  15: '.kUvuvgkxwkgvvVVk.',
  16: '.kUvuvvgkkgkbkvVk.',
  17: '.kUvkPPPPPkkbkvVk.',
  18: '.kUukPxxxkHHHGGk..',
  19: '.kGgkPPPPkHHhkk...',
  20: '.khhhPxxPRRRvvk...',
  21: '.kshkPPPPPPPvvk...',
  22: '..kkUuvvGgvvVvk...',
});
const SEALED = withRows({ ...SHEET, 19: '.kGgkPPPPRRGGkGGk.', 20: '.khhhPxxPRrvvkHHk.' });

function grid(rows: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(18, 28);
  if (rows.length !== 28) throw new Error(`master-scribe has ${rows.length} rows`);
  rows.forEach((row, y) => {
    if (row.length !== 18) throw new Error(`master-scribe row ${y} is ${row.length} wide`);
    [...row].forEach((c, x) => {
      const ink = LEGEND[c];
      if (ink) b.set(x, y, R(ink[0], ink[1]));
      else if (c !== '.') throw new Error(`master-scribe row ${y} uses "${c}"`);
    });
  });
  return b;
}

/** Idle: standing, breathing, blinking, and sealing a sheet. */
export function masterScribeFrames(): PixelBuffer[] {
  const breathe = ['..................', ...STAND.slice(0, 23), ...STAND.slice(24)];
  const blink = STAND.map((r, i) => (i === 7 ? '...kshsshHssHhk...' : r));
  return [STAND, breathe, STAND, blink, STAND, breathe, LIFT, LIFT, PRESS, SEALED, SEALED, STAND].map(grid);
}
