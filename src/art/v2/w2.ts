import { hash2 } from '../noise';
import { PixelBuffer } from '../pixel';
import * as F from './flora';
import { blob, clump, cylinder, door, finish, hipRoof, line, masonry, orb, R, tube, windowLit } from './kit';

/**
 * World 02 — The Neural Universe. An old forest at dusk. The great trees are
 * neurons: their roots run across the ground as glowing axons, and the shrines
 * of the forest folk are built in layers, like the networks they worship.
 */

/** Pale synapse dots scattered over a crown or a stone face. */
function specks(b: PixelBuffer, x: number, y: number, w: number, h: number, n: number, seed: number, ramp = 'neon', step = 5): void {
  for (let i = 0; i < n; i++) {
    const px = x + Math.floor(hash2(i, seed, 4) * w);
    const py = y + Math.floor(hash2(seed, i, 4) * h);
    if (b.isSolid(px, py)) b.set(px, py, R(ramp, step));
  }
}

/** Main Quest — The Great Neuron Tree, with a treehouse on its trunk. 96×108. */
export function neuronTree(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(96, 108);
  // Flared roots.
  for (const [x1, y1] of [[14, 106], [30, 107], [66, 107], [84, 105], [48, 107]] as const) {
    tube(b, [{ x: 48, y: 86 }, { x: (48 + x1) / 2, y: 98 }, { x: x1, y: y1 }], (t) => 5 - t * 3.5, 'wood', 2);
  }
  // Trunk.
  cylinder(b, 37, 40, 22, 60, 'wood', 2);
  for (let y = 44; y < 98; y += 3) {
    const x = 39 + Math.floor(hash2(y, 2, 5) * 18);
    b.vline(x, y, 3, R('wood', 1));
  }
  // The nucleus: a hollow in the trunk with a light inside.
  b.ellipse(41, 70, 14, 18, R('ink', 1));
  b.ellipse(42, 71, 12, 16, R('ink', 0));
  orb(b, 48, 79, 4.5, 'neon', lit);
  // Dendrites: boughs out to the crown, each ending in a synapse.
  const ends: [number, number][] = [[8, 30], [20, 12], [48, 4], [76, 12], [88, 30], [28, 36], [70, 38]];
  for (const [x, y] of ends) tube(b, [{ x: 48, y: 46 }, { x: (48 + x) / 2, y: (46 + y) / 2 + 6 }, { x, y }], (t) => 3.2 - t * 2.2, 'wood', 2);
  // Crown.
  b.ellipse(2, 2, 92, 48, R('pine', 1));
  const cl: [number, number, number, number][] = [
    [16, 18, 12, 2], [80, 18, 12, 2], [34, 10, 13, 3], [62, 10, 13, 3], [48, 6, 12, 3],
    [10, 34, 10, 2], [86, 34, 10, 2], [30, 28, 13, 3], [66, 28, 13, 3], [48, 24, 14, 3],
    [22, 42, 9, 2], [74, 42, 9, 2],
  ];
  cl.forEach(([x, y, r, base], i) => clump(b, x, y, r, 'pine', base, i * 7 + 3));
  // Teal fronds catch the last light on top.
  for (const [x, y, r] of [[38, 8, 6], [58, 9, 6], [26, 20, 5], [70, 20, 5]] as const) clump(b, x, y, r, 'cloth', 3, x + y);
  specks(b, 4, 4, 88, 42, 46, 21, lit ? 'neon' : 'cloth', lit ? 5 : 3);
  for (const [x, y] of ends) orb(b, x, y, 2.5, 'neon', lit);
  // Treehouse deck around the trunk.
  b.rect(16, 56, 64, 5, R('wood', 3));
  b.hline(16, 56, 64, R('wood', 5));
  b.hline(16, 60, 64, R('wood', 1));
  for (let x = 18; x < 80; x += 6) line(b, x, 61, x + 4, 66, R('wood', 2)); // braces
  for (let x = 17; x < 80; x += 4) b.vline(x, 51, 5, R('wood', 4));
  b.hline(16, 51, 64, R('wood', 5));
  // Hut on the deck, roof of teal thatch.
  b.rect(18, 38, 18, 18, R('wood', 4));
  for (let x = 18; x < 36; x += 3) b.vline(x, 38, 18, R('wood', 3));
  windowLit(b, 22, 44, 4, 4, lit, 'wood');
  door(b, 29, 46, 6, 10, false);
  hipRoof(b, 14, 28, 26, 12, 'cloth', 2, 9);
  // Rope ladder.
  for (let y = 61; y < 100; y += 3) b.hline(24, y, 5, R('wheat', 3));
  b.vline(24, 61, 39, R('wheat', 2)).vline(28, 61, 39, R('wheat', 2));
  // Hanging lanterns.
  for (const lx of [44, 62, 76]) {
    b.vline(lx, 61, 4, R('ink', 2));
    b.rect(lx - 1, 65, 3, 4, lit ? R('gold', 5) : R('gold', 2));
    b.set(lx, 66, lit ? R('gold', 6) : R('gold', 3));
  }
  return finish(b);
}

