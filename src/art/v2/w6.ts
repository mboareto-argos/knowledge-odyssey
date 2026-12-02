import { hash2 } from '../noise';
import { PixelBuffer } from '../pixel';
import { blob, clump, cylinder, finish, line, masonry, orb, panel, R, tube } from './kit';

/**
 * World 06 — Beyond Intelligence. Islands adrift in open space, lit by
 * crystals and starlight. Research made into places: a lens that looks into a
 * mind, a compass that keeps its heading, stairs that climb back into
 * themselves, and the Singularity at the edge of the map.
 */

/** Pointed crystal, lit on its left facet. */
function crystal(b: PixelBuffer, x: number, base: number, w: number, h: number, ramp: string): void {
  for (let i = 0; i < h; i++) {
    const t = i / h;
    const half = Math.max(0.5, (w / 2) * Math.min(1, t * 2.2));
    for (let xx = Math.round(x - half); xx < Math.round(x + half); xx++) {
      const left = xx < x;
      b.set(xx, base - h + i, R(ramp, left ? (xx === Math.round(x - half) ? 7 : 6) : xx === Math.round(x + half) - 1 ? 3 : 4));
    }
  }
  b.set(x - 1, base - h + 2, R('plaster', 5));
}

/** An ellipse ring drawn as a band, front half brighter than the back. */
function ring(b: PixelBuffer, cx: number, cy: number, rx: number, ry: number, ramp: string, front: boolean): void {
  for (let a = 0; a < Math.PI * 2; a += 0.01) {
    const isFront = Math.sin(a) > 0;
    if (isFront !== front) continue;
    const x = Math.round(cx + Math.cos(a) * rx);
    const y = Math.round(cy + Math.sin(a) * ry);
    b.set(x, y, R(ramp, isFront ? 5 : 3)).set(x, y + 1, R(ramp, isFront ? 3 : 2));
  }
}

/** Main Quest — The Interpretability Lens. 74×80. */
export function interpretabilityLens(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(74, 80);
  // Dais.
  for (let s = 0; s < 3; s++) {
    const w = 74 - s * 10;
    const x = s * 5;
    const y = 74 - s * 4;
    b.rect(x, y, w, 5, R('stone', 3 + s));
    b.hline(x, y, w, R('stone', 5 + s));
  }
  // Frame and lens.
  cylinder(b, 33, 46, 8, 20, 'gold', 3);
  b.ellipse(10, 2, 54, 54, R('gold', 2));
  b.ellipse(12, 4, 50, 50, R('gold', 4));
  b.ellipse(15, 7, 44, 44, R('lagoon', lit ? 3 : 1));
  b.ellipse(18, 10, 38, 38, R('lagoon', lit ? 4 : 2));
  // Inside the lens: a magnified tracery of circuits.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = 8 + (i % 3) * 5;
    line(b, 37, 29, Math.round(37 + Math.cos(a) * r), Math.round(29 + Math.sin(a) * r), R(lit ? 'neon' : 'lagoon', lit ? 5 : 3));
    orb(b, Math.round(37 + Math.cos(a) * r), Math.round(29 + Math.sin(a) * r), 1.2, lit ? 'neon' : 'lagoon', lit);
  }
  // Glass highlight.
  for (let k = 0; k < 10; k++) b.set(22 + k, 16 - Math.floor(k / 2), R('plaster', 5));
  // The mind under study: a crystal brain on a pedestal in front.
  panel(b, 28, 60, 18, 12, 'stone', 4);
  blob(b, 26, 46, 22, 16, 'rose', 3);
  for (let y = 48; y < 60; y += 3) for (let x = 28; x < 46; x++) if (b.get(x, y) && (x + y) % 5 < 2) b.shift(x, y, -1);
  b.vline(37, 47, 13, R('rose', 1));
  if (lit) b.set(31, 50, R('plaster', 5)).set(32, 49, R('rose', 5));
  return finish(b);
}

