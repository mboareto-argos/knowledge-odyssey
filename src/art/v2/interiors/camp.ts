import type { Interior, Rect } from '../../../content/interiors';
import { bayer, fbm, hash2 } from '../../noise';
import { rampNameOf, rampStepOf } from '../../palette';
import { PixelBuffer } from '../../pixel';
import type { Light } from '../compose';
import { blob, clump, cylinder, line, panel, R } from '../kit';
import type { InteriorArt, InteriorProp } from './library';

/**
 * Trailhead Camp, the first place of World 01, at dusk: a clearing in a
 * pine forest under a violet sky, with the campfire at its heart. The same
 * 3/4 view and palette as the library and the region maps.
 *
 * Ground, sky, the tree lines and the shrubs at the front are baked into
 * `base`. Everything that stands up — the vocabulary line, the outfitter's
 * table, the crates, the easel with the journey map, the logs, the fire,
 * the tent, the study bench, the journal stump and the signpost — is a prop
 * drawn in depth order with the people. Interactive props are drawn at their
 * points' boxes, so art and data line up. The fire is animated.
 */

const FIRE = [255, 170, 90] as const;
const LAMP = [255, 196, 120] as const;
const SCREEN = [120, 240, 220] as const;
const BOOKS = ['crimson', 'roofB', 'cloth', 'gold', 'violet', 'wheat'] as const;

function rampStep(v: number): { ramp: string; step: number } | null {
  const step = rampStepOf(v);
  return step < 0 ? null : { ramp: rampNameOf(v), step };
}

/** Darken what is already painted, softly: one step at the rim, two in the core. */
function shadow(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  for (let yy = Math.floor(y); yy < y + h; yy++)
    for (let xx = Math.floor(x); xx < x + w; xx++) {
      const dx = (xx + 0.5 - (x + w / 2)) / (w / 2);
      const dy = (yy + 0.5 - (y + h / 2)) / (h / 2);
      const dd = dx * dx + dy * dy;
      if (dd > 1) continue;
      const s = rampStep(b.get(xx, yy));
      if (s) b.set(xx, yy, R(s.ramp, Math.max(0, s.step - (dd < 0.45 ? 2 : 1))));
    }
}

function prop(r: Rect, baseY: number, paint: (b: PixelBuffer) => void): InteriorProp {
  const buf = new PixelBuffer(r.w, r.h);
  paint(buf);
  return { buf, x: r.x, y: r.y, baseY };
}

// ── Sky, forest and ground ──

/** A conifer: stacked, ragged tiers lit from the top-left, on a short trunk. */
function conifer(b: PixelBuffer, cx: number, baseY: number, h: number, w: number, base: number, seed: number): void {
  b.rect(Math.round(cx - 1), baseY - 4, 3, 4, R('wood', 1));
  const tiers = Math.max(2, Math.round(h / 9));
  for (let t = 0; t < tiers; t++) {
    const top = baseY - 3 - h + (t * h) / tiers;
    const th = (h / tiers) * 1.6;
    const half = (w / 2) * (0.45 + (0.55 * (t + 1)) / tiers);
    for (let y = Math.floor(top); y < top + th && y < baseY - 2; y++) {
      const k = (y - top) / th;
      const hw = half * k + (hash2(y, t, seed) - 0.5) * 1.6;
      for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
        const u = (x - (cx - hw)) / Math.max(1, 2 * hw);
        let s = base + (u < 0.35 ? 1 : u > 0.75 ? -1 : 0);
        if (k > 0.82) s -= 1;
        b.set(x, y, R('pine', Math.max(0, Math.min(5, s))));
      }
    }
  }
}

