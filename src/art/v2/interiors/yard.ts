import type { Interior, Rect } from '../../../content/interiors';
import { PixelBuffer } from '../../pixel';
import type { Light } from '../compose';
import { line, R } from '../kit';
import type { InteriorArt, InteriorProp } from './library';

/**
 * The Practice Pavilion (docs/proposals/w1-yard-adaptive.md, §5 and §6).
 *
 * The training yard of the World 01 map, in daylight: an open timber
 * pavilion whose back is a low board wall under the eave, with the sky, the
 * hills and the clouds between the posts. The floor is packed earth; rail
 * fences close the sides and a picket fence the front, with the gate open at
 * the bottom. The metaphor is the split: chalk lines mark the Training Ground
 * on the left (fit), a hemp rope on posts the Sparring Ring on the right
 * (choose), and the Sealed Chest, bound in red ribbon and wax, sits beside
 * the Yard Master in the middle (the test, opened once). Key colours: sun
 * on earth, weathered timber, chalk white, hemp, and the seal's red.
 *
 * Every piece of furniture is drawn at its point's box (interiors.ts), so the
 * art and the stage line up; the stage itself does not change.
 */
const SUN = [255, 236, 190] as const;
const SKY = [205, 225, 255] as const;

/** A deterministic 0..1 value per pixel, for texture. */
const hash = (x: number, y: number, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Darken softly under a piece of furniture: one step at the rim, two in the core. */
function shadow(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  const inside = (cx: number, cy: number, rx: number, ry: number) => (xx: number, yy: number) => ((xx + 0.5 - cx) / rx) ** 2 + ((yy + 0.5 - cy) / ry) ** 2 <= 1;
  for (const [rx, ry] of [
    [w / 2, h / 2],
    [w * 0.32, h * 0.28],
  ] as const) {
    const keep = inside(x + w / 2, y + h / 2, rx, ry);
    for (let yy = Math.floor(y); yy < y + h; yy++) for (let xx = Math.floor(x); xx < x + w; xx++) if (keep(xx, yy)) b.shift(xx, yy, -1);
  }
}

/** A weathered board: lit top edge, dark bottom edge, grain and the odd knot. */
function board(b: PixelBuffer, x: number, y: number, w: number, h: number, step: number, seed: number): void {
  b.rect(x, y, w, h, R('wood', step));
  b.hline(x, y, w, R('wood', step + 1));
  b.hline(x, y + h - 1, w, R('wood', step - 1));
  for (let xx = x + 2; xx < x + w - 2; xx++) if (hash(xx >> 2, y, seed) < 0.14) b.set(xx, y + 1 + Math.floor(hash(xx, y, seed + 1) * Math.max(1, h - 2)), R('wood', step - 1));
  if (w > 12 && hash(x, y, seed + 2) < 0.5) b.set(x + 4 + Math.floor(hash(y, x, seed) * (w - 8)), y + (h >> 1), R('wood', step - 2));
}

/** A square post, lit on the left. */
function post(b: PixelBuffer, x: number, y: number, w: number, h: number, step = 2): void {
  b.rect(x, y, w, h, R('wood', step));
  b.vline(x, y, h, R('wood', step + 2));
  b.vline(x + 1, y, h, R('wood', step + 1));
  b.vline(x + w - 1, y, h, R('wood', step - 1));
  for (let yy = y + 3; yy < y + h; yy += 9) b.set(x + 2 + (yy % 3), yy, R('wood', step - 1));
}

// ── Ground ─────────────────────────────────────────────────────────────────

function ground(b: PixelBuffer, d: Interior): void {
  const top = 54;
  // Packed earth, sun-baked: soft patches, grit and the odd pebble.
  for (let y = top; y < d.height; y++)
    for (let x = 0; x < d.width; x++) {
      const patch = hash(x >> 4, y >> 3, 1) * 0.6 + hash(x >> 2, y >> 2, 2) * 0.4;
      let step = patch < 0.3 ? 3 : patch > 0.8 ? 5 : 4;
      const n = hash(x, y, 3);
      if (n < 0.05) step -= 1;
      else if (n > 0.97) step += 1;
      b.set(x, y, R('dirt', step));
    }
  for (let i = 0; i < 70; i++) {
    const x = 12 + Math.floor(hash(i, 1, 4) * (d.width - 24));
    const y = top + 8 + Math.floor(hash(i, 2, 4) * (d.height - top - 20));
    b.set(x, y, R('stone', 5));
    b.set(x + 1, y, R('stone', 4));
    b.set(x, y + 1, R('dirt', 3));
  }
  // The eave's shade along the back wall.
  for (let y = top; y < top + 8; y++) for (let x = 0; x < d.width; x++) if (y < top + 5 || hash(x, y, 5) < 0.5) b.shift(x, y, -1);

  // A worn path from the gate up to the Yard Master: paler, and dusty at the edges.
  for (let y = 92; y < 197; y++) {
    const half = 10 + Math.round((y - 92) / 14);
    for (let x = 176 - half; x <= 176 + half; x++) {
      const edge = Math.abs(x - 176) > half - 3;
      if (edge && hash(x, y, 6) < 0.5) continue;
      b.set(x, y, R('dirt', hash(x, y, 7) < 0.15 ? 4 : 5));
    }
  }
  // Footprints along the path.
  for (let y = 120; y < 190; y += 9) {
    const x = 172 + ((y / 9) % 2 ? 6 : 0);
    b.rect(x, y, 2, 3, R('dirt', 3));
  }

  // The Training Ground: a chalk rectangle with yard marks, smudged in places.
  const chalk = (x: number, y: number) => {
    if (hash(x, y, 8) < 0.12) return;
    b.set(x, y, R('plaster', hash(x, y, 9) < 0.3 ? 4 : 5));
  };
  for (let x = 18; x < 108; x++) {
    chalk(x, 80);
    chalk(x, 143);
  }
  for (let y = 80; y < 144; y++) {
    chalk(18, y);
    chalk(107, y);
  }
  for (let x = 26; x < 104; x += 12) for (let t = 0; t < 4; t++) chalk(x + t, 147);
  // Scuffs of chalk dust on the ground.
  for (let i = 0; i < 30; i++) {
    const x = 20 + Math.floor(hash(i, 3, 10) * 86);
    const y = 82 + Math.floor(hash(i, 4, 10) * 60);
    if (hash(i, 5, 10) < 0.5) b.set(x, y, R('dirt', 6));
  }

  // The Sparring Ring: sawdust inside, a hemp rope on four posts.
  for (let y = 76; y < 155; y++)
    for (let x = 250; x < 334; x++) if (hash(x, y, 11) < 0.12) b.set(x, y, R('wheat', hash(x, y, 12) < 0.6 ? 3 : 4));
  const rope = (x0: number, y0: number, x1: number, y1: number) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n);
      const y = Math.round(y0 + ((y1 - y0) * i) / n);
      b.set(x, y, R('wheat', i % 3 === 0 ? 2 : 4));
      b.set(x, y + 1, R('dirt', 2)); // its shadow
    }
  };
  rope(249, 75, 334, 75);
  rope(249, 154, 334, 154);
  rope(249, 75, 249, 154);
  rope(334, 75, 334, 154);
  for (const [x, y] of [
    [248, 72],
    [333, 72],
    [248, 151],
    [333, 151],
  ] as const) {
    b.rect(x, y, 3, 5, R('wood', 3));
    b.vline(x, y, 5, R('wood', 5));
    b.set(x + 1, y + 5, R('dirt', 3));
  }

  // Grass that grows where nobody walks: along the fences and in the corners.
  const tuft = (x: number, y: number, s: number) => {
    b.set(x, y, R('grass', 4 + (s % 2)));
    b.set(x + 1, y - 1, R('grass', 5));
    b.set(x + 2, y, R('grass', 3));
    if (s % 3 === 0) b.set(x + 1, y - 2, R('grass', 6));
  };
  for (let i = 0; i < 46; i++) {
    const side = i % 4;
    const t = hash(i, 6, 13);
    const [x, y] =
      side === 0 ? [11 + Math.floor(t * 6), 62 + Math.floor(hash(i, 7, 13) * 130)] : side === 1 ? [335 + Math.floor(t * 4), 62 + Math.floor(hash(i, 7, 13) * 130)] : [14 + Math.floor(t * 320), 192 + Math.floor(hash(i, 8, 13) * 3)];
    if (x > 150 && x < 200 && y > 185) continue; // the gate stays clear
    tuft(x, y, i);
  }

  // The gate's threshold: a sill of trodden boards.
  const e = d.exit;
  b.rect(e.x - 2, e.y - 3, e.w + 4, 3, R('dirt', 3));
  board(b, e.x, e.y, e.w, e.h, 3, 14);
  for (let x = e.x + 7; x < e.x + e.w; x += 8) b.vline(x, e.y, e.h, R('wood', 1));
}

