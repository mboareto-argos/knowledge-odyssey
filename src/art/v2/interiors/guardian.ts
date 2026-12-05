import type { Interior, Rect } from '../../../content/interiors';
import { bayer } from '../../noise';
import { PixelBuffer } from '../../pixel';
import type { Light } from '../compose';
import { line, R } from '../kit';
import type { InteriorArt, InteriorProp, RoomState } from './library';

/**
 * The Guardian's Gate, inside (docs/proposals/w1-guardian-adaptive.md §5 and
 * §7; ADR 0022). A stone hall cut under the Guardian's head: a court, solemn
 * and symmetrical, with no clutter, no green and no sky.
 *
 * The north wall is coursed stone between two pillars whose gold glyph strips
 * repeat the map's (π, Σ, ∫, δ, √, ∞). In the middle, the Guardian sits in an
 * arched niche with the sigil ring behind it — the way on to World 02. Before
 * it, a five-axis inlay of pale stone lies in the floor, one axis per
 * criterion of the rubric; each axis lights with the last fight's rating:
 * dark, lit (Meets the bar) or bright (Strong). The gate is to the south.
 *
 * Light: the sigil ring (gold), two braziers that flicker, and a faint beam of
 * day through the gate. After the Guardian is defeated (D4) the ring opens on
 * a lit passage, the Guardian bows its head, and the Axiom Sigil hangs in the
 * Hall of Attempts.
 *
 * Every piece of furniture is drawn at its point's box (interiors.ts), so the
 * art and the stage line up.
 */
const GOLD = [255, 210, 120] as const;
const PASSAGE = [255, 236, 190] as const;
const EMBER = [255, 160, 80] as const;
const DAY = [205, 205, 235] as const;

