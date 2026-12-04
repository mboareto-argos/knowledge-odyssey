import type { Interior, Rect } from '../../../content/interiors';
import { rampNameOf, rampStepOf } from '../../palette';
import { PixelBuffer } from '../../pixel';
import type { Light } from '../compose';
import { line, masonry, R } from '../kit';
import type { InteriorArt, InteriorProp } from './library';

/**
 * The Cartographer's Cottage (docs/proposals/w1-cottage-adaptive.md, §4.1).
 *
 * The red-roofed cottage of the World 01 map seen from inside, on a rainy
 * afternoon: dark timbers and cream plaster, low beams, wide floorboards and
 * a braided rug. The cold light is the grey-blue of the big window, where the
 * rain runs down the glass; the warm light is the hearth in the corner. The
 * metaphor is in the room: a surveyor's chain and plumb bobs hang from the
 * beams, a rain gauge on the sill measures a different value every day, and
 * the maps are marked with their margins of error. Key colours: parchment
 * ochre, sepia ink, sealing-wax red and moss green.
 *
 * Every piece of furniture is drawn at its point's box (interiors.ts), so the
 * art and the stage line up; the stage itself does not change.
 */
const RAIN = [165, 185, 215] as const;
const FIRE = [255, 160, 80] as const;
const EMBER = [255, 120, 60] as const;

function rampStep(v: number): { ramp: string; step: number } | null {
  const step = rampStepOf(v);
  return step < 0 ? null : { ramp: rampNameOf(v), step };
}

/** Shift what is painted by `delta` steps inside a rectangle, where `keep(x, y)` says so. */
function shiftWhere(b: PixelBuffer, x: number, y: number, w: number, h: number, delta: number, keep: (x: number, y: number) => boolean = () => true): void {
  for (let yy = Math.max(0, Math.floor(y)); yy < Math.min(b.height, y + h); yy++)
    for (let xx = Math.max(0, Math.floor(x)); xx < Math.min(b.width, x + w); xx++) {
      if (!keep(xx, yy)) continue;
      const s = rampStep(b.get(xx, yy));
      if (s) b.set(xx, yy, R(s.ramp, s.step + delta));
    }
}

/** Darken softly under a piece of furniture: one step at the rim, two in the core. */
function shadow(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  const inside = (cx: number, cy: number, rx: number, ry: number) => (xx: number, yy: number) => ((xx + 0.5 - cx) / rx) ** 2 + ((yy + 0.5 - cy) / ry) ** 2 <= 1;
  shiftWhere(b, x, y, w, h, -1, inside(x + w / 2, y + h / 2, w / 2, h / 2));
  shiftWhere(b, x, y, w, h, -1, inside(x + w / 2, y + h / 2, w * 0.3, h * 0.25));
}

