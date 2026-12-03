import type { Interior } from '../../../content/interiors';
import { bayer, hash2 } from '../../noise';
import { rampNameOf, rampStepOf } from '../../palette';
import { PixelBuffer } from '../../pixel';
import type { Grade, Light } from '../compose';
import { blob, line, panel, R } from '../kit';

/**
 * The Great Library of World 01, seen from above in the same 3/4 view and
 * palette as the region maps: a panelled back wall with tall shelves and two
 * windows, a plank floor with light falling in from the windows, a red rug,
 * and warm lamps. The interactive furniture is drawn where the interior's
 * points are, so art and data line up; the rest is decoration.
 */
export interface InteriorArt {
  readonly base: PixelBuffer;
  readonly lights: readonly Light[];
  readonly grade: Grade;
}

const WARM = [255, 190, 110] as const;
const DAY = [210, 225, 255] as const;
const BOOKS = ['crimson', 'roofB', 'cloth', 'gold', 'violet', 'grass', 'brick', 'wheat'] as const;

/** A shelf of book spines between x0 and x1, standing on row `y` (the shelf board), `h` tall. */
function books(b: PixelBuffer, x0: number, x1: number, y: number, h: number, seed: number): void {
  let x = x0;
  while (x < x1) {
    const w = 1 + Math.floor(hash2(x, y, seed) * 3);
    const tall = h - Math.floor(hash2(y, x, seed + 1) * 3);
    if (hash2(x, y, seed + 2) < 0.08) {
      x += 2; // a gap
      continue;
    }
    const ramp = BOOKS[Math.floor(hash2(x, y, seed + 3) * BOOKS.length)]!;
    const base = ramp === 'gold' || ramp === 'wheat' ? 2 : 3;
    b.rect(x, y - tall, Math.min(w, x1 - x), tall, R(ramp, base));
    b.vline(x, y - tall, tall, R(ramp, base + 1));
    if (tall > 4) b.hline(x, y - tall + 2, Math.min(w, x1 - x), R('gold', 4)); // gilt band
    x += w;
  }
}

/** A tall bookcase against the wall. */
function bookcase(b: PixelBuffer, x: number, y: number, w: number, h: number, seed: number): void {
  panel(b, x, y, w, h, 'wood', 2);
  b.rect(x + 2, y + 2, w - 4, h - 4, R('wood', 0));
  const rows = Math.floor((h - 4) / 11);
  for (let i = 0; i < rows; i++) {
    const shelf = y + 2 + (i + 1) * 11 - 1;
    books(b, x + 2, x + w - 2, shelf, 9, seed + i * 7);
    b.hline(x + 2, shelf, w - 4, R('wood', 4));
  }
  b.hline(x, y, w, R('wood', 5)); // crown
  b.hline(x - 1, y + 1, w + 2, R('wood', 3));
}

function archedWindow(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  // Stone frame, sky, mullions and a lit sill.
  b.rect(x - 2, y + 4, w + 4, h - 2, R('stone', 4));
  b.ellipse(x - 2, y - 2, w + 4, 14, R('stone', 4));
  b.rect(x, y + 4, w, h - 6, R('water', 6));
  b.ellipse(x, y, w, 12, R('water', 6));
  for (let yy = y; yy < y + h - 2; yy++) for (let xx = x; xx < x + w; xx++) if (b.get(xx, yy) === R('water', 6) && (xx - x + yy - y) % 9 < 2) b.set(xx, yy, R('water', 7));
  // Distant hills through the glass.
  for (let xx = x; xx < x + w; xx++) {
    const top = y + h - 10 - Math.round(3 * Math.sin((xx - x) / 4));
    for (let yy = top; yy < y + h - 2; yy++) b.set(xx, yy, R('grass', yy > top + 3 ? 4 : 5));
  }
  b.vline(x + Math.floor(w / 2), y, h - 2, R('stone', 6));
  b.hline(x, y + Math.floor(h / 2), w, R('stone', 6));
  b.hline(x - 3, y + h - 2, w + 6, R('stone', 6));
  b.hline(x - 3, y + h - 1, w + 6, R('stone', 3));
}