/** A deterministic 0..1 value per cell. */
const hash = (x: number, y: number, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

function prop(r: Rect, baseY: number, paint: (b: PixelBuffer) => void): InteriorProp {
  const buf = new PixelBuffer(r.w, r.h);
  paint(buf);
  return { buf, x: r.x, y: r.y, baseY };
}

/** A dressed block: a face, a lit top edge, a lit left edge, a dark foot and right edge. */
function block(b: PixelBuffer, x: number, y: number, w: number, h: number, ramp: string, base: number): void {
  b.rect(x, y, w, h, R(ramp, base));
  b.hline(x, y, w, R(ramp, base + 2));
  b.vline(x, y + 1, h - 1, R(ramp, base + 1));
  b.vline(x + w - 1, y + 1, h - 1, R(ramp, base - 1));
  b.hline(x, y + h - 1, w, R(ramp, base - 2));
}

/** Speckle a face: a few pixels a step darker or lighter. */
function speckle(b: PixelBuffer, x: number, y: number, w: number, h: number, ramp: string, base: number, seed: number): void {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) {
      const n = hash(xx, yy, seed);
      if (n < 0.06) b.set(xx, yy, R(ramp, base - 1));
      else if (n > 0.97) b.set(xx, yy, R(ramp, base + 1));
    }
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

// ── Glyphs ─────────────────────────────────────────────────────────────────

/** The map's glyphs, 3 × 5 (∞ is 5 × 3). */
const GLYPHS: readonly (readonly string[])[] = [
  ['###', '#.#', '#.#', '#.#', '#.#'], // π
  ['###', '.#.', '..#', '.#.', '###'], // Σ
  ['..#', '.#.', '.#.', '.#.', '#..'], // ∫
  ['##.', '.#.', '###', '#.#', '###'], // δ
  ['..#', '..#', '#.#', '##.', '.#.'], // √
  ['.#.#.', '#.#.#', '.#.#.'], // ∞
];

function glyph(b: PixelBuffer, g: readonly string[], x: number, y: number, c: number): void {
  g.forEach((row, j) => [...row].forEach((ch, i) => ch === '#' && b.set(x + i, y + j, c)));
}

// ── The floor ──────────────────────────────────────────────────────────────

const WALL = 60;
const INLAY = { x: 168, y: 112 };

function floor(b: PixelBuffer, d: Interior): void {
  // Flagstones in courses of 12, of uneven length, each a little lighter or darker, worn paler down the aisle.
  for (let row = 0, y = WALL; y < d.height; row++, y += 12) {
    let x = -Math.floor(hash(row, 0, 3) * 18);
    for (let k = 0; x < d.width; k++) {
      const w = 18 + Math.floor(hash(row, k, 4) * 12);
      const aisle = x + w > 146 && x < 190;
      const base = 2 + (hash(row, k, 5) < 0.4 ? 1 : 0) + (aisle ? 1 : 0);
      for (let yy = y; yy < Math.min(y + 12, d.height); yy++)
        for (let xx = Math.max(0, x); xx < Math.min(x + w, d.width); xx++) {
          let step = base;
          if (yy === y || xx === x) step = 1; // grout
          else if (yy === y + 1) step = base + 1; // a worn top edge
          const n = hash(xx, yy, 9);
          if (step > 1 && n < 0.015) step -= 1;
          else if (step > 1 && n > 0.995) step += 1;
          b.set(xx, yy, R('stone', step));
        }
      x += w;
    }
  }
  // The wall's foot casts a soft shadow on the first rows.
  for (let y = WALL; y < WALL + 6; y++) for (let x = 0; x < d.width; x++) if (bayer(x, y) < (WALL + 6 - y) / 7) b.shift(x, y, -1);
}

/**
 * The five-axis inlay: a ring of pale stone and five spokes from the centre,
 * one per criterion, in the rubric's order clockwise from the top. Each axis
 * is a dark groove (0), lit gold (1: Meets the bar) or bright gold (2: Strong).
 */
function inlay(b: PixelBuffer, glow: readonly number[]): void {
  const { x: cx, y: cy } = INLAY;
  const rx = 30;
  const ry = 19;
  // A disc of smooth darker stone, then the pale ring around it.
  for (let y = cy - ry - 2; y <= cy + ry + 2; y++)
    for (let x = cx - rx - 2; x <= cx + rx + 2; x++) {
      const e = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
      if (e <= 0.82) b.set(x, y, R('stone', 2 + (bayer(x, y) < 0.12 ? 1 : 0)));
      else if (e <= 1) b.set(x, y, R('stone', y < cy ? 6 : 5));
      else if (e <= 1.12) b.set(x, y, R('stone', 1));
    }
  const tips: [number, number][] = [];
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
    const tx = Math.round(cx + Math.cos(a) * (rx - 3));
    const ty = Math.round(cy + Math.sin(a) * (ry - 2));
    tips.push([tx, ty]);
    const g = glow[k] ?? 0;
    // The groove, then its fill: gold lit by the rating.
    line(b, cx, cy, tx + 1, ty, R('stone', 1));
    line(b, cx, cy, tx, ty, g === 0 ? R('stone', 1) : R('gold', g === 2 ? 6 : 4));
    if (g === 2) line(b, cx, cy + 1, tx, ty + 1, R('gold', 5));
    // A small lozenge at the tip.
    const c = g === 0 ? R('stone', 4) : R('gold', g === 2 ? 6 : 4);
    for (const [dx, dy] of [
      [0, -1],
      [-1, 0],
      [0, 0],
      [1, 0],
      [0, 1],
    ] as const)
      b.set(tx + dx, ty + dy, c);
  }
  // The centre: dark, or gold once every axis is lit.
  const all = glow.length >= 5 && glow.slice(0, 5).every((g) => g > 0);
  b.ellipse(cx - 3, cy - 2, 7, 5, all ? R('gold', 5) : R('stone', 4));
  b.set(cx, cy, all ? R('gold', 6) : R('stone', 6));
}

// ── The walls ──────────────────────────────────────────────────────────────

const PILLARS = [86, 238] as const;
const NICHE = { x: 126, w: 84 };

function northWall(b: PixelBuffer, d: Interior): void {
  // Coursed ashlar: rows of 10, staggered blocks, each its own step.
  for (let row = 0, y = 4; y < WALL - 6; row++, y += 10) {
    let x = -(row % 2) * 11;
    for (let k = 0; x < d.width; k++) {
      const w = 18 + Math.floor(hash(row, k, 21) * 8);
      const base = 3 + (hash(row, k, 22) < 0.35 ? 1 : 0);
      const x0 = Math.max(0, x);
      const x1 = Math.min(d.width, x + w);
      if (x1 > x0) {
        block(b, x0, y, x1 - x0, 10, 'stone', base);
        speckle(b, x0 + 1, y + 1, x1 - x0 - 2, 8, 'stone', base, 23);
        b.hline(x0, y, x1 - x0, R('stone', 2)); // mortar over each course
      }
      x += w;
    }
  }
  // The cornice: a dark band under the vault, a lit moulding.
  b.rect(0, 0, d.width, 4, R('stone', 1));
  b.hline(0, 3, d.width, R('stone', 4));
  // The plinth along the foot of the wall.
  b.rect(0, WALL - 6, d.width, 6, R('stone', 4));
  b.hline(0, WALL - 6, d.width, R('stone', 6));
  b.hline(0, WALL - 5, d.width, R('stone', 5));
  b.hline(0, WALL - 1, d.width, R('stone', 1));
  for (let x = 6; x < d.width; x += 24) b.vline(x, WALL - 5, 4, R('stone', 2));
}