function sky(b: PixelBuffer, w: number): void {
  // Dusk: deep violet above, a warm band at the horizon, dithered between.
  const bands: [number, string, number][] = [[0, 'violet', 1], [5, 'violet', 2], [10, 'violet', 3], [14, 'rose', 1], [18, 'rose', 2], [21, 'roofR', 3]];
  for (let y = 0; y < 26; y++) {
    let i = 0;
    while (i + 1 < bands.length && bands[i + 1]![0] <= y) i++;
    const [y0, ramp, step] = bands[i]!;
    const next = bands[i + 1];
    for (let x = 0; x < w; x++) {
      const t = next ? (y - y0) / (next[0] - y0) : 0;
      const [r, s] = next && bayer(x, y) < t * 0.8 ? [next[1], next[2]] : [ramp, step];
      b.set(x, y, R(r, s));
    }
  }
  // A few early stars.
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(hash2(i, 1, 41) * w);
    const y = Math.floor(hash2(i, 2, 41) * 11);
    b.set(x, y, hash2(i, 3, 41) < 0.3 ? R('gold', 6) : R('plaster', 4));
  }
  b.set(300, 4, R('plaster', 5)).set(301, 4, R('plaster', 5)).set(300, 5, R('plaster', 5)).set(299, 4, R('plaster', 3));
  // Distant ridge.
  for (let x = 0; x < w; x++) {
    const top = 15 + Math.round(fbm(x, 0, 40, 7) * 10 + Math.abs(Math.sin(x / 37)) * 3);
    for (let y = top; y < 30; y++) b.set(x, y, R('violet', y === top ? 2 : 1));
  }
}

function forest(b: PixelBuffer, d: Interior): void {
  // Back rows of pines, darker behind; their feet make the edge of the clearing.
  b.rect(0, 26, d.width, 16, R('pine', 0));
  for (let x = -6; x < d.width + 8; x += 9) conifer(b, x + hash2(x, 1, 3) * 5, 34 + Math.round(hash2(x, 2, 3) * 4), 20 + hash2(x, 3, 3) * 8, 14, 1, x);
  for (let x = 2; x < d.width + 8; x += 13) conifer(b, x + hash2(x, 4, 5) * 6, 44 + Math.round(hash2(x, 5, 5) * 3), 26 + hash2(x, 6, 5) * 8, 18, 2, x + 9);
  // The tree lines at the sides, trunks to the ground.
  for (const x0 of [0, d.width - 16]) {
    b.rect(x0, 40, 16, d.height - 40, R('pine', 0));
    for (let y = 70; y <= d.height + 24; y += 34) {
      const cx = x0 + 8 + (hash2(y, x0, 9) - 0.5) * 6;
      conifer(b, cx, y, 40, 24, 2, y + x0);
    }
  }
}

function ground(b: PixelBuffer, d: Interior): void {
  // Meadow grass in soft patches, with tufts and a few small flowers.
  for (let y = 40; y < d.height; y++)
    for (let x = 16; x < d.width - 16; x++) {
      const n = fbm(x, y, 14, 3);
      let s = n < 0.38 ? 2 : n > 0.62 ? 4 : 3;
      if (hash2(x, y, 11) < 0.05) s += 1;
      b.set(x, y, R('grass', s));
    }
  for (let i = 0; i < 260; i++) {
    const x = 18 + Math.floor(hash2(i, 0, 13) * (d.width - 36));
    const y = 46 + Math.floor(hash2(i, 1, 13) * (d.height - 58));
    b.set(x, y, R('grass', 5)).set(x - 1, y + 1, R('grass', 4)).set(x + 1, y + 1, R('grass', 4));
  }
  const flowers = [R('gold', 5), R('rose', 4), R('plaster', 5), R('violet', 6)];
  for (let i = 0; i < 46; i++) {
    const x = 20 + Math.floor(hash2(i, 0, 17) * (d.width - 40));
    const y = 50 + Math.floor(hash2(i, 1, 17) * (d.height - 66));
    b.set(x, y, flowers[i % flowers.length]!);
  }
  // The worn clearing around the fire, frayed at its edge.
  const cx = 192;
  const cy = 126;
  for (let y = 88; y < 170; y++)
    for (let x = 110; x < 276; x++) {
      const e = ((x - cx) / 74) ** 2 + ((y - cy) / 34) ** 2 + (fbm(x, y, 6, 19) - 0.5) * 0.5;
      if (e > 1) continue;
      if (e > 0.88 && bayer(x, y) < (e - 0.88) * 8) continue;
      b.set(x, y, R('dirt', e < 0.35 ? 4 : hash2(x, y, 23) < 0.15 ? 3 : 4 - (e > 0.7 ? 1 : 0)));
    }
  // The trail from the way out up to the clearing, with ruts and pebbles.
  for (let y = 140; y < d.height; y++) {
    const mid = 192 + Math.round(Math.sin(y / 15) * 2);
    const half = 13 + Math.round(hash2(y, 0, 29) * 2);
    for (let x = mid - half; x <= mid + half; x++) {
      const edge = Math.abs(x - mid) >= half - 1;
      b.set(x, y, R('dirt', edge ? 3 : (x - mid === -6 || x - mid === 6) && y % 3 ? 3 : 4));
    }
  }
  for (let i = 0; i < 70; i++) {
    const x = 120 + Math.floor(hash2(i, 0, 31) * 150);
    const y = 96 + Math.floor(hash2(i, 1, 31) * 126);
    const s = rampStep(b.get(x, y));
    if (s?.ramp === 'dirt') b.set(x, y, R('stone', hash2(i, 2, 31) < 0.5 ? 4 : 5));
  }
  // Stepping stones to the tent and to the outfitter's table.
  for (const [x, y] of [[262, 112], [276, 104], [290, 108], [112, 128], [100, 136], [124, 140]] as const) {
    blob(b, x, y, 7, 4, 'stone', 4);
  }
}