/** Main Quest — The Alignment Compass, an armillary that keeps true north. 76×84, four frames. */
export function alignmentCompass(lit: boolean, frame = 0): PixelBuffer {
  const b = new PixelBuffer(76, 84);
  // Pedestal.
  masonry(b, 22, 66, 32, 14, 'stone', 4, 2);
  b.rect(18, 78, 40, 6, R('stone', 3));
  b.hline(18, 78, 40, R('stone', 5));
  cylinder(b, 34, 54, 8, 12, 'gold', 3);
  const cx = 38;
  const cy = 32;
  const t = (frame % 4) / 4;
  const rings: [number, number, string][] = [
    [30, 10 + Math.round(Math.sin(t * Math.PI * 2) * 6), 'gold'],
    [24 + Math.round(Math.cos(t * Math.PI * 2) * 4), 26, 'violet'],
    [26, 18 - Math.round(Math.sin(t * Math.PI * 2 + 1) * 6), 'gold'],
  ];
  for (const [rx, ry, ramp] of rings) ring(b, cx, cy, rx, Math.max(3, ry), ramp, false);
  orb(b, cx, cy, 7, lit ? 'neon' : 'violet', lit);
  // Needle: always points the same way.
  line(b, cx, cy - 18, cx, cy + 18, R('crimson', 4));
  b.set(cx, cy - 19, R('crimson', 5)).set(cx - 1, cy - 17, R('crimson', 4)).set(cx + 1, cy - 17, R('crimson', 4));
  for (const [rx, ry, ramp] of rings) ring(b, cx, cy, rx, Math.max(3, ry), ramp, true);
  return finish(b);
}

/** Side Quest — The Paper Tree, whose leaves are pages. 54×64. */
export function paperTree(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(54, 64);
  tube(b, [{ x: 27, y: 63 }, { x: 26, y: 46 }, { x: 28, y: 30 }], (t) => 4.5 - t * 1.5, 'plaster', 3);
  for (const [x, y] of [[8, 20], [46, 18], [16, 8], [38, 8], [27, 4]] as const) tube(b, [{ x: 27, y: 34 }, { x: (27 + x) / 2, y: (34 + y) / 2 + 4 }, { x, y }], (t) => 2.5 - t * 1.6, 'plaster', 3);
  for (const [x, y] of [[20, 62], [34, 62]] as const) tube(b, [{ x: 27, y: 56 }, { x, y }], 2, 'plaster', 2);
  // Pages: a dense crown of paper, shaded underneath.
  b.ellipse(5, 3, 44, 32, R('plaster', 2));
  for (let i = 0; i < 150; i++) {
    const x = 4 + Math.floor(hash2(i, 1, 61) * 46);
    const y = 2 + Math.floor(hash2(1, i, 61) * 34);
    const d = Math.hypot((x - 27) / 24, (y - 18) / 17);
    if (d > 1) continue;
    const glow = lit && i % 7 === 0;
    b.rect(x, y, 3, 2, R(glow ? 'gold' : 'plaster', glow ? 6 : y > 26 ? 3 : y > 16 ? 4 : 5));
    b.set(x + 2, y + 1, R('plaster', 3));
    if (i % 3 === 0) b.set(x, y + 1, R('ink', 2)).set(x + 1, y + 1, R('ink', 2));
  }
  // A few pages drifting down.
  for (const [x, y] of [[6, 42], [46, 48], [12, 54]] as const) b.rect(x, y, 3, 2, R('plaster', 5)).set(x + 2, y + 1, R('plaster', 3));
  return finish(b);
}

