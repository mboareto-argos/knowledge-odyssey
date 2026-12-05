import type { Interior, Rect } from '../../../content/interiors';
import { bayer, hash2 } from '../../noise';
import { rampNameOf, rampStepOf } from '../../palette';
import { PixelBuffer } from '../../pixel';
import type { Grade, Light } from '../compose';
import { blob, line, panel, R } from '../kit';

/**
 * The Great Library of World 01, seen from above in the same 3/4 view and
 * palette as the region maps. Two tiers of shelves line the back wall under
 * a gallery and a rose window; freestanding stacks make an aisle from the
 * door to the librarian's counter, where the Scholar stands; a reading
 * carrel with a green lamp, a map table, a card catalogue and a reading
 * nook fill the sides.
 *
 * The floor and walls are baked into `base`. Furniture that stands up from
 * the floor is a prop: drawn in depth order with the people, so the
 * explorer can walk behind a stack. Interactive furniture is drawn at the
 * interior's points, so art and data line up.
 */
export interface InteriorProp {
  readonly buf: PixelBuffer;
  readonly x: number;
  readonly y: number;
  /** The row where it stands on the floor (depth). */
  readonly baseY: number;
  /** Animation frames (the first is `buf`), shown every `frameMs`; each is lit once. */
  readonly frames?: readonly PixelBuffer[];
  readonly frameMs?: number;
}

export interface InteriorArt {
  readonly base: PixelBuffer;
  readonly props: readonly InteriorProp[];
  readonly lights: readonly Light[];
  readonly grade: Grade;
  /** Lights that flicker: a light additive glow drawn over the scene, without relighting it. */
  readonly flicker?: readonly Light[];
  /** People drawn with another look than the stage gives them, by NPC id (a room's state, ADR 0022). */
  readonly looks?: Readonly<Record<string, string>>;
}

/**
 * What a room's art may depend on, from its place's progress (ADR 0022): the
 * place done, and a glow level per item a room shows lit (the boss's rubric:
 * 0 dark, 1 lit, 2 bright). Rooms that do not use it ignore it.
 */
export interface RoomState {
  readonly done: boolean;
  readonly glow: readonly number[];
}
export const NO_STATE: RoomState = { done: false, glow: [] };

const WARM = [255, 190, 110] as const;
const DAY = [215, 205, 255] as const;
const BOOKS = ['crimson', 'roofB', 'cloth', 'gold', 'violet', 'grass', 'brick', 'wheat', 'roofR'] as const;

function rampStep(v: number): { ramp: string; step: number } | null {
  const step = rampStepOf(v);
  return step < 0 ? null : { ramp: rampNameOf(v), step };
}

/** A row of book spines standing on row `y`, up to `h` tall, between x0 and x1. */
function books(b: PixelBuffer, x0: number, x1: number, y: number, h: number, seed: number): void {
  let x = x0;
  while (x < x1) {
    const w = 1 + Math.floor(hash2(x, y, seed) * 3);
    const r = hash2(x, y, seed + 2);
    if (r < 0.06) {
      x += 2;
      continue;
    }
    const ramp = BOOKS[Math.floor(hash2(x, y, seed + 3) * BOOKS.length)]!;
    const base = ramp === 'gold' || ramp === 'wheat' ? 2 : 3;
    const ww = Math.min(w, x1 - x);
    if (r < 0.12 && x + 4 < x1) {
      // A leaning book.
      line(b, x, y - 1, x + 3, y - h + 2, R(ramp, base));
      x += 4;
      continue;
    }
    const tall = h - Math.floor(hash2(y, x, seed + 1) * 3);
    b.rect(x, y - tall, ww, tall, R(ramp, base));
    b.vline(x, y - tall, tall, R(ramp, base + 1));
    if (tall > 4) b.hline(x, y - tall + 2, ww, R('gold', 4));
    x += w;
  }
}

/** Shelves against a wall: dark backs, book rows, lit shelf edges. */
function wallShelves(b: PixelBuffer, x: number, y: number, w: number, h: number, row: number, seed: number): void {
  b.rect(x, y, w, h, R('wood', 0));
  for (let s = y + row; s <= y + h; s += row) {
    books(b, x + 1, x + w - 1, s - 1, row - 2, seed + s);
    b.hline(x, s - 1, w, R('wood', 4));
    b.hline(x, s, w, R('wood', 2));
  }
  for (let xx = x; xx <= x + w; xx += 36) b.rect(xx, y, 2, h, R('wood', 3)); // uprights
}