/** Sunlight falling from a window across the floor (one ramp step lighter). */
function sunPatch(b: PixelBuffer, x: number, w: number, y0: number, y1: number): void {
  for (let y = y0; y < y1; y++) {
    const shift = Math.round((y - y0) * 0.45);
    const fade = (y - y0) / (y1 - y0);
    for (let xx = x + shift; xx < x + w + shift; xx++) {
      if (bayer(xx, y) < fade * 0.9) continue;
      const v = b.get(xx, y);
      const s = rampStep(v);
      if (s) b.set(xx, y, R(s.ramp, s.step + 1));
    }
  }
}

function rampStep(v: number): { ramp: string; step: number } | null {
  const step = rampStepOf(v);
  return step < 0 ? null : { ramp: rampNameOf(v), step };
}

/** A soft cast shadow on the floor: one ramp step darker, two in the core. */
function shadow(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) {
      const dx = (xx + 0.5 - (x + w / 2)) / (w / 2);
      const dy = (yy + 0.5 - (y + h / 2)) / (h / 2);
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      const s = rampStep(b.get(xx, yy));
      if (s) b.set(xx, yy, R(s.ramp, Math.max(0, s.step - (d < 0.45 ? 2 : 1))));
    }
}

function floor(b: PixelBuffer, y0: number, y1: number): void {
  for (let y = y0; y < y1; y++) {
    const row = Math.floor((y - y0) / 6);
    const seam = (y - y0) % 6 === 5;
    for (let x = 12; x < 308; x++) {
      const off = row % 2 ? 0 : 23;
      const joint = (x + off) % 46 === 0;
      let step = 3 + (hash2(Math.floor((x + off) / 46), row, 5) < 0.5 ? 0 : 1);
      if (seam || joint) step -= 1;
      else if (hash2(x, y, 9) < 0.05) step -= 1; // grain
      b.set(x, y, R('wood', step));
    }
  }
}