/** Main Quest — The Perceptron Shrine: a stone stele carved as a network. 76×64. */
export function perceptronShrine(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(76, 64);
  // Stepped plinth.
  for (let s = 0; s < 3; s++) {
    const w = 76 - s * 8;
    const x = s * 4;
    const y = 60 - s * 4;
    b.rect(x, y, w, 4, R('stone', 3 + s));
    b.hline(x, y, w, R('stone', 5 + s));
  }
  // Stele with a rounded top.
  masonry(b, 10, 8, 56, 42, 'stone', 4, 3);
  for (let row = 0; row < 8; row++) {
    const ins = Math.round(10 * (1 - Math.sin(((row + 1) / 9) * Math.PI / 2)));
    b.hline(10, 8 + row, ins, 0).hline(66 - ins, 8 + row, ins, 0);
  }
  b.rect(12, 14, 52, 34, R('stone', 2));
  b.rect(13, 15, 50, 32, R('stone', 3));
  // Layers: 3 inputs, 4 hidden, 2 outputs, fully connected.
  const cols = [
    [20, [20, 31, 42]],
    [38, [18, 26, 34, 42]],
    [56, [24, 38]],
  ] as const;
  const wire = R(lit ? 'neon' : 'stone', lit ? 3 : 4);
  for (let c = 0; c < 2; c++) {
    const [xa, ya] = cols[c]!;
    const [xb, yb] = cols[c + 1]!;
    for (const y0 of ya) for (const y1 of yb) line(b, xa, y0, xb, y1, wire);
  }
  for (const [x, ys] of cols) for (const y of ys) orb(b, x, y, 3, lit ? 'neon' : 'stone', lit);
  // Moss over the shoulders, hanging vines.
  for (const [x, y, r] of [[16, 10, 5], [60, 10, 5], [38, 6, 4]] as const) clump(b, x, y, r, 'pine', 3, x);
  for (const [x, len] of [[14, 12], [19, 7], [57, 9], [62, 14]] as const) b.vline(x, 12, len, R('pine', 3));
  return finish(b);
}

/** Side Quest — the hermit's mushroom house. 50×56. */
export function mushroomHut(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(50, 56);
  // Stalk.
  cylinder(b, 13, 24, 24, 28, 'plaster', 3);
  for (let y = 28; y < 52; y += 4) b.hline(14, y, 22, R('plaster', 2));
  b.rect(10, 50, 30, 4, R('plaster', 2));
  door(b, 21, 38, 8, 14);
  windowLit(b, 16, 30, 3, 3, lit, 'wood');
  windowLit(b, 31, 30, 3, 3, lit, 'wood');
  // Cap with gills underneath.
  b.ellipse(4, 20, 42, 10, R('plaster', 1));
  for (let x = 8; x < 44; x += 2) b.vline(x, 24, 3, R('plaster', 2));
  blob(b, 1, 0, 48, 28, 'rose', 3);
  for (let x = 1; x < 49; x++) for (let y = 22; y < 28; y++) if (b.get(x, y) === R('rose', 1) || b.get(x, y) === R('rose', 2)) b.set(x, y, R('rose', 1));
  for (const [x, y, r] of [[12, 8, 3], [26, 5, 3.5], [38, 11, 3], [19, 16, 2.5], [33, 18, 2], [7, 16, 2]] as const) {
    b.ellipse(Math.round(x - r), Math.round(y - r * 0.8), Math.round(r * 2), Math.round(r * 1.6), R('plaster', 4));
    b.set(Math.round(x - r / 2), Math.round(y - r / 2), R('plaster', 5));
  }
  // A chimney pipe and a lantern by the door.
  b.rect(36, 0, 4, 6, R('metal', 4));
  b.vline(36, 0, 6, R('metal', 6));
  b.rect(31, 42, 3, 4, lit ? R('gold', 5) : R('gold', 2));
  return finish(b);
}

