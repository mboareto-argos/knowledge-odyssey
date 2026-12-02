import { PixelBuffer } from '../pixel';
import { blob, cylinder, door, finish, hipRoof, line, masonry, panel, R, windowLit } from './kit';

/**
 * World 01 — The Foundations. Pastoral, scholarly: a great library,
 * an observatory on the hill, timber cottages, a windmill and fields,
 * ancient standing stones and the Mathematical Guardian's gate.
 */

const GLYPHS: Record<string, readonly string[]> = {
  pi: ['#####', '.#.#.', '.#.#.', '.#.#.', '.#..#'],
  sigma: ['#####', '.#...', '..#..', '.#...', '#####'],
  integral: ['...##', '..#..', '..#..', '..#..', '##...'],
  delta: ['..#..', '.#.#.', '.#.#.', '#...#', '#####'],
  infinity: ['.....', '.#.#.', '#.#.#', '.#.#.', '.....'],
  root: ['..###', '..#..', '#.#..', '.##..', '..#..'],
};

function glyph(b: PixelBuffer, name: string, x: number, y: number, c: number): void {
  GLYPHS[name]!.forEach((row, yy) => [...row].forEach((ch, xx) => ch === '#' && b.set(x + xx, y + yy, c)));
}

/** Main Quest — The Great Library. 76×68. */
export function library(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(76, 68);
  // Roof and central pediment.
  hipRoof(b, 0, 4, 76, 24, 'roofB', 3, 10);
  for (let row = 0; row < 16; row++) {
    const half = Math.round(4 + row * 0.9);
    for (let x = 38 - half; x < 38 + half; x++) b.set(x, 11 + row, R('stone', x < 38 ? 6 : 5));
  }
  line(b, 38 - 4, 11, 38 - 18, 26, R('stone', 7));
  line(b, 37 + 4, 11, 37 + 18, 26, R('stone', 3));
  // Medallion: an open book in gold.
  b.ellipse(32, 14, 12, 10, R('gold', 3));
  b.ellipse(33, 15, 10, 8, R('gold', 4));
  b.rect(34, 17, 4, 4, R('plaster', 5)).rect(38, 17, 4, 4, R('plaster', 4));
  b.vline(37, 17, 4, R('gold', 2)).vline(38, 17, 4, R('gold', 2));
  // Dormers.
  for (const dx of [12, 56]) {
    b.rect(dx, 12, 9, 8, R('plaster', 4));
    windowLit(b, dx + 3, 14, 3, 4, lit, 'wood');
    hipRoof(b, dx - 2, 7, 13, 6, 'roofB', 2, 3);
  }
  // Entablature with dentils.
  b.rect(2, 27, 72, 4, R('stone', 5));
  b.hline(2, 27, 72, R('stone', 7));
  for (let x = 3; x < 73; x += 3) b.set(x, 30, R('stone', 2));
  // Walls.
  masonry(b, 4, 31, 68, 29, 'stone', 5, 7);
  b.rect(4, 56, 68, 4, R('stone', 3));
  b.hline(4, 56, 68, R('stone', 5));
  // Grand arched windows.
  for (const wx of [9, 59]) {
    windowLit(b, wx, 37, 8, 12, lit, 'stone');
    b.hline(wx + 1, 35, 6, R('stone', 2)).hline(wx + 2, 34, 4, R('stone', 2));
    b.hline(wx + 1, 36, 6, lit ? R('gold', 5) : R('roofB', 2));
  }
  // Banners.
  for (const bx of [20, 53]) {
    b.rect(bx, 33, 4, 14, R('crimson', 3));
    b.vline(bx, 33, 14, R('crimson', 4));
    b.set(bx + 1, 46, 0).set(bx + 2, 46, 0).set(bx + 2, 45, 0);
    b.set(bx + 1, 37, R('gold', 4)).set(bx + 2, 37, R('gold', 4)).set(bx + 1, 38, R('gold', 4));
  }
  // Columns.
  for (const cx of [25, 31, 41, 47]) {
    cylinder(b, cx, 32, 4, 24, 'stone', 5);
    b.rect(cx - 1, 31, 6, 2, R('stone', 6));
    b.rect(cx - 1, 55, 6, 2, R('stone', 3));
  }
  // Doorway with warm light spilling out.
  b.rect(34, 40, 8, 16, R('ink', 1));
  b.hline(35, 39, 6, R('ink', 1)).hline(36, 38, 4, R('ink', 1));
  if (lit) {
    b.rect(35, 44, 6, 12, R('gold', 3));
    b.rect(36, 46, 4, 10, R('gold', 4));
    b.vline(38, 48, 8, R('gold', 5));
  } else door(b, 34, 40, 8, 16);
  // Stairs.
  for (let s = 0; s < 3; s++) {
    const w = 26 + s * 6;
    const x = 38 - w / 2;
    const y = 60 + s * 3 - 1;
    b.rect(x, y, w, 3, R('stone', 4));
    b.hline(x, y, w, R('stone', 6));
    b.hline(x, y + 2, w, R('stone', 3));
  }
  return finish(b);
}