function rug(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  b.rect(x, y, w, h, R('crimson', 2));
  b.rect(x + 2, y + 2, w - 4, h - 4, R('gold', 3));
  b.rect(x + 4, y + 4, w - 8, h - 8, R('crimson', 3));
  b.rect(x + 8, y + 8, w - 16, h - 16, R('crimson', 2));
  b.rect(x + 9, y + 9, w - 18, h - 18, R('crimson', 3));
  // A diamond medallion and a repeating border motif.
  const cx = x + w / 2;
  const cy = y + h / 2;
  for (let yy = y + 10; yy < y + h - 10; yy++) for (let xx = x + 10; xx < x + w - 10; xx++) {
    const d = Math.abs(xx + 0.5 - cx) / (w / 2 - 14) + Math.abs(yy + 0.5 - cy) / (h / 2 - 14);
    if (d < 1 && d > 0.86) b.set(xx, yy, R('gold', 4));
    else if (d < 0.5 && d > 0.36) b.set(xx, yy, R('gold', 3));
    else if (d < 0.14) b.set(xx, yy, R('gold', 5));
  }
  for (let xx = x + 6; xx < x + w - 6; xx += 6) b.set(xx, y + 6, R('gold', 4)).set(xx, y + h - 7, R('gold', 4));
  for (let yy = y + 6; yy < y + h - 6; yy += 6) b.set(x + 6, yy, R('gold', 4)).set(x + w - 7, yy, R('gold', 4));
  // Fringe.
  for (let xx = x; xx < x + w; xx += 2) b.set(xx, y - 1, R('wheat', 4)).set(xx, y + h, R('wheat', 4));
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

function plant(b: PixelBuffer, x: number, y: number, seed: number): void {
  b.rect(x - 4, y - 6, 8, 6, R('brick', 4));
  b.hline(x - 5, y - 7, 10, R('brick', 5));
  for (let i = 0; i < 5; i++) blob(b, x - 7 + i * 3 + Math.round(hash2(i, seed) * 2), y - 16 + Math.round(hash2(seed, i) * 4), 6, 7, 'leaf', 4);
}

function studyDesk(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  // Chair behind the desk.
  panel(b, x + w / 2 - 8, y, 16, 8, 'wood', 3);
  b.rect(x + w / 2 - 6, y + 2, 12, 4, R('crimson', 3));
  // Top and front of the desk.
  const top = y + 8;
  panel(b, x, top, w, h - 18, 'wood', 4);
  b.rect(x, top + h - 18, w, 8, R('wood', 2));
  b.hline(x, top + h - 18, w, R('wood', 1));
  b.vline(x + 2, top + h - 18, 10, R('wood', 1));
  b.vline(x + w - 3, top + h - 18, 10, R('wood', 1));
  b.rect(x + w / 2 - 6, top + h - 15, 12, 3, R('wood', 3)); // drawer
  b.set(x + w / 2, top + h - 14, R('gold', 4));
  // On the desk: an open book, a stack, paper, ink and a lamp.
  openBook(b, x + 26, top + 6);
  for (let i = 0; i < 3; i++) panel(b, x + 4 + i, top + 10 - i * 3, 14, 3, BOOKS[i]!, 3);
  b.rect(x + 44, top + 8, 9, 7, R('plaster', 5));
  b.hline(x + 45, top + 10, 6, R('plaster', 2));
  b.hline(x + 45, top + 12, 5, R('plaster', 2));
  b.rect(x + 55, top + 10, 3, 3, R('ink', 1));
  line(b, x + 57, top + 4, x + 60, top + 10, R('plaster', 5)); // quill
  // Lamp: brass foot, glowing glass.
  b.rect(x + 56, top + 1, 6, 3, R('gold', 3));
  b.ellipse(x + 55, top - 6, 8, 8, R('gold', 5));
  b.set(x + 57, top - 4, R('gold', 6));
}

function chalkboard(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  // Easel legs.
  line(b, x + 6, y + h - 14, x + 2, y + h, R('wood', 2));
  line(b, x + w - 7, y + h - 14, x + w - 3, y + h, R('wood', 2));
  line(b, x + w / 2, y + h - 14, x + w / 2, y + h - 2, R('wood', 1));
  // Frame and slate.
  panel(b, x, y, w, h - 12, 'wood', 4);
  b.rect(x + 2, y + 2, w - 4, h - 16, R('pine', 1));
  for (let yy = y + 2; yy < y + h - 14; yy++) for (let xx = x + 2; xx < x + w - 2; xx++) if (hash2(xx, yy, 3) < 0.06) b.set(xx, yy, R('pine', 2));
  const chalk = R('plaster', 5);
  const dim = R('plaster', 3);
  // A grid, two vectors and their sum.
  const ox = x + 8;
  const oy = y + h - 20;
  for (let i = 0; i <= 4; i++) {
    for (let k = 0; k < 24; k += 2) b.set(ox + k, oy - i * 5, dim);
    for (let k = 0; k < 20; k += 2) b.set(ox + i * 6, oy - k, dim);
  }
  line(b, ox, oy, ox + 18, oy - 6, chalk);
  line(b, ox, oy, ox + 6, oy - 16, R('neon', 5));
  line(b, ox, oy, ox + 22, oy - 20, R('gold', 5));
  b.set(ox + 17, oy - 7, chalk).set(ox + 17, oy - 5, chalk);
  // A 2×2 matrix in brackets.
  const mx = x + w - 20;
  const my = y + 8;
  b.vline(mx, my, 11, chalk).hline(mx, my, 2, chalk).hline(mx, my + 10, 2, chalk);
  b.vline(mx + 12, my, 11, chalk).hline(mx + 11, my, 2, chalk).hline(mx + 11, my + 10, 2, chalk);
  for (const [dx, dy] of [[3, 2], [8, 2], [3, 7], [8, 7]] as const) b.rect(mx + dx, my + dy, 2, 2, chalk);
  // Chalk tray.
  b.hline(x + 2, y + h - 13, w - 4, R('wood', 5));
  b.hline(x + 8, y + h - 14, 3, chalk);
}

function archive(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  // Top surface, then a face of small card drawers with brass pulls.
  panel(b, x, y, w, 8, 'wood', 5);
  panel(b, x, y + 8, w, h - 8, 'wood', 3);
  const cols = 3;
  const rows = 4;
  const dw = Math.floor((w - 4) / cols);
  const dh = Math.floor((h - 12) / rows);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const dx = x + 2 + c * dw;
      const dy = y + 10 + r * dh;
      panel(b, dx, dy, dw - 1, dh - 1, 'wood', 2);
      b.rect(dx + 2, dy + 2, dw - 5, 2, R('plaster', 4)); // label card
      b.set(dx + Math.floor(dw / 2) - 1, dy + dh - 3, R('gold', 5));
    }
  // Scrolls and a candle on top.
  for (let i = 0; i < 3; i++) {
    b.rect(x + 4 + i * 6, y + 2 + (i % 2), 5, 3, R('wheat', 4));
    b.vline(x + 4 + i * 6, y + 2 + (i % 2), 3, R('wheat', 2));
  }
  candle(b, x + w - 8, y + 1);
}