// ── Walls and fences ───────────────────────────────────────────────────────

/** The posts of the pavilion's back, left to right. */
const POSTS = [10, 112, 232, 334] as const;

function walls(b: PixelBuffer, d: Interior): void {
  // Behind everything: the sky and the hills (the SKY prop draws the clouds over them).
  for (let y = 0; y < 54; y++) for (let x = 0; x < d.width; x++) b.set(x, y, skyAt(x, y));

  // The low board wall the pavilion's back rests on, under the window band.
  for (let y = 30; y < 54; y += 6) board(b, 0, y, d.width, 6, 3 + ((y / 6) % 2), 20 + y);
  b.hline(0, 30, d.width, R('wood', 5)); // the top rail
  b.hline(0, 31, d.width, R('wood', 4));
  b.hline(0, 53, d.width, R('wood', 1));

  // The eave: a row of shingles, a beam, and its shadow.
  for (let x = 0; x < d.width; x++) {
    b.set(x, 0, R('roofR', 2));
    b.set(x, 1, R('roofR', (x >> 2) % 2 ? 3 : 4));
    b.set(x, 2, R('roofR', (x >> 2) % 2 ? 2 : 3));
  }
  board(b, 0, 3, d.width, 4, 2, 30);
  b.hline(0, 7, d.width, R('wood', 0));
  // Bunting under the beam: small pennants, between the posts.
  const flags = [R('crimson', 4), R('gold', 4), R('cloth', 4), R('plaster', 5)];
  for (let x = 20; x < d.width - 20; x += 7) {
    if (POSTS.some((p) => x > p - 6 && x < p + 10) || (x > 118 && x < 234)) continue;
    const c = flags[(x / 7) % flags.length | 0]!;
    b.set(x, 8, R('wood', 1));
    for (let t = 0; t < 3; t++) b.hline(x + 1 + Math.floor(t / 2), 8 + t, 3 - t, c);
  }

  // The posts, from the eave to the ground.
  for (const x of POSTS) post(b, x, 3, 8, 51);

  // The chalkboard: Yard Notes. A frame, slate, and three fits of the same points.
  const bx = 122;
  const by = 9;
  b.rect(bx, by, 108, 38, R('wood', 2));
  b.hline(bx, by, 108, R('wood', 4));
  b.vline(bx, by, 38, R('wood', 3));
  b.rect(bx + 3, by + 3, 102, 30, R('pine', 1));
  for (let y = by + 3; y < by + 33; y++) for (let x = bx + 3; x < bx + 105; x++) if (hash(x, y, 40) < 0.06) b.set(x, y, R('pine', 2)); // old chalk, wiped
  const chalkOn = (x: number, y: number, step = 5) => b.set(x, y, R('plaster', step));
  // The points, then a line (too simple), a gentle curve (about right) and a wiggle (too much).
  const pts = [4, 13, 22, 30, 39, 48, 57, 66, 74, 83, 92].map((x, i) => ({ x: bx + 5 + x, y: by + 18 - Math.round(Math.sin(i / 1.9) * 8 + i * 0.4) + ((i * 5) % 3) - 1 }));
  for (const p of pts) {
    chalkOn(p.x, p.y);
    chalkOn(p.x + 1, p.y, 4);
  }
  line(b, bx + 6, by + 24, bx + 100, by + 10, R('plaster', 3));
  for (let x = 0; x < 96; x++) chalkOn(bx + 6 + x, by + 18 - Math.round(Math.sin(x / 9 / 1.9 * 1.0) * 8 + (x / 9) * 0.4), 5);
  for (let x = 0; x < 96; x += 1) if (x % 2 === 0) b.set(bx + 6 + x, by + 18 - Math.round(Math.sin(x / 9 / 1.9) * 8 + (x / 9) * 0.4 + Math.sin(x / 2.3) * 3), R('gold', 5));
  // "Yard Notes" scrawled at the top left as chalk dashes; on the right, a tally of the three sets: 6 · 2 · 2.
  for (let x = bx + 6; x < bx + 30; x += 3) b.hline(x, by + 5, 2, R('plaster', 4));
  [6, 2, 2].forEach((n, i) => {
    for (let k = 0; k < n; k++) b.vline(bx + 72 + i * 14 + k * 2, by + 4, 3, R('plaster', i === 2 ? 3 : 4));
  });
  // The chalk ledge, with a stick of chalk and a duster.
  b.rect(bx + 2, by + 34, 104, 3, R('wood', 4));
  b.hline(bx + 2, by + 34, 104, R('wood', 5));
  b.rect(bx + 20, by + 33, 5, 1, R('plaster', 5));
  b.rect(bx + 80, by + 32, 8, 2, R('wood', 2));
  b.hline(bx + 80, by + 33, 8, R('stone', 5));

  // A coil of rope and a whistle hook on the left post; a water bucket's hook on the right one.
  for (let a = 0; a < 40; a++) {
    const t = (a / 40) * Math.PI * 2;
    b.set(Math.round(POSTS[1] + 4 + Math.cos(t) * 3), Math.round(40 + Math.sin(t) * 4), R('wheat', a % 4 < 2 ? 4 : 2));
  }

  // The side fences: two rails on posts, the meadow beyond.
  for (const x0 of [0, d.width - 10]) {
    for (let y = 54; y < d.height; y++) for (let x = x0; x < x0 + 10; x++) b.set(x, y, R('grass', hash(x, y, 50) < 0.2 ? 3 : 4));
    for (let y = 54; y < d.height; y += 34) post(b, x0 + 2, y, 6, 12, 2);
    // The two rails, running along the side.
    for (const rx of [x0 + 1, x0 + 7]) {
      b.vline(rx, 54, d.height - 54, R('wood', 4));
      b.vline(rx + 1, 54, d.height - 54, R('wood', 2));
    }
  }

  // The front fence: pickets either side of the open gate, the gateposts, and the two leaves swung open.
  const e = d.exit;
  for (const [x, w] of [
    [0, e.x],
    [e.x + e.w, d.width - e.x - e.w],
  ] as const) {
    for (let y = 196; y < d.height; y++) for (let xx = x; xx < x + w; xx++) b.set(xx, y, R('grass', 3));
    for (let xx = x; xx < x + w; xx += 5) {
      b.rect(xx, 197, 4, 11, R('wood', 4));
      b.vline(xx, 197, 11, R('wood', 5));
      b.set(xx + 1, 196, R('wood', 5));
      b.set(xx + 2, 196, R('wood', 4));
      b.vline(xx + 3, 197, 11, R('wood', 2));
    }
    b.hline(x, 200, w, R('wood', 2));
    b.hline(x, 205, w, R('wood', 2));
  }
  post(b, e.x - 5, 188, 5, 20, 2);
  post(b, e.x + e.w, 188, 5, 20, 2);
  for (const x of [e.x - 5, e.x + e.w]) b.rect(x, 187, 5, 2, R('wood', 5));
  // The leaves, opened outwards, seen edge-on against the fence.
  for (const x of [e.x - 13, e.x + e.w + 5]) {
    b.rect(x, 197, 8, 9, R('wood', 3));
    b.hline(x, 197, 8, R('wood', 5));
    line(b, x, 205, x + 7, 198, R('wood', 2));
  }
}