/** A pillar with a gold glyph strip, a capital and a base. */
function pillar(b: PixelBuffer, x: number): void {
  const w = 12;
  for (let y = 0; y < WALL; y++)
    for (let i = 0; i < w; i++) {
      // Lit on the side that faces the niche.
      const toward = x < 168 ? i / (w - 1) : 1 - i / (w - 1);
      b.set(x + i, y, R('stone', 3 + (toward > 0.6 ? 2 : toward > 0.25 ? 1 : 0)));
    }
  b.vline(x, 0, WALL, R('stone', 1));
  b.vline(x + w - 1, 0, WALL, R('stone', 1));
  // Capital and base.
  block(b, x - 2, 0, w + 4, 5, 'stone', 4);
  block(b, x - 2, WALL - 7, w + 4, 7, 'stone', 4);
  // The glyph strip: a dark channel with gold glyphs.
  b.rect(x + 3, 7, 6, WALL - 16, R('ink', 1));
  let y = 9;
  for (let k = 0; y < WALL - 13; k++) {
    const g = GLYPHS[(k + (x > 168 ? 3 : 0)) % GLYPHS.length]!;
    const gw = g[0]!.length;
    glyph(b, g, x + 3 + Math.floor((6 - gw) / 2), y, R('gold', 4));
    y += g.length + 3;
  }
}

/** The arched niche, its voussoirs, and the sigil ring: closed, or open on a lit passage. */
function niche(b: PixelBuffer, done: boolean): void {
  const { x, w } = NICHE;
  const cx = x + w / 2;
  const top = 6;
  const r = w / 2;
  const inside = (xx: number, yy: number, inset: number) => {
    const half = r - inset;
    if (Math.abs(xx + 0.5 - cx) > half) return false;
    const archY = top + inset + r * 0.55;
    if (yy >= archY) return yy < WALL;
    const dy = (archY - yy) / (r * 0.55);
    return ((xx + 0.5 - cx) / half) ** 2 + dy * dy <= 1;
  };
  for (let yy = 0; yy < WALL; yy++)
    for (let xx = x - 4; xx < x + w + 4; xx++) {
      if (inside(xx, yy, 0)) {
        // Deeper towards the top: ink, dithered between two steps.
        const t = yy / WALL;
        b.set(xx, yy, R('ink', bayer(xx, yy) < t ? 2 : 1));
      } else if (inside(xx + (xx < cx ? 4 : -4), yy, -4) || (yy < WALL && Math.abs(xx + 0.5 - cx) <= r + 4 && inside(xx, yy + 4, 0))) {
        // The voussoirs: dressed stones around the arch, alternately lit.
        const k = Math.floor(Math.atan2(yy - (top + r * 0.55), xx - cx) * 4);
        b.set(xx, yy, R('stone', 4 + (k % 2 ? 1 : 0)));
      }
    }
  // The sigil ring, centred behind the Guardian's head.
  const sx = cx;
  const sy = 30;
  if (done) {
    // Open: a lit passage, palest at its heart, with steps rising away.
    for (let yy = sy - 22; yy <= sy + 22; yy++)
      for (let xx = sx - 22; xx <= sx + 22; xx++) {
        const e = ((xx + 0.5 - sx) / 21) ** 2 + ((yy + 0.5 - sy) / 21) ** 2;
        if (e > 1) continue;
        const step = e < 0.25 ? 6 : e < 0.55 ? 5 : 4;
        b.set(xx, yy, R('gold', bayer(xx, yy) < 0.2 && step > 4 ? step - 1 : step));
      }
    for (let k = 0; k < 5; k++) {
      const yy = sy + 4 + k * 3;
      const half = 6 + k * 3;
      b.hline(Math.round(sx - half), yy, half * 2, R('gold', 4));
    }
  }
  for (const [rr, step] of [
    [24, 3],
    [23, 4],
    [20, 3],
  ] as const)
    for (let a = 0; a < 360; a += 1) {
      const t = (a * Math.PI) / 180;
      b.set(Math.round(sx + Math.cos(t) * rr), Math.round(sy + Math.sin(t) * rr), R('gold', step + (done ? 1 : 0)));
    }
  // Runes between the rings: a tick every 15°.
  for (let a = 0; a < 360; a += 15) {
    const t = (a * Math.PI) / 180;
    b.set(Math.round(sx + Math.cos(t) * 21.5), Math.round(sy + Math.sin(t) * 21.5), R('gold', a % 45 ? 4 : 6));
  }
}