/** Main Quest — The Observatory. 52×80. */
export function observatory(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(52, 80);
  // Tower.
  cylinder(b, 10, 34, 32, 40, 'stone', 4);
  for (let y = 38; y < 74; y += 5) {
    for (let x = 10; x < 42; x++) b.shift(x, y, -1);
    for (let x = 10 + ((y / 5) % 2 ? 4 : 0); x < 42; x += 8) b.shift(x, y - 2, -1);
  }
  b.rect(8, 72, 36, 6, R('stone', 3));
  b.hline(8, 72, 36, R('stone', 5));
  door(b, 22, 60, 8, 13);
  b.rect(21, 58, 10, 2, R('stone', 6));
  windowLit(b, 14, 46, 3, 7, lit, 'stone');
  windowLit(b, 35, 46, 3, 7, lit, 'stone');
  // Balcony.
  b.rect(5, 31, 42, 4, R('wood', 3));
  b.hline(5, 31, 42, R('wood', 5));
  b.hline(5, 34, 42, R('wood', 1));
  for (let x = 6; x < 47; x += 5) b.vline(x, 27, 4, R('wood', 4));
  b.hline(5, 27, 42, R('wood', 4));
  // Copper dome with ribs.
  blob(b, 8, 6, 36, 30, 'cloth', 3);
  b.rect(8, 28, 36, 4, 0);
  for (const rx of [17, 26, 35]) {
    for (let y = 7; y < 28; y++) if (b.isSolid(rx, y)) b.shift(rx, y, -2);
  }
  // Open slit.
  b.rect(24, 9, 5, 19, R('ink', 1));
  if (lit) b.rect(25, 16, 3, 12, R('gold', 3)).vline(26, 18, 10, R('gold', 4));
  // Telescope.
  for (let i = 0; i < 20; i++) {
    const x = 27 + i;
    const y = 18 - Math.round(i * 0.75);
    b.set(x, y, R('gold', 3)).set(x, y - 1, R('gold', 5)).set(x, y + 1, R('gold', 2));
  }
  b.rect(45, 1, 3, 4, R('gold', 4));
  b.set(26, 4, R('gold', 4)).set(26, 5, R('gold', 3)).set(26, 3, R('gold', 5));
  return finish(b);
}

/** Side Quest — timber cottage. 46×46. */
export function cottage(lit: boolean, roof = 'roofR'): PixelBuffer {
  const b = new PixelBuffer(46, 46);
  // Chimney.
  b.rect(30, 1, 6, 12, R('stone', 4));
  b.vline(30, 1, 12, R('stone', 5));
  b.rect(29, 0, 8, 2, R('stone', 6));
  hipRoof(b, 1, 5, 44, 19, roof, 3, 7);
  // Walls.
  b.rect(6, 23, 34, 20, R('plaster', 4));
  b.rect(6, 23, 34, 2, R('plaster', 2)); // under-eave shadow
  for (const x of [6, 22, 39]) b.vline(x, 23, 20, R('wood', 2));
  for (const y of [32, 42]) b.hline(6, y, 34, R('wood', 2));
  line(b, 7, 31, 13, 25, R('wood', 2));
  line(b, 38, 31, 32, 25, R('wood', 2));
  for (const wx of [10, 29]) {
    windowLit(b, wx, 26, 5, 5, lit);
    b.rect(wx - 1, 33, 7, 2, R('wood', 3));
    for (let i = 0; i < 7; i += 2) b.set(wx - 1 + i, 32, R(i % 4 ? 'gold' : 'rose', 4));
  }
  door(b, 19, 31, 7, 12);
  b.rect(17, 43, 11, 2, R('stone', 4));
  b.hline(17, 43, 11, R('stone', 6));
  return finish(b);
}