/** Front edge: ferns and shrubs, open where the trail leaves. */
function frontShrubs(b: PixelBuffer, d: Interior): void {
  for (let x = 10; x < d.width - 6; x += 11) {
    if (x > d.exit.x - 10 && x < d.exit.x + d.exit.w + 4) continue;
    clump(b, x + hash2(x, 0, 37) * 4, 216 + hash2(x, 1, 37) * 3, 8 + hash2(x, 2, 37) * 2, 'leaf', 3, x);
  }
  // Two boulders flank the trail out.
  blob(b, d.exit.x - 12, 206, 14, 12, 'stone', 4);
  blob(b, d.exit.x + d.exit.w - 1, 207, 13, 11, 'stone', 4);
  // Fireflies over the shrubs (emissive: they keep their glow at dusk).
  for (const [x, y] of [[40, 204], [86, 198], [118, 210], [262, 202], [318, 208], [352, 196], [30, 150], [356, 120]] as const) b.set(x, y, R('neon', 5));
}

// ── Props ──

function vocabularyLine(w: number, h: number) {
  return (b: PixelBuffer) => {
    for (const x of [1, w - 5]) {
      cylinder(b, x, 2, 4, h - 2, 'wood', 3);
      b.hline(x, 2, 4, R('wood', 5));
    }
    // The rope sags between the posts; the cards hang from pegs.
    const sag = (x: number) => 6 + Math.round(4 * Math.sin((Math.PI * (x - 4)) / (w - 8)));
    for (let x = 4; x < w - 4; x++) b.set(x, sag(x), R('wheat', 2));
    const tints = [['plaster', 5], ['plaster', 5], ['gold', 5], ['plaster', 5], ['roofB', 6], ['plaster', 5], ['wheat', 5], ['plaster', 5]] as const;
    for (let i = 0; i < 8; i++) {
      const x = 8 + i * 10;
      const y = sag(x + 3) + 1;
      const [ramp, step] = tints[i]!;
      const tilt = i % 3 === 1 ? 1 : 0;
      b.rect(x, y + 1, 8, 10, R(ramp, step));
      b.vline(x + 7, y + 1, 10, R(ramp, step - 1));
      b.hline(x, y + 10, 8, R(ramp, step - 2));
      b.hline(x + 1 + tilt, y + 4, 4, R('ink', 2));
      b.hline(x + 1, y + 6, 5, R('plaster', 2));
      b.hline(x + 1, y + 8, 3 + (i % 3), R('plaster', 2));
      b.rect(x + 3, y, 2, 2, R('wood', 5));
    }
  };
}