/** A deterministic 0..1 value per pixel, for texture. */
const hash = (x: number, y: number, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// ── Floor ──────────────────────────────────────────────────────────────────

function floor(b: PixelBuffer, d: Interior): void {
  // Wide floorboards running across the room, each a little different, with staggered joints and nails.
  const top = 56;
  for (let y = top; y < d.height; y++) {
    const plank = Math.floor((y - top) / 10);
    const row = (y - top) % 10;
    const joint = 30 + Math.floor(hash(plank, 1) * 50);
    const tone = hash(plank, 2) < 0.35 ? 4 : 3;
    for (let x = 12; x < 308; x++) {
      const piece = Math.floor((x + joint) / 78);
      const at = (x + joint) % 78;
      let step = tone + (hash(piece, plank, 3) < 0.3 ? -1 : 0);
      if (row === 9 || at === 0) step = 1;
      else if (row === 0) step += 1;
      else if (hash(x >> 2, y, plank) < 0.06) step -= 1; // grain
      b.set(x, y, R('wood', step));
      if ((at === 2 || at === 75) && (row === 3 || row === 6)) b.set(x, y, R('metal', 2)); // nails
    }
  }
  // Shade where the floor meets the walls.
  shiftWhere(b, 12, top, 296, 4, -1);
  shiftWhere(b, 12, top, 3, 140, -1);
  shiftWhere(b, 305, top, 3, 140, -1);

  // A braided oval rug between the drafting table and the door: crimson, parchment and moss.
  const cx = 160;
  const cy = 150;
  const bands = [
    ['crimson', 2],
    ['wheat', 3],
    ['crimson', 3],
    ['leaf', 3],
    ['wheat', 4],
    ['crimson', 3],
    ['wheat', 3],
    ['crimson', 4],
  ] as const;
  for (let y = cy - 26; y <= cy + 26; y++)
    for (let x = cx - 46; x <= cx + 46; x++) {
      const r = Math.hypot((x + 0.5 - cx) / 46, (y + 0.5 - cy) / 26);
      if (r > 1) continue;
      const band = Math.min(bands.length - 1, Math.floor((1 - r) * bands.length * 1.6));
      const centre = r < 0.32;
      const [ramp, step] = bands[band]!;
      // The braid: each ring is a strand twisted every couple of pixels, alternating ring to ring.
      const twist = ((x + (y >> 1) + band) >> 1) % 2 === 0 ? 1 : 0;
      b.set(x, y, centre ? R('crimson', 3 + (((x >> 1) + (y >> 1)) % 2)) : R(ramp, step + twist - (y > cy + 18 ? 1 : 0)));
    }

  // The doormat, with a fringe, and the threshold.
  const e = d.exit;
  b.rect(e.x - 2, e.y - 12, e.w + 4, 12, R('wheat', 2));
  for (let x = e.x - 2; x < e.x + e.w + 2; x++) {
    b.set(x, e.y - 12, R('wheat', 3));
    if (x % 2) b.set(x, e.y - 1, R('wheat', 1));
    for (let y = e.y - 10; y < e.y - 2; y += 2) if ((x + y) % 4 === 0) b.set(x, y, R('wheat', 3));
  }
  b.rect(e.x, e.y, e.w, e.h, R('wood', 1));
  b.hline(e.x, e.y, e.w, R('wood', 3));
}

// ── Walls ──────────────────────────────────────────────────────────────────

/** Cream plaster with a little texture. */
function plaster(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) {
      const n = hash(xx, yy, 7);
      b.set(xx, yy, R('plaster', n < 0.08 ? 3 : n > 0.95 ? 5 : 4));
    }
}

/** A dark timber, lit on its left edge. */
function timber(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  b.rect(x, y, w, h, R('wood', 1));
  b.vline(x, y, h, R('wood', 2));
  for (let yy = y; yy < y + h; yy += 7) if (hash(x, yy, 9) < 0.5) b.set(x + 1 + Math.floor(hash(yy, x) * (w - 1)), yy, R('wood', 0));
}

/** A brace across a plaster panel. */
function brace(b: PixelBuffer, x0: number, y0: number, x1: number, y1: number): void {
  for (let t = 0; t < 3; t++) line(b, x0 + t, y0, x1 + t, y1, R('wood', t === 0 ? 2 : 1));
}

function walls(b: PixelBuffer, d: Interior): void {
  // The back wall: plaster between timbers, a low beam above and a plate below.
  plaster(b, 0, 0, d.width, 56);
  for (const [x, w] of [[12, 4], [92, 4], [108, 4], [208, 4], [222, 4], [304, 4]] as const) timber(b, x, 0, w, 56);
  brace(b, 16, 50, 26, 10);
  brace(b, 88, 50, 82, 12);
  brace(b, 268, 50, 278, 30);
  timber(b, 0, 0, d.width, 6);
  b.hline(0, 6, d.width, R('wood', 0));
  // Beam ends, and the floor plate.
  for (const x of [40, 150, 250]) {
    b.rect(x, 0, 10, 8, R('wood', 2));
    b.hline(x, 7, 10, R('wood', 0));
    b.hline(x + 1, 0, 8, R('wood', 3));
  }
  timber(b, 0, 50, d.width, 6);
  b.hline(0, 50, d.width, R('wood', 3));

  // Plumb bobs on strings from the beam, between the board and the window, and by the pigeonholes.
  for (const [x, len] of [[99, 22], [104, 30], [216, 26]] as const) {
    b.vline(x, 7, len, R('plaster', 2));
    b.rect(x - 1, 7 + len, 3, 3, R('gold', 3));
    b.set(x - 1, 7 + len, R('gold', 5));
    b.set(x, 10 + len, R('gold', 2));
  }
  // A surveyor's chain coiled on a peg between the pigeonholes and the hearth.
  b.rect(272, 9, 3, 2, R('wood', 3));
  for (let a = 0; a < 64; a++) {
    const t = (a / 64) * Math.PI * 2;
    const x = Math.round(273 + Math.cos(t) * 4);
    const y = Math.round(18 + Math.sin(t) * 7);
    b.set(x, y, R('metal', a % 3 === 0 ? 6 : a % 3 === 1 ? 4 : 3));
  }
  for (let y = 25; y < 40; y++) b.set(276 + (y % 3 === 0 ? 1 : 0), y, R('metal', y % 2 ? 5 : 3));
  b.rect(275, 40, 3, 2, R('gold', 4)); // the brass handle

  // Side walls: dark timber with plaster panels, in shade.
  for (const x0 of [0, d.width - 12]) {
    b.rect(x0, 56, 12, d.height - 56, R('plaster', 2));
    b.rect(x0, 56, 12, 3, R('wood', 1));
    for (let y = 56; y < d.height; y += 46) b.rect(x0, y, 12, 4, R('wood', 1));
    b.vline(x0 === 0 ? 11 : d.width - 12, 56, d.height - 56, R('wood', 0));
  }
  // The front wall on each side of the door.
  const e = d.exit;
  for (const [x, w] of [[0, e.x], [e.x + e.w, d.width - e.x - e.w]] as const) {
    b.rect(x, 196, w, 12, R('wood', 1));
    b.hline(x, 196, w, R('wood', 3));
    b.hline(x, 197, w, R('wood', 2));
  }
  b.rect(e.x - 3, 192, 3, 16, R('wood', 2));
  b.rect(e.x + e.w, 192, 3, 16, R('wood', 2));
}

