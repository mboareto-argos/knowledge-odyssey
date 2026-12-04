import type { Interior, Rect } from '../../../content/interiors';
import { rampNameOf, rampStepOf } from '../../palette';
import { PixelBuffer } from '../../pixel';
import type { Light } from '../compose';
import { cylinder, line, masonry, R, tube } from '../kit';
import type { InteriorArt, InteriorProp } from './library';

/**
 * The Observatory (docs/proposals/w1-observatory-adaptive.md, §7.1).
 *
 * The stone drum of the World 01 tower seen from inside, at night, under its
 * verdigris copper dome. The slit is open on a starry sky, and the only cold
 * light is the moonbeam that falls through it onto the telescope; the warm
 * lights are the desk lamp and the candle on the logbook shelf. The floor is
 * the metaphor: a mosaic of contour rings that descends to a brass disc at
 * the lowest point, so the explorer walks on a loss landscape.
 *
 * Every piece of furniture is drawn at its point's box (interiors.ts), so the
 * art and the stage line up; the stage itself does not change.
 */
const MOON = [175, 195, 255] as const;
const LAMP = [255, 196, 120] as const;
const CANDLE = [255, 170, 90] as const;
const STAR = [230, 235, 255] as const;
const CX = 176;
const CY = 148;

function rampStep(v: number): { ramp: string; step: number } | null {
  const step = rampStepOf(v);
  return step < 0 ? null : { ramp: rampNameOf(v), step };
}

/** Shift what is painted by `delta` steps inside a rectangle, where `keep(x, y)` says so. */
function shiftWhere(b: PixelBuffer, x: number, y: number, w: number, h: number, delta: number, keep: (x: number, y: number) => boolean): void {
  // Whole pixels only: the buffer is indexed with these.
  for (let yy = Math.max(0, Math.floor(y)); yy < Math.min(b.height, y + h); yy++)
    for (let xx = Math.max(0, Math.floor(x)); xx < Math.min(b.width, x + w); xx++) {
      if (!keep(xx, yy)) continue;
      const s = rampStep(b.get(xx, yy));
      if (s) b.set(xx, yy, R(s.ramp, s.step + delta));
    }
}

/** Darken softly under a piece of furniture: one step at the rim, two in the core. */
function shadow(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  shiftWhere(b, x, y, w, h, -1, (xx, yy) => {
    const dx = (xx + 0.5 - (x + w / 2)) / (w / 2);
    const dy = (yy + 0.5 - (y + h / 2)) / (h / 2);
    return dx * dx + dy * dy <= 1;
  });
  shiftWhere(b, x + w * 0.2, y + h * 0.25, w * 0.6, h * 0.5, -1, (xx, yy) => {
    const dx = (xx + 0.5 - (x + w / 2)) / (w * 0.3);
    const dy = (yy + 0.5 - (y + h / 2)) / (h * 0.25);
    return dx * dx + dy * dy <= 1;
  });
}

/** A deterministic 0..1 value per pixel, for texture. */
const hash = (x: number, y: number) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Inside the ellipse of the ring with radius r (rings are 1.6 times wider than tall). */
const inRing = (x: number, y: number, r: number) => ((x + 0.5 - CX) / (r * 1.6)) ** 2 + ((y + 0.5 - CY) / r) ** 2 <= 1;

// ── Floor ──────────────────────────────────────────────────────────────────