function outfitterTable(w: number, h: number) {
  return (b: PixelBuffer) => {
    const top = 14;
    // Trestle legs and a crate underneath.
    for (const x of [3, w - 7]) {
      b.rect(x, top + 6, 4, h - top - 6, R('wood', 1));
      b.vline(x, top + 6, h - top - 6, R('wood', 2));
    }
    panel(b, 16, top + 10, 18, h - top - 10, 'wood', 3);
    line(b, 17, top + 11, 32, h - 2, R('wood', 2));
    // Table top: long planks, lit edge, dark apron.
    b.rect(0, top, w, 6, R('wood', 4));
    for (let x = 0; x < w; x += 12) b.vline(x, top, 6, R('wood', 3));
    b.hline(0, top, w, R('wood', 5));
    b.rect(0, top + 6, w, 3, R('wood', 2));
    b.hline(0, top + 9, w, R('wood', 1));
    // A backpack with a bedroll.
    b.ellipse(2, 1, 14, 16, R('cloth', 2));
    b.ellipse(3, 2, 11, 13, R('cloth', 3));
    b.rect(4, 7, 8, 6, R('cloth', 4)).hline(4, 7, 8, R('cloth', 5));
    b.rect(7, 9, 2, 2, R('gold', 4));
    b.rect(1, 0, 15, 4, R('crimson', 3)).hline(1, 0, 15, R('crimson', 5));
    // A laptop with a terminal open (its glow is emissive).
    b.rect(20, 1, 16, 11, R('metal', 2));
    b.rect(21, 2, 14, 9, R('neon', 1));
    for (const [y, len] of [[3, 9], [5, 6], [7, 10], [9, 4]] as const) b.hline(22, y, len, R('neon', y === 9 ? 6 : 4));
    b.rect(18, 12, 20, 2, R('metal', 5)).hline(18, 13, 20, R('metal', 3));
    // A coil of rope and a folded map.
    b.ellipse(39, 6, 9, 7, R('wheat', 3));
    b.ellipse(41, 8, 5, 3, R('wheat', 1));
    b.rect(40, 12, 8, 2, R('wheat', 5));
    // A lantern.
    b.rect(50, 2, 7, 11, R('gold', 2));
    b.rect(51, 4, 5, 7, R('molten', 6));
    b.set(53, 6, R('molten', 7));
    b.hline(50, 2, 7, R('gold', 4)).rect(52, 0, 3, 2, R('metal', 4));
  };
}

function crates(_w: number, h: number) {
  return (b: PixelBuffer) => {
    const crate = (x: number, cw: number) => {
      // Top face, lit; front face with planks and a brace.
      b.rect(x, 8, cw, 6, R('wheat', 3));
      b.hline(x, 8, cw, R('wheat', 4));
      b.rect(x + 2, 9, cw - 4, 4, R('wood', 1));
      b.rect(x, 14, cw, h - 14, R('wheat', 2));
      for (let y = 18; y < h - 1; y += 5) b.hline(x, y, cw, R('wheat', 1));
      line(b, x + 1, 15, x + cw - 2, h - 2, R('wheat', 3));
      b.vline(x, 8, h - 8, R('wheat', 4));
      b.vline(x + cw - 1, 8, h - 8, R('wheat', 1));
      b.hline(x, h - 1, cw, R('ink', 1));
    };
    crate(0, 28);
    crate(32, 28);
    // Cards waiting in both crates.
    for (const [x, tall] of [[4, 6], [9, 8], [14, 5], [36, 7], [43, 5], [49, 8]] as const) {
      b.rect(x, 10 - tall, 6, tall + 2, R('plaster', 5));
      b.vline(x + 5, 10 - tall, tall + 2, R('plaster', 3));
    }
    // Left: a tag on a string (labelled). Right: a stencilled "?" (no labels).
    line(b, 22, 15, 20, 18, R('wheat', 5));
    b.rect(14, 18, 9, 6, R('gold', 5));
    b.hline(14, 23, 9, R('gold', 3));
    b.hline(16, 20, 5, R('ink', 2)).hline(16, 22, 3, R('ink', 2));
    const q = ['.kk.', 'k..k', '...k', '..k.', '..k.', '....', '..k.'];
    q.forEach((row, y) => [...row].forEach((c, x) => c === 'k' && b.set(44 + x, 17 + y, R('ink', 1))));
  };
}

