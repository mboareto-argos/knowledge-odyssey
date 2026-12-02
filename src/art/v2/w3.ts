import { hash2 } from '../noise';
import { PixelBuffer } from '../pixel';
import { blob, clump, cylinder, door, finish, line, masonry, orb, panel, R, windowLit } from './kit';

/**
 * World 03 — The LLM Frontier. A city of scribes at golden hour, built of
 * sandstone between red mesas. Turquoise domes, a canal that turns the mill
 * where text is cut into tokens, market awnings, and the Attention Spire,
 * whose hundred windows all look at once.
 */

/** Little carved script: rows of glyph marks. */
function script(b: PixelBuffer, x: number, y: number, w: number, rows: number, c: number, seed: number): void {
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < w; i++) {
      const h = hash2(i, r, seed);
      if (h < 0.55) b.set(x + i, y + r * 3, c);
      if (h < 0.18) b.set(x + i, y + r * 3 + 1, c);
    }
  }
}

/** Onion-ish dome of glazed tiles with a gold finial. */
function dome(b: PixelBuffer, x: number, y: number, w: number, h: number, ramp = 'lagoon'): void {
  blob(b, x, y, w, h, ramp, 4);
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      if (!b.isSolid(xx, yy)) continue;
      if ((xx + yy * 2) % 6 === 0 && (yy - y) % 3 === 1) b.shift(xx, yy, -1); // tile pattern
    }
  }
  const cx = x + Math.floor(w / 2);
  b.vline(cx, y - 5, 5, R('gold', 4));
  b.set(cx, y - 6, R('gold', 6)).set(cx - 1, y - 3, R('gold', 3)).set(cx + 1, y - 3, R('gold', 3));
}

/** Pointed arch opening. */
function arch(b: PixelBuffer, x: number, y: number, w: number, h: number, fill: number, rim: number): void {
  for (let yy = 0; yy < h; yy++) {
    const t = yy / Math.max(1, Math.floor(w / 2));
    const ins = yy < w / 2 ? Math.round((w / 2) * (1 - Math.sin(Math.min(1, t) * Math.PI / 2))) : 0;
    b.hline(x + ins, y + yy, w - ins * 2, fill);
    if (ins > 0 || yy === 0) b.set(x + ins - 1, y + yy, rim).set(x + w - ins, y + yy, rim);
  }
}

/** Main Quest — The Scriptorium of Tokens. 92×84. */
export function scriptorium(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(92, 84);
  // Corner towers.
  for (const tx of [2, 74]) {
    masonry(b, tx, 26, 16, 52, 'sand', 3, tx);
    b.rect(tx - 1, 24, 18, 3, R('sand', 4));
    dome(b, tx + 1, 12, 14, 13);
    arch(b, tx + 5, 36, 6, 9, lit ? R('gold', 4) : R('ink', 1), R('sand', 1));
  }
  // Main hall.
  masonry(b, 16, 40, 60, 38, 'sand', 4, 9);
  b.rect(14, 37, 64, 4, R('sand', 4));
  b.hline(14, 37, 64, R('sand', 5));
  for (let x = 15; x < 77; x += 4) b.rect(x, 34, 2, 3, R('sand', 4)); // crenellation
  // Great dome on a drum.
  b.rect(30, 26, 32, 12, R('sand', 3));
  for (let x = 32; x < 60; x += 5) b.rect(x, 29, 2, 5, lit ? R('gold', 4) : R('ink', 1));
  dome(b, 26, 2, 40, 28);
  // Arcade of pointed arches with warm light inside.
  for (let i = 0; i < 5; i++) {
    const ax = 19 + i * 11;
    arch(b, ax, 52, 8, 20, lit ? R('gold', 3) : R('ink', 1), R('sand', 2));
    if (lit) b.rect(ax + 2, 62, 4, 10, R('gold', 4));
  }
  // Tiled frieze and hanging scroll banners.
  for (let x = 17; x < 75; x++) b.set(x, 46, R('lagoon', (x % 4) < 2 ? 5 : 3)).set(x, 47, R('lagoon', 2));
  script(b, 20, 42, 52, 1, R('sand', 1), 3);
  for (const bx of [8, 80]) {
    b.rect(bx, 48, 5, 16, R('plaster', 5));
    b.hline(bx - 1, 47, 7, R('wood', 3)).hline(bx - 1, 64, 7, R('wood', 3));
    script(b, bx + 1, 50, 3, 4, R('ink', 2), bx);
  }
  // Steps.
  for (let s = 0; s < 3; s++) {
    const w = 36 + s * 8;
    const x = 46 - w / 2;
    const y = 76 + s * 3 - 1;
    b.rect(x, y, w, 3, R('sand', 3));
    b.hline(x, y, w, R('sand', 5));
  }
  return finish(b);
}