function floor(b: PixelBuffer, d: Interior): void {
  // Flagstones of blue-grey stone, each a slightly different tone.
  for (let y = 64; y < d.height; y++)
    for (let x = 14; x < 338; x++) {
      const row = Math.floor((y - 64) / 12);
      const off = row % 2 ? 9 : 0;
      const col = Math.floor((x - 14 + off) / 18);
      const edge = (y - 64) % 12 === 11 || (x - 14 + off) % 18 === 17;
      const tone = hash(col, row) < 0.3 ? 3 : 2;
      b.set(x, y, R('stone', edge ? 1 : tone));
      if (!edge && (y - 64) % 12 === 0) b.set(x, y, R('stone', tone + 1));
    }
  // The contour mosaic: bands that step down, darker towards the lowest point,
  // each set off by an inlaid brass line, with a few loose tesserae.
  const bands = [
    [70, 'stone', 3],
    [58, 'stone', 2],
    [46, 'metal', 3],
    [34, 'metal', 2],
    [22, 'roofB', 1],
  ] as const;
  for (const [r, ramp, step] of bands) {
    for (let y = CY - r; y <= CY + r; y++)
      for (let x = Math.floor(CX - r * 1.6); x <= CX + r * 1.6; x++) {
        if (!inRing(x, y, r)) continue;
        const t = hash(x, y);
        b.set(x, y, R(ramp, t < 0.07 ? step + 1 : t > 0.95 ? step - 1 : step));
      }
  }
  for (const [r] of bands) {
    for (let i = 0; i < 720; i++) {
      const a = (2 * Math.PI * i) / 720;
      const x = Math.round(CX + r * 1.6 * Math.cos(a));
      const y = Math.round(CY + r * Math.sin(a));
      // Lit from above: the far side of each step catches the light.
      b.set(x, y, R('gold', Math.sin(a) < 0 ? 3 : 2));
    }
  }
  // The brass disc at the minimum, engraved with a cross-hair.
  b.ellipse(CX - 12, CY - 7, 24, 14, R('gold', 1));
  b.ellipse(CX - 11, CY - 6, 22, 12, R('gold', 2));
  b.ellipse(CX - 8, CY - 5, 14, 7, R('gold', 3));
  b.hline(CX - 10, CY, 21, R('gold', 1));
  b.vline(CX, CY - 6, 13, R('gold', 1));
  b.set(CX - 4, CY - 3, R('gold', 4));
  // Stone steps down through the doorway, and a worn mat.
  b.rect(d.exit.x, d.exit.y - 1, d.exit.w, d.exit.h + 1, R('stone', 1));
  for (let y = d.exit.y + 2; y < d.height; y += 3) b.hline(d.exit.x + 1, y, d.exit.w - 2, R('stone', 2));
  b.rect(d.exit.x + 2, d.exit.y - 9, d.exit.w - 4, 8, R('crimson', 1));
  b.rect(d.exit.x + 3, d.exit.y - 8, d.exit.w - 6, 6, R('crimson', 2));
  for (let x = d.exit.x + 5; x < d.exit.x + d.exit.w - 5; x += 3) b.set(x, d.exit.y - 5, R('gold', 2));
}

// ── Walls and dome ─────────────────────────────────────────────────────────

/** Where stars sit in the slit and the windows (art coordinates). */
const STARS: readonly (readonly [number, number, number])[] = [
  [170, 5, 6], [183, 3, 5], [176, 12, 6], [187, 19, 4], [169, 25, 5], [180, 31, 6], [173, 38, 4], [185, 41, 5],
  [101, 29, 5], [107, 37, 4], [99, 43, 6], [245, 28, 6], [251, 36, 4], [247, 44, 5],
];