function roseWindow(b: PixelBuffer, cx: number, cy: number, r: number): void {
  b.ellipse(cx - r - 3, cy - r - 3, 2 * r + 6, 2 * r + 6, R('stone', 4));
  b.ellipse(cx - r - 1, cy - r - 1, 2 * r + 2, 2 * r + 2, R('stone', 6));
  const glass = [R('roofB', 4), R('crimson', 4), R('gold', 5), R('cloth', 4), R('violet', 5), R('roofB', 5)];
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      if (d > r) continue;
      const a = Math.atan2(dy, dx);
      const seg = Math.floor(((a + Math.PI) / (2 * Math.PI)) * 12);
      const lead = Math.abs(d - r * 0.45) < 0.7 || Math.abs(d - r * 0.82) < 0.6 || (d > r * 0.45 && Math.abs(((a + Math.PI) / (2 * Math.PI)) * 12 - Math.round(((a + Math.PI) / (2 * Math.PI)) * 12)) < 0.07 * (r / Math.max(d, 1)) * 2);
      if (lead) b.set(x, y, R('ink', 2));
      else if (d < r * 0.45) b.set(x, y, d < r * 0.18 ? R('gold', 6) : glass[(seg >> 1) % 2 ? 2 : 4]!);
      else if (d < r * 0.82) b.set(x, y, glass[seg % glass.length]!);
      else b.set(x, y, glass[(seg + 3) % glass.length]!);
    }
}

/** The back wall: a gallery of shelves with a balustrade over a lower tier, the rose window between. */
function backWall(b: PixelBuffer, d: Interior): void {
  b.rect(0, 0, d.width, 4, R('wood', 0));
  // Upper tier (the gallery) and lower tier, either side of the window.
  for (const [x0, x1] of [[12, 134], [186, 308]] as const) {
    wallShelves(b, x0, 4, x1 - x0, 20, 10, x0);
    wallShelves(b, x0, 31, x1 - x0, 27, 9, x0 + 50);
  }
  // Stone surround of the window, full height.
  b.rect(134, 4, 52, 54, R('stone', 3));
  for (let y = 4; y < 58; y += 6) b.hline(134, y, 52, R('stone', 2));
  roseWindow(b, 160, 24, 18);
  // A carved plaque under the window.
  panel(b, 148, 46, 24, 8, 'gold', 3);
  b.hline(151, 49, 18, R('gold', 5));
  b.hline(153, 51, 14, R('gold', 2));
  // Gallery floor and balustrade.
  b.rect(12, 24, 122, 3, R('wood', 1));
  b.rect(186, 24, 122, 3, R('wood', 1));
  for (const [x0, x1] of [[12, 134], [186, 308]] as const) {
    b.hline(x0, 24, x1 - x0, R('wood', 5));
    for (let x = x0 + 2; x < x1; x += 4) b.vline(x, 25, 5, R('wood', 3));
    b.hline(x0, 30, x1 - x0, R('wood', 4));
  }
  // Rolling ladder on its rail.
  b.hline(12, 31, 122, R('metal', 6));
  line(b, 70, 31, 64, 60, R('wood', 4));
  line(b, 78, 31, 72, 60, R('wood', 4));
  for (let y = 35; y < 60; y += 4) b.hline(70 - Math.round((y - 31) * 0.2), y, 8, R('wood', 5));
  // Hanging lanterns from the gallery.
  for (const x of [56, 264]) {
    b.vline(x, 30, 4, R('metal', 3));
    b.rect(x - 2, 34, 5, 6, R('gold', 3));
    b.rect(x - 1, 35, 3, 4, R('molten', 6));
    b.set(x, 36, R('molten', 7));
  }
  // Plinth.
  b.rect(12, 58, 296, 4, R('wood', 1));
  b.hline(12, 58, 296, R('wood', 3));
}

function floor(b: PixelBuffer, y0: number, y1: number): void {
  // Dark oak boards, long and staggered, with quiet grain.
  for (let y = y0; y < y1; y++) {
    const row = Math.floor((y - y0) / 5);
    const seam = (y - y0) % 5 === 4;
    for (let x = 12; x < 308; x++) {
      const off = (row * 17) % 40;
      const board = Math.floor((x + off) / 40);
      const joint = (x + off) % 40 === 0;
      let step = hash2(board, row, 5) < 0.5 ? 2 : 3;
      if (seam || joint) step = Math.max(1, step - 1);
      else if (hash2(x, y, 9) < 0.04) step -= 1;
      b.set(x, y, R('wood', step));
    }
  }
}

