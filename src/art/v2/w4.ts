import { hash2 } from '../noise';
import { PixelBuffer } from '../pixel';
import { blob, clump, cylinder, door, finish, hipRoof, line, masonry, orb, panel, R, tube, windowLit } from './kit';

/**
 * World 04 — Agentic Realms. A sunlit archipelago where every island is an
 * outpost that works on its own: a forge of tools, a messenger roost, a relay
 * tower that passes signals on. The Planner's Lighthouse coordinates them all,
 * and the Kraken Engine waits on the far rock.
 */

/** Thatched roof of palm fronds. */
function thatch(b: PixelBuffer, x: number, y: number, w: number, h: number, inset: number): void {
  hipRoof(b, x, y, w, h, 'wheat', 3, inset);
  for (let xx = x; xx < x + w; xx++) {
    if (hash2(xx, y, 5) < 0.5) b.set(xx, y + h, R('wheat', 2)); // ragged fringe
    if ((xx * 7) % 5 === 0) for (let yy = y + 2; yy < y + h; yy += 3) if (b.isSolid(xx, yy)) b.shift(xx, yy, -1);
  }
}

/** Stilts down into the sand or the water. */
function stilts(b: PixelBuffer, xs: readonly number[], y0: number, y1: number): void {
  for (const x of xs) {
    b.vline(x, y0, y1 - y0, R('wood', 3));
    b.vline(x + 1, y0, y1 - y0, R('wood', 2));
  }
  line(b, xs[0]!, y0 + 2, xs[xs.length - 1]!, y1 - 2, R('wood', 1));
}

/** Main Quest — The Planner's Lighthouse. 64×104; frame -1 is unlit, 0..3 sweep the beam. */
export function lighthouse(lit: boolean, frame = -1): PixelBuffer {
  const b = new PixelBuffer(64, 104);
  // Rock base.
  blob(b, 6, 84, 52, 20, 'smoke', 3);
  // Tower: white and red bands, tapering.
  for (let y = 28; y < 92; y++) {
    const t = (y - 28) / 64;
    const half = Math.round(8 + t * 6);
    const band = Math.floor((y - 28) / 12) % 2 === 1;
    for (let x = 32 - half; x < 32 + half; x++) {
      const u = (x - (32 - half)) / (half * 2);
      const step = (band ? 3 : 4) + (u < 0.25 ? 1 : u > 0.75 ? -1 : 0);
      b.set(x, y, R(band ? 'crimson' : 'plaster', step));
    }
  }
  door(b, 28, 80, 8, 12);
  for (const y of [44, 64]) windowLit(b, 30, y, 3, 4, lit, 'metal');
  // Gallery and lamp room.
  b.rect(20, 25, 24, 4, R('metal', 3));
  b.hline(20, 25, 24, R('metal', 5));
  for (let x = 20; x < 44; x += 3) b.vline(x, 21, 4, R('metal', 4));
  b.hline(20, 21, 24, R('metal', 5));
  b.rect(25, 10, 14, 12, R('metal', 2));
  b.rect(26, 11, 12, 10, lit ? R('gold', 5) : R('roofB', 2));
  if (lit) orb(b, 32, 16, 3.5, 'gold', true);
  b.vline(32, 11, 10, R('metal', 3));
  hipRoof(b, 22, 2, 20, 9, 'crimson', 3, 8);
  b.set(32, 0, R('gold', 5)).set(32, 1, R('gold', 4));
  // The beam sweeps round: left, toward us, right, away.
  if (lit && frame >= 0 && frame !== 3) {
    const dir = frame === 0 ? -1 : frame === 2 ? 1 : 0;
    for (let k = 0; k < 26; k++) {
      const spread = Math.floor(k / 5);
      for (let s = -spread; s <= spread; s++) {
        if (dir === 0) {
          if (k < 8) b.set(32 + s, 16 + k, R('gold', k < 4 ? 6 : 5));
        } else if ((k + s) % 2 === 0 || k < 6) b.set(32 + dir * (8 + k), 16 + s, R('gold', k < 10 ? 6 : 5));
      }
    }
  }
  return finish(b);
}