/** Quest notice board. 18×24. */
export function noticeBoard(): PixelBuffer {
  const b = new PixelBuffer(20, 24);
  b.vline(3, 6, 18, R('wood', 3)).vline(16, 6, 18, R('wood', 2));
  panel(b, 1, 6, 18, 12, 'wood', 3);
  b.rect(3, 8, 5, 6, R('plaster', 5));
  b.rect(9, 9, 4, 5, R('wheat', 5));
  b.rect(14, 8, 3, 4, R('plaster', 4));
  b.hline(4, 10, 3, R('stone', 3)).hline(4, 12, 2, R('stone', 3));
  b.set(5, 8, R('crimson', 4)).set(10, 9, R('crimson', 4));
  hipRoof(b, 0, 2, 20, 5, 'roofR', 3, 3);
  return finish(b);
}

/** Windmill tower (sails are a separate animated sprite). 44×72. */
export function windmill(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(44, 72);
  for (let y = 24; y < 70; y++) {
    const half = 9 + ((y - 24) / 46) * 6;
    const x0 = Math.round(22 - half);
    const x1 = Math.round(22 + half);
    for (let x = x0; x < x1; x++) {
      const u = (x - x0) / (x1 - x0);
      b.set(x, y, R('plaster', u < 0.2 ? 5 : u < 0.55 ? 4 : u < 0.8 ? 3 : 2));
    }
  }
  for (const y of [40, 56]) for (let x = 0; x < 44; x++) if (b.isSolid(x, y)) b.set(x, y, R('wood', 2)).set(x, y + 1, R('wood', 3));
  door(b, 18, 59, 8, 11);
  windowLit(b, 20, 45, 4, 5, lit);
  blob(b, 9, 10, 26, 18, 'roofR', 3);
  for (let x = 9; x < 35; x++) b.shift(x, 26, -2);
  b.rect(20, 6, 4, 6, R('wood', 3));
  return finish(b);
}

/** Windmill sails, one frame per 15° (four-fold symmetric). 60×60. */
export function windmillSails(frame: number): PixelBuffer {
  const b = new PixelBuffer(60, 60);
  const cx = 30;
  const cy = 30;
  const base = (frame * Math.PI) / 12;
  for (let k = 0; k < 4; k++) {
    const a = base + (k * Math.PI) / 2;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    // Lattice sail on one side of the arm.
    for (let t = 7; t <= 27; t++) {
      for (let o = 1; o <= 7; o++) {
        const x = Math.round(cx + ux * t - uy * o);
        const y = Math.round(cy + uy * t + ux * o);
        const grid = t % 4 === 0 || o === 7;
        b.set(x, y, grid ? R('wood', 2) : R('plaster', o < 3 ? 5 : 4));
      }
    }
    for (let t = 0; t <= 28; t++) b.set(Math.round(cx + ux * t), Math.round(cy + uy * t), R('wood', 1));
  }
  b.ellipse(cx - 3, cy - 3, 6, 6, R('wood', 3));
  b.set(cx - 1, cy - 1, R('wood', 5));
  return finish(b);
}