/** Main Quest — The Tokenizer Mill: a canal mill that slices text. 78×64. Wheel is separate. */
export function tokenMill(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(78, 64);
  masonry(b, 6, 22, 66, 40, 'sand', 4, 5);
  b.rect(4, 19, 70, 4, R('sand', 5));
  b.hline(4, 19, 70, R('sand', 5));
  // Roof terrace with an awning and a chute tower.
  b.rect(44, 4, 22, 16, R('sand', 3));
  masonry(b, 44, 4, 22, 16, 'sand', 3, 6);
  b.rect(42, 2, 26, 3, R('sand', 5));
  for (let x = 8; x < 40; x++) b.set(x, 14 + ((x >> 2) % 2), R(x % 6 < 3 ? 'crimson' : 'plaster', x % 6 < 3 ? 4 : 5));
  for (let x = 8; x < 40; x++) b.vline(x, 16, 3, R('crimson', 1));
  line(b, 8, 16, 8, 20, R('wood', 3));
  line(b, 39, 16, 39, 20, R('wood', 3));
  // Paper fed in at the top, tokens tumbling out of the chute.
  b.rect(48, 0, 8, 3, R('plaster', 5));
  for (let i = 0; i < 6; i++) b.rect(72 - (i % 2) * 2, 30 + i * 5, 3, 3, R(lit ? 'gold' : 'sand', lit ? 5 : 3));
  b.rect(66, 26, 8, 4, R('wood', 3));
  // Windows and door.
  windowLit(b, 14, 30, 6, 6, lit, 'wood');
  windowLit(b, 50, 30, 6, 6, lit, 'wood');
  door(b, 30, 44, 12, 18, false);
  b.hline(28, 42, 16, R('sand', 2));
  script(b, 12, 48, 14, 2, R('sand', 2), 11);
  // The wheel's axle housing on the canal side.
  b.rect(0, 34, 8, 10, R('wood', 2));
  orb(b, 4, 39, 2, 'metal', false);
  return finish(b);
}

/** The mill's water wheel, 32×32, four frames. */
export function millWheel(frame: number): PixelBuffer {
  const b = new PixelBuffer(32, 32);
  const cx = 15.5;
  const cy = 15.5;
  for (let a = 0; a < Math.PI * 2; a += 0.02) {
    for (const r of [14, 13]) b.set(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), R('wood', r === 14 ? 2 : 4));
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + (frame * Math.PI) / 16;
    line(b, Math.round(cx), Math.round(cy), Math.round(cx + Math.cos(a) * 13), Math.round(cy + Math.sin(a) * 13), R('wood', 3));
    const px = Math.round(cx + Math.cos(a) * 14);
    const py = Math.round(cy + Math.sin(a) * 14);
    b.rect(px - 1, py - 1, 3, 3, R('wood', 5));
    if (Math.sin(a) > 0.6) b.set(px, py + 2, R('lagoon', 7)).set(px + 1, py + 3, R('plaster', 5));
  }
  orb(b, cx, cy, 2.5, 'metal', false);
  return b.selout();
}

/** Side Quest — the scribe's stall. 46×40. */
export function scribeStall(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(46, 40);
  for (const px of [3, 41]) cylinder(b, px, 10, 3, 28, 'wood', 3);
  // Striped awning, scalloped edge.
  for (let y = 4; y < 14; y++) for (let x = 1; x < 45; x++) b.set(x, y, R(((x - 1) >> 2) % 2 ? 'plaster' : 'crimson', y < 6 ? 5 : 4));
  for (let x = 1; x < 45; x++) if (x % 4 < 2) b.set(x, 14, R(((x - 1) >> 2) % 2 ? 'plaster' : 'crimson', 3));
  b.hline(1, 4, 44, R('wood', 4));
  // Counter with scrolls, ink and a lamp.
  panel(b, 4, 26, 38, 12, 'wood', 3);
  for (let i = 0; i < 5; i++) {
    const x = 7 + i * 6;
    b.rect(x, 20 + (i % 2), 4, 6, R('plaster', 5));
    b.vline(x, 20 + (i % 2), 6, R('plaster', 3));
    b.rect(x - 1, 20 + (i % 2), 1, 6, R('wood', 4));
  }
  b.rect(36, 21, 3, 4, R('ink', 2));
  line(b, 37, 21, 39, 17, R('plaster', 5)); // quill
  b.rect(30, 16, 3, 4, lit ? R('gold', 5) : R('gold', 2));
  script(b, 6, 30, 32, 2, R('wood', 1), 2);
  return finish(b);
}