/** Main Quest — The Tool Forge: an open workshop on stilts. 84×66. */
export function toolForge(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(84, 66);
  stilts(b, [8, 30, 52, 74], 50, 66);
  // Deck.
  b.rect(2, 46, 80, 6, R('wood', 4));
  for (let x = 2; x < 82; x += 5) b.vline(x, 46, 6, R('wood', 3));
  b.hline(2, 46, 80, R('wood', 5));
  b.hline(2, 51, 80, R('wood', 1));
  // Back wall of woven panels, open front.
  b.rect(8, 22, 66, 24, R('wood', 2));
  for (let y = 23; y < 46; y += 2) for (let x = 8 + (y % 4 ? 1 : 0); x < 74; x += 2) b.set(x, y, R('wood', 3));
  // Tool rack: hammer, wrench, saw, tongs.
  b.rect(12, 26, 26, 14, R('wood', 1));
  line(b, 15, 28, 15, 37, R('wood', 5));
  b.rect(13, 27, 5, 3, R('metal', 5));
  line(b, 22, 28, 22, 38, R('metal', 6));
  b.rect(21, 27, 3, 2, R('metal', 6)).set(21, 27, 0);
  for (let x = 27; x < 34; x++) b.set(x, 30 + (x % 2), R('metal', 6));
  b.rect(27, 29, 7, 2, R('metal', 5));
  line(b, 35, 28, 33, 38, R('metal', 5));
  line(b, 36, 28, 37, 38, R('metal', 5));
  // Forge and anvil.
  masonry(b, 48, 30, 18, 16, 'smoke', 3, 4);
  b.rect(51, 34, 12, 6, lit ? R('molten', 5) : R('ink', 1));
  if (lit) b.hline(52, 36, 10, R('molten', 7));
  b.rect(52, 18, 6, 12, R('smoke', 3));
  b.vline(52, 18, 12, R('smoke', 4));
  panel(b, 38, 38, 8, 4, 'metal', 4);
  b.rect(40, 42, 4, 4, R('metal', 2));
  // Roof posts and thatch.
  for (const x of [4, 78]) cylinder(b, x, 16, 3, 30, 'wood', 3);
  thatch(b, 0, 4, 84, 16, 12);
  // Crane arm with a hanging crate.
  line(b, 80, 16, 80, 2, R('wood', 3));
  line(b, 80, 2, 70, 2, R('wood', 3));
  b.vline(72, 3, 8, R('wheat', 2));
  panel(b, 69, 11, 7, 6, 'wood', 4);
  return finish(b);
}

/** Side Quest — The Messenger Roost: a dovecote tower. 44×62. */
export function messengerRoost(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(44, 62);
  stilts(b, [12, 30], 46, 62);
  panel(b, 10, 20, 24, 28, 'wood', 4);
  for (let y = 22; y < 46; y += 3) b.hline(11, y, 22, R('wood', 3));
  // Pigeonholes.
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const x = 13 + c * 7;
      const y = 24 + r * 7;
      b.rect(x, y, 4, 4, R('ink', 1));
      b.hline(x - 1, y + 4, 6, R('wood', 5));
      if ((r + c) % 3 === 0) b.set(x + 1, y + 2, R('plaster', 5)).set(x + 2, y + 2, R('plaster', 4));
    }
  }
  thatch(b, 4, 8, 36, 14, 10);
  // Birds on the ridge and a scroll box.
  for (const x of [14, 22, 30]) b.set(x, 7, R('plaster', 5)).set(x + 1, 7, R('plaster', 4)).set(x + 1, 6, R('plaster', 5));
  panel(b, 34, 40, 8, 7, 'crimson', 3);
  b.hline(35, 42, 6, R('gold', lit ? 5 : 3));
  return finish(b);
}