function walls(b: PixelBuffer, d: Interior): void {
  // The stone drum of the tower, its courses lit from the slit.
  masonry(b, 0, 18, d.width, 46, 'stone', 3, 7);
  b.hline(0, 62, d.width, R('stone', 1));
  b.hline(0, 63, d.width, R('stone', 4));
  // The copper dome springs from a cornice; its ribs lean in towards the top.
  b.rect(0, 0, d.width, 16, R('cloth', 2));
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < d.width; x++) if (hash(x, y) < 0.08) b.set(x, y, R('cloth', 3));
  for (let i = -6; i <= 6; i++) {
    const xb = CX + i * 30;
    const xt = CX + i * 24;
    line(b, xt, 0, xb, 15, R('cloth', 1));
    line(b, xt + 1, 0, xb + 1, 15, R('cloth', 4));
  }
  b.rect(0, 16, d.width, 3, R('stone', 5));
  b.hline(0, 16, d.width, R('stone', 6));
  b.hline(0, 18, d.width, R('stone', 2));
  // The slit: open from the dome down into the drum, rails on each side.
  b.rect(166, 0, 24, 44, R('roofB', 0));
  b.rect(168, 0, 20, 30, R('roofB', 1));
  for (let y = 0; y < 44; y++) if (y % 6 === 2) b.hline(166, y, 24, R('roofB', 0));
  for (const x of [164, 190]) {
    b.rect(x, 0, 2, 46, R('cloth', 3));
    b.vline(x, 0, 46, R('cloth', 5));
  }
  b.rect(164, 44, 28, 2, R('cloth', 3));
  // Two narrow arched windows on the night.
  for (const wx of [96, 242]) {
    b.rect(wx, 26, 12, 22, R('stone', 1));
    b.rect(wx + 1, 24, 10, 23, R('roofB', 0));
    b.ellipse(wx + 1, 20, 10, 10, R('roofB', 0));
    b.rect(wx + 2, 30, 8, 16, R('roofB', 1));
    b.vline(wx + 6, 22, 25, R('stone', 2));
    b.hline(wx + 1, 35, 10, R('stone', 2));
    b.hline(wx, 47, 12, R('stone', 5));
  }
  for (const [x, y, s] of STARS) {
    b.set(x, y, R('gold', s));
    if (s === 6) b.set(x - 1, y, R('roofB', 3)).set(x + 1, y, R('roofB', 3));
  }
  // The side walls and the low front parapet, with the door between.
  masonry(b, 0, 64, 14, d.height - 64, 'stone', 2, 3);
  masonry(b, 338, 64, 14, d.height - 64, 'stone', 2, 5);
  b.vline(13, 64, d.height - 64, R('stone', 4));
  b.vline(338, 64, d.height - 64, R('stone', 1));
  masonry(b, 0, 212, 162, 12, 'stone', 2, 9);
  masonry(b, 190, 212, 162, 12, 'stone', 2, 11);
  b.hline(0, 212, 162, R('stone', 5));
  b.hline(190, 212, 162, R('stone', 5));
  for (const x of [158, 190]) {
    b.rect(x, 206, 4, 18, R('stone', 4));
    b.vline(x, 206, 18, R('stone', 5));
  }
}

/** The moonbeam: a wedge of lighter stone from the slit down to the telescope's pier. */
function moonbeam(b: PixelBuffer): void {
  const top = { y: 44, l: 168, r: 188 };
  const bot = { y: 104, l: 146, r: 214 };
  for (let y = top.y; y < bot.y; y++) {
    const t = (y - top.y) / (bot.y - top.y);
    const l = top.l + (bot.l - top.l) * t;
    const r = top.r + (bot.r - top.r) * t;
    const core = (x: number) => x > l + (r - l) * 0.25 && x < r - (r - l) * 0.25;
    shiftWhere(b, Math.floor(l), y, Math.ceil(r - l), 1, 1, (x, yy) => core(x) || (x + yy) % 2 === 0);
  }
}

// ── Furniture (each painted at its point's box, in that box's size) ────────

function prop(r: Rect, baseY: number, paint: (b: PixelBuffer) => void): InteriorProp {
  const buf = new PixelBuffer(r.w, r.h);
  paint(buf);
  return { buf, x: r.x, y: r.y, baseY };
}