// ── Props ──────────────────────────────────────────────────────────────────

function prop(r: Rect, baseY: number, paint: (b: PixelBuffer) => void): InteriorProp {
  const buf = new PixelBuffer(r.w, r.h);
  paint(buf);
  return { buf, x: r.x, y: r.y, baseY };
}

/** The big window, three frames of rain running down the glass, with the sill and its rain gauge. */
const WINDOW: Rect = { x: 112, y: 6, w: 98, h: 46 };
function windowFrame(k: number): PixelBuffer {
  const b = new PixelBuffer(WINDOW.w, WINDOW.h);
  const gx = 5;
  const gy = 4;
  const gw = 88;
  const gh = 34;
  // The frame.
  b.rect(0, 0, WINDOW.w, 42, R('wood', 2));
  b.hline(0, 0, WINDOW.w, R('wood', 3));
  b.rect(2, 2, WINDOW.w - 4, 38, R('wood', 1));
  // Outside: a grey sky, a darker band of rain, and wet hills.
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw; x++) {
      const hill = 24 + Math.round(Math.sin((x + 6) / 11) * 3 + Math.sin(x / 5) * 1.2);
      let c: number;
      if (y > hill) c = R('pine', y > hill + 4 ? 1 : 2);
      else if (y > hill - 3 && hash(x, y, 11) < 0.5) c = R('smoke', 3);
      else c = R('smoke', y < 8 ? 5 : y < 18 ? 4 : 3);
      b.set(gx + x, gy + y, c);
    }
  // Rain streaks, falling a few pixels each frame.
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(hash(i, 1, 21) * gw);
    const len = 3 + Math.floor(hash(i, 2, 21) * 4);
    const y0 = (Math.floor(hash(i, 3, 21) * gh) + k * 6) % gh;
    for (let t = 0; t < len; t++) {
      const y = (y0 + t) % gh;
      b.set(gx + x, gy + y, R('smoke', t === len - 1 ? 6 : 5));
    }
  }
  // Drops that cling to the glass.
  for (let i = 0; i < 14; i++) {
    const x = Math.floor(hash(i, 4, 22) * gw);
    const y = Math.floor(hash(i, 5, 22 + (i % 3 === k ? 1 : 0)) * gh);
    b.set(gx + x, gy + y, R('smoke', 6));
  }
  // Mullions and transom.
  b.rect(gx + gw / 2 - 1, gy, 3, gh, R('wood', 2));
  b.vline(gx + gw / 2 - 1, gy, gh, R('wood', 3));
  b.rect(gx, gy + 14, gw, 2, R('wood', 2));
  for (const x of [gx + 22, gx + 66]) b.vline(x, gy, gh, R('wood', 1));
  // The sill.
  b.rect(0, 40, WINDOW.w, 4, R('wood', 4));
  b.hline(0, 40, WINDOW.w, R('wood', 5));
  b.hline(0, 43, WINDOW.w, R('wood', 1));
  // The rain gauge on the sill: a glass tube with today's water and its ticks.
  b.rect(80, 24, 5, 16, R('plaster', 5));
  b.rect(81, 25, 3, 14, R('smoke', 4));
  b.rect(81, 33, 3, 6, R('water', 5));
  b.set(81, 33, R('water', 7));
  for (let y = 26; y < 39; y += 3) b.set(84, y, R('ink', 1));
  b.rect(79, 23, 7, 1, R('metal', 4));
  // An inkwell and a folded chart on the sill.
  b.rect(12, 36, 4, 4, R('ink', 1));
  b.set(13, 36, R('metal', 6));
  b.rect(20, 37, 12, 3, R('sand', 4));
  b.hline(20, 37, 12, R('sand', 5));
  // Two short crimson curtains, tied back.
  for (const x of [2, WINDOW.w - 7]) {
    b.rect(x, 2, 5, 30, R('crimson', 3));
    b.vline(x + (x === 2 ? 0 : 4), 2, 30, R('crimson', 2));
    b.vline(x + 2, 2, 28, R('crimson', 4));
    b.rect(x, 20, 5, 2, R('wheat', 4));
  }
  return b;
}