/** Challenge — the Prompt Sphinx on its plinth. 84×58. */
export function promptSphinx(awake: boolean): PixelBuffer {
  const b = new PixelBuffer(84, 58);
  // Plinth.
  masonry(b, 2, 40, 80, 16, 'sand', 3, 4);
  b.hline(2, 40, 80, R('sand', 5));
  script(b, 10, 45, 64, 3, R('sand', 1), 8);
  // Body lying down: haunch, back, forepaws.
  blob(b, 40, 16, 40, 26, 'sand', 3);
  b.rect(30, 26, 30, 14, R('sand', 3));
  b.hline(30, 26, 30, R('sand', 4));
  for (const px of [6, 20]) {
    b.rect(px, 34, 16, 6, R('sand', 4));
    b.hline(px, 34, 16, R('sand', 5));
    for (let k = 0; k < 4; k++) b.vline(px + 2 + k * 3, 37, 3, R('sand', 2));
  }
  // Head with a striped headdress.
  blob(b, 14, 6, 22, 26, 'sand', 3);
  for (let y = 6; y < 30; y++) {
    for (let x = 12; x < 38; x++) {
      const inFace = x > 18 && x < 32 && y > 10 && y < 26;
      if (!b.isSolid(x, y) || inFace) continue;
      b.set(x, y, R((y >> 1) % 2 ? 'lagoon' : 'gold', (y >> 1) % 2 ? 3 : 4));
    }
  }
  for (let x = 10; x < 18; x++) for (let y = 18; y < 34; y++) if ((y >> 1) % 2) b.set(x, y, R('lagoon', 3)); else b.set(x, y, R('gold', 3));
  for (let x = 32; x < 40; x++) for (let y = 18; y < 34; y++) if ((y >> 1) % 2) b.set(x, y, R('lagoon', 2)); else b.set(x, y, R('gold', 2));
  b.rect(19, 11, 13, 15, R('sand', 4));
  b.vline(19, 11, 15, R('sand', 5));
  // Face.
  const eye = awake ? R('neon', 5) : R('sand', 1);
  b.rect(21, 16, 3, 2, eye).rect(27, 16, 3, 2, eye);
  b.vline(25, 17, 4, R('sand', 2));
  b.hline(23, 22, 5, R('sand', 2));
  b.rect(23, 26, 5, 4, R('lagoon', 3)); // beard
  b.rect(22, 6, 7, 4, R('gold', 5));
  if (awake) b.set(25, 7, R('neon', 6));
  // Tail curling over the haunch.
  line(b, 78, 38, 80, 28, R('sand', 4));
  b.set(80, 27, R('sand', 2)).set(79, 26, R('sand', 2));
  return finish(b);
}

/** Discovery — the Hidden Archive: a door cut into the mesa. 40×38. */
export function archiveDoor(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(40, 38);
  // Carved frame.
  b.rect(4, 4, 32, 34, R('brick', 3));
  b.rect(4, 4, 32, 2, R('brick', 5));
  for (let y = 8; y < 34; y += 6) b.hline(6, y, 4, R('brick', 2)).hline(30, y, 4, R('brick', 2));
  script(b, 12, 7, 16, 2, R(lit ? 'gold' : 'brick', lit ? 5 : 1), 21);
  arch(b, 12, 14, 16, 24, R('ink', 1), R('brick', 1));
  if (lit) {
    b.rect(16, 26, 8, 12, R('gold', 3));
    b.rect(18, 30, 4, 8, R('gold', 4));
  }
  // Two braziers.
  for (const x of [0, 34]) {
    b.rect(x + 1, 30, 4, 8, R('metal', 3));
    b.rect(x, 28, 6, 2, R('metal', 5));
    if (lit) b.rect(x + 1, 25, 4, 3, R('molten', 6)).set(x + 2, 24, R('molten', 7));
  }
  return finish(b);
}