/** Challenge — The Trial Dais: a rune circle watched by four totems. 72×52. */
export function trialDais(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(72, 52);
  b.ellipse(2, 24, 68, 26, R('stone', 2));
  b.ellipse(3, 23, 66, 24, R('stone', 4));
  b.ellipse(8, 26, 56, 18, R('stone', 3));
  // Rune ring.
  const cx = 36;
  const cy = 35;
  for (let a = 0; a < Math.PI * 2; a += 0.04) {
    const x = Math.round(cx + Math.cos(a) * 22);
    const y = Math.round(cy + Math.sin(a) * 7);
    b.set(x, y, R(lit ? 'neon' : 'stone', lit ? 4 : 5));
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(a) * 16);
    const y = Math.round(cy + Math.sin(a) * 4.5);
    b.set(x, y, R(lit ? 'neon' : 'stone', lit ? 6 : 6)).set(x + 1, y, R(lit ? 'neon' : 'stone', 5));
  }
  orb(b, cx, cy, 3, 'neon', lit);
  // Totems: carved posts with owl faces.
  const totem = (x: number, base: number) => {
    cylinder(b, x, base - 30, 8, 30, 'wood', 3);
    for (let y = base - 28; y < base; y += 9) {
      b.hline(x, y + 6, 8, R('wood', 1));
      b.set(x + 2, y + 2, R(lit ? 'gold' : 'wood', lit ? 5 : 1)).set(x + 5, y + 2, R(lit ? 'gold' : 'wood', lit ? 5 : 1));
      b.set(x + 3, y + 4, R('wood', 5)).set(x + 4, y + 4, R('wood', 5));
    }
    b.rect(x - 2, base - 33, 12, 4, R('cloth', 3));
    b.hline(x - 2, base - 33, 12, R('cloth', 5));
    b.set(x - 3, base - 31, R('cloth', 2)).set(x + 10, base - 31, R('cloth', 2));
  };
  totem(4, 34);
  totem(60, 34);
  totem(12, 50);
  totem(52, 50);
  return finish(b);
}

/** Discovery — The Moonwell: a stone basin brimming with light. 46×38. */
export function moonwell(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(46, 38);
  b.ellipse(1, 14, 44, 24, R('stone', 2));
  b.ellipse(2, 13, 42, 22, R('stone', 4));
  for (let x = 4; x < 42; x += 6) b.vline(x, 26, 6, R('stone', 2)); // block joints on the rim face
  b.ellipse(6, 16, 34, 12, R('stone', 1));
  b.ellipse(7, 17, 32, 10, R(lit ? 'neon' : 'cloth', lit ? 3 : 1));
  b.ellipse(11, 19, 24, 6, R(lit ? 'neon' : 'cloth', lit ? 4 : 2));
  if (lit) b.hline(15, 20, 10, R('neon', 6)).hline(19, 22, 6, R('neon', 5));
  // Little crescent arch.
  for (let a = Math.PI; a <= Math.PI * 2; a += 0.03) {
    const x = Math.round(23 + Math.cos(a) * 17);
    const y = Math.round(20 + Math.sin(a) * 18);
    b.rect(x - 1, y, 3, 2, R('stone', a < Math.PI * 1.5 ? 6 : 4));
  }
  b.ellipse(19, 0, 8, 6, R(lit ? 'plaster' : 'stone', lit ? 5 : 5));
  b.ellipse(21, 0, 7, 5, 0); // the crescent moon
  clump(b, 6, 16, 4, 'pine', 3, 3);
  clump(b, 40, 18, 4, 'pine', 3, 4);
  return finish(b);
}