function englishCorner(b: PixelBuffer, x: number, y: number): void {
  // A small round rug, an armchair, a globe and a sign with a speech bubble.
  b.ellipse(x + 4, y + 26, 44, 16, R('violet', 3));
  b.ellipse(x + 8, y + 28, 36, 12, R('violet', 4));
  // Armchair: a tall back, two arms and a cushion.
  b.ellipse(x + 3, y + 8, 24, 12, R('cloth', 3));
  b.rect(x + 3, y + 14, 24, 8, R('cloth', 3));
  b.hline(x + 7, y + 9, 16, R('cloth', 5));
  for (const ax of [x + 1, x + 24]) {
    panel(b, ax, y + 18, 6, 18, 'cloth', 2);
    b.hline(ax + 1, y + 19, 4, R('cloth', 4));
  }
  b.rect(x + 7, y + 20, 17, 14, R('cloth', 4));
  b.rect(x + 8, y + 21, 15, 6, R('cloth', 5));
  b.hline(x + 8, y + 27, 15, R('cloth', 3));
  b.rect(x + 2, y + 36, 3, 2, R('wood', 1));
  b.rect(x + 25, y + 36, 3, 2, R('wood', 1));
  // Globe on a stand.
  b.vline(x + 38, y + 28, 8, R('wood', 2));
  b.hline(x + 35, y + 36, 7, R('wood', 2));
  b.ellipse(x + 32, y + 16, 13, 13, R('water', 5));
  blob(b, x + 34, y + 18, 5, 4, 'grass', 4);
  blob(b, x + 38, y + 22, 4, 3, 'grass', 4);
  b.set(x + 35, y + 18, R('water', 7));
  // Sign: a speech bubble on a post, beside the chair.
  b.rect(x + 45, y + 4, 2, 30, R('wood', 2));
  b.hline(x + 42, y + 33, 8, R('wood', 1));
  x += 34;
  b.ellipse(x + 1, y - 13, 24, 14, R('wood', 1));
  b.ellipse(x + 2, y - 12, 22, 12, R('plaster', 5));
  b.set(x + 10, y - 1, R('plaster', 5)).set(x + 11, y - 1, R('plaster', 5));
  for (const dx of [7, 12, 17]) b.rect(x + dx, y - 7, 2, 2, R('roofB', 3));
}