function sideAndSouth(b: PixelBuffer, d: Interior): void {
  // The side walls, seen from above: a dark top and a lit inner edge.
  for (const x of [0, d.width - 10]) {
    b.rect(x, 0, 10, d.height, R('stone', 1));
    for (let y = 4; y < d.height; y += 8) b.hline(x + 1, y, 8, R('stone', 2));
    b.vline(x === 0 ? 9 : x, WALL, d.height - WALL, R('stone', 3));
    b.vline(x === 0 ? 8 : x + 1, WALL, d.height - WALL, R('stone', 2));
  }
  // The south wall each side of the gate, and the gate's posts.
  for (const [x, w] of [
    [0, 152],
    [184, 152],
  ] as const) {
    b.rect(x, 212, w, 12, R('stone', 1));
    b.hline(x, 212, w, R('stone', 3));
    b.hline(x, 213, w, R('stone', 2));
  }
  for (const x of [146, 184]) block(b, x, 206, 6, 18, 'stone', 4);
  // The threshold, and day beyond it.
  b.rect(152, 212, 32, 6, R('stone', 4));
  b.hline(152, 212, 32, R('stone', 5));
  for (let y = 218; y < d.height; y++) for (let x = 152; x < 184; x++) b.set(x, y, R('plaster', bayer(x, y) < 0.5 ? 4 : 5));
}

// ── Furniture ──────────────────────────────────────────────────────────────

/** Three standing tablets of pale stone, cut with lines of working, on a plinth with an hourglass. */
const tablets = (w: number, h: number) => (q: PixelBuffer) => {
  block(q, 0, h - 22, w, 22, 'stone', 3);
  q.hline(0, h - 22, w, R('stone', 5));
  for (const [x, top, tw] of [
    [3, 6, 11],
    [16, 0, 12],
    [30, 8, 11],
  ] as const) {
    const bottom = h - 20;
    for (let y = top; y < bottom; y++)
      for (let i = 0; i < tw; i++) {
        // A rounded head.
        if (y - top < 2 && (i === 0 || i === tw - 1)) continue;
        q.set(x + i, y, R('sand', i === 0 ? 2 : i === tw - 1 ? 2 : y - top < 2 ? 5 : 4));
      }
    // Lines of working, cut into the face.
    for (let y = top + 4; y < bottom - 3; y += 3) {
      const len = 3 + Math.floor(hash(x, y, 31) * (tw - 6));
      q.hline(x + 2, y, len, R('sand', 1));
      if (hash(x, y, 32) < 0.4) q.set(x + 3 + len, y, R('sand', 1));
    }
  }
  // The hourglass on the plinth: the clock that stops nothing.
  const hx = w - 9;
  const hy = h - 30;
  q.hline(hx, hy, 6, R('metal', 5));
  q.hline(hx, hy + 9, 6, R('metal', 4));
  for (let k = 0; k < 4; k++) {
    q.hline(hx + 1 + (k >> 1), hy + 1 + k, 4 - (k >> 1) * 2, R('plaster', 5));
    q.hline(hx + 1 + ((3 - k) >> 1), hy + 5 + k, 4 - ((3 - k) >> 1) * 2, R('plaster', 5));
  }
  q.hline(hx + 2, hy + 7, 2, R('gold', 4));
  q.hline(hx + 1, hy + 8, 4, R('gold', 4));
  q.set(hx + 2, hy + 4, R('gold', 4));
};