/** Chart Cabinet: flat drawers of star charts, rolled charts and a celestial globe. 56×46. */
function chartCabinet(w: number, h: number) {
  return (b: PixelBuffer) => {
    const top = 18;
    b.rect(0, top, w, h - top, R('wood', 2));
    b.rect(1, top + 1, w - 2, h - top - 2, R('wood', 3));
    b.hline(0, top, w, R('wood', 5));
    b.rect(0, top + 1, w, 2, R('wood', 4));
    for (let y = top + 5; y < h - 3; y += 6) {
      b.hline(2, y, w - 4, R('wood', 1));
      b.hline(2, y + 1, w - 4, R('wood', 4));
      for (const x of [12, w / 2, w - 13]) b.rect(x - 2, y + 3, 4, 1, R('gold', 3));
    }
    b.rect(0, h - 3, w, 3, R('wood', 1));
    // A chart left half out of its drawer.
    b.rect(30, top + 10, 22, 4, R('plaster', 5));
    for (const [x, y] of [[33, 11], [38, 12], [42, 11], [47, 12]] as const) b.set(x, top + y, R('roofB', 2));
    // The globe on its brass stand.
    b.rect(10, 14, 6, 4, R('gold', 2));
    b.ellipse(4, 0, 18, 16, R('roofB', 2));
    b.ellipse(6, 2, 10, 9, R('roofB', 3));
    b.set(9, 4, R('roofB', 5)).set(10, 4, R('roofB', 4));
    for (const [x, y] of [[8, 9], [14, 5], [16, 10], [11, 12]] as const) b.set(x, y, R('gold', 4));
    for (let y = 0; y < 16; y++) b.set(y < 8 ? 13 - Math.round(y / 3) : 11 + Math.round((y - 8) / 3), y, R('gold', 3));
    // Rolled charts, tied.
    for (const [x, len, tone] of [[26, 26, 5], [28, 22, 4], [30, 24, 5]] as const) {
      const y = 16 - (x - 26);
      b.rect(x, y - 2, len, 3, R('plaster', tone));
      b.hline(x, y - 2, len, R('plaster', tone + 1));
      b.set(x + Math.floor(len / 2), y - 1, R('crimson', 3));
      b.set(x + len - 1, y - 1, R('plaster', 2));
    }
  };
}

/** Great Telescope: a brass refractor on a fork mount, on a stone pier, aimed at the slit. 44×62. */
function telescope(w: number, h: number) {
  return (b: PixelBuffer) => {
    // The pier: a drum of stone with a copper band.
    const py = h - 20;
    cylinder(b, 8, py, w - 16, 20, 'stone', 4);
    for (let x = 8; x < w - 8; x++) b.shift(x, py + 8, -1);
    b.rect(8, py + 2, w - 16, 3, R('cloth', 3));
    b.hline(8, py + 2, w - 16, R('cloth', 4));
    b.rect(6, py - 2, w - 12, 3, R('stone', 5));
    b.hline(6, py - 2, w - 12, R('stone', 6));
    // The fork and its axis.
    b.rect(16, py - 12, 3, 11, R('metal', 3));
    b.rect(25, py - 12, 3, 11, R('metal', 3));
    b.vline(16, py - 12, 11, R('metal', 5));
    b.rect(15, py - 3, 14, 2, R('metal', 2));
    // The tube, from the eyepiece low on the left up to the dew cap by the slit.
    tube(b, [{ x: 10, y: py - 6 }, { x: 37, y: 5 }], (t) => 2.4 + t * 0.9, 'gold', 2);
    tube(b, [{ x: 35, y: 7 }, { x: 40, y: 1 }], 3.6, 'metal', 2);
    // The finder scope, parallel, and two brass bands.
    line(b, 14, py - 13, 30, 9, R('gold', 1));
    line(b, 15, py - 13, 31, 9, R('gold', 3));
    for (const t of [0.35, 0.62]) {
      const x = Math.round(10 + (37 - 10) * t);
      const y = Math.round(py - 6 + (5 - (py - 6)) * t);
      b.rect(x - 2, y - 2, 4, 4, R('gold', 1));
      b.set(x - 1, y - 2, R('gold', 4));
    }
    // The eyepiece.
    b.rect(6, py - 6, 5, 4, R('metal', 2));
    b.set(6, py - 6, R('metal', 5));
    // The counterweight on its bar.
    line(b, 22, py - 8, 30, py - 1, R('metal', 4));
    b.rect(29, py - 3, 5, 5, R('metal', 2));
    b.hline(29, py - 3, 5, R('metal', 4));
  };
}