/** Boss — The Hydra of Many Layers: a root mound with three serpent heads. 116×104. */
export function hydraLair(awake: boolean): PixelBuffer {
  const b = new PixelBuffer(116, 104);
  // Mound of roots and stone.
  blob(b, 4, 46, 108, 60, 'stone', 3);
  for (let i = 0; i < 9; i++) {
    const x0 = 10 + i * 12;
    tube(b, [{ x: x0, y: 100 }, { x: x0 + 6, y: 76 }, { x: 58 + (x0 - 58) * 0.4, y: 56 }], (t) => 4 - t * 2, 'wood', 2);
  }
  // Cave mouth.
  b.ellipse(36, 64, 44, 46, R('ink', 1));
  b.ellipse(40, 70, 36, 40, R('ink', 0));
  for (let x = 40; x < 76; x += 5) {
    const h = 3 + Math.floor(hash2(x, 1, 9) * 4);
    for (let k = 0; k < h; k++) b.set(x + (k > h / 2 ? 1 : 0), 66 + k, R('plaster', k === 0 ? 4 : 3)); // fangs of stone
  }
  if (awake) for (let x = 46; x < 72; x += 7) b.set(x, 88, R('crimson', 5)).set(x + 2, 88, R('crimson', 5));
  // Three serpent necks of living root, each turning its head outward.
  const necks: { pts: { x: number; y: number }[]; face: 1 | -1 }[] = [
    { pts: [{ x: 32, y: 64 }, { x: 22, y: 48 }, { x: 30, y: 34 }, { x: 22, y: 22 }], face: -1 },
    { pts: [{ x: 58, y: 54 }, { x: 52, y: 38 }, { x: 62, y: 24 }, { x: 56, y: 13 }], face: 1 },
    { pts: [{ x: 84, y: 64 }, { x: 94, y: 48 }, { x: 86, y: 34 }, { x: 94, y: 22 }], face: 1 },
  ];
  for (const n of necks) {
    tube(b, n.pts, (t) => 7.5 - t * 3.5, 'wood', 3);
    // Belly scales on the inner curve, moss on the back.
    for (let k = 0; k < n.pts.length - 1; k++) {
      const a = n.pts[k]!;
      const c = n.pts[k + 1]!;
      for (let s = 0.2; s < 1; s += 0.25) {
        const x = Math.round(a.x + (c.x - a.x) * s);
        const y = Math.round(a.y + (c.y - a.y) * s);
        b.set(x + 2, y, R('wheat', 3)).set(x + 3, y, R('wheat', 2));
        clump(b, x - 4, y - 1, 2, 'pine', 3, x * 3 + y);
      }
    }
    const h = n.pts[n.pts.length - 1]!;
    const f = n.face;
    // Skull, then a long snout and an open jaw toward the facing side.
    blob(b, h.x - 7, h.y - 7, 14, 12, 'wood', 3);
    for (let i = 0; i < 12; i++) {
      const x = h.x + f * (4 + i);
      const top = h.y - 5 + Math.floor(i / 4);
      for (let y = top; y < h.y; y++) b.set(x, y, R('wood', y === top ? 5 : 3));
      for (let y = h.y + 2; y < h.y + 5 - Math.floor(i / 5); y++) b.set(x, y, R('wood', 2));
      if (i % 3 === 1 && i < 11) b.set(x, h.y, R('plaster', 5)).set(x, h.y + 1, R('crimson', 2));
      else if (i < 11) b.set(x, h.y, R('crimson', 2)).set(x, h.y + 1, R('crimson', 1));
    }
    b.set(h.x + f * 15, h.y - 4, R('ink', 1)); // nostril
    // Leafy crest down the back of the head.
    for (let i = 0; i < 4; i++) clump(b, h.x - f * (3 + i * 2), h.y - 8 + i * 2, 2.5, 'pine', 3, i + h.x);
    const ex = h.x + f * 3;
    b.rect(ex - (f < 0 ? 1 : 0), h.y - 4, 2, 2, awake ? R('gold', 6) : R('wood', 1));
    if (awake) b.set(ex, h.y - 4, R('plaster', 5));
  }
  // Glowing runes on the mound.
  for (const [x, y] of [[20, 80], [96, 82], [28, 94], [88, 96]] as const) {
    b.rect(x, y, 3, 1, R(awake ? 'neon' : 'stone', awake ? 5 : 2)).rect(x + 1, y - 1, 1, 3, R(awake ? 'neon' : 'stone', awake ? 5 : 2));
  }
  return finish(b);
}