/** Discovery — standing stones with runes. 66×44. */
export function stoneCircle(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(66, 44);
  const runes = ['pi', 'sigma', 'integral', 'delta', 'infinity', 'root', 'pi', 'sigma'];
  const stones = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    return { x: 33 + Math.cos(a) * 26, y: 26 + Math.sin(a) * 11, i };
  }).sort((p, q) => p.y - q.y);
  // Altar first if it is behind; the circle is shallow so draw it mid-way.
  const altar = () => {
    b.rect(26, 25, 14, 7, R('stone', 3));
    b.rect(26, 25, 14, 2, R('stone', 5));
    b.rect(28, 22, 10, 4, R('plaster', 5));
    b.vline(33, 22, 4, R('plaster', 3));
    if (lit) b.set(30, 23, R('gold', 5)).set(35, 23, R('gold', 5));
  };
  let altarDone = false;
  for (const s of stones) {
    if (!altarDone && s.y > 26) {
      altar();
      altarDone = true;
    }
    const h = 14 + (s.i % 3) * 3;
    const w = 7;
    const x = Math.round(s.x - w / 2);
    const top = Math.round(s.y - h);
    for (let y = top; y < s.y; y++) {
      for (let xx = x; xx < x + w; xx++) {
        if (y === top && (xx === x || xx === x + w - 1)) continue;
        const u = (xx - x) / w;
        b.set(xx, y, R('stone', u < 0.3 ? 5 : u < 0.7 ? 4 : 3) );
      }
    }
    b.set(x + 1, top + 1, R('grass', 4)).set(x + 2, top, R('grass', 5)).set(x + 1, top + 2, R('grass', 3));
    glyph(b, runes[s.i]!, x + 1, top + 4, lit ? R('gold', 5) : R('stone', 2));
  }
  if (!altarDone) altar();
  return finish(b);
}

/** Challenge — the practice pavilion with a chalkboard. 58×46. */
export function practiceYard(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(58, 46);
  // Posts.
  for (const x of [4, 52]) cylinder(b, x, 12, 3, 32, 'wood', 3);
  // Chalkboard.
  panel(b, 8, 16, 26, 18, 'wood', 3);
  b.rect(10, 18, 22, 14, R('pine', 1));
  const chalk = R('plaster', lit ? 5 : 3);
  glyph(b, 'sigma', 11, 19, chalk);
  glyph(b, 'integral', 18, 19, chalk);
  b.hline(24, 21, 5, chalk);
  for (let x = 0; x < 18; x++) b.set(12 + x, 30 - Math.round(((x - 9) ** 2) / 12), chalk); // parabola
  b.vline(12, 25, 6, R('plaster', 2)).hline(12, 30, 18, R('plaster', 2));
  b.rect(14, 34, 6, 1, R('wood', 2));
  // Workbench with tools.
  b.rect(36, 28, 16, 3, R('wood', 4));
  b.hline(36, 28, 16, R('wood', 5));
  b.vline(37, 31, 8, R('wood', 2)).vline(50, 31, 8, R('wood', 2));
  b.rect(39, 25, 5, 3, R('metal', 5)).vline(41, 22, 3, R('wood', 3));
  b.hline(45, 27, 6, R('gold', 4));
  b.rect(40, 36, 9, 6, R('wood', 3));
  b.hline(40, 36, 9, R('wood', 5)).hline(40, 39, 9, R('metal', 4));
  // Thatched roof.
  hipRoof(b, 0, 0, 58, 14, 'wheat', 3, 5);
  return finish(b);
}

/** Checkpoint — camp: tent, banner and fire (frame 0–2). 52×42. */
export function camp(lit: boolean, frame = 0): PixelBuffer {
  const b = new PixelBuffer(52, 42);
  // Banner pole.
  b.vline(43, 2, 38, R('wood', 3)).vline(44, 2, 38, R('wood', 2));
  b.rect(42, 0, 4, 3, R('gold', 4));
  b.rect(45, 4, 7, 12, R('crimson', 3));
  b.vline(45, 4, 12, R('crimson', 4));
  b.set(48, 15, 0).set(49, 15, 0).set(48, 14, 0);
  b.set(47, 8, R('gold', 5)).set(48, 9, R('gold', 5)).set(49, 8, R('gold', 5)).set(48, 7, R('gold', 5));
  // Tent: front triangle + right slope.
  for (let row = 0; row < 24; row++) {
    const half = 1 + row * 0.55;
    for (let x = Math.round(14 - half); x <= Math.round(14 + half); x++) b.set(x, 10 + row, R('cloth', x < 14 ? 4 : 3));
    for (let x = Math.round(14 + half) + 1; x <= Math.round(14 + half) + 10 - Math.round(row * 0.1); x++) b.set(x, 10 + row, R('cloth', 2));
  }
  for (let row = 8; row < 24; row++) {
    const half = (row - 8) * 0.38;
    for (let x = Math.round(14 - half); x <= Math.round(14 + half); x++) b.set(x, 10 + row, lit ? R('gold', row > 18 ? 3 : 2) : R('ink', 1));
  }
  line(b, 14, 10, 14, 33, R('cloth', 5));
  // Fire.
  b.ellipse(26, 33, 14, 7, R('stone', 3));
  b.ellipse(28, 34, 10, 5, R('ink', 1));
  line(b, 28, 37, 37, 34, R('wood', 3));
  line(b, 28, 34, 37, 37, R('wood', 2));
  if (lit) {
    const flames = [
      ['...7...', '..767..', '.76567.', '.65456.', '..545..'],
      ['..7....', '..767..', '.7656..', '.65456.', '..545..'],
      ['....7..', '..767..', '..6567.', '.65456.', '..545..'],
    ][frame % 3]!;
    flames.forEach((r, y) => [...r].forEach((c, x) => c !== '.' && b.set(29 + x, 28 + y, R('molten', Number(c)))));
  }
  return finish(b);
}