/** Challenge — The Paradox Stairs: flights that climb back to where they began. 80×70. */
export function paradoxStairs(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(80, 70);
  // Four flights round a square well, each rising toward the next corner.
  const flight = (x0: number, y0: number, dx: number, dy: number, n: number, step: number) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + dx * i;
      const y = y0 + dy * i;
      b.rect(x, y, 10, 4, R('stone', step));
      b.hline(x, y, 10, R('stone', step + 2));
      b.vline(x + 9, y, 4, R('stone', step - 1));
    }
  };
  flight(6, 58, 6, -3, 6, 4); // front, climbing right
  flight(42, 42, 4, -5, 5, 3); // right side, climbing up and back
  flight(60, 18, -6, -1, 6, 4); // back, climbing left
  flight(24, 12, -3, 5, 6, 3); // left side, coming down to the front — yet it rises
  // Corner pillars.
  for (const [x, y, h] of [[2, 50, 18], [62, 36, 22], [56, 4, 18], [4, 4, 24]] as const) {
    cylinder(b, x, y, 6, h, 'stone', 4);
    b.rect(x - 1, y - 2, 8, 2, R('stone', 6));
  }
  // The well: a window onto the stars.
  b.rect(24, 22, 30, 20, R('ink', 0));
  for (let i = 0; i < 20; i++) b.set(25 + Math.floor(hash2(i, 3, 9) * 28), 23 + Math.floor(hash2(3, i, 9) * 18), R(i % 4 ? 'plaster' : 'neon', 5));
  if (lit) for (let x = 24; x < 54; x++) b.set(x, 22, R('violet', 6));
  return finish(b);
}

/** Discovery — The Silent Monolith. 26×50. */
export function monolith(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(26, 50);
  b.rect(1, 44, 24, 6, R('stone', 3));
  b.hline(1, 44, 24, R('stone', 5));
  b.rect(5, 2, 16, 42, R('ink', 0));
  b.vline(5, 2, 42, R('ink', 2));
  b.hline(5, 2, 16, R('ink', 2));
  for (let i = 0; i < 18; i++) {
    const x = 6 + Math.floor(hash2(i, 5, 2) * 14);
    const y = 4 + Math.floor(hash2(5, i, 2) * 38);
    b.set(x, y, R(i % 5 === 0 ? 'neon' : 'plaster', i % 5 === 0 ? 5 : 4));
  }
  if (lit) for (let y = 12; y < 36; y += 6) b.hline(9, y, 8, R('violet', 6));
  return finish(b);
}

/** Boss — The Singularity: a black sun ringed with fire, held in a broken gate. 120×108. */
export function singularity(awake: boolean): PixelBuffer {
  const b = new PixelBuffer(120, 108);
  // Broken gate pillars.
  for (const [x, h] of [[8, 70], [98, 58]] as const) {
    masonry(b, x, 104 - h, 14, h, 'stone', 3, x);
    for (let k = 0; k < 14; k++) if (hash2(k, x, 3) < 0.5) b.set(x + k, 104 - h, 0);
  }
  b.rect(0, 100, 120, 8, R('stone', 3));
  b.hline(0, 100, 120, R('stone', 5));
  // Accretion disk behind and in front of the black sphere.
  const cx = 60;
  const cy = 46;
  const disk = (front: boolean) => {
    for (let a = 0; a < Math.PI * 2; a += 0.004) {
      const f = Math.sin(a) > 0;
      if (f !== front) continue;
      for (let r = 26; r < 46; r += 1) {
        const x = Math.round(cx + Math.cos(a) * r);
        const y = Math.round(cy + Math.sin(a) * r * 0.32);
        const heat = 1 - (r - 26) / 20;
        const ramp = awake ? 'molten' : 'violet';
        const step = awake ? Math.round(3 + heat * 4) : Math.round(2 + heat * 2);
        if (hash2(x, y, 7) < 0.15 + heat * 0.6 || r < 32) b.set(x, y, R(ramp, step));
      }
    }
  };
  disk(false);
  // Photon ring and the dark itself.
  b.ellipse(cx - 24, cy - 24, 48, 48, R(awake ? 'gold' : 'violet', awake ? 6 : 4));
  b.ellipse(cx - 22, cy - 22, 44, 44, R('ink', 0));
  // Lensed light bending over the top.
  for (let a = Math.PI * 1.1; a < Math.PI * 1.9; a += 0.01) b.set(Math.round(cx + Math.cos(a) * 30), Math.round(cy + Math.sin(a) * 30), R(awake ? 'molten' : 'violet', awake ? 6 : 3));
  disk(true);
  // Debris caught in orbit.
  for (const [x, y, r] of [[14, 30, 3], [104, 20, 2.5], [96, 76, 3], [24, 80, 2]] as const) blob(b, x, y, r * 2, r * 2, 'stone', 3);
  return finish(b);
}