/** Boss — The Attention Spire: a tower of watching windows. 60×124. */
export function attentionSpire(awake: boolean): PixelBuffer {
  const b = new PixelBuffer(60, 124);
  // Base.
  for (let s = 0; s < 3; s++) {
    const w = 60 - s * 8;
    const x = s * 4;
    const y = 118 - s * 4;
    b.rect(x, y, w, 6, R('sand', 2 + s));
    b.hline(x, y, w, R('sand', 4 + s));
  }
  // Tapering shaft in banded courses.
  for (let y = 26; y < 108; y++) {
    const t = (y - 26) / 82;
    const half = Math.round(9 + t * 9);
    for (let x = 30 - half; x < 30 + half; x++) {
      const u = (x - (30 - half)) / (half * 2);
      let step = 3 + (u < 0.2 ? 1 : u < 0.4 ? 2 : u > 0.78 ? -1 : 0);
      if (y % 12 === 0) step -= 1;
      if (y % 12 === 1) step += 1;
      b.set(x, y, R('sand', step));
    }
  }
  // Windows: eyes, open and glowing when the spire wakes.
  for (let y = 32; y < 104; y += 12) {
    const half = Math.round(9 + ((y - 26) / 82) * 9);
    for (let x = 30 - half + 3; x < 30 + half - 4; x += 6) {
      b.rect(x, y + 3, 4, 3, R('ink', 1));
      b.set(x + 1, y + 2, R('sand', 1)).set(x + 2, y + 2, R('sand', 1));
      if (awake) b.rect(x + 1, y + 4, 2, 1, R('neon', 6));
    }
  }
  // Balconies.
  for (const y of [50, 82]) {
    const half = Math.round(9 + ((y - 26) / 82) * 9) + 3;
    b.rect(30 - half, y, half * 2, 3, R('sand', 5));
    b.hline(30 - half, y + 3, half * 2, R('sand', 1));
    for (let x = 30 - half; x < 30 + half; x += 3) b.set(x, y - 1, R('sand', 4));
  }
  // Crown: a lantern room and the Great Eye.
  b.rect(19, 20, 22, 7, R('sand', 4));
  b.hline(17, 19, 26, R('sand', 5));
  dome(b, 20, 8, 20, 13);
  b.ellipse(16, 0, 28, 10, R(awake ? 'gold' : 'sand', awake ? 4 : 2));
  b.ellipse(20, 1, 20, 8, R('plaster', awake ? 5 : 3));
  orb(b, 30, 5, 3.5, awake ? 'neon' : 'stone', awake);
  b.set(30, 5, R('ink', 1));
  return finish(b);
}

/** Checkpoint — the Caravan Rest by the city gate. 62×46, three frames (flag). */
export function caravanCamp(frame: number): PixelBuffer {
  const b = new PixelBuffer(62, 46);
  // Pavilion tent.
  for (let row = 0; row < 18; row++) {
    const half = Math.round(6 + row * 0.95);
    for (let x = 22 - half; x <= 22 + half; x++) b.set(x, 18 + row, R(((x + 40) >> 2) % 2 ? 'gold' : 'crimson', x < 22 ? 4 : 3));
  }
  b.rect(4, 36, 37, 8, R('crimson', 2));
  arch(b, 17, 34, 10, 10, R('ink', 1), R('crimson', 1));
  b.vline(22, 6, 12, R('wood', 4));
  // Pennant.
  const wave = [0, 1, 0][frame % 3]!;
  for (let i = 0; i < 9; i++) b.vline(23 + i, 6 + Math.round(Math.sin((i + frame) * 0.9) * wave) + Math.floor(i / 3), 4 - Math.floor(i / 3), R('lagoon', 5 - (i % 2)));
  // Cart with crates and a rug.
  panel(b, 40, 28, 20, 8, 'wood', 3);
  for (const wx of [43, 55]) {
    b.ellipse(wx - 3, 34, 7, 7, R('wood', 2));
    b.set(wx, 37, R('wood', 5));
  }
  panel(b, 42, 20, 8, 8, 'wood', 4);
  panel(b, 50, 22, 7, 6, 'wood', 3);
  for (let x = 30; x < 42; x++) for (let y = 40; y < 45; y++) b.set(x, y, R((x + y) % 3 ? 'crimson' : 'gold', 3));
  // Lantern.
  b.rect(38, 20, 3, 4, R('gold', 5 + (frame % 2)));
  return finish(b);
}