/** Checkpoint — The Lantern Grove camp. 60×46, three flicker frames. */
export function lanternCamp(frame: number): PixelBuffer {
  const b = new PixelBuffer(60, 46);
  // Tent of teal canvas.
  for (let row = 0; row < 24; row++) {
    const half = Math.round(row * 0.75);
    for (let x = 18 - half; x <= 18 + half; x++) b.set(x, 18 + row, R('cloth', x < 18 ? 4 : 2));
  }
  b.vline(18, 16, 26, R('wood', 4));
  for (let y = 30; y < 42; y++) b.hline(15, y, 7, R('ink', 1)); // tent opening
  b.hline(0, 42, 37, R('cloth', 1));
  // Mossy log bench.
  cylinder(b, 30, 36, 22, 6, 'wood', 3);
  b.ellipse(50, 35, 5, 8, R('wood', 5));
  b.ellipse(51, 37, 3, 4, R('wood', 3));
  clump(b, 36, 35, 3, 'pine', 3, 5);
  // Fire.
  const fx = 42;
  for (const dx of [-4, -2, 2, 4]) b.set(fx + dx, 45, R('stone', 4));
  const flick = [0, 1, -1][frame % 3]!;
  for (let row = 0; row < 7; row++) {
    const w = 5 - Math.round(row * 0.6);
    for (let x = -w; x <= w; x++) {
      const y = 44 - row;
      if (Math.abs(x + flick * (row > 3 ? 1 : 0)) > w) continue;
      b.set(fx + x + (row > 3 ? flick : 0), y, R('molten', Math.abs(x) < w - 2 ? 6 : 4));
    }
  }
  // Lantern string between poles.
  b.vline(2, 4, 38, R('wood', 3)).vline(56, 8, 30, R('wood', 3));
  for (let x = 2; x <= 56; x++) {
    const y = Math.round(5 + ((x - 2) / 54) * 4 + Math.sin(((x - 2) / 54) * Math.PI) * 6);
    b.set(x, y, R('ink', 2));
    if ((x - 2) % 9 === 4) {
      const on = (x + frame) % 3 !== 0;
      b.rect(x - 1, y + 1, 3, 3, on ? R('gold', 5) : R('gold', 4));
      b.set(x, y + 2, R('gold', on ? 6 : 5));
    }
  }
  return finish(b);
}

// ───────────────────────────── Dressing ─────────────────────────────

/** Small glowing mushrooms. 12×12. */
export function glowShroom(v = 0): PixelBuffer {
  const b = new PixelBuffer(12, 12);
  const ramp = v % 2 ? 'violet' : 'neon';
  const top = v % 2 ? 6 : 5;
  for (const [x, h, w] of [[3, 7, 5], [8, 5, 4]] as const) {
    b.vline(x, 12 - h, h, R('plaster', 4));
    b.hline(x - Math.floor(w / 2), 12 - h - 1, w, R(ramp, top - 1));
    b.hline(x - Math.floor(w / 2) + 1, 12 - h - 2, w - 2, R(ramp, top));
  }
  return b.selout();
}

/** Giant toadstool, 28×36. */
export function giantShroom(v = 0): PixelBuffer {
  const b = new PixelBuffer(28, 36);
  cylinder(b, 10, 14, 8, 22, 'plaster', 3);
  b.ellipse(4, 10, 20, 7, R('plaster', 1));
  blob(b, 0, 0, 28, 16, v % 2 ? 'violet' : 'cloth', 4);
  for (const [x, y] of [[6, 5], [14, 3], [20, 7], [11, 9]] as const) b.set(x, y, R('neon', 6)).set(x + 1, y, R('neon', 5));
  return finish(b);
}

/** Fern, 18×12. */
export function fern(v = 0): PixelBuffer {
  const b = new PixelBuffer(18, 12);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.12 + i * 0.19) + (v % 3) * 0.05;
    const len = 8 - Math.abs(i - 2);
    for (let k = 0; k < len; k++) {
      const x = Math.round(9 - Math.cos(a) * k);
      const y = Math.round(11 - Math.sin(a) * k * 1.1 + k * k * 0.06);
      b.set(x, y, R('pine', k > len - 3 ? 5 : 3));
      if (k % 2 && k > 1) b.set(x + (i < 2 ? -1 : 1), y + 1, R('pine', 4));
    }
  }
  return b.selout();
}

/** Weeping willow for the swamp edge, 38×44. */
export function willow(v = 0): PixelBuffer {
  const b = new PixelBuffer(38, 44);
  cylinder(b, 16, 22, 6, 21, 'wood', 2);
  b.ellipse(3, 2, 32, 22, R('pine', 2));
  for (const [x, y, r] of [[12, 9, 8], [26, 9, 8], [19, 6, 8]] as const) clump(b, x, y, r, 'pine', 3, x + v);
  for (let x = 3; x < 35; x += 2) {
    const len = 12 + Math.floor(hash2(x, v, 3) * 16);
    for (let k = 0; k < len; k++) b.set(x + (k > len - 4 ? 1 : 0), 14 + k, R('pine', k % 5 === 0 ? 4 : 3));
  }
  specks(b, 3, 4, 32, 30, 10, v + 2, 'neon', 5);
  return finish(b);
}