/** Speaking Horn: a wax-cylinder recorder with a brass horn, on a little table. 40×38. */
function speakingHorn(w: number, h: number) {
  return (b: PixelBuffer) => {
    const top = h - 14;
    for (const x of [3, w - 6]) {
      b.rect(x, top + 3, 3, h - top - 3, R('wood', 2));
      b.vline(x, top + 3, h - top - 3, R('wood', 3));
    }
    b.rect(0, top, w, 4, R('wood', 4));
    b.hline(0, top, w, R('wood', 5));
    b.hline(0, top + 3, w, R('wood', 1));
    // The recorder box with its cylinder.
    b.rect(18, top - 10, 18, 10, R('wood', 3));
    b.hline(18, top - 10, 18, R('wood', 5));
    b.rect(20, top - 7, 14, 4, R('plaster', 4));
    b.hline(20, top - 7, 14, R('plaster', 5));
    b.rect(32, top - 13, 2, 3, R('metal', 4));
    // The horn: a long brass neck flaring into the bell, up and to the left.
    tube(b, [{ x: 24, y: top - 10 }, { x: 18, y: 14 }, { x: 13, y: 9 }], (t) => 1.2 + t * 2.2, 'gold', 2);
    b.ellipse(1, 0, 22, 16, R('gold', 2));
    b.ellipse(2, 1, 20, 14, R('gold', 3));
    b.ellipse(5, 3, 14, 10, R('gold', 1));
    b.ellipse(7, 5, 10, 6, R('ink', 2));
    b.set(4, 3, R('gold', 4)).set(5, 2, R('gold', 4));
    // A spare cylinder in its tin.
    b.rect(5, top - 6, 6, 6, R('metal', 3));
    b.hline(5, top - 6, 6, R('metal', 5));
  };
}

/** Observer's Desk: a writing desk with a green lamp, an open book, a quill and a sextant. 56×32. */
function observersDesk(w: number, h: number) {
  return (b: PixelBuffer) => {
    const top = 12;
    b.rect(0, top, w, 6, R('wood', 4));
    b.hline(0, top, w, R('wood', 5));
    b.rect(0, top + 6, w, h - top - 6, R('wood', 2));
    b.rect(2, top + 7, w - 4, h - top - 9, R('wood', 3));
    for (const x of [4, w - 22]) {
      b.rect(x, top + 9, 18, 7, R('wood', 2));
      b.hline(x, top + 9, 18, R('wood', 4));
      b.rect(x + 8, top + 12, 3, 1, R('gold', 3));
    }
    b.hline(0, h - 1, w, R('wood', 1));
    // The open book.
    b.rect(16, top - 3, 20, 5, R('plaster', 5));
    b.vline(26, top - 3, 5, R('plaster', 2));
    for (const y of [top - 2, top]) {
      b.hline(18, y, 6, R('plaster', 3));
      b.hline(28, y, 6, R('plaster', 3));
    }
    // A quill in its well.
    b.rect(38, top - 3, 3, 3, R('ink', 2));
    line(b, 40, top - 3, 44, top - 10, R('plaster', 5));
    line(b, 41, top - 3, 45, top - 10, R('plaster', 4));
    // A brass sextant.
    line(b, 4, top - 1, 12, top - 1, R('gold', 3));
    line(b, 4, top - 1, 8, top - 7, R('gold', 3));
    line(b, 12, top - 1, 8, top - 7, R('gold', 2));
    b.set(8, top - 7, R('gold', 4));
    // The lamp: a brass stem and a green glass shade over a warm bulb.
    b.rect(48, top - 2, 6, 2, R('gold', 2));
    b.vline(51, 2, top - 4, R('gold', 3));
    b.rect(45, 0, 11, 4, R('cloth', 3));
    b.hline(45, 0, 11, R('cloth', 5));
    b.hline(46, 4, 9, R('molten', 6));
    b.set(50, 5, R('molten', 7)).set(51, 5, R('molten', 7));
  };
}