/** The sky behind the back: blue overhead, paler at the horizon, then far hills and a line of trees. */
function skyAt(x: number, y: number): number {
  const hill = 22 + Math.round(Math.sin((x + 30) / 37) * 3 + Math.sin(x / 13) * 1.5);
  const near = 26 + Math.round(Math.sin((x + 5) / 23) * 2);
  if (y >= near) return R('leaf', y > near + 1 ? 3 : 4);
  if (y >= hill) return R('leaf', 5 + (hash(x >> 1, y, 60) < 0.2 ? 1 : 0));
  // A row of distant trees on the far hill.
  const tree = (x * 7) % 23 < 4 && y >= hill - 3 + ((x * 3) % 2);
  if (tree) return R('pine', 3);
  return y < 12 ? R('roofB', 6) : y < 18 ? R('water', 7) : R('water', 8);
}

// ── Props ──────────────────────────────────────────────────────────────────

function prop(r: Rect, baseY: number, paint: (b: PixelBuffer) => void): InteriorProp {
  const buf = new PixelBuffer(r.w, r.h);
  paint(buf);
  return { buf, x: r.x, y: r.y, baseY };
}

/** The clouds drifting through the open band between the eave and the board wall. */
const SKY_BAND: Rect = { x: 18, y: 8, w: 316, h: 22 };
const SKY_STEP = 2;
const SKY_FRAMES = SKY_BAND.w / SKY_STEP;
/** Only the open sky, not the posts or the chalkboard. */
const isSky = (x: number) => !POSTS.some((p) => x >= p && x < p + 8) && !(x >= 122 && x < 230);
const CLOUDS = [
  { x: 10, y: 4, w: 30, h: 6 },
  { x: 92, y: 2, w: 22, h: 5 },
  { x: 150, y: 6, w: 34, h: 6 },
  { x: 228, y: 3, w: 26, h: 5 },
  { x: 282, y: 8, w: 18, h: 4 },
] as const;
function skyFrame(k: number): PixelBuffer {
  const { w, h } = SKY_BAND;
  const b = new PixelBuffer(w, h);
  for (const c of CLOUDS) {
    const cx = (c.x + k * SKY_STEP) % w;
    for (let y = 0; y < c.h; y++)
      for (let dx = 0; dx < c.w; dx++) {
        // A puffy top over a flat base: three bumps, lit from above.
        const u = dx / c.w;
        const top = c.h - 1 - Math.round((Math.sin(u * Math.PI) * 0.7 + Math.max(0, Math.sin(u * Math.PI * 3)) * 0.3) * (c.h - 1));
        if (y < top) continue;
        const x = (cx + dx) % w;
        const ax = SKY_BAND.x + x;
        const ay = SKY_BAND.y + c.y + y;
        if (!isSky(ax) || skyAt(ax, ay) !== R('roofB', 6) && skyAt(ax, ay) !== R('water', 7) && skyAt(ax, ay) !== R('water', 8)) continue;
        b.set(x, c.y + y, R('plaster', y === top ? 5 : y >= c.h - 1 ? 3 : 4 + (hash(dx, y, c.x) < 0.3 ? 1 : 0)));
      }
  }
  return b;
}