function easel(w: number, h: number) {
  return (b: PixelBuffer) => {
    // Tripod legs.
    line(b, 8, 4, 2, h - 1, R('wood', 3));
    line(b, w - 9, 4, w - 3, h - 1, R('wood', 2));
    line(b, w / 2, 30, w / 2 + 1, h - 3, R('wood', 1));
    // The board: parchment pinned in a frame, with the loop drawn on it.
    panel(b, 3, 1, w - 6, 31, 'wood', 3);
    b.rect(5, 3, w - 10, 27, R('wheat', 5));
    for (let y = 3; y < 30; y++) for (let x = 5; x < w - 5; x++) if (hash2(x, y, 43) < 0.07) b.set(x, y, R('wheat', 4));
    const cx = w / 2;
    const cy = 16;
    for (let a = 0; a < 64; a++) {
      const t = (a / 64) * Math.PI * 2;
      b.set(Math.round(cx + Math.cos(t) * 10), Math.round(cy + Math.sin(t) * 9), R('ink', 2));
    }
    // Four stations on the loop, and arrowheads going round.
    const nodes = [[cx, cy - 9, 'roofB'], [cx + 10, cy, 'grass'], [cx, cy + 9, 'gold'], [cx - 10, cy, 'crimson']] as const;
    for (const [x, y, r] of nodes) b.rect(Math.round(x) - 2, Math.round(y) - 2, 5, 5, R(r, 3)).set(Math.round(x) - 1, Math.round(y) - 1, R(r, 5));
    for (const [x, y, dx, dy] of [[cx + 7, cy - 7, 1, 1], [cx + 7, cy + 7, -1, 1], [cx - 7, cy + 7, -1, -1], [cx - 7, cy - 7, 1, -1]] as const) {
      b.set(Math.round(x), Math.round(y), R('ink', 1)).set(Math.round(x - dx), Math.round(y), R('ink', 1)).set(Math.round(x), Math.round(y - dy), R('ink', 1));
    }
    b.rect(8, 2, 2, 2, R('crimson', 4)).rect(w - 10, 2, 2, 2, R('crimson', 4));
    // The tray with chalk.
    b.rect(2, 32, w - 4, 2, R('wood', 4));
    b.rect(6, 31, 4, 1, R('plaster', 5));
  };
}

/** A log lying on its side: lit top, bark, a pale cut end on the left. */
function log(w: number, h: number) {
  return (b: PixelBuffer) => {
    b.rect(2, 1, w - 3, h - 2, R('wood', 2));
    b.hline(2, 1, w - 3, R('wood', 4));
    b.hline(2, 2, w - 3, R('wood', 3));
    for (let x = 5; x < w - 2; x += 4) b.set(x, 4 + (x % 3), R('wood', 1));
    b.hline(2, h - 2, w - 3, R('wood', 1));
    b.ellipse(0, 0, 6, h, R('wheat', 3));
    b.ellipse(1, 2, 4, h - 4, R('wheat', 4));
    b.set(2, Math.floor(h / 2), R('wheat', 2));
  };
}

/** The fire, one frame: a ring of stones, crossed logs, embers and flames that change per frame. */
function fireFrame(w: number, h: number, f: number): PixelBuffer {
  const b = new PixelBuffer(w, h);
  // Stones round the pit.
  for (let i = 0; i < 9; i++) {
    const t = (i / 9) * Math.PI * 2 + 0.3;
    blob(b, Math.round(w / 2 + Math.cos(t) * 11 - 3), Math.round(23 + Math.sin(t) * 4 - 2), 7, 5, 'stone', 4);
  }
  b.ellipse(5, 20, w - 10, 7, R('molten', 2));
  b.ellipse(7, 21, w - 14, 5, R('molten', 3));
  line(b, 6, 24, w - 7, 19, R('wood', 1));
  line(b, 6, 19, w - 7, 24, R('wood', 2));
  for (let x = 8; x < w - 8; x += 3) b.set(x, 22 + ((x + f) % 2), R('molten', 5));
  // Flames: tongues that sway and change height each frame.
  const tongues = [[w / 2, 18, 4.5], [w / 2 - 5, 13, 3.2], [w / 2 + 5, 14, 3.2], [w / 2 - 1, 9, 2.2]] as const;
  tongues.forEach(([x0, tall, r], i) => {
    const sway = Math.round(Math.sin(f * 1.7 + i * 2.1) * 1.4);
    const hh = tall + Math.round(Math.sin(f * 2.3 + i) * 2);
    for (let y = 0; y < hh; y++) {
      const k = y / hh;
      const hw = r * (1 - k) ** 0.8;
      const cx = x0 + sway * k;
      for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw); x++) {
        const u = Math.abs(x + 0.5 - cx) / Math.max(0.5, hw);
        if (u > 1) continue;
        const step = k < 0.3 && u < 0.5 ? 7 : k < 0.55 && u < 0.7 ? 6 : k < 0.85 ? 5 : 4;
        b.set(x, 21 - y, R('molten', step));
      }
    }
  });
  // Sparks rising.
  for (let i = 0; i < 3; i++) {
    const sy = (f * 3 + i * 5) % 12;
    b.set(Math.round(w / 2 + Math.sin(i * 2 + f) * 6), 8 - sy + 4 - i, R('molten', 6 + (i % 2)));
  }
  return b;
}