/** The Tally Board: cork in a wooden frame, pins stacked in a histogram, a bell curve in sepia ink and tally marks. */
function tallyBoard(w: number, h: number) {
  return (b: PixelBuffer) => {
    b.rect(0, 0, w, h, R('wood', 2));
    b.hline(0, 0, w, R('wood', 3));
    b.vline(0, 0, h, R('wood', 3));
    for (let y = 3; y < h - 3; y++)
      for (let x = 3; x < w - 3; x++) b.set(x, y, R('sand', hash(x, y, 31) < 0.18 ? 2 : hash(x, y, 32) < 0.1 ? 4 : 3));
    // A paper label at the top.
    b.rect(16, 4, 24, 5, R('sand', 5));
    for (let x = 18; x < 38; x += 3) b.hline(x, 6, 2, R('wood', 1));
    b.set(28, 4, R('crimson', 4));
    // Pins: a histogram that piles up in the middle.
    const heights = [1, 2, 4, 6, 8, 7, 5, 3, 1, 0, 0];
    heights.forEach((n, i) => {
      for (let k = 0; k < n; k++) {
        const x = 7 + i * 4;
        const y = h - 8 - k * 3;
        b.set(x, y, R('crimson', 4));
        b.set(x, y - 1, R('crimson', 5));
        b.set(x + 1, y, R('crimson', 2));
      }
    });
    // The misread: one pin, alone, far out on the right.
    b.set(w - 7, h - 8, R('crimson', 4));
    b.set(w - 7, h - 9, R('crimson', 5));
    b.set(w - 6, h - 8, R('crimson', 2));
    // The bell curve, in sepia ink.
    for (let x = 5; x < 48; x++) {
      const t = (x - 25) / 8;
      const y = Math.round(h - 7 - 26 * Math.exp(-t * t / 2));
      b.set(x, y, R('wood', 1));
    }
    // Tally marks in the corner.
    for (let g = 0; g < 2; g++) {
      for (let i = 0; i < 4; i++) b.vline(w - 16 + g * 7 + i, 12, 5, R('wood', 1));
      line(b, w - 17 + g * 7, 17, w - 12 + g * 7, 12, R('wood', 1));
    }
  };
}

/** The Pigeonholes: a grid of cubbies with rolled charts, some sealed in red wax, one tied in moss green. */
function pigeonholes(w: number, h: number) {
  return (b: PixelBuffer) => {
    b.rect(0, 0, w, h, R('wood', 2));
    b.hline(0, 0, w, R('wood', 4));
    b.rect(0, 1, w, 2, R('wood', 3));
    const cols = 4;
    const rows = 4;
    const cw = Math.floor((w - 4) / cols);
    const ch = Math.floor((h - 6) / rows);
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const x = 2 + c * cw;
        const y = 4 + r * ch;
        b.rect(x + 1, y + 1, cw - 2, ch - 2, R('wood', 0));
        b.hline(x + 1, y + ch - 2, cw - 2, R('wood', 3));
        // Rolled charts, seen end-on.
        const n = 1 + Math.floor(hash(r, c, 41) * 3);
        for (let i = 0; i < n; i++) {
          const px = x + 2 + i * 3;
          const py = y + ch - 5 - (i % 2);
          b.rect(px, py, 3, 3, R('sand', 4));
          b.set(px + 1, py + 1, R('sand', 2));
          b.set(px, py, R('sand', 5));
        }
        const seal = hash(c, r, 42);
        if (seal < 0.4) b.set(x + 3, y + ch - 3, R('crimson', 4));
        else if (seal > 0.88) b.set(x + 4, y + ch - 4, R('leaf', 4));
      }
    b.vline(w - 1, 0, h, R('wood', 1));
  };
}