/** A lectern holding an open ledger, a red mark on a line, a quill. */
const ledger = (w: number, h: number) => (q: PixelBuffer) => {
  // The lectern: a post on a foot, under a slanted desk.
  block(q, w / 2 - 4, h - 22, 8, 18, 'wood', 3);
  block(q, w / 2 - 12, h - 5, 24, 5, 'wood', 2);
  block(q, 2, 10, w - 4, 14, 'wood', 3);
  // The open book.
  for (const [x0, lit] of [
    [5, 5],
    [w / 2, 4],
  ] as const) {
    q.rect(x0, 2, w / 2 - 5, 18, R('plaster', lit));
    q.hline(x0, 2, w / 2 - 5, R('plaster', 5));
    for (let y = 5; y < 18; y += 2) q.hline(x0 + 2, y, 6 + Math.floor(hash(x0, y, 41) * (w / 2 - 12)), R('ink', 2));
  }
  q.vline(w / 2 - 1, 2, 18, R('plaster', 1));
  q.rect(9, 11, 9, 1, R('crimson', 4));
  q.set(19, 10, R('crimson', 4));
  q.set(19, 12, R('crimson', 4));
  // The quill.
  line(q, w - 9, 0, w - 4, 9, R('plaster', 5));
  line(q, w - 8, 0, w - 4, 8, R('plaster', 4));
};

/** A tall shelf against the wall: scrolls, bound volumes and tablets on three shelves. */
const shelf = (w: number, h: number) => (q: PixelBuffer) => {
  block(q, 0, 0, w, h, 'wood', 2);
  q.rect(3, 6, w - 6, h - 10, R('wood', 1));
  block(q, -1, 0, w + 2, 5, 'wood', 4);
  for (let s = 0; s < 3; s++) {
    const y = 6 + s * 15;
    q.rect(3, y + 13, w - 6, 2, R('wood', 4));
    let x = 4;
    for (let k = 0; x < w - 6; k++) {
      const kind = hash(s, k, 51);
      if (kind < 0.35) {
        // A scroll lying down.
        q.rect(x, y + 9, 7, 4, R('sand', 4));
        q.hline(x, y + 9, 7, R('sand', 5));
        q.vline(x, y + 9, 4, R('sand', 2));
        x += 8;
      } else if (kind < 0.8) {
        const ramp = ['crimson', 'gold', 'violet', 'metal'][Math.floor(hash(s, k, 52) * 4)]!;
        const bh = 9 + Math.floor(hash(s, k, 53) * 4);
        q.rect(x, y + 13 - bh, 3, bh, R(ramp, 3));
        q.vline(x, y + 13 - bh, bh, R(ramp, 4));
        q.set(x + 1, y + 15 - bh, R('gold', 4));
        x += 3;
      } else {
        // A small tablet leaning.
        q.rect(x, y + 5, 6, 8, R('stone', 4));
        q.hline(x, y + 5, 6, R('stone', 6));
        x += 7;
      }
    }
  }
};

/** A wall of record niches; after the victory, the Axiom Sigil hangs in the middle. */
const attempts = (done: boolean) => (w: number, h: number) => (q: PixelBuffer) => {
  block(q, 0, 0, w, h, 'stone', 4);
  speckle(q, 1, 1, w - 2, h - 2, 'stone', 4, 61);
  block(q, -1, 0, w + 2, 5, 'stone', 5);
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++) {
      if (done && r === 1 && (c === 1 || c === 2)) continue;
      const x = 4 + c * 12;
      const y = 8 + r * 14;
      q.rect(x, y, 9, 10, R('ink', 2));
      q.hline(x, y + 9, 9, R('stone', 2));
      // A rolled record, or a plaque, in some of them.
      const n = hash(r, c, 62);
      if (n < 0.5) {
        q.rect(x + 1, y + 6, 7, 3, R('sand', 4));
        q.vline(x + 1, y + 6, 3, R('sand', 2));
      } else if (n < 0.8) q.rect(x + 2, y + 2, 5, 6, R('metal', 4));
    }
  if (done) {
    // The Axiom Sigil: a gold disc with the five-axis star, in a lit recess.
    q.rect(16, 21, 20, 13, R('ink', 1));
    q.ellipse(20, 21, 12, 12, R('gold', 4));
    q.ellipse(22, 23, 8, 8, R('gold', 5));
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
      line(q, 26, 27, Math.round(26 + Math.cos(a) * 4), Math.round(27 + Math.sin(a) * 4), R('gold', 6));
    }
  }
};