/** A long runner from the door to the counter. */
function runner(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  b.rect(x, y, w, h, R('crimson', 2));
  b.rect(x + 2, y, w - 4, h, R('gold', 3));
  b.rect(x + 3, y, w - 6, h, R('crimson', 3));
  for (let yy = y + 4; yy < y + h; yy += 10) {
    const cx = x + w / 2;
    for (let k = 0; k < 4; k++) {
      b.hline(Math.round(cx - k), yy + k, 2 * k + 1, R('gold', 4));
      b.hline(Math.round(cx - k), yy + 6 - k, 2 * k + 1, R('gold', 4));
    }
  }
}

/** Light from the rose window falling on the floor, tinted a step lighter. */
function windowLight(b: PixelBuffer, cx: number, y0: number, y1: number): void {
  for (let y = y0; y < y1; y++) {
    const t = (y - y0) / (y1 - y0);
    const half = 14 + t * 16;
    for (let x = Math.round(cx - half); x < cx + half; x++) {
      if (bayer(x, y) < t * 0.85) continue;
      const s = rampStep(b.get(x, y));
      if (s) b.set(x, y, R(s.ramp, s.step + 1));
    }
  }
}

/** A soft cast shadow on the floor: one ramp step darker, two in the core. */
function shadow(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) {
      const dx = (xx + 0.5 - (x + w / 2)) / (w / 2);
      const dy = (yy + 0.5 - (y + h / 2)) / (h / 2);
      const dd = dx * dx + dy * dy;
      if (dd > 1) continue;
      const s = rampStep(b.get(xx, yy));
      if (s) b.set(xx, yy, R(s.ramp, Math.max(0, s.step - (dd < 0.45 ? 2 : 1))));
    }
}

function openBook(b: PixelBuffer, x: number, y: number): void {
  b.rect(x, y, 14, 8, R('crimson', 2));
  b.rect(x + 1, y, 6, 7, R('plaster', 5));
  b.rect(x + 7, y, 6, 7, R('plaster', 4));
  b.vline(x + 7, y, 7, R('plaster', 2));
  for (let r = 1; r < 6; r += 2) {
    b.hline(x + 2, y + r, 4, R('plaster', 2));
    b.hline(x + 8, y + r, 4, R('plaster', 2));
  }
}

function candle(b: PixelBuffer, x: number, y: number): void {
  b.rect(x, y, 2, 4, R('plaster', 5));
  b.set(x, y - 1, R('molten', 6)).set(x + 1, y - 1, R('molten', 5)).set(x, y - 2, R('molten', 7));
  b.hline(x - 1, y + 4, 4, R('gold', 3));
}

function bookPile(b: PixelBuffer, x: number, y: number, n: number, seed: number): void {
  for (let i = 0; i < n; i++) {
    const w = 9 + Math.round(hash2(i, seed) * 4);
    const off = Math.round((hash2(seed, i) - 0.5) * 3);
    panel(b, x + off, y - i * 3, w, 3, BOOKS[(i + seed) % BOOKS.length]!, 3);
    b.vline(x + off + w - 2, y - i * 3, 3, R('plaster', 5));
  }
}

/** Paint a prop in its own buffer, at room coordinates. */
function prop(r: Rect, baseY: number, paint: (b: PixelBuffer) => void): InteriorProp {
  const buf = new PixelBuffer(r.w, r.h);
  paint(buf);
  return { buf, x: r.x, y: r.y, baseY };
}