/** Contour Table: a slab with a glowing contour map, a brass pin at the bottom and a path of pins. 60×32. */
function contourTable(w: number, h: number) {
  return (b: PixelBuffer) => {
    for (const x of [3, w - 7]) {
      b.rect(x, 18, 4, h - 18, R('wood', 2));
      b.vline(x, 18, h - 18, R('wood', 3));
    }
    b.hline(4, h - 6, w - 8, R('wood', 2));
    b.rect(0, 2, w, 16, R('wood', 4));
    b.hline(0, 2, w, R('wood', 5));
    b.rect(0, 16, w, 3, R('wood', 2));
    // The map: a dark slate with glowing level lines around an offset minimum.
    b.rect(3, 4, w - 6, 11, R('cloth', 1));
    const mx = 36;
    const my = 9;
    for (const r of [3, 6, 10, 15, 21]) {
      for (let i = 0; i < 240; i++) {
        const a = (2 * Math.PI * i) / 240;
        const x = Math.round(mx + r * 1.4 * Math.cos(a));
        const y = Math.round(my + r * 0.42 * Math.sin(a));
        if (x > 3 && x < w - 4 && y > 4 && y < 15) b.set(x, y, R('neon', r < 8 ? 3 : 2));
      }
    }
    // The path down: pins that zigzag towards the brass one.
    for (const [x, y] of [[8, 6], [16, 13], [22, 6], [28, 12], [32, 8]] as const) b.set(x, y, R('rose', 4));
    for (let i = 0; i < 4; i++) {
      const p = [[8, 6], [16, 13], [22, 6], [28, 12], [32, 8]] as const;
      line(b, p[i]![0], p[i]![1], p[i + 1]![0], p[i + 1]![1], R('rose', 2));
    }
    b.rect(mx - 1, my - 1, 2, 2, R('gold', 4));
    // A pair of dividers left on the frame.
    line(b, 48, 1, 52, 5, R('metal', 5));
    line(b, 52, 1, 50, 5, R('metal', 4));
  };
}

/** Derivation Slate: a blackboard on an easel, a parabola and its tangent in chalk. 48×42. */
function derivationSlate(w: number, h: number) {
  return (b: PixelBuffer) => {
    // Easel legs and the chalk tray.
    line(b, 6, 6, 2, h - 1, R('wood', 3));
    line(b, w - 7, 6, w - 3, h - 1, R('wood', 3));
    line(b, w / 2, 2, w / 2, h - 1, R('wood', 2));
    b.rect(1, 2, w - 2, 30, R('wood', 3));
    b.hline(1, 2, w - 2, R('wood', 5));
    b.rect(3, 4, w - 6, 26, R('ink', 2));
    b.rect(2, 32, w - 4, 3, R('wood', 4));
    b.hline(2, 32, w - 4, R('wood', 5));
    b.rect(8, 31, 4, 1, R('plaster', 5));
    b.rect(15, 31, 3, 1, R('plaster', 4));
    // Axes, a parabola, its minimum and a tangent.
    const chalk = R('plaster', 4);
    b.vline(7, 6, 20, chalk);
    b.hline(7, 26, 22, chalk);
    for (let x = 8; x < 29; x++) {
      const y = Math.round(9 + ((x - 19) * (x - 19)) / 7.5);
      if (y < 26) b.set(x, y, R('plaster', 5));
    }
    line(b, 9, 13, 18, 25, R('neon', 4));
    b.set(19, 25, R('gold', 5));
    // Derivations: short lines of chalk "writing", and an arrow down the slope.
    for (const [x, y, len] of [[31, 7, 10], [31, 10, 8], [31, 13, 11], [31, 17, 7], [31, 20, 9], [31, 23, 6]] as const) {
      for (let i = 0; i < len; i++) if ((i * 7 + y) % 5 !== 0) b.set(x + i, y, chalk);
      b.set(x + Math.floor(len / 2), y - 1, R('plaster', 3));
    }
    line(b, 12, 9, 16, 15, R('rose', 4));
    b.set(15, 15, R('rose', 4)).set(16, 14, R('rose', 4));
  };
}