/** The examiners' table: a long stone-topped table, a high-backed empty chair, papers and an inkwell. */
const table = (w: number, h: number) => (q: PixelBuffer) => {
  // The chair behind.
  block(q, w / 2 - 6, 0, 12, 14, 'wood', 2);
  q.rect(w / 2 - 4, 2, 8, 8, R('crimson', 2));
  // The top, and the front with its panels.
  block(q, 0, 10, w, 7, 'stone', 5);
  block(q, 2, 17, w - 4, h - 17, 'wood', 2);
  for (let x = 6; x < w - 8; x += 13) {
    q.rect(x, 20, 9, h - 25, R('wood', 3));
    q.hline(x, 20, 9, R('wood', 1));
  }
  // Papers, an inkwell and a candle.
  q.rect(8, 11, 10, 4, R('plaster', 5));
  q.rect(20, 12, 8, 3, R('plaster', 4));
  q.hline(9, 12, 7, R('ink', 2));
  q.rect(w - 16, 11, 3, 3, R('ink', 1));
  q.rect(w - 9, 8, 2, 5, R('plaster', 5));
  q.set(w - 9, 7, R('molten', 6));
  q.set(w - 9, 6, R('molten', 5));
};

/** The Unseen Chest: iron-bound, sealed with the sigil in gold. */
const chest = (w: number, h: number) => (q: PixelBuffer) => {
  // The lid.
  for (let y = 0; y < 9; y++) {
    const inset = y < 2 ? 2 - y : 0;
    q.hline(inset, y, w - inset * 2, R('wood', y < 2 ? 4 : 3));
  }
  // The body.
  block(q, 0, 9, w, h - 9, 'wood', 2);
  q.hline(0, 9, w, R('wood', 1));
  // Iron bands and studs.
  for (const x of [3, w - 6]) {
    q.rect(x, 0, 3, h, R('metal', 3));
    q.vline(x, 0, h, R('metal', 5));
    for (let y = 3; y < h - 2; y += 5) q.set(x + 1, y, R('metal', 6));
  }
  q.hline(0, h - 3, w, R('metal', 3));
  // The seal.
  q.ellipse(w / 2 - 4, 6, 8, 8, R('gold', 3));
  q.ellipse(w / 2 - 3, 7, 6, 6, R('gold', 4));
  q.set(w / 2, 9, R('gold', 6));
  q.set(w / 2 - 1, 10, R('gold', 2));
};

/** A dais of two steps with a lectern on top. */
const dais = (w: number, h: number) => (q: PixelBuffer) => {
  block(q, 0, h - 10, w, 10, 'stone', 3);
  block(q, 6, h - 18, w - 12, 9, 'stone', 4);
  for (let x = 10; x < w - 10; x += 12) q.vline(x, h - 8, 7, R('stone', 2));
  // The lectern.
  block(q, w / 2 - 3, 4, 6, h - 21, 'wood', 3);
  block(q, w / 2 - 10, 0, 20, 6, 'wood', 4);
  q.rect(w / 2 - 8, 1, 7, 3, R('plaster', 5));
  q.rect(w / 2 + 1, 1, 7, 3, R('plaster', 4));
};

/** A brazier: a stone pedestal, an iron bowl, and fire in three frames. */
function brazier(w: number, h: number, frame: number): PixelBuffer {
  const q = new PixelBuffer(w, h);
  block(q, w / 2 - 3, h - 14, 6, 11, 'stone', 4);
  block(q, w / 2 - 5, h - 4, 10, 4, 'stone', 3);
  block(q, 1, h - 18, w - 2, 5, 'metal', 4);
  q.hline(1, h - 18, w - 2, R('metal', 6));
  q.hline(3, h - 19, w - 6, R('molten', 3));
  // Flames: tongues rising from the coals, swaying by frame.
  for (let i = 2; i < w - 2; i++) {
    const sway = Math.round(Math.sin((i + frame * 2.1) * 1.3) * 1.5);
    const tall = 3 + Math.floor(hash(i, frame, 71) * 6) + (i > 4 && i < w - 5 ? 3 : 0);
    for (let k = 0; k < tall; k++) {
      const y = h - 20 - k;
      const x = i + (k > tall / 2 ? sway : 0);
      const t = k / tall;
      q.set(x, y, R('molten', t < 0.3 ? 6 : t < 0.6 ? 5 : t < 0.85 ? 4 : 3));
    }
  }
  q.set(w / 2, h - 21, R('molten', 7));
  return q;
}