function tent(w: number, h: number) {
  return (b: PixelBuffer) => {
    const apex = { x: 28, y: 4 };
    const back = { x: 62, y: 1 };
    const foot = h - 4;
    // The side slope going back to the right: canvas with seams.
    for (let y = 1; y <= foot; y++) {
      const k = (y - apex.y) / (foot - apex.y);
      const xFront = apex.x + k * 26;
      const xBack = back.x + Math.max(0, (y - back.y) / (foot - back.y)) * 16;
      for (let x = Math.round(Math.max(xFront, apex.x + ((y - apex.y) / (back.y - apex.y || 1)) * 0)); x <= xBack; x++) {
        if (y < apex.y + ((x - apex.x) / (back.x - apex.x)) * (back.y - apex.y) - 0) continue;
        const seam = (x - Math.round(xFront)) % 9 === 0;
        b.set(x, y, R('sand', seam ? 1 : y > foot - 3 ? 1 : 2));
      }
    }
    line(b, apex.x, apex.y, back.x, back.y, R('sand', 4));
    // The front gable, lit, with the flaps tied back and the opening.
    for (let y = apex.y; y <= foot; y++) {
      const k = (y - apex.y) / (foot - apex.y);
      const half = k * 26;
      for (let x = Math.round(apex.x - half); x <= Math.round(apex.x + half); x++) {
        const edge = Math.abs(x - apex.x) >= half - 1;
        b.set(x, y, R('sand', edge ? 3 : 4));
      }
    }
    const openTop = 20;
    for (let y = openTop; y <= foot; y++) {
      const half = ((y - openTop) / (foot - openTop)) * 12;
      for (let x = Math.round(apex.x - half); x <= Math.round(apex.x + half); x++) b.set(x, y, R('wood', 0));
      b.set(Math.round(apex.x - half) - 1, y, R('sand', 5));
      b.set(Math.round(apex.x + half) + 1, y, R('sand', 2));
    }
    // Inside: a lantern and a pile of books.
    b.rect(apex.x - 2, 34, 4, 6, R('gold', 2));
    b.rect(apex.x - 1, 35, 2, 4, R('molten', 6));
    for (let i = 0; i < 4; i++) {
      const bw = 8 + (i % 2) * 2;
      b.rect(apex.x - 5 + (i % 2), foot - 2 - i * 3, bw, 3, R(BOOKS[i]!, 3));
      b.hline(apex.x - 5 + (i % 2), foot - 2 - i * 3, bw, R(BOOKS[i]!, 4));
    }
    // Ridge pole, pennant and guy ropes.
    b.vline(apex.x, 0, 5, R('wood', 3));
    b.rect(apex.x + 1, 0, 6, 3, R('crimson', 4)).set(apex.x + 7, 1, R('crimson', 4));
    line(b, apex.x - 2, apex.y + 2, 1, foot + 2, R('wheat', 2));
    line(b, back.x + 2, back.y + 2, w - 1, foot - 6, R('wheat', 2));
    b.rect(0, foot + 1, 2, 3, R('wood', 1));
    b.hline(0, foot + 3, w, R('ink', 1));
    b.hline(0, foot + 3, 0, R('ink', 1));
  };
}

function studyBench(w: number, h: number) {
  return (b: PixelBuffer) => {
    const top = 10;
    for (const x of [3, w - 7]) b.rect(x, top + 6, 4, h - top - 6, R('wood', 1));
    b.rect(0, top, w, 5, R('wood', 4));
    b.hline(0, top, w, R('wood', 5));
    for (let x = 6; x < w; x += 11) b.vline(x, top, 5, R('wood', 3));
    b.rect(0, top + 5, w, 2, R('wood', 2));
    // A pile of books, a candle lantern and a slate with chalk.
    for (let i = 0; i < 3; i++) {
      b.rect(2 + (i % 2), top - 3 - i * 3, 11, 3, R(BOOKS[i + 2]!, 3));
      b.hline(2 + (i % 2), top - 3 - i * 3, 11, R(BOOKS[i + 2]!, 4));
      b.vline(12 + (i % 2), top - 3 - i * 3, 3, R('plaster', 5));
    }
    b.rect(16, 3, 5, 7, R('gold', 2));
    b.rect(17, 4, 3, 5, R('molten', 6));
    b.set(18, 5, R('molten', 7));
    panel(b, 25, 0, 16, 11, 'wood', 3);
    b.rect(26, 1, 14, 9, R('stone', 1));
    b.hline(27, 3, 9, R('plaster', 4)).hline(27, 5, 6, R('plaster', 4)).hline(27, 7, 10, R('plaster', 3));
  };
}