/** The Tool Rack: a pegboard on two legs, with the tools to build a model by hand. */
const toolRack = (w: number, h: number) => (b: PixelBuffer) => {
  post(b, 0, 0, 4, h, 2);
  post(b, w - 4, 0, 4, h, 2);
  b.rect(4, 2, w - 8, 30, R('wood', 4));
  for (let y = 5; y < 31; y += 4) for (let x = 6; x < w - 6; x += 4) b.set(x, y, R('wood', 2)); // peg holes
  b.hline(4, 2, w - 8, R('wood', 5));
  b.hline(4, 31, w - 8, R('wood', 2));
  // A ruler, a set square, a mallet, a saw and rolled plans.
  b.rect(7, 5, 3, 24, R('wheat', 4));
  for (let y = 6; y < 28; y += 2) b.set(9, y, R('wood', 1));
  line(b, 13, 6, 13, 24, R('metal', 6));
  line(b, 13, 24, 25, 24, R('metal', 6));
  line(b, 13, 6, 25, 24, R('metal', 5));
  b.rect(29, 6, 9, 5, R('wood', 3));
  b.hline(29, 6, 9, R('wood', 5));
  b.rect(32, 11, 3, 14, R('wood', 5));
  b.rect(40, 6, 3, 4, R('wood', 2));
  b.rect(39, 10, 5, 16, R('metal', 5));
  for (let y = 11; y < 26; y += 2) b.set(43, y, R('metal', 3));
  // The shelf: jars of chalk and pegs, a ball of twine, a stack of notebooks.
  b.rect(4, 34, w - 8, 3, R('wood', 3));
  b.hline(4, 34, w - 8, R('wood', 5));
  for (const [x, c] of [
    [7, R('plaster', 5)],
    [13, R('gold', 4)],
  ] as const) {
    b.rect(x, 28, 5, 6, R('smoke', 5));
    b.rect(x + 1, 30, 3, 4, c);
    b.hline(x, 28, 5, R('wood', 2));
  }
  b.rect(21, 30, 5, 4, R('wheat', 4));
  b.set(22, 30, R('wheat', 5));
  for (let i = 0; i < 3; i++) b.rect(30, 31 - i * 2 + 2, 12, 2, [R('crimson', 3), R('cloth', 3), R('wheat', 3)][i]!);
  b.rect(4, h - 4, w - 8, 2, R('wood', 1));
};