/** The librarian's counter, curved at both ends, with a register, a bell and books. */
function counter(w: number, h: number) {
  return (b: PixelBuffer) => {
    const top = 6;
    b.ellipse(0, 0, 14, top * 2, R('wood', 5));
    b.ellipse(w - 14, 0, 14, top * 2, R('wood', 5));
    b.rect(7, 0, w - 14, top * 2 - 2, R('wood', 5));
    b.hline(7, 0, w - 14, R('wood', 6));
    b.rect(1, top, w - 2, h - top, R('wood', 3));
    b.hline(1, top + 4, w - 2, R('wood', 2));
    for (let x = 6; x < w - 6; x += 12) {
      panel(b, x, top + 6, 9, h - top - 9, 'wood', 2);
      b.set(x + 4, top + 10, R('gold', 4));
    }
    b.hline(1, h - 2, w - 2, R('wood', 1));
    b.hline(1, h - 1, w - 2, R('ink', 1));
    b.hline(0, top + 5, w, R('gold', 3));
    // On top.
    openBook(b, 25, 1);
    bookPile(b, 4, 8, 3, 2);
    b.ellipse(44, 2, 6, 5, R('gold', 4));
    b.set(46, 2, R('gold', 6));
    b.rect(50, 3, 8, 5, R('wood', 1));
    b.hline(51, 3, 6, R('plaster', 4));
  };
}

/** A reading carrel: a low divider with a shelf, a desk, a green-shaded lamp and work in progress. */
function carrel(w: number, h: number) {
  return (b: PixelBuffer) => {
    panel(b, 0, 0, w, 12, 'wood', 2);
    b.rect(2, 2, w - 4, 8, R('wood', 0));
    books(b, 3, w - 3, 9, 7, 5);
    b.hline(2, 9, w - 4, R('wood', 4));
    const top = 12;
    b.rect(0, top, w, 10, R('wood', 4));
    b.hline(0, top, w, R('wood', 5));
    b.rect(0, top + 10, w, h - top - 10, R('wood', 2));
    b.hline(0, top + 10, w, R('wood', 1));
    b.rect(2, h - 4, 3, 4, R('wood', 1));
    b.rect(w - 5, h - 4, 3, 4, R('wood', 1));
    panel(b, w / 2 - 7, top + 12, 14, 4, 'wood', 3);
    b.set(w / 2, top + 13, R('gold', 4));
    openBook(b, 20, top + 1);
    b.rect(36, top + 2, 9, 6, R('plaster', 5));
    b.hline(37, top + 4, 6, R('plaster', 2));
    b.rect(47, top + 5, 2, 2, R('ink', 1));
    // Banker's lamp: brass stem, green glass shade.
    b.rect(53, top + 5, 6, 2, R('gold', 3));
    b.vline(56, top - 1, 6, R('gold', 4));
    b.rect(51, top - 4, 10, 3, R('grass', 4));
    b.hline(51, top - 4, 10, R('grass', 6));
    b.hline(52, top - 1, 8, R('gold', 6));
  };
}

/** A map table: a parchment of vectors and a matrix grid, a compass, rolled charts and candles. */
function mapTable(w: number, h: number) {
  return (b: PixelBuffer) => {
    const top = 22;
    b.rect(0, 0, w, top, R('wood', 4));
    b.hline(0, 0, w, R('wood', 5));
    b.rect(0, top, w, h - top, R('wood', 2));
    b.hline(0, top, w, R('wood', 1));
    for (const x of [2, w - 6]) b.rect(x, top, 4, h - top, R('wood', 1));
    // Parchment.
    b.rect(8, 2, w - 24, top - 5, R('wheat', 5));
    for (let y = 2; y < top - 3; y++) for (let x = 8; x < w - 16; x++) if (hash2(x, y, 21) < 0.08) b.set(x, y, R('wheat', 4));
    b.vline(8, 2, top - 5, R('wheat', 3));
    const ink = R('ink', 2);
    const ox = 14;
    const oy = top - 6;
    for (let i = 0; i < 4; i++) {
      for (let k = 0; k < 22; k += 2) b.set(ox + k, oy - i * 3, R('wheat', 3));
      for (let k = 0; k < 11; k += 2) b.set(ox + i * 6, oy - k, R('wheat', 3));
    }
    line(b, ox, oy, ox + 16, oy - 4, ink);
    line(b, ox, oy, ox + 5, oy - 10, R('crimson', 3));
    line(b, ox, oy, ox + 21, oy - 12, R('roofB', 3));
    // A matrix in brackets.
    const mx = w - 40;
    b.vline(mx, 4, 9, ink).vline(mx + 12, 4, 9, ink).hline(mx, 4, 2, ink).hline(mx, 12, 2, ink).hline(mx + 11, 4, 2, ink).hline(mx + 11, 12, 2, ink);
    for (const [dx, dy] of [[3, 6], [8, 6], [3, 10], [8, 10]] as const) b.set(mx + dx, 4 + dy - 2, ink).set(mx + dx + 1, 4 + dy - 2, ink);
    // Compass, rolled charts, candles.
    line(b, w - 22, 4, w - 26, 14, R('metal', 6));
    line(b, w - 22, 4, w - 18, 14, R('metal', 6));
    b.set(w - 22, 3, R('gold', 5));
    for (let i = 0; i < 3; i++) {
      b.rect(w - 14, 3 + i * 5, 10, 3, R('wheat', 4));
      b.vline(w - 14, 3 + i * 5, 3, R('wheat', 2));
    }
    candle(b, 3, 4);
  };
}