export function buildGuardian(d: Interior, s: RoomState): InteriorArt {
  const b = new PixelBuffer(d.width, d.height);
  floor(b, d);
  northWall(b, d);
  niche(b, s.done);
  for (const x of PILLARS) pillar(b, x);
  sideAndSouth(b, d);
  inlay(b, s.glow);

  const box = (id: string) => d.points.find((p) => p.id === id)!.box;
  const props: InteriorProp[] = [];
  const at = (id: string, paint: (w: number, h: number) => (q: PixelBuffer) => void, shade = true) => {
    const r = box(id);
    if (shade) shadow(b, r.x - 2, r.y + r.h - 6, r.w + 4, 10);
    props.push(prop(r, r.y + r.h, paint(r.w, r.h)));
  };
  at('reckoning-tablets', tablets);
  at('flawed-ledger', ledger);
  at('axiom-shelf', shelf, false);
  at('hall-of-attempts', attempts(s.done), false);
  at('examiners-table', table);
  at('unseen-chest', chest);
  at('speakers-dais', dais);
  // The Guardian's throne casts a shadow on the floor before it.
  shadow(b, 136, 80, 64, 14);

  const fires: Light[] = [];
  for (const x of [104, 216]) {
    const r = { x, y: 50, w: 16, h: 24 };
    shadow(b, r.x - 1, r.y + r.h - 5, r.w + 2, 8);
    const frames = [0, 1, 2].map((f) => brazier(r.w, r.h, f));
    props.push({ buf: frames[0]!, frames, frameMs: 180, x: r.x, y: r.y, baseY: r.y + r.h });
    fires.push({ x: x + 8, y: 52, radius: 64, intensity: 0.5, color: EMBER });
  }

  // A light at each bright axis of the inlay.
  const axes: Light[] = [];
  s.glow.slice(0, 5).forEach((g, k) => {
    if (g < 2) return;
    const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
    axes.push({ x: INLAY.x + Math.cos(a) * 16, y: INLAY.y + Math.sin(a) * 10, radius: 20, intensity: 0.35, color: GOLD });
  });

  const lights: Light[] = [
    // The sigil ring behind the Guardian — an open passage once it is defeated — and a faint beam of day from the gate.
    s.done ? { x: 168, y: 30, radius: 130, intensity: 0.6, color: PASSAGE } : { x: 168, y: 30, radius: 110, intensity: 0.45, color: GOLD },
    { x: 168, y: 222, radius: 70, intensity: 0.3, color: DAY },
    ...(s.done ? [{ x: 288, y: 34, radius: 34, intensity: 0.35, color: GOLD } as Light] : []),
    ...axes,
    ...fires,
  ];
  return { base: b, props, lights, flicker: fires, grade: { ambient: -1, tint: [1.02, 0.98, 0.96], lightSteps: 2, glow: 0.15 }, looks: s.done ? { guardian: 'guardianBowed' } : undefined };
}

// ── The Guardian (56×72) ───────────────────────────────────────────────────

interface Pose {
  /** How far the head is lowered (a bow). */
  readonly bow: number;
  readonly eyes: 'open' | 'shut' | 'low';
  /** The eyes' and glyphs' gold steps. */
  readonly eye: number;
  readonly glyph: number;
}

/**
 * A seated stone colossus: a crowned head with gold eyes, broad shoulders,
 * Σ cut in its chest, glyph strips on its forearms, fists on its knees, and
 * the throne under it. Lit from above and behind by the sigil, so its top
 * edges are pale and its flanks dark.
 */