/** The Ribbon Post: a post with a crossbar, and the ribbons of what is recorded streaming in the breeze. */
const RIBBON_FRAMES = 3;
const ribbonPost = (w: number, h: number) => (k: number) => {
  const b = new PixelBuffer(w, h);
  post(b, 6, 0, 5, h, 2);
  b.rect(3, 2, 12, 3, R('wood', 3));
  b.hline(3, 2, 12, R('wood', 5));
  b.rect(5, h - 3, 9, 3, R('wood', 1));
  b.set(8, 0, R('gold', 5));
  // Four ribbons, tied to the post: gold, silver, bronze and the yard's teal.
  const ribbons = [
    ['gold', 4],
    ['metal', 6],
    ['brick', 5],
    ['cloth', 4],
  ] as const;
  ribbons.forEach(([ramp, step], i) => {
    const y0 = 8 + i * 9;
    b.rect(11, y0, 2, 3, R('wood', 1)); // the knot
    const len = 14 + ((i * 3) % 5);
    for (let t = 0; t < len; t++) {
      const wave = Math.round(Math.sin(t / 2.6 - k * 2.1 - i) * 1.6 * (t / len));
      const x = 13 + t;
      if (x >= w) break;
      const y = y0 + wave + Math.round(t / 7);
      b.set(x, y, R(ramp, step));
      b.set(x, y + 1, R(ramp, step - (wave > 0 ? 2 : 1)));
      if (t === len - 1) b.set(x, y + 2, R(ramp, step - 1)); // the notched tail
    }
  });
  return b;
};

/** The Curve Bench: a sawhorse bench with a slanted board of points and a fitted curve, and pegs to move them. */
const curveBench = (w: number, h: number) => (b: PixelBuffer) => {
  // The board, propped on the bench.
  b.rect(8, 0, w - 16, 15, R('wood', 2));
  b.rect(10, 1, w - 20, 12, R('sand', 5));
  b.hline(8, 0, w - 16, R('wood', 4));
  for (let x = 12; x < w - 12; x += 6) b.set(x, 12, R('sand', 3)); // a ruled baseline
  for (let i = 0; i < 9; i++) {
    const x = 13 + i * 5;
    const y = 8 - Math.round(Math.sin(i / 1.6) * 3) + ((i * 7) % 3) - 1;
    b.set(x, y, R('ink', 1));
    b.set(x + 1, y, R('crimson', 3));
  }
  for (let x = 0; x < w - 24; x++) b.set(12 + x, 8 - Math.round(Math.sin(x / 8) * 3), R('crimson', 4));
  // The bench top and its sawhorse legs.
  board(b, 0, 14, w, 5, 3, 70);
  b.rect(0, 19, w, 2, R('wood', 1));
  for (const x of [4, w - 10]) {
    line(b, x, 21, x - 2, h - 1, R('wood', 2));
    line(b, x + 1, 21, x - 1, h - 1, R('wood', 3));
    line(b, x + 5, 21, x + 7, h - 1, R('wood', 2));
    line(b, x + 6, 21, x + 8, h - 1, R('wood', 1));
    b.hline(x - 1, 25, 8, R('wood', 2));
  }
  // A tray of pegs and a stub of chalk on the bench.
  b.rect(w - 20, 12, 9, 3, R('wood', 4));
  for (let x = w - 19; x < w - 12; x += 2) b.set(x, 12, R(x % 4 ? 'gold' : 'crimson', 4));
  b.rect(6, 13, 4, 1, R('plaster', 5));
};