/** A freestanding bookcase seen from the front and above. */
function stack(w: number, h: number, seed: number) {
  return (b: PixelBuffer) => {
    b.rect(0, 0, w, 5, R('wood', 5));
    b.hline(0, 0, w, R('wood', 6));
    b.rect(0, 5, w, h - 5, R('wood', 1));
    b.rect(2, 5, w - 4, h - 9, R('wood', 0));
    for (let s = 15; s < h - 4; s += 10) {
      books(b, 2, w - 2, s - 1, 8, seed + s);
      b.hline(2, s - 1, w - 4, R('wood', 4));
    }
    b.vline(0, 5, h - 5, R('wood', 3));
    b.vline(w - 1, 5, h - 5, R('wood', 0));
    b.rect(0, h - 4, w, 4, R('wood', 2));
    b.hline(0, h - 1, w, R('ink', 1));
  };
}

/** A tall card catalogue: rows of small drawers with brass pulls and label cards. */
function catalogue(w: number, h: number) {
  return (b: PixelBuffer) => {
    b.rect(0, 6, w, 5, R('wood', 5));
    b.hline(0, 6, w, R('wood', 6));
    panel(b, 0, 11, w, h - 11, 'wood', 3);
    const cols = 4;
    const rows = 6;
    const dw = Math.floor((w - 4) / cols);
    const dh = Math.floor((h - 17) / rows);
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const dx = 2 + c * dw;
        const dy = 13 + r * dh;
        panel(b, dx, dy, dw - 1, dh - 1, 'wood', 2);
        b.rect(dx + 2, dy + 1, dw - 5, 2, R('plaster', 4));
        b.set(dx + Math.floor(dw / 2) - 1, dy + dh - 3, R('gold', 5));
      }
    b.rect(0, h - 3, w, 3, R('wood', 1));
    // A small lamp and an open drawer of cards on top.
    b.rect(w - 9, 3, 5, 3, R('gold', 3));
    b.ellipse(w - 10, -1, 7, 5, R('gold', 5));
    for (let i = 0; i < 4; i++) b.vline(4 + i * 2, 3, 4, R('plaster', 5 - (i % 2)));
  };
}

/** A reading nook: a wingback armchair, a globe and a sign with a speech bubble. */
function nook(w: number, h: number) {
  return (b: PixelBuffer) => {
    b.ellipse(0, h - 16, w - 4, 14, R('violet', 3));
    b.ellipse(4, h - 14, w - 12, 10, R('violet', 4));
    // Sign.
    b.rect(39, 6, 2, h - 14, R('wood', 2));
    b.hline(36, h - 9, 8, R('wood', 1));
    b.ellipse(28, 0, 22, 13, R('wood', 1));
    b.ellipse(29, 1, 20, 11, R('plaster', 5));
    b.set(37, 12, R('plaster', 5)).set(38, 12, R('plaster', 5));
    for (const dx of [33, 38, 43]) b.rect(dx, 5, 2, 2, R('roofB', 3));
    // Wingback armchair.
    const y = h - 36;
    b.ellipse(3, y, 24, 14, R('crimson', 2));
    b.ellipse(4, y + 1, 22, 12, R('crimson', 3));
    b.rect(3, y + 7, 24, 10, R('crimson', 3));
    b.hline(8, y + 2, 14, R('crimson', 5));
    for (const ax of [1, 24]) {
      panel(b, ax, y + 12, 6, 18, 'crimson', 2);
      b.hline(ax + 1, y + 13, 4, R('crimson', 4));
    }
    b.rect(7, y + 14, 17, 14, R('crimson', 4));
    b.rect(8, y + 15, 15, 6, R('crimson', 5));
    b.hline(8, y + 21, 15, R('crimson', 3));
    b.rect(2, y + 30, 3, 3, R('wood', 1));
    b.rect(25, y + 30, 3, 3, R('wood', 1));
    // Globe.
    b.vline(w - 9, h - 22, 10, R('wood', 2));
    b.hline(w - 13, h - 12, 9, R('wood', 2));
    b.ellipse(w - 16, h - 36, 14, 14, R('water', 5));
    blob(b, w - 14, h - 33, 5, 4, 'grass', 4);
    blob(b, w - 9, h - 28, 4, 3, 'grass', 4);
    b.set(w - 12, h - 33, R('water', 7));
    line(b, w - 17, h - 30, w - 3, h - 30, R('gold', 4));
  };
}