/** The hearth in the corner: a brick chimney breast, a mantel, logs and a fire in three frames. */
const HEARTH: Rect = { x: 280, y: 24, w: 28, h: 72 };
function hearthFrame(k: number): PixelBuffer {
  const { w, h } = HEARTH;
  const b = new PixelBuffer(w, h);
  masonry(b, 0, 0, w, h, 'brick', 3, 5);
  b.vline(0, 0, h, R('brick', 4));
  // The mantel, with a brass compass and a candle stub on it.
  b.rect(-1, 34, w + 1, 4, R('wood', 3));
  b.hline(0, 34, w, R('wood', 5));
  b.hline(0, 37, w, R('wood', 1));
  b.rect(5, 31, 4, 3, R('gold', 3));
  b.set(6, 31, R('gold', 5));
  b.rect(18, 29, 2, 5, R('plaster', 5));
  b.set(18, 28, R('molten', 6));
  // The firebox: a dark arch with a stone hearth.
  b.rect(3, 42, w - 6, 26, R('ink', 0));
  b.hline(4, 41, w - 8, R('ink', 0));
  b.rect(0, 66, w, 6, R('stone', 3));
  b.hline(0, 66, w, R('stone', 5));
  b.hline(0, 71, w, R('stone', 1));
  // Logs and the fire.
  b.rect(6, 61, 16, 3, R('wood', 2));
  b.hline(6, 61, 16, R('wood', 3));
  b.rect(8, 58, 13, 3, R('wood', 1));
  for (let x = 6; x < 22; x++) {
    const tall = 6 + Math.floor(hash(x, k, 51) * 9) + (x > 10 && x < 18 ? 4 : 0);
    for (let t = 0; t < tall; t++) {
      const y = 60 - t;
      const f = t / tall;
      if (hash(x, y, 52 + k) < f * 0.6) continue;
      b.set(x, y, R('molten', f < 0.25 ? 7 : f < 0.5 ? 6 : f < 0.8 ? 5 : 4));
    }
  }
  for (let x = 7; x < 21; x += 2) b.set(x + (k % 2), 63, R('molten', 5));
  // A kettle on its hook.
  b.vline(22, 44, 6, R('metal', 3));
  b.rect(20, 50, 5, 4, R('metal', 3));
  b.hline(20, 50, 5, R('metal', 5));
  return b;
}

/** The drafting table: a sloped board with a map in progress, ink, a ruler and a pair of dividers. */
function draftingTable(w: number, h: number) {
  return (b: PixelBuffer) => {
    // The top: parchment over a wooden board.
    b.rect(0, 2, w, 16, R('wood', 3));
    b.hline(0, 2, w, R('wood', 5));
    for (let y = 4; y < 16; y++) for (let x = 4; x < w - 6; x++) b.set(x, y, R('sand', hash(x, y, 61) < 0.08 ? 3 : 4));
    b.hline(4, 4, w - 10, R('sand', 5));
    // Contour lines, a coast, and the dotted margin of error around a peak.
    for (let x = 6; x < w - 8; x++) {
      b.set(x, 9 + Math.round(Math.sin(x / 5) * 2), R('wood', 1));
      if (x % 2 === 0) b.set(x, 13 + Math.round(Math.sin(x / 7 + 1)), R('leaf', 3));
    }
    for (let a = 0; a < 24; a += 2) {
      const t = (a / 24) * Math.PI * 2;
      b.set(Math.round(40 + Math.cos(t) * 6), Math.round(10 + Math.sin(t) * 3), R('crimson', 4));
    }
    b.set(40, 10, R('crimson', 5));
    // A ruler, an inkwell with a pen, and the dividers.
    b.rect(8, 15, 22, 2, R('wheat', 4));
    for (let x = 9; x < 30; x += 3) b.set(x, 15, R('wood', 1));
    b.rect(w - 10, 5, 4, 4, R('ink', 1));
    b.set(w - 9, 5, R('metal', 6));
    line(b, w - 8, 4, w - 5, 0, R('plaster', 5));
    line(b, 22, 6, 25, 12, R('metal', 6));
    line(b, 22, 6, 19, 12, R('metal', 5));
    b.set(22, 6, R('gold', 4));
    // The apron and legs.
    b.rect(0, 18, w, 2, R('wood', 1));
    b.rect(2, 20, 3, h - 20, R('wood', 2));
    b.rect(w - 5, 20, 3, h - 20, R('wood', 2));
    b.vline(2, 20, h - 20, R('wood', 3));
    b.hline(5, h - 4, w - 10, R('wood', 1));
  };
}