/** Checkpoint — Starfall Camp: a tent, a telescope and a cold blue fire. 62×48, three frames. */
export function starfallCamp(frame: number): PixelBuffer {
  const b = new PixelBuffer(62, 48);
  for (let row = 0; row < 22; row++) {
    const half = Math.round(row * 0.8);
    for (let x = 16 - half; x <= 16 + half; x++) b.set(x, 22 + row, R('roofB', x < 16 ? 4 : 2));
  }
  for (let y = 34; y < 44; y++) b.hline(13, y, 7, R('ink', 1));
  b.vline(16, 20, 4, R('gold', 4));
  b.set(16, 19, R('gold', 6));
  // Telescope on a tripod.
  line(b, 50, 30, 44, 46, R('wood', 3));
  line(b, 50, 30, 56, 46, R('wood', 3));
  line(b, 50, 30, 50, 46, R('wood', 2));
  for (let i = 0; i < 16; i++) b.set(42 + i, 34 - Math.round(i * 0.9), R('gold', 4)).set(42 + i, 33 - Math.round(i * 0.9), R('gold', 5)).set(42 + i, 35 - Math.round(i * 0.9), R('gold', 2));
  // Blue fire.
  const fx = 33;
  for (const dx of [-4, -2, 2, 4]) b.set(fx + dx, 47, R('stone', 4));
  const flick = [0, 1, -1][frame % 3]!;
  for (let row = 0; row < 8; row++) {
    const w = 4 - Math.round(row * 0.5);
    for (let x = -w; x <= w; x++) b.set(fx + x + (row > 3 ? flick : 0), 46 - row, R('neon', Math.abs(x) < w - 1 ? 6 : 4));
  }
  // A fallen star, still warm.
  crystal(b, 26, 47, 5, 9, 'violet');
  return finish(b);
}

// ───────────────────────────── Dressing ─────────────────────────────

/** Cluster of crystals, 18×20. */
export function crystalCluster(v = 0): PixelBuffer {
  const b = new PixelBuffer(18, 20);
  const ramp = ['violet', 'neon', 'rose'][v % 3]!;
  const r2 = ramp === 'violet' ? 'violet' : ramp;
  crystal(b, 5, 19, 5, 10 + (v % 3), r2);
  crystal(b, 10, 19, 6, 16 - (v % 4), ramp);
  crystal(b, 14, 19, 4, 8, r2);
  b.hline(1, 19, 16, R('stone', 2));
  return b.selout();
}

/** Tree of glass leaves, 32×42. */
export function crystalTree(v = 0): PixelBuffer {
  const b = new PixelBuffer(32, 42);
  tube(b, [{ x: 16, y: 41 }, { x: 15, y: 28 }, { x: 17, y: 18 }], (t) => 2.6 - t, 'stone', 3);
  for (const [x, y] of [[6, 14], [26, 12], [16, 6]] as const) tube(b, [{ x: 16, y: 24 }, { x, y }], 1.2, 'stone', 3);
  const ramp = v % 2 ? 'violet' : 'lagoon';
  b.ellipse(2, 0, 28, 26, R(ramp, 2));
  for (const [x, y, r] of [[9, 9, 7], [23, 9, 7], [16, 6, 7], [12, 17, 6], [21, 17, 6]] as const) clump(b, x, y, r, ramp, 4, x + v);
  for (let i = 0; i < 8; i++) {
    const x = 4 + Math.floor(hash2(i, v, 6) * 24);
    const y = 2 + Math.floor(hash2(v, i, 6) * 20);
    if (b.isSolid(x, y)) b.set(x, y, R('plaster', 5));
  }
  return finish(b);
}