/** A book cart with two shelves. */
function cart(w: number, h: number) {
  return (b: PixelBuffer) => {
    b.rect(0, 0, w, 3, R('wood', 5));
    b.rect(0, 3, w, h - 6, R('wood', 1));
    books(b, 1, w - 1, 9, 6, 77);
    books(b, 1, w - 1, h - 4, 5, 78);
    b.hline(0, 9, w, R('wood', 4));
    for (const x of [1, w - 3]) b.rect(x, h - 3, 2, 3, R('metal', 2));
  };
}

export function buildLibrary(d: Interior): InteriorArt {
  const b = new PixelBuffer(d.width, d.height);
  const p = Object.fromEntries(d.points.map((q) => [q.id, q.box]));

  backWall(b, d);
  // Side walls: dark panelling with sconces.
  for (const x of [0, 308]) {
    b.rect(x, 0, 12, d.height, R('wood', 1));
    b.vline(x === 0 ? 11 : 308, 0, d.height, R('wood', 3));
    for (let y = 8; y < d.height; y += 24) b.hline(x, y, 12, R('wood', 0));
  }
  for (const [x, y] of [[6, 90], [314, 90], [6, 150], [314, 150]] as const) {
    b.rect(x - 2, y, 4, 5, R('gold', 3));
    b.ellipse(x - 2, y - 5, 4, 5, R('molten', 6));
    b.set(x - 1, y - 4, R('molten', 7));
  }

  floor(b, 62, 190);
  runner(b, 146, 96, 28, 94);
  windowLight(b, 160, 62, 150);

  // Front wall with the door and a doormat.
  b.rect(0, 190, d.width, 10, R('wood', 1));
  b.hline(0, 190, d.width, R('wood', 4));
  b.rect(148, 190, 24, 10, R('wood', 3));
  b.rect(150, 186, 20, 8, R('wheat', 3));
  for (let x = 151; x < 169; x += 2) b.vline(x, 187, 6, R('wheat', 2));
  b.vline(147, 188, 12, R('stone', 5));
  b.vline(172, 188, 12, R('stone', 5));

  // Odds and ends on the floor.
  bookPile(b, 92, 72, 4, 3);
  bookPile(b, 286, 72, 3, 5);
  bookPile(b, 120, 182, 2, 6);
  candle(b, 196, 184);

  // Props, with their shadows on the floor.
  const props: InteriorProp[] = [];
  const add = (r: Rect, baseY: number, paint: (q: PixelBuffer) => void) => {
    shadow(b, r.x - 2, baseY - 6, r.w + 6, 10);
    props.push(prop(r, baseY, paint));
  };
  add({ x: 130, y: 76, w: 60, h: 20 }, 96, counter(60, 20));
  add({ x: p.desk!.x, y: p.desk!.y, w: p.desk!.w, h: p.desk!.h }, p.desk!.y + p.desk!.h, carrel(p.desk!.w, p.desk!.h));
  add({ x: p.board!.x, y: p.board!.y, w: p.board!.w, h: p.board!.h }, p.board!.y + p.board!.h, mapTable(p.board!.w, p.board!.h));
  add({ x: 96, y: 110, w: 48, h: 42 }, 152, stack(48, 42, 31));
  add({ x: 176, y: 110, w: 48, h: 42 }, 152, stack(48, 42, 67));
  add({ x: 228, y: 146, w: 24, h: 18 }, 164, cart(24, 18));
  add({ x: p.archive!.x, y: p.archive!.y, w: p.archive!.w, h: p.archive!.h }, p.archive!.y + p.archive!.h, catalogue(p.archive!.w, p.archive!.h));
  add({ x: p.english!.x, y: p.english!.y, w: p.english!.w, h: p.english!.h }, p.english!.y + p.english!.h, nook(p.english!.w, p.english!.h));

  const lights: Light[] = [
    { x: 160, y: 84, radius: 70, intensity: 0.6, color: DAY },
    { x: 160, y: 24, radius: 30, intensity: 0.5, color: DAY },
    { x: 56, y: 40, radius: 40, intensity: 0.55, color: WARM },
    { x: 264, y: 40, radius: 40, intensity: 0.55, color: WARM },
    { x: p.desk!.x + 56, y: p.desk!.y + 14, radius: 50, intensity: 0.9, color: WARM },
    { x: p.board!.x + 4, y: p.board!.y + 6, radius: 40, intensity: 0.6, color: WARM },
    { x: p.archive!.x + p.archive!.w - 7, y: p.archive!.y + 4, radius: 34, intensity: 0.5, color: WARM },
    { x: 197, y: 182, radius: 26, intensity: 0.45, color: WARM },
    { x: 14, y: 90, radius: 30, intensity: 0.4, color: WARM },
    { x: 306, y: 90, radius: 30, intensity: 0.4, color: WARM },
    { x: 14, y: 150, radius: 30, intensity: 0.4, color: WARM },
    { x: 306, y: 150, radius: 30, intensity: 0.4, color: WARM },
  ];
  return { base: b, props, lights, grade: { ambient: -1, tint: [1.05, 0.98, 0.9], lightSteps: 3, glow: 0.2 } };
}