// ───────────────────────────── Dressing ─────────────────────────────

/** Date palm, 32×46. */
export function palm(v = 0): PixelBuffer {
  const b = new PixelBuffer(32, 46);
  const lean = (v % 3) - 1;
  for (let y = 14; y < 45; y++) {
    const x = Math.round(15 + lean * ((44 - y) / 12));
    b.set(x, y, R('wood', 4)).set(x + 1, y, R('wood', 3)).set(x + 2, y, R('wood', 2));
    if (y % 3 === 0) b.set(x + 1, y, R('wood', 1));
  }
  const top = { x: 16 + lean * 2, y: 13 };
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI + (i / 6) * Math.PI + (hash2(i, v, 2) - 0.5) * 0.3;
    const len = 12 + Math.floor(hash2(v, i, 3) * 4);
    for (let k = 0; k < len; k++) {
      const x = Math.round(top.x + Math.cos(a) * k);
      const y = Math.round(top.y + Math.sin(a) * k * 0.6 + (k * k) / 22);
      b.set(x, y, R('leaf', k < 3 ? 3 : 5)).set(x, y + 1, R('leaf', 2));
      if (k % 2 && k > 2) b.set(x, y + 2, R('leaf', 3));
    }
  }
  for (const [dx, dy] of [[-1, 1], [2, 1], [0, 2]] as const) b.set(top.x + dx, top.y + dy, R('crimson', 3)).set(top.x + dx + 1, top.y + dy, R('gold', 3));
  return finish(b);
}

/** Flat-roofed sandstone house, ~38×40, several looks. */
export function flatHouse(v = 0, lit = true): PixelBuffer {
  const w = 30 + (v % 3) * 4;
  const h = 26 + ((v >> 1) % 2) * 8;
  const b = new PixelBuffer(w + 4, h + 10);
  const ramp = v % 4 === 3 ? 'plaster' : 'sand';
  const base = ramp === 'plaster' ? 4 : 4;
  // Roof terrace.
  b.rect(1, 0, w + 2, 9, R(ramp, base + 1));
  b.rect(3, 2, w - 2, 6, R(ramp, base));
  b.hline(1, 8, w + 2, R(ramp, base - 2));
  // Wall.
  b.rect(2, 9, w, h, R(ramp, base - 1));
  b.vline(2, 9, h, R(ramp, base));
  for (let y = 9; y < 9 + h; y++) for (let x = 2; x < 2 + w; x++) if (hash2(x, y, v + 70) < 0.04) b.set(x, y, R(ramp, base - 2));
  door(b, 4 + Math.floor(w / 2) - 3, 9 + h - 12, 7, 12);
  windowLit(b, 6, 13, 4, 4, lit && v % 2 === 0, 'wood');
  if (w > 32) windowLit(b, w - 7, 13, 4, 4, lit, 'wood');
  // Awning or laundry.
  if (v % 2) {
    for (let x = 4; x < w; x++) b.set(x, 9 + h - 15, R(['crimson', 'lagoon', 'gold'][v % 3]!, x % 4 < 2 ? 4 : 3));
  } else {
    line(b, 3, 3, w, 5, R('wood', 2));
    for (const [x, c] of [[8, 'plaster'], [14, 'crimson'], [20, 'lagoon']] as const) if (x < w - 2) b.rect(x, 4, 3, 3, R(c, 4));
  }
  // Pots on the roof.
  b.rect(w - 5, 3, 3, 3, R('dirt', 4));
  clump(b, w - 4, 2, 2, 'leaf', 4, v);
  return finish(b);
}