/** A small rock floating free, with its own underside. 22×24. */
export function floatingRock(v = 0): PixelBuffer {
  const b = new PixelBuffer(22, 24);
  for (let y = 6; y < 22; y++) {
    const half = 9 * (1 - (y - 6) / 16) ** 0.8;
    for (let x = Math.round(11 - half); x < Math.round(11 + half); x++) b.set(x, y, R('stone', x < 11 ? 3 : 2));
  }
  b.ellipse(1, 2, 20, 8, R('violet', 4));
  b.ellipse(3, 2, 12, 4, R('violet', 5));
  if (v % 2) crystal(b, 13, 5, 3, 6, 'neon');
  else clump(b, 8, 3, 3, 'violet', 3, v);
  return finish(b);
}

/** Star lamp: a captured star in a cage on a post. 10×28. */
export function starLamp(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(10, 28);
  b.vline(4, 10, 18, R('stone', 4)).vline(5, 10, 18, R('stone', 3));
  b.rect(2, 26, 6, 2, R('stone', 3));
  for (let a = 0; a < Math.PI * 2; a += 0.2) b.set(Math.round(4.5 + Math.cos(a) * 4), Math.round(5 + Math.sin(a) * 4), R('gold', 3));
  orb(b, 4.5, 5, 2.5, lit ? 'neon' : 'stone', lit);
  return finish(b);
}

/** Bridge of hardened light across the void (east–west), `len` wide. */
export function lightBridge(len: number, lit = true): PixelBuffer {
  const b = new PixelBuffer(len, 12);
  for (let x = 0; x < len; x++) {
    const shimmer = (x >> 2) % 3 === 0;
    b.set(x, 4, R(lit ? 'neon' : 'lagoon', lit ? 6 : 3));
    b.vline(x, 5, 3, R(lit ? 'neon' : 'lagoon', shimmer && lit ? 5 : 4));
    b.set(x, 8, R(lit ? 'neon' : 'lagoon', 2));
  }
  for (const x of [0, len - 4]) {
    b.rect(x, 0, 4, 12, R('stone', 4));
    b.hline(x, 0, 4, R('stone', 6));
    b.set(x + 1, 1, R('neon', 6));
  }
  return b.selout();
}

/** Floating stepping platform over the void. 16×14. */
export function floatStep(v = 0): PixelBuffer {
  const b = new PixelBuffer(16, 14);
  for (let y = 5; y < 13; y++) {
    const half = 7 * (1 - (y - 5) / 8);
    for (let x = Math.round(8 - half); x < Math.round(8 + half); x++) b.set(x, y, R('stone', x < 8 ? 3 : 2));
  }
  b.ellipse(1, 1, 14, 7, R('stone', 5));
  b.ellipse(3, 2, 8, 4, R('stone', 6));
  b.set(7 + (v % 3), 3, R('neon', 5));
  return finish(b);
}

/** Rune stone, 12×18. */
export function runeStone(v = 0, lit = true): PixelBuffer {
  const b = new PixelBuffer(12, 18);
  blob(b, 1, 0, 10, 18, 'stone', 3);
  const c = R(lit ? 'violet' : 'stone', lit ? 6 : 2);
  const marks = [[5, 4, 5, 10], [3, 6, 8, 6], [4, 12, 7, 14]] as const;
  marks.slice(0, 2 + (v % 2)).forEach(([x0, y0, x1, y1]) => line(b, x0, y0, x1, y1, c));
  return finish(b);
}