function journalStump(w: number, h: number) {
  return (b: PixelBuffer) => {
    // Bark sides with roots, then the cut top with its rings.
    cylinder(b, 3, 8, w - 6, h - 9, 'wood', 2);
    for (const [x, dx] of [[2, -2], [w - 4, 2]] as const) line(b, x, h - 4, x + dx, h - 1, R('wood', 2));
    b.ellipse(2, 3, w - 4, 11, R('wheat', 3));
    b.ellipse(5, 5, w - 10, 7, R('wheat', 4));
    b.ellipse(9, 7, w - 18, 3, R('wheat', 3));
    // An open journal with a quill.
    b.rect(6, 2, 16, 8, R('crimson', 2));
    b.rect(7, 2, 7, 7, R('plaster', 5));
    b.rect(14, 2, 7, 7, R('plaster', 4));
    for (let y = 3; y < 8; y += 2) b.hline(8, y, 5, R('plaster', 2)).hline(15, y, 5, R('plaster', 2));
    line(b, 19, 0, 24, 6, R('plaster', 5));
    b.set(24, 7, R('ink', 1));
  };
}

function signpost(_w: number, h: number) {
  return (b: PixelBuffer) => {
    cylinder(b, 10, 4, 6, h - 6, 'wood', 3);
    b.hline(10, 4, 6, R('wood', 5));
    // Arrow boards: on to the library (a book mark), and back down the trail.
    const board = (x: number, y: number, bw: number, left: boolean) => {
      b.rect(x, y, bw, 6, R('wood', 4));
      b.hline(x, y, bw, R('wood', 5));
      b.hline(x, y + 5, bw, R('wood', 2));
      const tip = left ? x - 1 : x + bw;
      for (let k = 0; k < 3; k++) b.vline(left ? tip - k : tip + k, y + k, 6 - 2 * k, R('wood', 4));
      b.hline(x + 3, y + 3, bw - 6, R('wood', 2));
    };
    board(3, 7, 19, false);
    b.rect(5, 8, 4, 4, R('roofB', 4)).vline(7, 8, 4, R('plaster', 5));
    board(4, 17, 17, true);
    // A small lantern on a hook, and stones at the foot.
    b.hline(16, 26, 4, R('metal', 4));
    b.rect(18, 27, 4, 5, R('gold', 2));
    b.rect(19, 28, 2, 3, R('molten', 6));
    blob(b, 6, h - 5, 8, 5, 'stone', 4);
    blob(b, 14, h - 4, 8, 4, 'stone', 3);
  };
}

const FIRE_BOX: Rect = { x: 178, y: 104, w: 28, h: 30 };