/** Challenge — The Relay Tower: semaphore arms over a pier. 44×74, three frames. */
export function relayTower(lit: boolean, frame = 0): PixelBuffer {
  const b = new PixelBuffer(44, 74);
  // Pier.
  b.rect(2, 62, 40, 5, R('wood', 4));
  b.hline(2, 62, 40, R('wood', 5));
  stilts(b, [5, 37], 67, 74);
  // Lattice tower.
  for (let y = 14; y < 62; y++) {
    const half = Math.round(5 + ((y - 14) / 48) * 8);
    b.set(22 - half, y, R('wood', 3)).set(21 + half, y, R('wood', 2));
    if (y % 8 === 0) b.hline(22 - half, y, half * 2, R('wood', 3));
    if (y % 8 < 4) b.set(22 - half + ((y % 8) * half) / 2, y, R('wood', 2));
  }
  // Signal hut and lamp.
  panel(b, 14, 6, 16, 9, 'wood', 4);
  b.rect(19, 8, 6, 4, lit ? R('gold', 5) : R('ink', 1));
  b.hline(12, 5, 20, R('crimson', 4));
  // Semaphore arms with flags.
  const poses = [[-0.6, 0.6], [0.4, -0.4], [-1.2, 1.2]] as const;
  const [la, ra] = poses[frame % 3]!;
  for (const [a, side] of [[la, -1], [ra, 1]] as const) {
    const ex = Math.round(22 + side * Math.cos(a) * 14);
    const ey = Math.round(6 - Math.sin(Math.abs(a)) * 10 * Math.sign(a) * side);
    line(b, 22, 6, ex, ey, R('metal', 5));
    b.rect(ex - 2, ey - 2, 5, 4, R(side < 0 ? 'crimson' : 'gold', 4));
    b.set(ex - 2, ey - 2, R(side < 0 ? 'crimson' : 'gold', 5));
  }
  return finish(b);
}

/** Discovery — The Sunken Shrine: an arch half under the sea. 50×40. */
export function sunkenShrine(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(50, 40);
  // Two pillars and a broken arch.
  for (const x of [6, 36]) masonry(b, x, 10, 8, 26, 'stone', 4, x);
  for (let a = Math.PI; a <= Math.PI * 1.85; a += 0.02) {
    const x = Math.round(25 + Math.cos(a) * 17);
    const y = Math.round(14 + Math.sin(a) * 12);
    b.rect(x - 2, y, 4, 4, R('stone', a < Math.PI * 1.4 ? 5 : 4));
  }
  b.rect(19, 6, 12, 6, R(lit ? 'neon' : 'stone', lit ? 4 : 3)); // keystone glyph
  b.hline(21, 8, 8, R(lit ? 'neon' : 'stone', lit ? 6 : 2));
  // Coral and weed on the stones.
  for (const [x, y, c] of [[8, 30, 'rose'], [38, 28, 'crimson'], [12, 22, 'rose'], [40, 18, 'gold']] as const) clump(b, x, y, 2.5, c, 3, x + y);
  // Waterline: the lower part sinks into the lagoon.
  for (let y = 32; y < 40; y++) {
    for (let x = 0; x < 50; x++) {
      if (!b.isSolid(x, y)) continue;
      b.set(x, y, y === 32 || ((x + y) % 7 === 0) ? R('plaster', 5) : R('lagoon', 4));
    }
  }
  return finish(b);
}

/** Boss — The Kraken Engine: a brass leviathan coiled on the rock. 116×94. */
export function krakenEngine(awake: boolean): PixelBuffer {
  const b = new PixelBuffer(116, 94);
  blob(b, 8, 64, 100, 30, 'smoke', 3);
  // Tentacles: brass tubes with rivets, curling out and back.
  const arms: { x: number; y: number }[][] = [
    [{ x: 44, y: 58 }, { x: 22, y: 66 }, { x: 8, y: 52 }, { x: 14, y: 40 }, { x: 22, y: 46 }],
    [{ x: 48, y: 64 }, { x: 34, y: 82 }, { x: 14, y: 84 }, { x: 6, y: 76 }],
    [{ x: 72, y: 58 }, { x: 94, y: 66 }, { x: 108, y: 52 }, { x: 102, y: 40 }, { x: 94, y: 46 }],
    [{ x: 68, y: 64 }, { x: 84, y: 82 }, { x: 102, y: 84 }, { x: 110, y: 76 }],
    [{ x: 58, y: 66 }, { x: 60, y: 86 }, { x: 52, y: 92 }],
  ];
  for (const a of arms) {
    tube(b, a, (t) => 6 - t * 4.2, 'gold', 2);
    for (let k = 0; k < a.length - 1; k++) {
      const p = a[k]!;
      const q = a[k + 1]!;
      b.set(Math.round((p.x + q.x) / 2), Math.round((p.y + q.y) / 2) + 2, R('plaster', 4)); // suckers
    }
  }
  // Mantle: a riveted dome with portholes.
  blob(b, 30, 6, 56, 58, 'gold', 2);
  for (let y = 10; y < 60; y += 8) for (let x = 32; x < 84; x += 6) if (b.isSolid(x, y)) b.set(x, y, R('gold', 4));
  for (let x = 30; x < 86; x++) for (const y of [26, 44]) if (b.isSolid(x, y)) b.set(x, y, R('gold', 1));
  // Eyes: two portholes, and a hatch on top.
  for (const ex of [44, 66]) {
    b.ellipse(ex, 30, 10, 10, R('metal', 2));
    b.ellipse(ex + 1, 31, 8, 8, awake ? R('crimson', 4) : R('roofB', 1));
    if (awake) b.set(ex + 3, 33, R('molten', 7)).set(ex + 4, 33, R('molten', 6));
    else b.set(ex + 2, 32, R('roofB', 3));
  }
  b.rect(52, 4, 12, 4, R('metal', 4));
  b.hline(52, 4, 12, R('metal', 6));
  // Funnel venting steam.
  b.rect(70, 0, 6, 10, R('metal', 3));
  b.vline(70, 0, 10, R('metal', 5));
  // Barnacles and weed.
  for (const [x, y] of [[36, 50], [78, 48], [40, 18], [74, 16]] as const) clump(b, x, y, 2, 'cloth', 3, x);
  return finish(b);
}