/** The Atlas Shelf: a tall case against the left wall with big atlases, rolled maps and a brass weight. */
function atlasShelf(w: number, h: number) {
  return (b: PixelBuffer) => {
    b.rect(0, 0, w, h, R('wood', 2));
    b.rect(0, 0, w, 3, R('wood', 4));
    b.vline(w - 1, 0, h, R('wood', 1));
    const shelves = [4, 17, 30, 43];
    const spines = [
      ['crimson', 3],
      ['leaf', 3],
      ['wheat', 3],
      ['crimson', 2],
      ['brick', 4],
      ['leaf', 2],
      ['wheat', 4],
      ['cloth', 2],
    ] as const;
    shelves.forEach((y, s) => {
      b.rect(2, y, w - 4, 11, R('wood', 0));
      b.hline(1, y + 11, w - 2, R('wood', 4));
      if (s === 2) {
        // Rolled maps lying on their side.
        for (let i = 0; i < 3; i++) {
          b.rect(3, y + 4 + i * 2, w - 8, 2, R('sand', 4 - (i % 2)));
          b.set(3, y + 4 + i * 2, R('sand', 5));
        }
        return;
      }
      let x = 3;
      let i = s * 3;
      while (x < w - 4) {
        const sw = 3 + Math.floor(hash(i, s, 71) * 3);
        const sh = 8 + Math.floor(hash(s, i, 72) * 3);
        const [ramp, step] = spines[i % spines.length]!;
        const ww = Math.min(sw, w - 3 - x);
        b.rect(x, y + 11 - sh, ww, sh, R(ramp, step));
        b.vline(x, y + 11 - sh, sh, R(ramp, step + 1));
        b.hline(x, y + 13 - sh, ww, R('gold', 4));
        x += sw;
        i++;
      }
    });
    b.rect(2, h - 4, w - 4, 4, R('wood', 1));
  };
}

/** The Drafting Desk: a writing desk with an open notebook, a quill in its inkpot and a stack of field books. */
function draftingDesk(w: number, h: number) {
  return (b: PixelBuffer) => {
    b.rect(0, 0, w, 14, R('wood', 3));
    b.hline(0, 0, w, R('wood', 5));
    b.hline(0, 13, w, R('wood', 1));
    // The open notebook.
    b.rect(14, 2, 24, 10, R('sand', 5));
    b.vline(26, 2, 10, R('sand', 3));
    for (let y = 4; y < 11; y += 2) {
      b.hline(16, y, 8, R('wood', 2));
      b.hline(28, y, 8 - (y % 4), R('wood', 2));
    }
    // A quill in its inkpot.
    b.rect(42, 5, 4, 4, R('ink', 1));
    b.set(43, 5, R('metal', 6));
    line(b, 44, 5, 49, -1, R('plaster', 5));
    line(b, 45, 5, 50, 0, R('plaster', 4));
    // Field books, crimson and moss.
    b.rect(3, 3, 9, 3, R('crimson', 3));
    b.hline(3, 3, 9, R('crimson', 4));
    b.rect(4, 6, 8, 3, R('leaf', 3));
    b.hline(4, 6, 8, R('leaf', 4));
    b.rect(3, 9, 9, 3, R('wheat', 3));
    // Drawers and legs.
    b.rect(0, 14, w, 6, R('wood', 2));
    for (const x of [8, 32]) {
      b.rect(x, 15, 16, 4, R('wood', 3));
      b.set(x + 8, 17, R('gold', 4));
    }
    b.rect(1, 20, 3, h - 20, R('wood', 2));
    b.rect(w - 4, 20, 3, h - 20, R('wood', 2));
  };
}

/** The Survey Ledger: a standing lectern with the open ledger, its ruled columns and a crimson ribbon. */
function surveyLedger(w: number, h: number) {
  return (b: PixelBuffer) => {
    // The sloped top and the book.
    b.rect(0, 2, w, 14, R('wood', 3));
    b.hline(0, 2, w, R('wood', 5));
    b.rect(2, 0, w - 4, 13, R('sand', 5));
    b.vline(w / 2, 0, 13, R('sand', 3));
    for (let y = 2; y < 12; y += 2)
      for (let x = 4; x < w - 4; x++) if (x !== w / 2 && (x % 6 !== 0 || y === 2)) b.set(x, y, R('sand', y === 2 ? 2 : 4));
    for (let y = 3; y < 12; y += 2) for (let x = 5; x < w - 5; x += 3) if (hash(x, y, 81) < 0.5 && x !== w / 2) b.set(x, y, R('wood', 1));
    b.vline(w / 2 + 3, 12, 6, R('crimson', 4));
    // The post and the feet.
    b.rect(0, 16, w, 2, R('wood', 1));
    b.rect(w / 2 - 3, 18, 6, h - 22, R('wood', 2));
    b.vline(w / 2 - 3, 18, h - 22, R('wood', 3));
    b.rect(3, h - 4, w - 6, 3, R('wood', 2));
    b.hline(3, h - 4, w - 6, R('wood', 3));
  };
}