/** Logbook Shelf: ledgers on four shelves, an hourglass and a candle on top. 36×56. */
function logbookShelf(w: number, h: number) {
  return (b: PixelBuffer) => {
    const top = 12;
    b.rect(0, top, w, h - top, R('wood', 2));
    b.rect(2, top + 2, w - 4, h - top - 4, R('wood', 1));
    b.hline(0, top, w, R('wood', 4));
    const spines = ['crimson', 'roofB', 'cloth', 'wheat', 'violet', 'brick'] as const;
    for (let s = 0; s < 4; s++) {
      const sy = top + 2 + s * 10;
      let x = 3;
      let i = s * 2;
      while (x < w - 4) {
        const bw = 3 + ((i * 5) % 3);
        const bh = 7 + ((i * 3) % 3);
        const ramp = spines[i % spines.length]!;
        b.rect(x, sy + 9 - bh, bw, bh, R(ramp, 2));
        b.vline(x, sy + 9 - bh, bh, R(ramp, 3));
        b.set(x + 1, sy + 9 - bh + 2, R('gold', 3));
        x += bw + (i % 4 === 3 ? 2 : 0);
        i++;
      }
      b.rect(2, sy + 9, w - 4, 2, R('wood', 3));
      b.hline(2, sy + 9, w - 4, R('wood', 4));
    }
    // The hourglass.
    b.rect(4, top - 9, 7, 1, R('wood', 4));
    b.rect(4, top - 1, 7, 1, R('wood', 4));
    line(b, 5, top - 8, 7, top - 5, R('plaster', 5));
    line(b, 9, top - 8, 7, top - 5, R('plaster', 5));
    line(b, 7, top - 5, 5, top - 2, R('plaster', 5));
    line(b, 7, top - 5, 9, top - 2, R('plaster', 5));
    b.hline(6, top - 2, 3, R('sand', 4));
    // The candle on its brass dish.
    b.rect(22, top - 2, 9, 2, R('gold', 2));
    b.rect(25, top - 9, 3, 7, R('plaster', 5));
    b.vline(25, top - 9, 7, R('plaster', 4));
    b.set(26, top - 10, R('ink', 2));
    b.set(26, top - 11, R('molten', 6)).set(26, top - 12, R('molten', 7));
  };
}

export function buildObservatory(d: Interior): InteriorArt {
  const b = new PixelBuffer(d.width, d.height);
  floor(b, d);
  walls(b, d);
  moonbeam(b);

  const box = (id: string) => d.points.find((p) => p.id === id)!.box;
  const props: InteriorProp[] = [];
  const at = (id: string, paint: (w: number, h: number) => (q: PixelBuffer) => void, shade = true) => {
    const r = box(id);
    if (shade) shadow(b, r.x - 2, r.y + r.h - 5, r.w + 6, 9);
    props.push(prop(r, r.y + r.h, paint(r.w, r.h)));
  };
  at('charts', chartCabinet, false);
  at('telescope', telescope);
  at('horn', speakingHorn);
  at('desk', observersDesk);
  at('contour-table', contourTable);
  at('slate', derivationSlate);
  at('logbook', logbookShelf);

  const t = box('telescope');
  const k = box('desk');
  const g = box('logbook');
  const c = box('contour-table');
  const candle = { x: g.x + 26, y: g.y + 2, radius: 30, intensity: 0.55, color: CANDLE } as const;
  const lights: Light[] = [
    // The moonbeam's pool at the telescope, and its source at the slit.
    { x: t.x + 22, y: t.y + 58, radius: 70, intensity: 0.7, color: MOON },
    { x: 178, y: 30, radius: 34, intensity: 0.45, color: MOON },
    { x: k.x + 50, y: k.y + 8, radius: 40, intensity: 0.7, color: LAMP },
    candle,
    { x: c.x + 36, y: c.y + 9, radius: 22, intensity: 0.3, color: [120, 240, 220] },
  ];
  // The stars twinkle (a faint wavering glow); the candle flickers.
  const twinkle: Light[] = STARS.filter(([, , s]) => s === 6).map(([x, y]) => ({ x, y, radius: 5, intensity: 1, color: STAR }));
  return { base: b, props, lights, flicker: [candle, ...twinkle], grade: { ambient: -1, tint: [0.9, 0.95, 1.1], lightSteps: 3, glow: 0.22 } };
}