/** The Threshold Gate: two painted posts, a crossbar marked 0 to 1, a brass slider and the swinging half gate. */
const thresholdGate = (w: number, h: number) => (b: PixelBuffer) => {
  post(b, 2, 4, 5, h - 4, 2);
  post(b, w - 7, 4, 5, h - 4, 2);
  for (const x of [2, w - 7]) {
    b.rect(x, 2, 5, 3, R('wood', 5));
    b.rect(x, 28, 5, 2, R('crimson', 3)); // a red band
  }
  board(b, 0, 6, w, 4, 3, 80);
  // The scale: ticks from 0 to 1, the middle one taller.
  b.rect(8, 12, w - 16, 5, R('sand', 5));
  b.hline(8, 16, w - 16, R('sand', 3));
  for (let i = 0; i <= 10; i++) {
    const x = 8 + Math.round((i * (w - 17)) / 10);
    b.vline(x, 12, i % 5 === 0 ? 3 : 2, R('ink', 1));
  }
  // The brass slider at 0.5, and its pointer down to the gate.
  const sx = 8 + Math.round((w - 17) / 2);
  b.rect(sx - 2, 10, 5, 8, R('gold', 4));
  b.vline(sx - 2, 10, 8, R('gold', 5));
  b.set(sx, 18, R('gold', 3));
  // The half gate, hinged on the left post, slatted, with a diagonal brace.
  b.rect(8, 20, w - 16, h - 26, R('wood', 4));
  for (let x = 10; x < w - 8; x += 5) {
    b.vline(x, 20, h - 26, R('wood', 2));
    b.vline(x + 1, 20, h - 26, R('wood', 5));
  }
  b.hline(8, 21, w - 16, R('wood', 5));
  b.hline(8, h - 8, w - 16, R('wood', 2));
  line(b, 9, h - 8, w - 10, 22, R('wood', 3));
  line(b, 9, h - 7, w - 10, 23, R('wood', 2));
  for (const y of [22, h - 10]) b.rect(7, y, 3, 2, R('metal', 5)); // hinges
  // Two baskets at its feet: yes on the right, no on the left.
  b.rect(8, h - 5, 10, 5, R('wheat', 3));
  b.hline(8, h - 5, 10, R('wheat', 5));
  b.rect(w - 18, h - 5, 10, 5, R('wheat', 3));
  b.hline(w - 18, h - 5, 10, R('wheat', 5));
  b.set(w - 14, h - 6, R('leaf', 5));
  b.set(12, h - 6, R('crimson', 4));
};

/** The Planning Table: a trestle table with the plan spread out, a notebook and a stool. */
const planningTable = (w: number, h: number) => (b: PixelBuffer) => {
  // The stool on the left.
  b.rect(0, 10, 9, 3, R('wood', 4));
  b.hline(0, 10, 9, R('wood', 5));
  b.vline(1, 13, h - 13, R('wood', 2));
  b.vline(7, 13, h - 13, R('wood', 2));
  // The table top and its papers.
  board(b, 8, 6, w - 8, 12, 3, 90);
  b.rect(12, 7, 22, 9, R('sand', 5));
  b.hline(12, 7, 22, R('sand', 4));
  for (let y = 9; y < 15; y += 2) b.hline(14, y, 8 + ((y * 3) % 7), R('wood', 2));
  b.rect(26, 9, 6, 5, R('cloth', 4)); // a sketch of the five parts
  for (let i = 0; i < 5; i++) b.set(27 + (i % 3) * 2, 10 + Math.floor(i / 3) * 2, R('plaster', 5));
  b.rect(38, 8, 12, 8, R('crimson', 3));
  b.rect(39, 9, 10, 6, R('plaster', 5));
  b.vline(44, 9, 6, R('plaster', 3));
  line(b, 51, 9, 54, 13, R('wheat', 5)); // a pencil
  // The trestles.
  b.rect(8, 18, w - 8, 2, R('wood', 1));
  for (const x of [12, w - 8]) {
    line(b, x, 20, x - 3, h - 1, R('wood', 2));
    line(b, x + 1, 20, x + 4, h - 1, R('wood', 2));
  }
  b.hline(10, h - 5, w - 14, R('wood', 2));
};

/** The Build Bench: a heavy workbench with a vice, the project's notebook, parts laid out and shavings. */
const buildBench = (w: number, h: number) => (b: PixelBuffer) => {
  // A vice on the left end.
  b.rect(3, 1, 10, 7, R('metal', 4));
  b.hline(3, 1, 10, R('metal', 6));
  b.rect(1, 4, 3, 2, R('metal', 5));
  b.rect(6, 3, 4, 3, R('metal', 2));
  // The top: two thick planks.
  board(b, 0, 8, w, 6, 3, 100);
  board(b, 0, 14, w, 5, 2, 101);
  // The notebook, open at Part 4, with a crimson ribbon.
  b.rect(18, 9, 16, 8, R('plaster', 5));
  b.vline(26, 9, 8, R('plaster', 3));
  for (let y = 11; y < 16; y += 2) {
    b.hline(19, y, 6, R('smoke', 4));
    b.hline(28, y, 5, R('smoke', 4));
  }
  b.vline(30, 15, 4, R('crimson', 4));
  // Parts laid out: gears and pegs; a hand plane; shavings.
  for (let i = 0; i < 4; i++) {
    const x = 38 + i * 4;
    b.rect(x, 10, 3, 3, R(i % 2 ? 'gold' : 'metal', 4));
    b.set(x + 1, 11, R(i % 2 ? 'gold' : 'metal', 2));
  }
  b.rect(40, 3, 10, 5, R('wood', 4));
  b.hline(40, 3, 10, R('wood', 6));
  b.rect(44, 1, 2, 3, R('wood', 2));
  for (const [x, y] of [
    [36, 6],
    [52, 6],
    [14, 6],
  ] as const) {
    b.set(x, y, R('wheat', 5));
    b.set(x + 1, y + 1, R('wheat', 4));
  }
  // Legs, a stretcher and a shelf of offcuts below.
  for (const x of [2, w - 6]) post(b, x, 19, 4, h - 19, 2);
  b.rect(6, h - 7, w - 12, 3, R('wood', 2));
  b.hline(6, h - 7, w - 12, R('wood', 3));
  for (let x = 10; x < w - 12; x += 7) b.rect(x, h - 10, 5, 3, R('wood', 4 - (x % 2)));
};