/** The Parcel Map: a table with a map ruled into parcels, a few sealed in red wax and one in green, and a lens. */
function parcelTable(w: number, h: number) {
  return (b: PixelBuffer) => {
    b.rect(0, 0, w, 18, R('wood', 3));
    b.hline(0, 0, w, R('wood', 5));
    b.rect(3, 2, w - 6, 14, R('sand', 4));
    for (let y = 2; y < 16; y += 3) b.hline(3, y, w - 6, R('sand', 2));
    for (let x = 3; x < w - 3; x += 4) b.vline(x, 2, 14, R('sand', 2));
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 12; c++) {
        const v = hash(c, r, 91);
        if (v < 0.12) b.rect(4 + c * 4, 3 + r * 3, 2, 2, R('crimson', 4));
        else if (v > 0.96) b.rect(4 + c * 4, 3 + r * 3, 2, 2, R('leaf', 4));
      }
    // A reading lens on its handle.
    for (let a = 0; a < 20; a++) {
      const t = (a / 20) * Math.PI * 2;
      b.set(Math.round(w - 12 + Math.cos(t) * 4), Math.round(9 + Math.sin(t) * 3), R('gold', 4));
    }
    line(b, w - 9, 12, w - 5, 16, R('wood', 1));
    b.rect(0, 18, w, 3, R('wood', 1));
    b.rect(2, 21, 3, h - 21, R('wood', 2));
    b.rect(w - 5, 21, 3, h - 21, R('wood', 2));
    b.vline(2, 21, h - 21, R('wood', 3));
  };
}

/** The Fireside Chair: a moss-green wingback with a crimson cushion and an open book on the arm. */
function firesideChair(w: number, h: number) {
  return (b: PixelBuffer) => {
    // The back and wings.
    b.rect(8, 0, w - 12, 16, R('leaf', 2));
    b.rect(10, 1, w - 16, 14, R('leaf', 3));
    for (let y = 2; y < 14; y += 3) b.hline(12, y, w - 20, R('leaf', 4));
    b.rect(4, 6, 6, 18, R('leaf', 3));
    b.rect(w - 8, 6, 6, 18, R('leaf', 2));
    b.hline(4, 6, 6, R('leaf', 5));
    // The seat and cushion.
    b.rect(8, 16, w - 14, 8, R('leaf', 3));
    b.rect(10, 15, w - 18, 5, R('crimson', 3));
    b.hline(10, 15, w - 18, R('crimson', 4));
    // An open book on the arm.
    b.rect(2, 9, 7, 3, R('sand', 5));
    b.vline(5, 9, 3, R('sand', 3));
    // Feet.
    for (const x of [8, w - 8]) b.rect(x, 24, 2, h - 24, R('wood', 1));
    b.hline(6, 24, w - 10, R('leaf', 1));
  };
}

export function buildCottage(d: Interior): InteriorArt {
  const b = new PixelBuffer(d.width, d.height);
  floor(b, d);
  walls(b, d);

  const box = (id: string) => d.points.find((p) => p.id === id)!.box;
  const props: InteriorProp[] = [];
  const at = (id: string, paint: (w: number, h: number) => (q: PixelBuffer) => void, shade = true) => {
    const r = box(id);
    if (shade) shadow(b, r.x - 2, r.y + r.h - 5, r.w + 6, 9);
    props.push(prop(r, r.y + r.h, paint(r.w, r.h)));
  };

  const win = [0, 1, 2].map(windowFrame);
  props.push({ buf: win[0]!, frames: win, frameMs: 240, x: WINDOW.x, y: WINDOW.y, baseY: WINDOW.y + WINDOW.h });
  const fire = [0, 1, 2].map(hearthFrame);
  shadow(b, HEARTH.x - 4, HEARTH.y + HEARTH.h - 4, HEARTH.w + 4, 10);
  props.push({ buf: fire[0]!, frames: fire, frameMs: 140, x: HEARTH.x, y: HEARTH.y, baseY: HEARTH.y + HEARTH.h });

  at('tally-board', tallyBoard, false);
  at('pigeonholes', pigeonholes, false);
  at('atlas', atlasShelf);
  at('desk', draftingDesk);
  at('ledger', surveyLedger);
  at('parcel-map', parcelTable);
  at('fireside', firesideChair);
  const table: Rect = { x: 128, y: 80, w: 64, h: 24 };
  shadow(b, table.x - 2, table.y + table.h - 5, table.w + 6, 9);
  props.push(prop(table, table.y + table.h, draftingTable(table.w, table.h)));

  const flame = { x: HEARTH.x + 14, y: HEARTH.y + 56, radius: 70, intensity: 0.8, color: FIRE } as const;
  const lights: Light[] = [
    // Grey-blue daylight from the rainy window, falling across the drafting table and the rug.
    { x: 160, y: 46, radius: 110, intensity: 0.55, color: RAIN },
    flame,
    { x: HEARTH.x + 2, y: HEARTH.y + 80, radius: 40, intensity: 0.35, color: EMBER },
  ];
  return { base: b, props, lights, flicker: [flame], grade: { ambient: -1, tint: [0.96, 0.97, 1.04], lightSteps: 3, glow: 0.2 } };
}