// ── The Astronomer (18×28) ─────────────────────────────────────────────────

/** Silver hair, round brass spectacles, a teal scarf and a long navy coat embroidered with stars; a brass spyglass at the side. */
const LEGEND: Readonly<Record<string, readonly [string, number]>> = {
  k: ['ink', 1], s: ['smoke', 5], S: ['smoke', 6], h: ['skin', 4], H: ['skin', 3], E: ['ink', 0], g: ['gold', 3], w: ['smoke', 6],
  c: ['cloth', 3], C: ['cloth', 4], n: ['roofB', 1], N: ['roofB', 2], y: ['gold', 5], b: ['gold', 3], B: ['gold', 4], d: ['wood', 1],
};

const STAND = [
  '.......kkkk.......',
  '.....kksSssk......',
  '....ksssSSsssk....',
  '....kssssssssk....',
  '....kshhhhhhsk....',
  '....ksgEggEgsk....',
  '....kshhhhhhHk....',
  '.....khhwwhHk.....',
  '.....kccccccck....',
  '....kcCcccccCck...',
  '...knncccccccnnk..',
  '..knnnnnCnnnnnnk..',
  '..knnNnnynnnNnnk..',
  '..knnNnnnnnnNnnbk.',
  '..khnNnnynnnNnhbk.',
  '..khnNnnnnnnNnhbk.',
  '..knnNnnynnnNnnBk.',
  '..knnNnnynnnNnnbk.',
  '..knnNnnnnnnNnnk..',
  '..knnNnnnynnNnnk..',
  '..knnNnnnnnnNnnk..',
  '..knnnnnnnnnnnnk..',
  '..knnnnnnnnnnnNk..',
  '..knnnnnynnnnnNk..',
  '...knnnnnnnnnNk...',
  '...knnnnkknnnnk...',
  '...kddddk.kdddk...',
  '...kkkkkk.kkkkk...',
];

/** The spyglass raised to the right eye: the arm comes up and the glass leaves the side. */
const ADJUST = STAND.map((r, i) => {
  if (i === 5) return '....ksgEggEgbbBk..';
  if (i === 6) return '....kshhhhhhnbk...';
  if (i === 7) return '.....khhwwhnnk....';
  if (i === 8) return '.....kcccccnnk....';
  if (i === 9) return '....kcCcccccnnk...';
  if (i >= 13 && i <= 17) return r.slice(0, 15) + 'k..';
  return r;
});

function grid(rows: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(18, 28);
  rows.forEach((row, y) => {
    if (row.length !== 18) throw new Error(`astronomer row ${y} is ${row.length} wide`);
    [...row].forEach((ch, x) => {
      const ink = LEGEND[ch];
      if (ink) b.set(x, y, R(ink[0], ink[1]));
    });
  });
  return b;
}

/** Idle frames: standing, breathing, blinking, and raising the spyglass for a look. */
export function astronomerFrames(): PixelBuffer[] {
  const breathe = ['..................', ...STAND.slice(0, 9), ...STAND.slice(10)];
  const blink = STAND.map((r, i) => (i === 5 ? '....ksgggggggsk...'.slice(0, 18) : r));
  return [STAND, breathe, STAND, blink, STAND, ADJUST, ADJUST, ADJUST, STAND].map(grid);
}