/** Checkpoint — Harbour Camp: a pier, a hammock and a fire. 66×46, three frames. */
export function harbourCamp(frame: number): PixelBuffer {
  const b = new PixelBuffer(66, 46);
  // Pier out to the right.
  b.rect(30, 32, 36, 5, R('wood', 4));
  for (let x = 30; x < 66; x += 4) b.vline(x, 32, 5, R('wood', 3));
  b.hline(30, 32, 36, R('wood', 5));
  stilts(b, [36, 58], 37, 46);
  // Hammock between two posts.
  for (const x of [2, 24]) cylinder(b, x, 12, 3, 22, 'wood', 3);
  for (let x = 4; x < 25; x++) {
    const y = Math.round(16 + Math.sin(((x - 4) / 21) * Math.PI) * 6);
    b.set(x, y, R('lagoon', 4)).set(x, y + 1, R('lagoon', 3));
    if (x % 3 === 0) b.set(x, y - 1, R('plaster', 5));
  }
  // Fire ring on the sand.
  const fx = 14;
  for (const dx of [-5, -3, 3, 5, -1, 1]) b.set(fx + dx, 44, R('smoke', 4));
  const flick = [0, 1, -1][frame % 3]!;
  for (let row = 0; row < 7; row++) {
    const w = 4 - Math.round(row * 0.55);
    for (let x = -w; x <= w; x++) b.set(fx + x + (row > 3 ? flick : 0), 43 - row, R('molten', Math.abs(x) < w - 1 ? 6 : 4));
  }
  // Lantern on a mooring post.
  b.vline(62, 18, 14, R('wood', 3));
  b.rect(60, 14, 5, 5, R('metal', 3));
  b.rect(61, 15, 3, 3, R('gold', 5 + (frame % 2)));
  // A canoe tied to the pier.
  for (let x = 34; x < 58; x++) b.set(x, 40, R('crimson', 3)).set(x, 41, R('crimson', 2));
  return finish(b);
}

// ───────────────────────────── Dressing ─────────────────────────────

/** Stilt hut with a palm-thatch roof, 40×46. */
export function stiltHut(v = 0, lit = true): PixelBuffer {
  const b = new PixelBuffer(40, 46);
  stilts(b, [6, 32], 34, 46);
  b.rect(2, 32, 36, 4, R('wood', 4));
  b.hline(2, 32, 36, R('wood', 5));
  panel(b, 6, 16, 28, 17, 'wood', 4);
  for (let x = 7; x < 33; x += 3) b.vline(x, 17, 15, R('wood', 3));
  door(b, 16, 22, 7, 11, v % 2 === 1);
  windowLit(b, 9, 21, 3, 3, lit && v % 3 !== 0, 'wood');
  windowLit(b, 27, 21, 3, 3, lit, 'wood');
  thatch(b, 0, 4, 40, 14, 10);
  if (v % 2) for (const [x, c] of [[4, 'crimson'], [10, 'gold'], [32, 'lagoon']] as const) b.rect(x, 36, 3, 5, R(c, 4)); // drying cloth
  return finish(b);
}