function guardianFrame(p: Pose): PixelBuffer {
  const b = new PixelBuffer(56, 72);
  const S = (step: number) => R('stone', step);
  // The throne under it, and its feet.
  block(b, 3, 62, 50, 10, 'stone', 3);
  b.hline(3, 66, 50, S(2));
  for (const x of [9, 33]) block(b, x, 64, 14, 7, 'stone', 4);
  // Legs and knees.
  for (const x of [8, 29]) {
    block(b, x, 52, 19, 13, 'stone', 4);
    b.hline(x + 1, 53, 17, S(6));
    b.hline(x + 1, 54, 17, S(5));
  }
  // Torso, with a chest plate.
  block(b, 12, 28, 32, 26, 'stone', 4);
  block(b, 17, 31, 22, 16, 'stone', 5);
  glyph(b, ['#####', '.#...', '..#..', '.#...', '#####'], 26, 36, R('gold', p.glyph));
  // Shoulders: rounded pauldrons, lit on top.
  for (const x of [1, 41]) {
    for (let y = 27; y < 42; y++)
      for (let i = 0; i < 14; i++) {
        const dx = i - 6.5;
        const dy = y - 33;
        if (dy < 0 && dx * dx + dy * dy * 3 > 52) continue;
        b.set(x + i, y, S(y < 30 ? 6 : y < 33 ? 5 : i === 0 || i === 13 ? 3 : 4));
      }
    b.hline(x + 1, 41, 12, S(2));
  }
  // Arms down the sides, forearms across the thighs, fists on the knees.
  for (const [x, fx] of [
    [3, 19],
    [43, 30],
  ] as const) {
    block(b, x, 41, 10, 12, 'stone', 3);
    block(b, Math.min(x, fx), 47, Math.abs(fx - x) + 8, 7, 'stone', 4);
    // A glyph strip along the forearm.
    for (let k = 0; k < 4; k++) b.set(Math.min(x, fx) + 2 + k * 3, 50, R('gold', p.glyph));
    block(b, fx, 48, 7, 8, 'stone', 5);
    b.hline(fx + 1, 52, 5, S(3));
  }
  // The neck.
  block(b, 22, 25 + p.bow, 12, 6, 'stone', 3);
  // The head: chamfered, lit on top, a brow ridge, eyes, a nose ridge, a mouth slit and a jaw.
  const hy = 7 + p.bow;
  for (let y = hy; y < hy + 21; y++)
    for (let x = 15; x < 41; x++) {
      const t = y - hy;
      const chamfer = t < 3 ? 3 - t : t > 16 ? t - 16 : 0;
      if (x < 15 + chamfer || x > 40 - chamfer) continue;
      let step = t < 2 ? 6 : 5;
      if (x === 15 + chamfer || x === 40 - chamfer) step = 3;
      else if (x > 33) step -= 1;
      b.set(x, y, S(step));
    }
  b.hline(17, hy + 7, 22, S(3)); // brow
  b.vline(27, hy + 9, 6, S(6)); // nose ridge
  b.vline(28, hy + 9, 6, S(5));
  b.hline(23, hy + 16, 10, S(2)); // mouth
  for (const ex of [19, 31]) {
    if (p.eyes === 'shut') b.hline(ex, hy + 9, 6, S(2));
    else if (p.eyes === 'low') b.hline(ex, hy + 10, 6, R('gold', p.eye));
    else {
      b.rect(ex, hy + 8, 6, 3, R('gold', p.eye));
      b.hline(ex + 1, hy + 9, 4, R('gold', Math.min(6, p.eye + 1)));
    }
  }
  // The crown: a gold circlet and three points.
  b.hline(16, hy, 24, R('gold', 3));
  b.hline(16, hy + 1, 24, R('gold', 2));
  for (const [cx, ch] of [
    [21, 4],
    [28, 7],
    [35, 4],
  ] as const) {
    for (let k = 0; k < ch; k++) b.hline(cx - Math.max(0, 2 - Math.floor(k / 2)), hy - 1 - k, 1 + 2 * Math.max(0, 2 - Math.floor(k / 2)), S(k === ch - 1 ? 6 : 5));
    b.set(cx, hy - ch, R('gold', p.glyph));
  }
  // Cracks of age: two thin diagonals.
  line(b, 14, 33, 17, 39, S(2));
  line(b, 40, 56, 37, 61, S(2));
  return b.outline(R('ink', 0));
}

const AWAKE: Pose = { bow: 0, eyes: 'open', eye: 5, glyph: 4 };
const SPEAKING: Pose = { bow: 0, eyes: 'open', eye: 6, glyph: 6 };
const BLINK: Pose = { bow: 0, eyes: 'shut', eye: 5, glyph: 3 };
const BOWED: Pose = { bow: 5, eyes: 'low', eye: 5, glyph: 5 };

/** Awake, speaking with its glyphs pulsing, awake, a blink, awake: the first picture is the last. */
export function guardianFrames(): PixelBuffer[] {
  const awake = guardianFrame(AWAKE);
  return [awake, awake, guardianFrame(SPEAKING), awake, awake, guardianFrame(BLINK), awake];
}

/** After the victory: head bowed, eyes lit and calm, the glyphs breathing. */
export function guardianBowedFrames(): PixelBuffer[] {
  const bowed = guardianFrame(BOWED);
  return [bowed, bowed, guardianFrame({ ...BOWED, glyph: 6 }), bowed];
}