export function buildCamp(d: Interior): InteriorArt {
  const b = new PixelBuffer(d.width, d.height);
  const box = Object.fromEntries(d.points.map((q) => [q.id, q.box])) as Record<string, Rect>;

  sky(b, d.width);
  ground(b, d);
  forest(b, d);
  frontShrubs(b, d);

  const props: InteriorProp[] = [];
  const add = (r: Rect, baseY: number, paint: (q: PixelBuffer) => void) => {
    shadow(b, r.x - 2, baseY - 5, r.w + 6, 9);
    props.push(prop(r, baseY, paint));
  };
  const at = (id: string) => box[id]!;
  const atBox = (id: string, paint: (w: number, h: number) => (q: PixelBuffer) => void) => {
    const r = at(id);
    add(r, r.y + r.h, paint(r.w, r.h));
  };

  atBox('vocabulary', vocabularyLine);
  atBox('outfitter', outfitterTable);
  atBox('crates', crates);
  atBox('journey-map', easel);
  atBox('tent', tent);
  atBox('bench', studyBench);
  atBox('journal', journalStump);
  atBox('signpost', signpost);
  // The guide's log, two log seats and the fire (animated: one frame per 140 ms).
  add({ x: 172, y: 98, w: 40, h: 12 }, 110, log(40, 12));
  add({ x: 136, y: 120, w: 24, h: 10 }, 130, log(24, 10));
  add({ x: 224, y: 120, w: 24, h: 10 }, 130, log(24, 10));
  shadow(b, FIRE_BOX.x - 4, 126, FIRE_BOX.w + 8, 10);
  const frames = [0, 1, 2, 3, 4, 5].map((f) => fireFrame(FIRE_BOX.w, FIRE_BOX.h, f));
  props.push({ buf: frames[0]!, frames, frameMs: 140, x: FIRE_BOX.x, y: FIRE_BOX.y, baseY: 134 });

  const o = at('outfitter');
  const t = at('tent');
  const s = at('bench');
  const g = at('signpost');
  const fire = { x: 192, y: 120, radius: 96, intensity: 0.95, color: FIRE } as const;
  const lights: Light[] = [
    fire,
    { x: o.x + 53, y: o.y + 8, radius: 34, intensity: 0.6, color: LAMP },
    { x: o.x + 28, y: o.y + 6, radius: 20, intensity: 0.45, color: SCREEN },
    { x: t.x + 28, y: t.y + 40, radius: 36, intensity: 0.6, color: LAMP },
    { x: s.x + 18, y: s.y + 6, radius: 26, intensity: 0.5, color: LAMP },
    { x: g.x + 20, y: g.y + 30, radius: 20, intensity: 0.45, color: LAMP },
  ];
  return {
    base: b,
    props,
    lights,
    flicker: [fire],
    grade: { ambient: -1, tint: [0.96, 0.93, 1.06], lightSteps: 3, glow: 0.22 },
  };
}

/** The Trail Guide: a ranger in a wide hat, a red scarf and a teal coat, with a satchel and a staff. 18×28. */
const LEGEND: Readonly<Record<string, readonly [string, number]>> = {
  k: ['ink', 1], u: ['wood', 4], t: ['wood', 5], T: ['wood', 2], b: ['crimson', 2],
  h: ['skin', 4], H: ['skin', 3], E: ['ink', 0], r: ['crimson', 3], R: ['crimson', 5],
  c: ['cloth', 3], C: ['cloth', 2], x: ['cloth', 4], m: ['dirt', 3], M: ['gold', 4],
  l: ['dirt', 2], g: ['gold', 5], p: ['wheat', 2], n: ['dirt', 2], N: ['dirt', 4], s: ['wood', 3],
};

const GUIDE = [
  '......kkkkk.......',
  '.....kuuuutk......',
  '.....kuuuuttk.....',
  '....kbbbbbbbbk....',
  '..kkuuuuuuuuttkk..',
  '..kTTTTTTTTTTTTks.',
  '....khhhhhhhHk..s.',
  '....khEhhhEhHk..s.',
  '....khhhhhhhHk..s.',
  '....kHhhhhhHHk..s.',
  '...krrRRRRrrk...s.',
  '..kcrrRRRrrcck..s.',
  '.kxccrrrrrcccCk.s.',
  '.kxcccrRrccccCkhs.',
  '.kxcccmcccccCCkhs.',
  '.kxccccmcccccCk.s.',
  '.kllllllglllllk.s.',
  '.kxccccccmmmCCk.s.',
  '.kxcccccmMMmCCk.s.',
  '.kxccccccmmmCCk.s.',
  '..kxcccccccCCk..s.',
  '..kxccccCccCCk..s.',
  '..kccccckcccCk..s.',
  '...kpppk.kppk...s.',
  '...kpppk.kppk...s.',
  '...knnnk.knnk...s.',
  '..knnNnk.knNnk..s.',
  '..kkkkkk.kkkkk..k.',
];

function grid(rows: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(rows[0]!.length, rows.length);
  rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      const ink = LEGEND[c];
      if (ink) b.set(x, y, R(ink[0], ink[1]));
    }),
  );
  return b;
}

/** Idle frames: standing, breathing, blinking, glancing aside. */
export function guideFrames(): PixelBuffer[] {
  const stand = GUIDE;
  const breathe = ['..................', ...stand.slice(0, 9), ...stand.slice(10)];
  const blink = stand.map((r, i) => (i === 7 ? '....khhhhhhhHk..s.' : r));
  const look = stand.map((r, i) => (i === 7 ? '....khhEhhhEHk..s.' : r));
  return [stand, breathe, stand, blink, stand, look, look, stand].map(grid);
}

export const GUIDE_W = 18;
export const GUIDE_H = 28;