/** The Speaker's Stand: a lectern on a low step, notes on its slope and a hand bell to start the talk. */
const speakersStand = (w: number, h: number) => (b: PixelBuffer) => {
  board(b, 0, h - 8, w, 8, 3, 110);
  b.hline(0, h - 8, w, R('wood', 5));
  // The body: panelled, with a teal cloth hanging in front.
  b.rect(6, 12, w - 12, h - 20, R('wood', 3));
  b.vline(6, 12, h - 20, R('wood', 5));
  b.vline(w - 7, 12, h - 20, R('wood', 1));
  b.rect(9, 14, w - 18, 10, R('cloth', 3));
  b.hline(9, 14, w - 18, R('cloth', 4));
  for (let x = 9; x < w - 9; x += 2) b.set(x, 24, R('cloth', 2)); // the fringe
  b.set(w / 2, 18, R('gold', 4));
  // The slope and the notes.
  b.rect(2, 5, w - 4, 7, R('wood', 4));
  b.hline(2, 5, w - 4, R('wood', 6));
  b.hline(2, 11, w - 4, R('wood', 2));
  b.rect(5, 6, w - 10, 4, R('plaster', 5));
  for (let x = 6; x < w - 6; x += 3) b.hline(x, 7, 2, R('smoke', 4));
  // The bell.
  b.rect(w - 9, 1, 4, 3, R('gold', 4));
  b.set(w - 8, 1, R('gold', 6));
  b.vline(w - 7, 0, 1, R('wood', 2));
  b.hline(w - 10, 4, 6, R('gold', 2));
};

/** The Sealed Chest: an iron-banded chest, bound in red ribbon, with the wax seal unbroken. */
const sealedChest = (w: number, h: number) => (b: PixelBuffer) => {
  // The lid, rounded.
  b.rect(1, 2, w - 2, 7, R('wood', 3));
  b.hline(2, 1, w - 4, R('wood', 4));
  b.hline(1, 2, w - 2, R('wood', 5));
  b.hline(1, 8, w - 2, R('wood', 1));
  // The body.
  b.rect(0, 9, w, h - 9, R('wood', 2));
  for (let y = 11; y < h - 1; y += 3) b.hline(1, y, w - 2, R('wood', 1));
  b.hline(0, h - 1, w, R('wood', 0));
  // Iron bands and corners.
  for (const x of [2, w - 4]) {
    b.rect(x, 1, 2, h - 1, R('metal', 4));
    b.vline(x, 1, h - 1, R('metal', 6));
  }
  // The ribbon, around it both ways, and the seal.
  b.rect(w / 2 - 1, 0, 3, h, R('crimson', 3));
  b.vline(w / 2 - 1, 0, h, R('crimson', 4));
  b.rect(0, 12, w, 2, R('crimson', 3));
  b.hline(0, 12, w, R('crimson', 4));
  b.rect(w / 2 - 3, 8, 7, 6, R('crimson', 2));
  b.rect(w / 2 - 2, 9, 5, 4, R('crimson', 4));
  b.set(w / 2 - 1, 9, R('crimson', 5));
  b.set(w / 2, 11, R('crimson', 2)); // the stamp
  // A lock plate.
  b.rect(w / 2 - 1, 15, 3, 3, R('gold', 3));
  b.set(w / 2, 16, R('ink', 1));
};