/** The Scholar: an old mentor in a violet robe with a gilt sash, a white beard and a book. 18×28. */
const LEGEND: Readonly<Record<string, string>> = {
  k: 'ink1', V: 'violet2', v: 'violet3', W: 'violet4', w: 'violet5',
  Y: 'gold4', y: 'gold3', h: 'skin4', H: 'skin3', E: 'ink0', g: 'gold5',
  s: 'plaster5', S: 'plaster4', B: 'crimson3', b: 'crimson2', p: 'plaster5', n: 'dirt2',
};

const SCHOLAR = [
  '.......kkkk.......',
  '.....kkVVVVkk.....',
  '....kVvWWWWvVk....',
  '....kvWWwwWWvkY...',
  '...kkkkkkkkkkkkY..',
  '....khhhhhhhhHk...',
  '....kgEghhgEgHk...',
  '....khhhhHhhhHk...',
  '....ksshhhhhsHk...',
  '....kssssssssSk...',
  '...kVsssssssSSVk..',
  '..kVvWssssssSWvVk.',
  '..kvWWWsssSSWWWvk.',
  '.kvWWWWWSSWWWWWvk.',
  '.kvWWBBBBBBBWWWvk.',
  '.khWWBppppbBWWWhk.',
  '.khWWBppppbBWWWhk.',
  '.kvWWBBBBBBBWWWvk.',
  '.kvWWWWWYWWWWWWvk.',
  '.kvWWWWYyYWWWWWvk.',
  '.kvWWWWWYWWWWWWvk.',
  '.kvWWWWWWWWWWWWvk.',
  '.kVvWWWWWWWWWWvVk.',
  '.kVVvWWWWWWWWvVVk.',
  '.kVVVvvvvvvvvVVVk.',
  '..kVVVVVVVVVVVVk..',
  '...kknnkkkknnkk...',
  '....kkk....kkk....',
];

function grid(rows: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(rows[0]!.length, rows.length);
  rows.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && b.set(x, y, R(LEGEND[c]!.replace(/\d$/, ''), Number(LEGEND[c]!.at(-1))))));
  return b;
}

/** Idle frames: standing, breathing (head dips), blinking, turning a page. */
export function scholarFrames(): PixelBuffer[] {
  const stand = SCHOLAR;
  const breathe = ['..................', ...stand.slice(0, 9), ...stand.slice(10)];
  const blink = stand.map((r, i) => (i === 6 ? '....kghghhghgHk...' : r));
  const page = stand.map((r, i) => (i === 14 ? '.kvWWBBBBBBBpWWvk.' : i === 15 ? '.khWWBpppppBWWWhk.' : r));
  return [stand, breathe, stand, blink, stand, breathe, page, page].map(grid);
}

export const SCHOLAR_W = 18;
export const SCHOLAR_H = 28;