// ── The Cartographer (18×28) ───────────────────────────────────────────────

/** A green drafting eyeshade, grey hair, a pencil behind the ear, a cream shirt with rolled sleeves, a rust waistcoat, ink on the fingers and a pair of dividers. */
const LEGEND: Readonly<Record<string, readonly [string, number]>> = {
  k: ['ink', 1], v: ['leaf', 5], V: ['leaf', 4], g: ['smoke', 4], G: ['smoke', 5], h: ['skin', 4], H: ['skin', 3], E: ['ink', 0],
  p: ['gold', 4], w: ['plaster', 5], W: ['plaster', 4], r: ['brick', 5], R: ['brick', 4], o: ['gold', 3], i: ['ink', 0], d: ['wood', 1], D: ['wood', 2], m: ['metal', 6], M: ['metal', 4],
};

const STAND = [
  '.......kkkk.......',
  '.....kkvvvvkk.....',
  '....kVVVVVVVVk....',
  '...kVVVVVVVVVVk...',
  '....kgGhhhhGgkp...',
  '....kghEhhEhgkp...',
  '....kghhhhhhHk....',
  '.....khhHHhhk.....',
  '......kkhhkk......',
  '....kwwrrrrwwk....',
  '...kwwrRorRrwwk...',
  '..kwWkrRrrRrkWwk..',
  '..khhkrRorRrkhhk..',
  '..khhkrRrrRrkhhk..',
  '..khikrRorRrkihk..',
  '...kkkrRrrRrkkmk..',
  '.....krrrrrrk.mk..',
  '.....kddddddk.mk..',
  '.....kddddddk.....',
  '.....kdddDddk.....',
  '.....kddkkddk.....',
  '.....kddkkddk.....',
  '.....kddkkddk.....',
  '.....kddkkddk.....',
  '.....kddkkddk.....',
  '.....kDDkkDDk.....',
  '....kDDDkkDDDk....',
  '....kkkkk.kkkk....',
];

/** Measuring the map: both forearms forward and down, the dividers open below the hands. */
const MEASURE = STAND.map((r, i) => {
  if (i === 11) return '..kwWkrRrrRrkWwk..';
  if (i === 12) return '...kwkrRorRrkwk...';
  if (i === 13) return '....khhRrrRhhk....';
  if (i === 14) return '....khihkkhihk....';
  if (i === 15) return '.....kkkMMkkk.....';
  if (i === 16) return '.....krrMkMrk.....';
  if (i === 17) return '.....kdMddkMdk....'.slice(0, 18);
  if (i === 18) return '.....kMdddddMk....'.slice(0, 18);
  return r;
});

function grid(rows: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(18, 28);
  rows.forEach((row, y) => {
    if (row.length !== 18) throw new Error(`cartographer row ${y} is ${row.length} wide`);
    [...row].forEach((ch, x) => {
      const ink = LEGEND[ch];
      if (ink) b.set(x, y, R(ink[0], ink[1]));
    });
  });
  return b;
}

/** Idle frames: standing, breathing, blinking, and bending to measure the map with the dividers. */
export function cartographerFrames(): PixelBuffer[] {
  const breathe = ['..................', ...STAND.slice(0, 9), ...STAND.slice(10)];
  const blink = STAND.map((r, i) => (i === 5 ? '....kghHhhHhgkp...' : r));
  return [STAND, breathe, STAND, blink, STAND, MEASURE, MEASURE, MEASURE, STAND].map(grid);
}