export function buildYard(d: Interior): InteriorArt {
  const b = new PixelBuffer(d.width, d.height);
  ground(b, d);
  walls(b, d);

  const box = (id: string) => d.points.find((p) => p.id === id)!.box;
  const props: InteriorProp[] = [];
  const at = (id: string, paint: (w: number, h: number) => (q: PixelBuffer) => void, shade = true) => {
    const r = box(id);
    if (shade) shadow(b, r.x - 1, r.y + r.h - 5, r.w + 8, 9);
    props.push(prop(r, r.y + r.h, paint(r.w, r.h)));
  };

  // The two that move: the clouds between the posts, and the ribbons on their post.
  const sky = Array.from({ length: SKY_FRAMES }, (_, k) => skyFrame(k));
  props.push({ buf: sky[0]!, frames: sky, frameMs: 450, x: SKY_BAND.x, y: SKY_BAND.y, baseY: SKY_BAND.y + SKY_BAND.h });
  const rp = box('ribbon-post');
  const ribbons = Array.from({ length: RIBBON_FRAMES }, (_, k) => ribbonPost(rp.w, rp.h)(k));
  props.push({ buf: ribbons[0]!, frames: ribbons, frameMs: 260, x: rp.x, y: rp.y, baseY: rp.y + rp.h });

  at('tool-rack', toolRack, false);
  at('curve-bench', curveBench);
  at('threshold-gate', thresholdGate);
  at('planning-table', planningTable);
  at('build-bench', buildBench);
  at('speakers-stand', speakersStand);
  const chest: Rect = { x: 194, y: 66, w: 24, h: 20 };
  shadow(b, chest.x - 1, chest.y + chest.h - 5, chest.w + 6, 8);
  props.push(prop(chest, chest.y + chest.h, sealedChest(chest.w, chest.h)));
  // The Yard Master's own shadow, where he stands.
  shadow(b, 168, 78, 16, 6);

  const lights: Light[] = [
    // Open daylight: the sun from the front left over the whole yard, and the sky's cool fill on the right.
    { x: 110, y: 150, radius: 230, intensity: 0.4, color: SUN },
    { x: 270, y: 100, radius: 170, intensity: 0.25, color: SKY },
  ];
  return { base: b, props, lights, grade: { ambient: 0, tint: [1.03, 1.0, 0.96], lightSteps: 2, glow: 0.08 } };
}

// ── The Yard Master (18×28) ────────────────────────────────────────────────

/** Short grey hair, chalk behind the ear, a teal work shirt with rolled sleeves, a leather apron, a whistle on a cord, boots. */
const LEGEND: Readonly<Record<string, readonly [string, number]>> = {
  k: ['ink', 1], g: ['smoke', 4], G: ['smoke', 5], h: ['skin', 3], H: ['skin', 4], E: ['ink', 0], c: ['plaster', 5],
  s: ['cloth', 3], S: ['cloth', 4], a: ['wood', 3], A: ['wood', 4], b: ['wood', 1], m: ['metal', 6], n: ['wheat', 3],
  d: ['smoke', 2], D: ['smoke', 3], o: ['wood', 1], O: ['wood', 2],
};

const STAND = [
  '......kkkkk.......',
  '.....kgGGggk......',
  '....kgGGggggkc....',
  '....kghHHhhgkc....',
  '....khEhhEhhk.....',
  '....khhhhhhhk.....',
  '.....khhhhhk......',
  '......khhhk.......',
  '....kSsnnssSk.....',
  '...kSsskmsssSk....',
  '..kSsbaaaaabssk...',
  '..khsbaAaaAabshk..',
  '..khsbaaaaaabshk..',
  '..khhbaAaaAabhhk..',
  '...kkbaaaaaabkk...',
  '.....baaaaaab.....',
  '.....kaaAaaak.....',
  '.....kaaaaaak.....',
  '.....kdDkkdDk.....',
  '.....kdDkkdDk.....',
  '.....kdDkkdDk.....',
  '.....kdDkkdDk.....',
  '.....kdDkkdDk.....',
  '.....kdDkkdDk.....',
  '.....kdDkkdDk.....',
  '.....kOokkOok.....',
  '....kOookkOook....',
  '....kkkkk.kkkk....',
];

/** The whistle: the right hand up at the mouth, the cord pulled taut, the left on the hip. */
const WHISTLE = STAND.map((r, i) => {
  if (i === 5) return '....khhhhhmhk.....';
  if (i === 6) return '.....khhhhHhkk....';
  if (i === 7) return '......khhkHHsk....';
  if (i === 8) return '....kSsnnsnSsk....';
  if (i === 9) return '...kSsskssssk.....';
  if (i === 10) return '..kSsbaaaaabk.....';
  if (i === 11) return '..khsbaAaaAak.....';
  if (i === 12) return '..khsbaaaaaak.....';
  if (i === 13) return '..khhbaAaaAak.....';
  if (i === 14) return '...kkbaaaaaak.....';
  return r;
});

function grid(rows: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(18, 28);
  rows.forEach((row, y) => {
    if (row.length !== 18) throw new Error(`yard master row ${y} is ${row.length} wide`);
    [...row].forEach((ch, x) => {
      const ink = LEGEND[ch];
      if (ink) b.set(x, y, R(ink[0], ink[1]));
    });
  });
  return b;
}

/** Idle frames: standing, breathing, blinking, and the whistle. */
export function yardMasterFrames(): PixelBuffer[] {
  const breathe = ['..................', ...STAND.slice(0, 9), ...STAND.slice(10)];
  const blink = STAND.map((r, i) => (i === 4 ? '....khhhhhhhk.....' : r));
  return [STAND, breathe, STAND, blink, STAND, STAND, WHISTLE, WHISTLE, STAND].map(grid);
}