/** Obelisk with carved script, 12×40. */
export function obelisk(): PixelBuffer {
  const b = new PixelBuffer(12, 40);
  for (let y = 4; y < 36; y++) {
    const half = 3 + Math.round(((y - 4) / 32) * 1.5);
    for (let x = 6 - half; x < 6 + half; x++) b.set(x, y, R('brick', x < 6 ? 4 : 3));
  }
  for (let y = 0; y < 5; y++) for (let x = 6 - Math.ceil(y * 0.7); x < 6 + Math.ceil(y * 0.7); x++) b.set(x, y, R('gold', x < 6 ? 5 : 4));
  script(b, 4, 8, 4, 8, R('brick', 1), 5);
  b.rect(1, 36, 10, 4, R('sand', 3));
  b.hline(1, 36, 10, R('sand', 5));
  return finish(b);
}

/** Painted urn, 10×12. */
export function urn(v = 0): PixelBuffer {
  const b = new PixelBuffer(10, 12);
  blob(b, 1, 3, 8, 9, 'dirt', 4);
  b.rect(3, 1, 4, 3, R('dirt', 4));
  b.hline(2, 1, 6, R('dirt', 5));
  b.hline(1, 7, 8, R(v % 2 ? 'lagoon' : 'ink', v % 2 ? 4 : 2));
  if (v % 3 === 0) clump(b, 5, 1, 2.5, 'leaf', 4, v);
  return finish(b);
}

/** Canal boat, 34×14. */
export function boat(v = 0): PixelBuffer {
  const b = new PixelBuffer(34, 14);
  for (let x = 1; x < 33; x++) {
    const t = (x - 17) / 16;
    const top = Math.round(6 + t * t * -5);
    for (let y = top; y < 12; y++) b.set(x, y, R('wood', y === top ? 5 : y < 9 ? 3 : 2));
  }
  b.rect(10, 4, 14, 3, R(v % 2 ? 'crimson' : 'lagoon', 4));
  b.hline(10, 4, 14, R(v % 2 ? 'crimson' : 'lagoon', 5));
  line(b, 26, 1, 31, 12, R('wood', 4));
  return finish(b);
}

/** Tiered fountain, 40×32. */
export function fountain(): PixelBuffer {
  const b = new PixelBuffer(40, 32);
  b.ellipse(1, 16, 38, 16, R('sand', 2));
  b.ellipse(2, 15, 36, 14, R('sand', 4));
  b.ellipse(5, 17, 30, 10, R('lagoon', 4));
  b.ellipse(9, 19, 22, 6, R('lagoon', 5));
  cylinder(b, 17, 8, 6, 14, 'sand', 4);
  b.ellipse(12, 6, 16, 5, R('sand', 5));
  b.ellipse(14, 7, 12, 3, R('lagoon', 6));
  for (const [x0, x1] of [[15, 10], [25, 30]] as const) line(b, x0, 4, x1, 18, R('lagoon', 7));
  b.vline(20, 0, 7, R('plaster', 5));
  return finish(b);
}

/** Brass street lamp, 10×28. */
export function brassLamp(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(10, 28);
  b.vline(4, 8, 18, R('gold', 2)).vline(5, 8, 18, R('gold', 1));
  b.rect(2, 26, 6, 2, R('gold', 2));
  b.rect(2, 2, 6, 7, R('gold', 3));
  b.rect(3, 3, 4, 5, lit ? R('gold', 5) : R('ink', 2));
  if (lit) b.set(4, 4, R('gold', 6));
  b.set(4, 0, R('gold', 4)).set(5, 1, R('gold', 4)).set(4, 1, R('gold', 3));
  return finish(b);
}

/** Arched stone footbridge across a canal (east–west), `len` wide. */
export function stoneBridge(len: number): PixelBuffer {
  const b = new PixelBuffer(len, 20);
  b.rect(0, 4, len, 9, R('sand', 4));
  for (let x = 0; x < len; x += 4) b.vline(x, 5, 7, R('sand', 3));
  b.rect(0, 2, len, 3, R('sand', 5));
  b.hline(0, 2, len, R('plaster', 5));
  b.rect(0, 12, len, 3, R('sand', 3));
  // Arch seen on the south face.
  for (let x = 4; x < len - 4; x++) {
    const t = (x - len / 2) / (len / 2 - 4);
    const top = 14 + Math.round(t * t * 5);
    for (let y = 13; y < 20; y++) b.set(x, y, y < top ? R('sand', 3) : 0);
    b.set(x, top - 1, R('sand', 2));
  }
  b.rect(0, 13, 4, 7, R('sand', 3));
  b.rect(len - 4, 13, 4, 7, R('sand', 2));
  return finish(b);
}