/** Ancient tree of the forest: a dark oak with luminous specks. */
export function elderTree(v = 0): PixelBuffer {
  const b = F.oak(v * 3 + (v % 2 ? 2 : 0), 'pine'); // never the fruiting variant
  specks(b, 2, 2, b.width - 4, 26, 6 + (v % 4), v + 40, v % 3 ? 'neon' : 'violet', 5);
  return b;
}

/** Spirit lantern on a post, 10×26. */
export function spiritLantern(lit = true): PixelBuffer {
  const b = new PixelBuffer(10, 26);
  b.vline(4, 8, 18, R('wood', 3)).vline(5, 8, 18, R('wood', 2));
  b.hline(1, 6, 8, R('wood', 4));
  b.rect(2, 8, 5, 6, R('metal', 2));
  b.rect(3, 9, 3, 4, lit ? R('neon', 5) : R('cloth', 1));
  if (lit) b.set(4, 10, R('neon', 6));
  b.hline(2, 14, 5, R('metal', 3));
  return finish(b);
}

/** Fallen mossy log, 40×14. */
export function fallenLog(): PixelBuffer {
  const b = new PixelBuffer(40, 14);
  for (let x = 2; x < 34; x++) for (let y = 4; y < 13; y++) b.set(x, y, R('wood', y < 6 ? 4 : y < 10 ? 3 : 2));
  b.ellipse(31, 3, 8, 10, R('wood', 5));
  b.ellipse(33, 5, 4, 6, R('wood', 3));
  for (const [x, r] of [[8, 3], [16, 4], [24, 3]] as const) clump(b, x, 5, r, 'pine', 3, x);
  b.set(12, 3, R('neon', 5)).set(20, 2, R('neon', 5));
  return finish(b);
}

/** Broken pillar of an older civilisation, 16×32. */
export function ruinPillar(v = 0): PixelBuffer {
  const b = new PixelBuffer(16, 32);
  const h = 22 + (v % 3) * 3;
  cylinder(b, 3, 32 - h, 10, h - 2, 'stone', 4);
  b.rect(1, 29, 14, 3, R('stone', 3));
  b.hline(1, 29, 14, R('stone', 5));
  for (let x = 3; x < 13; x++) if (hash2(x, v, 2) < 0.5) b.set(x, 32 - h, 0); // broken top
  clump(b, 5, 32 - h + 2, 3, 'pine', 3, v);
  b.vline(10, 32 - h + 2, 8, R('pine', 3));
  return finish(b);
}

/** Waterfall pouring off the plateau. 24×26, three frames. */
export function waterfall(frame: number): PixelBuffer {
  const b = new PixelBuffer(24, 26);
  for (let y = 0; y < 20; y++) {
    for (let x = 4; x < 20; x++) {
      const band = (x * 3 + ((y + frame * 3) >> 1) + (x % 3)) % 7;
      b.set(x, y, band === 0 ? R('plaster', 5) : R('lagoon', band < 3 ? 5 : x < 7 ? 6 : 3));
    }
  }
  b.hline(3, 0, 18, R('lagoon', 7));
  // Foam where it lands.
  for (let x = 0; x < 24; x++) {
    const h = 3 + Math.floor(hash2(x, frame, 6) * 4);
    for (let k = 0; k < h; k++) b.set(x, 19 + k, R('plaster', k === 0 || hash2(x, k + frame, 7) < 0.4 ? 5 : 4));
  }
  return b;
}

/** Stepping stones across the swamp, 14×8. */
export function steppingStone(v = 0): PixelBuffer {
  const b = new PixelBuffer(14, 8);
  blob(b, 1, 1, 12, 6, 'stone', 4);
  clump(b, 4 + (v % 3), 2, 2, 'pine', 3, v);
  return finish(b);
}

/** Glowing root-bridge over the stream, `len` wide. */
export function rootBridge(len: number): PixelBuffer {
  const b = new PixelBuffer(len, 18);
  tube(b, [{ x: 0, y: 12 }, { x: len / 2, y: 6 }, { x: len - 1, y: 12 }], 4.5, 'wood', 3);
  tube(b, [{ x: 2, y: 9 }, { x: len / 2, y: 3 }, { x: len - 3, y: 9 }], 1.5, 'wood', 2);
  for (let x = 6; x < len - 6; x += 7) b.set(x, Math.round(6 + Math.abs(x - len / 2) * 0.2), R('neon', 5));
  return finish(b);
}