/** Canoe on the water or the beach, 30×10. */
export function canoe(v = 0): PixelBuffer {
  const b = new PixelBuffer(30, 10);
  for (let x = 1; x < 29; x++) {
    const t = Math.abs(x - 15) / 14;
    const h = Math.round(5 - t * t * 4);
    for (let y = 5 - Math.floor(h / 2); y < 5 + Math.ceil(h / 2) + 1; y++) b.set(x, y, R(v % 2 ? 'wood' : 'crimson', y < 5 ? 4 : 2));
  }
  b.hline(6, 5, 18, R('wood', 1));
  line(b, 12, 1, 18, 9, R('wood', 5));
  return finish(b);
}

/** Buoy, 10×14. */
export function buoy(): PixelBuffer {
  const b = new PixelBuffer(10, 14);
  blob(b, 1, 6, 8, 8, 'crimson', 3);
  b.hline(1, 9, 8, R('plaster', 5));
  b.vline(5, 0, 7, R('metal', 4));
  b.set(5, 0, R('gold', 6));
  return finish(b);
}

/** Coral heads in the shallows, 16×10. */
export function coral(v = 0): PixelBuffer {
  const b = new PixelBuffer(16, 10);
  const c = ['rose', 'crimson', 'gold', 'violet'][v % 4]!;
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 3 + (v % 2);
    const h = 3 + Math.floor(hash2(i, v, 4) * 5);
    b.vline(x, 9 - h, h, R(c, 3));
    b.set(x, 9 - h, R(c, 5)).set(x + 1, 10 - h, R(c, 4));
  }
  return b.selout();
}

/** Fishing nets drying on poles, 26×22. */
export function netRack(): PixelBuffer {
  const b = new PixelBuffer(26, 22);
  for (const x of [2, 23]) b.vline(x, 2, 20, R('wood', 3));
  b.hline(2, 3, 22, R('wood', 4));
  for (let y = 4; y < 16; y++) for (let x = 3; x < 23; x++) if ((x + y) % 3 === 0 || (x - y + 30) % 3 === 0) b.set(x, y + Math.round(Math.sin((x - 3) / 6) * 1.5), R('wheat', 3));
  for (const x of [8, 16]) orb(b, x, 15, 1.5, 'gold', false);
  return finish(b);
}

/** Rope bridge spanning open water (east–west), `len` wide. */
export function ropeBridge(len: number): PixelBuffer {
  const b = new PixelBuffer(len, 20);
  const sag = (x: number) => Math.round(Math.sin((x / (len - 1)) * Math.PI) * 4);
  for (let x = 0; x < len; x++) {
    const y = 8 + sag(x);
    if (x % 3 !== 2) for (let k = 0; k < 4; k++) b.set(x, y + k, R('wood', k === 0 ? 5 : k === 3 ? 2 : 4));
    b.set(x, y - 5 + Math.round(sag(x) * 0.3), R('wheat', 3)); // hand rope
    b.set(x, y + 4, R('wheat', 2));
    if (x % 8 === 0) b.vline(x, y - 5 + Math.round(sag(x) * 0.3), 5, R('wheat', 2));
  }
  for (const x of [0, len - 3]) {
    b.rect(x, 0, 3, 14, R('wood', 3));
    b.vline(x, 0, 14, R('wood', 4));
  }
  return finish(b);
}

/** Tropical flowering shrub. */
export function hibiscus(v = 0): PixelBuffer {
  const b = new PixelBuffer(20, 16);
  b.ellipse(1, 3, 18, 13, R('leaf', 2));
  for (const [x, y, r] of [[6, 8, 5], [13, 8, 5], [10, 5, 5]] as const) clump(b, x, y, r, 'leaf', 4, x + v);
  for (let i = 0; i < 5; i++) {
    const x = 3 + Math.floor(hash2(i, v, 8) * 14);
    const y = 3 + Math.floor(hash2(v, i, 8) * 9);
    const c = ['crimson', 'rose', 'gold'][(v + i) % 3]!;
    b.set(x, y, R(c, 4)).set(x + 1, y, R(c, 5)).set(x, y + 1, R(c, 3));
  }
  return finish(b);
}