/** Boss — the Mathematical Guardian's gate. 104×96. */
export function guardianGate(awake: boolean): PixelBuffer {
  const b = new PixelBuffer(104, 96);
  const eye = awake ? 'gold' : 'stone';
  // Pillars with glyph strips.
  for (const px of [6, 82]) {
    masonry(b, px, 34, 16, 58, 'stone', 4, px);
    b.rect(px + 4, 40, 8, 46, R('stone', 2));
    ['pi', 'sigma', 'integral', 'delta', 'root', 'infinity', 'pi'].forEach((g, i) => glyph(b, g, px + 6 - 1, 42 + i * 6, awake ? R('gold', 4) : R('stone', 4)));
    b.rect(px - 2, 30, 20, 5, R('stone', 5));
    b.hline(px - 2, 30, 20, R('stone', 7));
    b.rect(px - 2, 88, 20, 6, R('stone', 3));
  }
  // Lintel.
  masonry(b, 2, 26, 100, 10, 'stone', 5, 3);
  b.hline(2, 26, 100, R('stone', 7));
  for (let x = 3; x < 101; x += 4) b.set(x, 35, R('stone', 2));
  // The Guardian's head.
  blob(b, 30, 0, 44, 42, 'stone', 4);
  b.rect(30, 30, 44, 6, R('stone', 4));
  // Geometric crown.
  for (const [cx, h] of [[38, 8], [52, 12], [66, 8]] as const) {
    for (let r = 0; r < h; r++) for (let x = cx - Math.floor(r / 2); x <= cx + Math.floor(r / 2); x++) b.set(x, 2 + r - h + 6, R('stone', x < cx ? 6 : 4));
  }
  // Brow, eyes, mouth.
  b.rect(36, 14, 32, 3, R('stone', 2));
  b.hline(36, 14, 32, R('stone', 6));
  for (const ex of [40, 57]) {
    b.rect(ex, 18, 8, 4, R(eye, awake ? 5 : 1));
    b.hline(ex, 18, 8, R(eye, awake ? 6 : 0));
    if (awake) b.set(ex + 3, 19, R('gold', 6)).set(ex + 4, 19, R('gold', 6));
  }
  b.vline(52, 18, 8, R('stone', 2));
  b.rect(44, 28, 16, 2, R('stone', 1));
  // Gate opening with a sigil ring.
  b.rect(24, 36, 56, 56, R('ink', 1));
  b.ellipse(24, 30, 56, 16, R('ink', 1));
  b.ellipse(36, 44, 32, 32, R(eye, awake ? 4 : 2));
  b.ellipse(38, 46, 28, 28, R('ink', 1));
  glyph(b, 'sigma', 50, 58, R(eye, awake ? 5 : 2));
  for (let x = 26; x < 78; x += 5) b.vline(x, 40, 52, R('metal', 2));
  b.vline(24, 36, 56, R('stone', 2)).vline(25, 36, 56, R('stone', 1));
  b.vline(79, 36, 56, R('stone', 3));
  b.rect(24, 92, 56, 4, R('stone', 3));
  return finish(b);
}