function readingTable(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  b.ellipse(x - 1, y - 1, w + 2, h + 2, R('wood', 1));
  b.ellipse(x, y, w, h, R('wood', 4));
  b.ellipse(x + 2, y + 1, w - 4, h - 4, R('wood', 5));
  b.hline(x + 4, y + h - 1, w - 8, R('wood', 2));
  openBook(b, x + 6, y + 4);
  candle(b, x + w - 12, y + 3);
  panel(b, x - 6, y + 4, 7, 7, 'wood', 3);
  panel(b, x + w - 1, y + 4, 7, 7, 'wood', 3);
}

function lectern(b: PixelBuffer, x: number, y: number): void {
  b.rect(x + 5, y + 10, 4, 12, R('wood', 3));
  b.hline(x + 2, y + 22, 10, R('wood', 2));
  panel(b, x, y + 2, 14, 9, 'wood', 4);
  b.rect(x + 1, y + 3, 12, 6, R('plaster', 5));
  b.vline(x + 7, y + 3, 6, R('plaster', 2));
  candle(b, x + 15, y + 6);
}

export function buildLibrary(d: Interior): InteriorArt {
  const b = new PixelBuffer(d.width, d.height);
  const p = Object.fromEntries(d.points.map((q) => [q.id, q.box]));

  // Ceiling beam and panelled back wall.
  b.rect(0, 0, d.width, 6, R('wood', 0));
  b.hline(0, 5, d.width, R('wood', 1));
  for (let y = 6; y < 50; y++)
    for (let x = 12; x < 308; x++) {
      const plank = x % 10 === 0;
      b.set(x, y, R('wood', plank ? 1 : y > 38 ? 1 : 2 + (hash2(Math.floor(x / 10), 1, 4) < 0.5 ? 0 : 1)));
    }
  b.hline(12, 6, 296, R('gold', 3));
  b.hline(12, 38, 296, R('wood', 4));
  b.hline(12, 39, 296, R('wood', 0));
  for (let x = 16; x < 304; x += 22) b.rect(x, 42, 18, 6, R('wood', 2));
  b.rect(12, 50, 296, 6, R('wood', 1));
  b.hline(12, 50, 296, R('wood', 3));

  // Windows, a framed map between them, and smaller shelves.
  archedWindow(b, 104, 10, 26, 30);
  archedWindow(b, 190, 10, 26, 30);
  panel(b, 140, 12, 38, 22, 'gold', 3);
  b.rect(142, 14, 34, 18, R('wheat', 5));
  for (let y = 14; y < 32; y++) for (let x = 142; x < 176; x++) if (hash2(x, y, 11) < 0.12) b.set(x, y, R('wheat', 4));
  b.ellipse(146, 17, 12, 8, R('grass', 5));
  b.ellipse(160, 22, 12, 8, R('sand', 3));
  b.ellipse(150, 24, 8, 6, R('water', 6));
  line(b, 148, 20, 168, 26, R('crimson', 3));
  bookcase(b, 222, 8, 14, 42, 41);
  bookcase(b, 296, 8, 12, 42, 53);

  // Side walls: dark pillars with sconces.
  for (const x of [0, 308]) {
    b.rect(x, 0, 12, d.height, R('wood', 1));
    b.vline(x === 0 ? 11 : 308, 0, d.height, R('wood', 3));
    for (let y = 8; y < d.height; y += 24) b.hline(x, y, 12, R('wood', 0));
  }
  for (const [x, y] of [[6, 70], [314, 70], [6, 130], [314, 130]] as const) {
    b.rect(x - 2, y, 4, 5, R('gold', 3));
    b.ellipse(x - 2, y - 5, 4, 5, R('molten', 6));
    b.set(x - 1, y - 4, R('molten', 7));
  }

  // Floor, sunlight from the windows, the rug.
  floor(b, 56, 190);
  rug(b, 104, 100, 112, 66);
  sunPatch(b, 104, 26, 56, 118);
  sunPatch(b, 190, 26, 56, 118);

  // Front wall with the door gap and a doormat.
  b.rect(0, 190, d.width, 10, R('wood', 1));
  b.hline(0, 190, d.width, R('wood', 4));
  b.rect(148, 190, 24, 10, R('wood', 3));
  b.rect(150, 186, 20, 8, R('wheat', 3));
  for (let x = 151; x < 169; x += 2) b.vline(x, 187, 6, R('wheat', 2));
  b.vline(147, 188, 12, R('stone', 5));
  b.vline(172, 188, 12, R('stone', 5));

  // Shadows under the furniture, then the furniture, where the points are.
  shadow(b, p.desk!.x - 2, p.desk!.y + 26, p.desk!.w + 6, 16);
  shadow(b, p.archive!.x - 6, p.archive!.y + 36, p.archive!.w + 6, 12);
  shadow(b, p.board!.x, p.board!.y + p.board!.h - 6, p.board!.w + 4, 10);
  shadow(b, 222, 170, 54, 12);
  shadow(b, 146, 68, 44, 12);
  shadow(b, p.english!.x, p.english!.y + 36, 40, 10);
  // The interactive furniture, where the points are.
  bookcase(b, p.bookshelf!.x, p.bookshelf!.y, p.bookshelf!.w, p.bookshelf!.h, 17);
  line(b, p.bookshelf!.x + p.bookshelf!.w - 10, p.bookshelf!.y + 4, p.bookshelf!.x + p.bookshelf!.w - 2, p.bookshelf!.y + 52, R('wood', 4)); // ladder
  line(b, p.bookshelf!.x + p.bookshelf!.w - 6, p.bookshelf!.y + 4, p.bookshelf!.x + p.bookshelf!.w + 2, p.bookshelf!.y + 52, R('wood', 4));
  for (let k = 8; k < 50; k += 6) b.hline(p.bookshelf!.x + p.bookshelf!.w - 9 + Math.round(k / 6), p.bookshelf!.y + k, 4, R('wood', 5));
  lectern(b, 172, 54);
  studyDesk(b, p.desk!.x, p.desk!.y, p.desk!.w, p.desk!.h);
  chalkboard(b, p.board!.x, p.board!.y, p.board!.w, p.board!.h);
  archive(b, p.archive!.x, p.archive!.y, p.archive!.w, p.archive!.h);
  englishCorner(b, p.english!.x, p.english!.y + 10);
  readingTable(b, 226, 158, 44, 18);

  // Odds and ends.
  plant(b, 296, 186, 1);
  plant(b, 100, 66, 2);
  for (let i = 0; i < 4; i++) panel(b, 20 + i * 5, 58 + (i % 2), 4, 3, BOOKS[i + 2]!, 3); // books left on the floor
  candle(b, 90, 186);

  const lights: Light[] = [
    { x: p.desk!.x + 59, y: p.desk!.y + 6, radius: 54, intensity: 0.95, color: WARM },
    { x: 186, y: 58, radius: 34, intensity: 0.6, color: WARM },
    { x: 262, y: 160, radius: 40, intensity: 0.6, color: WARM },
    { x: 300, y: 104, radius: 30, intensity: 0.45, color: WARM },
    { x: 117, y: 70, radius: 60, intensity: 0.55, color: DAY },
    { x: 203, y: 70, radius: 60, intensity: 0.55, color: DAY },
    { x: 14, y: 70, radius: 34, intensity: 0.45, color: WARM },
    { x: 306, y: 70, radius: 34, intensity: 0.45, color: WARM },
    { x: 14, y: 130, radius: 34, intensity: 0.45, color: WARM },
    { x: 306, y: 130, radius: 34, intensity: 0.45, color: WARM },
    { x: 92, y: 182, radius: 26, intensity: 0.4, color: WARM },
  ];
  return { base: b, lights, grade: { ambient: -1, tint: [1.05, 0.98, 0.9], lightSteps: 3, glow: 0.2 } };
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