/** Brazier on a stone plinth (light source). 14×22. */
export function brazier(lit: boolean, frame = 0): PixelBuffer {
  const b = new PixelBuffer(14, 22);
  panel(b, 3, 12, 8, 10, 'stone', 4);
  b.rect(1, 8, 12, 4, R('metal', 4));
  b.hline(1, 8, 12, R('metal', 6));
  if (lit) {
    const f = frame % 3;
    b.rect(3, 4 + (f === 1 ? 1 : 0), 8, 4, R('molten', 5));
    b.rect(5, 2 + f % 2, 4, 3, R('molten', 6));
    b.set(6 + (f === 2 ? 1 : 0), 1, R('molten', 7));
  }
  return finish(b);
}

/** Lamp post with a hanging lantern (light source). 10×28. */
export function lampPost(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(12, 30);
  b.vline(5, 4, 25, R('wood', 2)).vline(6, 4, 25, R('wood', 3));
  b.hline(5, 4, 5, R('wood', 3));
  b.rect(7, 6, 4, 6, R('metal', 3));
  b.rect(8, 7, 2, 4, lit ? R('gold', 5) : R('metal', 1));
  b.rect(3, 28, 6, 2, R('stone', 3));
  return finish(b);
}

export function fence(length: number): PixelBuffer {
  const b = new PixelBuffer(length, 12);
  b.hline(0, 3, length, R('wood', 4)).hline(0, 4, length, R('wood', 2));
  b.hline(0, 7, length, R('wood', 4)).hline(0, 8, length, R('wood', 2));
  for (let x = 1; x < length; x += 8) {
    b.rect(x, 1, 2, 11, R('wood', 3));
    b.set(x, 1, R('wood', 5));
  }
  return finish(b);
}

export function haystack(): PixelBuffer {
  const b = new PixelBuffer(20, 16);
  blob(b, 1, 2, 18, 13, 'wheat', 3);
  for (let i = 0; i < 12; i++) b.set(3 + ((i * 7) % 14), 4 + ((i * 5) % 9), R('wheat', 5));
  return finish(b);
}

export function barrel(): PixelBuffer {
  const b = new PixelBuffer(12, 14);
  cylinder(b, 1, 1, 10, 12, 'wood', 3);
  b.hline(1, 3, 10, R('metal', 4)).hline(1, 10, 10, R('metal', 4));
  b.ellipse(1, 0, 10, 4, R('wood', 4));
  b.ellipse(3, 1, 6, 2, R('wood', 2));
  return finish(b);
}

export function well(): PixelBuffer {
  const b = new PixelBuffer(24, 30);
  b.vline(3, 4, 16, R('wood', 3)).vline(20, 4, 16, R('wood', 2));
  hipRoof(b, 0, 0, 24, 7, 'roofR', 3, 3);
  b.hline(4, 9, 16, R('wood', 2));
  b.vline(12, 9, 6, R('wheat', 3));
  b.rect(10, 14, 4, 3, R('wood', 3));
  cylinder(b, 2, 18, 20, 10, 'stone', 4);
  b.ellipse(2, 16, 20, 6, R('stone', 5));
  b.ellipse(5, 17, 14, 4, R('water', 1));
  return finish(b);
}

/** Wooden bridge spanning `length` px horizontally. */
export function bridge(length: number): PixelBuffer {
  const b = new PixelBuffer(length, 18);
  for (let x = 0; x < length; x++) {
    const plank = x % 4 === 3;
    b.vline(x, 6, 8, R('wood', plank ? 2 : x % 8 < 4 ? 4 : 5));
    b.set(x, 13, R('wood', 1));
  }
  // Rails.
  for (const y of [2, 14]) {
    b.hline(0, y, length, R('wood', 4)).hline(0, y + 1, length, R('wood', 2));
    for (let x = 1; x < length; x += 10) b.rect(x, y - 1, 2, 4, R('wood', 3));
  }
  b.hline(0, 17, length, R('water', 1));
  return finish(b);
}

/** Stone stairs climbing a cliff face. */
export function cliffStairs(height: number, ramp = 'stone'): PixelBuffer {
  const b = new PixelBuffer(16, height);
  for (let y = 0; y < height; y += 3) {
    b.rect(1, y, 14, 3, R(ramp, 4));
    b.hline(1, y, 14, R(ramp, 6));
    b.hline(1, y + 2, 14, R(ramp, 2));
  }
  b.vline(0, 0, height, R(ramp, 2)).vline(15, 0, height, R(ramp, 1));
  return b;
}
