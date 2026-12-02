import { hash2 } from '../noise';
import { PixelBuffer } from '../pixel';
import { blob, cylinder, finish, line, masonry, panel, R } from './kit';

/**
 * World 05 — The Production Empire. Night shift: brick foundries, server
 * halls, cooling towers and container yards, lit by sodium lamps, molten
 * metal and the cold glow of racks.
 */

function brickWall(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  masonry(b, x, y, w, h, 'brick', 4, 11);
}

/** Corrugated metal face (vertical ribs). */
function cladding(b: PixelBuffer, x: number, y: number, w: number, h: number, ramp = 'metal', base = 3): void {
  for (let xx = x; xx < x + w; xx++) {
    const r = (xx - x) % 4;
    b.vline(xx, y, h, R(ramp, base + (r === 0 ? 1 : r === 3 ? -1 : 0)));
  }
  b.hline(x, y, w, R(ramp, base + 2));
  b.hline(x, y + h - 1, w, R(ramp, base - 2));
}

/** Main Quest — the Foundry. 84×72. */
export function foundry(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(84, 72);
  // Chimneys behind the roof.
  for (const cx of [10, 64]) {
    cylinder(b, cx, 0, 9, 32, 'brick', 4);
    for (const y of [6, 18]) b.hline(cx, y, 9, R('metal', 2)).hline(cx, y + 1, 9, R('metal', 4));
    b.rect(cx - 1, 0, 11, 2, R('metal', 3));
    if (lit) b.hline(cx + 1, 0, 7, R('molten', 5));
  }
  // Saw-tooth roof: sloped panels rising to the right, glazing on the steep face.
  for (let t = 0; t < 4; t++) {
    const x0 = 2 + t * 20;
    for (let row = 0; row < 15; row++) {
      const y = 16 + row;
      for (let x = x0; x < x0 + 18; x++) {
        if (row < 14 - ((x - x0) * 14) / 18) continue;
        const ridge = row - (14 - ((x - x0) * 14) / 18) < 1.2;
        b.set(x, y, R('metal', ridge ? 6 : (x + row) % 4 === 0 ? 3 : 4));
      }
      if (row < 14) b.hline(x0 + 18, y, 2, lit ? R('gold', row % 4 === 0 ? 5 : 4) : R('metal', 1));
    }
  }
  b.hline(2, 30, 80, R('metal', 1));
  // Walls.
  brickWall(b, 3, 31, 78, 38);
  b.hline(3, 31, 78, R('brick', 1));
  // Clerestory windows.
  for (let x = 8; x < 78; x += 10) {
    if (x > 26 && x < 56) continue;
    b.rect(x, 37, 5, 8, R('metal', 1));
    if (lit) b.rect(x + 1, 38, 3, 6, R('gold', 4)).hline(x + 1, 38, 3, R('gold', 5));
  }
  // Pipes along the façade.
  b.hline(3, 50, 24, R('metal', 5)).hline(3, 51, 24, R('metal', 3));
  b.hline(57, 50, 24, R('metal', 5)).hline(57, 51, 24, R('metal', 3));
  b.vline(26, 50, 18, R('metal', 4));
  // The furnace mouth.
  panel(b, 28, 38, 28, 31, 'metal', 3);
  b.rect(31, 42, 22, 27, R('ink', 1));
  if (lit) {
    for (let y = 42; y < 69; y++) {
      const step = y > 60 ? 6 : y > 52 ? 5 : y > 46 ? 4 : 3;
      b.hline(32, y, 20, R('molten', step));
    }
    for (let x = 32; x < 52; x += 4) b.vline(x, 42, 27, R('metal', 1));
  } else {
    for (let x = 32; x < 52; x += 4) b.vline(x, 42, 27, R('metal', 2));
  }
  b.rect(27, 36, 30, 3, R('gold', 3));
  for (let x = 27; x < 57; x += 4) b.rect(x, 36, 2, 3, R('ink', 1));
  return finish(b);
}

/** Main Quest — the Server Hall. 84×56. */
export function serverHall(lit: boolean, seed = 3): PixelBuffer {
  const b = new PixelBuffer(84, 56);
  // Roof (seen from above) with fans.
  panel(b, 2, 4, 80, 16, 'metal', 4);
  for (const fx of [8, 32, 56]) {
    b.ellipse(fx, 6, 14, 11, R('metal', 2));
    b.ellipse(fx + 1, 7, 12, 9, R('metal', 1));
    line(b, fx + 2, 8, fx + 11, 15, R('metal', 4));
    line(b, fx + 11, 8, fx + 2, 15, R('metal', 4));
    b.rect(fx + 6, 11, 2, 2, R('metal', 6));
  }
  b.rect(76, 0, 3, 6, R('metal', 3));
  b.set(77, 0, lit ? R('crimson', 5) : R('crimson', 2));
  // Façade.
  cladding(b, 2, 20, 80, 34);
  // Window band with racks and status LEDs.
  b.rect(6, 25, 64, 16, R('ink', 1));
  for (let x = 7; x < 69; x += 6) {
    b.rect(x, 26, 5, 14, R('metal', 1));
    for (let y = 27; y < 40; y += 2) {
      const h = hash2(x, y, seed);
      if (!lit) b.set(x + 1, y, R('metal', 2));
      else b.set(x + 1, y, h < 0.55 ? R('neon', 5) : h < 0.8 ? R('neon', 4) : h < 0.92 ? R('gold', 5) : R('crimson', 5)).set(x + 3, y, h > 0.4 ? R('neon', 4) : R('metal', 2));
    }
  }
  b.hline(6, 25, 64, R('metal', 5));
  // Door and sign.
  b.rect(72, 34, 8, 20, R('metal', 1));
  b.rect(73, 35, 6, 19, R('metal', 2));
  b.rect(72, 28, 8, 4, lit ? R('neon', 5) : R('metal', 2));
  b.hline(6, 46, 64, R('gold', 3));
  for (let x = 6; x < 70; x += 4) b.set(x, 46, R('ink', 1)).set(x + 1, 46, R('ink', 1));
  return finish(b);
}

/** Cooling tower with a striped crown. 46×60. */
export function coolingTower(): PixelBuffer {
  const b = new PixelBuffer(46, 60);
  for (let y = 4; y < 58; y++) {
    const t = (y - 4) / 54;
    const half = 15 + Math.cos(t * Math.PI * 1.15 - 0.2) * -4 + t * 4;
    const x0 = Math.round(23 - half);
    const x1 = Math.round(23 + half);
    for (let x = x0; x < x1; x++) {
      const u = (x - x0) / (x1 - x0);
      let c = R('smoke', u < 0.2 ? 5 : u < 0.5 ? 4 : u < 0.8 ? 3 : 2);
      if (y < 12) c = (Math.floor((x - x0) / 4) % 2 ? R('crimson', u < 0.5 ? 4 : 3) : R('plaster', u < 0.5 ? 5 : 3));
      b.set(x, y, c);
    }
  }
  b.ellipse(8, 1, 30, 7, R('smoke', 1));
  b.ellipse(10, 2, 26, 5, R('ink', 1));
  return finish(b);
}

const CONTAINER: Record<string, string> = { blue: 'roofB', red: 'crimson', teal: 'cloth', yellow: 'gold' };

/** Shipping container in 3/4 view. 36×22. */
export function container(color: keyof typeof CONTAINER = 'blue'): PixelBuffer {
  const ramp = CONTAINER[color]!;
  const b = new PixelBuffer(36, 22);
  b.rect(0, 0, 36, 7, R(ramp, 4));
  b.hline(0, 0, 36, R(ramp, 5));
  for (let x = 0; x < 36; x++) b.vline(x, 7, 15, R(ramp, x % 3 === 0 ? 3 : x % 3 === 1 ? 2 : 1));
  b.rect(32, 7, 4, 15, R(ramp, 1));
  b.vline(33, 9, 11, R('metal', 5));
  b.hline(0, 21, 36, R('ink', 1));
  return finish(b);
}

/** Gantry crane. 52×80. */
export function crane(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(52, 80);
  const steel = (x0: number, y0: number, x1: number, y1: number) => line(b, x0, y0, x1, y1, R('gold', 3));
  // Lattice tower.
  for (const x of [8, 16]) b.vline(x, 14, 64, R('gold', 3)).vline(x + 1, 14, 64, R('gold', 2));
  for (let y = 16; y < 76; y += 8) {
    steel(8, y, 16, y + 8);
    steel(16, y, 8, y + 8);
    b.hline(8, y, 9, R('gold', 3));
  }
  // Boom.
  b.rect(0, 10, 52, 4, R('gold', 3));
  b.hline(0, 10, 52, R('gold', 4)).hline(0, 13, 52, R('gold', 1));
  for (let x = 2; x < 52; x += 5) b.set(x, 11, R('gold', 1)).set(x + 1, 12, R('gold', 1));
  b.rect(4, 4, 14, 7, R('metal', 3));
  b.rect(6, 6, 5, 3, lit ? R('neon', 5) : R('metal', 1));
  line(b, 12, 4, 46, 10, R('metal', 2));
  // Cable and hook with a crate.
  b.vline(42, 14, 26, R('metal', 2));
  b.rect(40, 40, 5, 3, R('metal', 4));
  panel(b, 36, 44, 14, 10, 'wood', 3);
  line(b, 37, 45, 48, 52, R('wood', 2));
  b.rect(6, 76, 14, 4, R('metal', 2));
  b.set(17, 3, lit ? R('crimson', 5) : R('crimson', 2));
  return finish(b);
}

/** Sodium street lamp. 14×36. */
export function sodiumLamp(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(14, 36);
  b.vline(4, 6, 29, R('metal', 4)).vline(5, 6, 29, R('metal', 2));
  b.hline(4, 5, 8, R('metal', 4));
  b.rect(8, 6, 5, 3, R('metal', 3));
  b.hline(8, 9, 5, lit ? R('gold', 6) : R('metal', 1));
  b.rect(2, 33, 6, 3, R('metal', 3));
  return finish(b);
}

/** Side Quest — dispatch booth with glowing screens. 40×42. */
export function dispatchBooth(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(40, 42);
  b.vline(32, 0, 12, R('metal', 4));
  b.hline(28, 2, 9, R('metal', 4));
  b.set(32, 0, lit ? R('crimson', 5) : R('crimson', 2));
  panel(b, 2, 8, 36, 8, 'metal', 5);
  cladding(b, 4, 16, 32, 24, 'roofB', 3);
  b.rect(7, 20, 20, 10, R('ink', 1));
  if (lit) {
    b.rect(8, 21, 8, 5, R('neon', 4)).rect(17, 21, 9, 5, R('neon', 3));
    b.hline(9, 22, 5, R('neon', 6)).hline(18, 23, 6, R('neon', 5));
    b.rect(8, 27, 18, 2, R('gold', 4));
  }
  b.rect(29, 24, 5, 16, R('metal', 1));
  b.hline(4, 40, 32, R('gold', 3));
  return finish(b);
}

/** Discovery — a scrap heap with a dormant automaton. 52×34. */
export function scrapHeap(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(52, 34);
  for (let i = 0; i < 14; i++) {
    const x = 2 + Math.floor(hash2(i, 1, 9) * 40);
    const y = 12 + Math.floor(hash2(1, i, 9) * 14);
    const ramp = ['metal', 'brick', 'roofB', 'metal'][i % 4]!;
    blob(b, x, y, 8 + (i % 3) * 3, 7 + (i % 2) * 2, ramp, 3);
  }
  // Automaton head.
  blob(b, 16, 2, 20, 18, 'metal', 4);
  b.rect(19, 9, 14, 4, R('ink', 1));
  b.rect(21, 10, 3, 2, lit ? R('neon', 6) : R('metal', 2));
  b.rect(28, 10, 3, 2, lit ? R('neon', 5) : R('metal', 2));
  b.vline(26, 0, 3, R('metal', 5));
  line(b, 4, 30, 14, 22, R('metal', 5));
  b.rect(2, 30, 48, 4, R('metal', 2));
  return finish(b);
}

/** Challenge — assembly line with a robotic arm. 68×40. */
export function assemblyLine(lit: boolean): PixelBuffer {
  const b = new PixelBuffer(68, 40);
  // Conveyor.
  panel(b, 2, 24, 64, 6, 'metal', 2);
  for (let x = 4; x < 64; x += 5) b.set(x, 25, R('metal', 4)).set(x + 1, 25, R('metal', 4));
  for (let x = 4; x < 66; x += 10) b.rect(x, 30, 3, 9, R('metal', 3));
  b.hline(2, 30, 64, R('gold', 3));
  // Crates riding the belt.
  for (const x of [6, 22, 48]) {
    panel(b, x, 15, 11, 9, 'wood', 3);
    line(b, x + 1, 16, x + 9, 22, R('wood', 2));
  }
  // Robot arm.
  b.rect(34, 30, 8, 9, R('metal', 3));
  blob(b, 34, 26, 8, 6, 'gold', 3);
  line(b, 38, 27, 30, 10, R('gold', 3));
  line(b, 39, 27, 31, 10, R('gold', 4));
  blob(b, 27, 7, 7, 6, 'gold', 3);
  line(b, 30, 10, 38, 16, R('metal', 4));
  b.rect(37, 15, 4, 3, R('metal', 2));
  if (lit) b.set(40, 19, R('gold', 6)).set(42, 18, R('gold', 5)).set(39, 21, R('molten', 6)).set(43, 20, R('gold', 6));
  return finish(b);
}

/** Checkpoint — maintenance post: barrel fire, banner, tool cart (frame 0–2). 50×44. */
export function maintenancePost(lit: boolean, frame = 0): PixelBuffer {
  const b = new PixelBuffer(50, 44);
  b.vline(40, 2, 40, R('metal', 4)).vline(41, 2, 40, R('metal', 2));
  b.rect(42, 4, 7, 13, R('gold', 3));
  b.vline(42, 4, 13, R('gold', 4));
  b.rect(44, 8, 3, 3, R('ink', 1));
  b.set(45, 16, 0).set(46, 16, 0);
  // Oil-drum fire.
  cylinder(b, 6, 28, 12, 14, 'crimson', 3);
  b.hline(6, 31, 12, R('metal', 3)).hline(6, 38, 12, R('metal', 3));
  b.ellipse(6, 26, 12, 4, R('ink', 1));
  if (lit) {
    const f = frame % 3;
    b.rect(8, 21 + (f === 1 ? 1 : 0), 8, 5, R('molten', 5));
    b.rect(10, 18 + (f % 2), 4, 4, R('molten', 6));
    b.set(11 + (f === 2 ? 1 : 0), 16, R('molten', 7));
  }
  // Tool cart.
  panel(b, 22, 26, 14, 10, 'crimson', 3);
  b.hline(22, 30, 14, R('crimson', 1));
  b.rect(24, 22, 3, 4, R('metal', 5)).rect(29, 23, 5, 3, R('gold', 3));
  b.ellipse(23, 36, 5, 5, R('ink', 1)).ellipse(31, 36, 5, 5, R('ink', 1));
  return finish(b);
}

/** Boss — the Production Colossus. 116×108. */
export function colossus(awake: boolean): PixelBuffer {
  const b = new PixelBuffer(116, 108);
  const core = awake ? 'molten' : 'metal';
  // Shoulder stacks.
  for (const sx of [14, 90]) {
    cylinder(b, sx, 0, 12, 40, 'metal', 3);
    for (let y = 4; y < 40; y += 8) b.hline(sx, y, 12, R('gold', 3));
    b.rect(sx - 1, 0, 14, 2, R('metal', 5));
    if (awake) b.hline(sx + 1, 0, 10, R('molten', 5));
  }
  // Torso.
  for (let y = 24; y < 92; y++) {
    const half = 44 - Math.max(0, (y - 70) * 0.6);
    const x0 = Math.round(58 - half);
    const x1 = Math.round(58 + half);
    for (let x = x0; x < x1; x++) {
      const u = (x - x0) / (x1 - x0);
      b.set(x, y, R('metal', u < 0.15 ? 5 : u < 0.5 ? 4 : u < 0.85 ? 3 : 2));
    }
  }
  for (let y = 30; y < 92; y += 10) for (let x = 14; x < 102; x++) if (b.isSolid(x, y)) b.shift(x, y, -2);
  for (const x of [30, 86]) for (let y = 24; y < 92; y++) if (b.isSolid(x, y)) b.shift(x, y, -2);
  // Head with a visor.
  panel(b, 42, 6, 32, 20, 'metal', 4);
  b.rect(46, 13, 24, 5, R('ink', 1));
  b.rect(48, 14, 20, 3, awake ? R('neon', 5) : R('metal', 2));
  if (awake) b.hline(52, 15, 12, R('neon', 6));
  b.rect(54, 0, 8, 6, R('metal', 3));
  // Reactor core.
  b.ellipse(40, 34, 36, 32, R('metal', 1));
  b.ellipse(43, 37, 30, 26, R(core, awake ? 4 : 2));
  b.ellipse(48, 41, 20, 18, R(core, awake ? 5 : 3));
  b.ellipse(53, 45, 10, 10, R(core, awake ? 7 : 4));
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2;
    line(b, 58 + Math.cos(ang) * 10, 50 + Math.sin(ang) * 9, 58 + Math.cos(ang) * 16, 50 + Math.sin(ang) * 14, R('metal', 1));
  }
  // Piston arms.
  for (const [ax, dir] of [[6, -1], [106, 1]] as const) {
    b.rect(ax - 4, 40, 12, 40, R('metal', 3));
    b.vline(ax - 4, 40, 40, R('metal', 5));
    b.rect(ax - 6, 78, 16, 10, R('gold', 3));
    b.hline(ax - 6, 78, 16, R('gold', 4));
    void dir;
  }
  // Gate mouth.
  b.rect(38, 74, 40, 30, R('ink', 1));
  for (let x = 40; x < 78; x += 4) b.vline(x, 76, 28, awake ? R('molten', 3) : R('metal', 2));
  b.rect(30, 102, 56, 6, R('metal', 2));
  b.hline(30, 102, 56, R('gold', 3));
  for (let x = 30; x < 86; x += 6) b.rect(x, 102, 3, 6, R('ink', 1));
  return finish(b);
}

export function oilDrums(): PixelBuffer {
  const b = new PixelBuffer(24, 16);
  for (const [x, ramp] of [[1, 'crimson'], [12, 'roofB']] as const) {
    cylinder(b, x, 3, 10, 12, ramp, 3);
    b.ellipse(x, 1, 10, 4, R(ramp, 4));
    b.hline(x, 7, 10, R('metal', 2)).hline(x, 11, 10, R('metal', 2));
  }
  return finish(b);
}

export function crates(): PixelBuffer {
  const b = new PixelBuffer(28, 26);
  for (const [x, y] of [[0, 12], [13, 12], [6, 1]] as const) {
    panel(b, x, y, 13, 12, 'wood', 3);
    line(b, x + 1, y + 1, x + 11, y + 10, R('wood', 2));
    b.hline(x, y + 5, 13, R('wood', 2));
  }
  return finish(b);
}

/** Pipe run on supports, `length` px long. */
export function pipeRun(length: number): PixelBuffer {
  const b = new PixelBuffer(length, 16);
  for (let x = 4; x < length; x += 24) b.rect(x, 7, 3, 9, R('metal', 2));
  b.rect(0, 2, length, 6, R('metal', 4));
  b.hline(0, 2, length, R('metal', 6)).hline(0, 3, length, R('metal', 5)).hline(0, 7, length, R('metal', 2));
  for (let x = 10; x < length; x += 24) b.rect(x, 1, 3, 8, R('gold', 3));
  return finish(b);
}

export function pylon(): PixelBuffer {
  const b = new PixelBuffer(28, 64);
  for (let y = 4; y < 62; y++) {
    const half = 2 + (y - 4) * 0.16;
    b.set(Math.round(14 - half), y, R('metal', 4)).set(Math.round(14 + half), y, R('metal', 2));
    if (y % 6 === 0) line(b, 14 - half, y, 14 + half, y + 6, R('metal', 3));
  }
  for (const y of [10, 22]) b.hline(2, y, 24, R('metal', 4)).set(2, y + 1, R('plaster', 4)).set(25, y + 1, R('plaster', 4));
  return finish(b);
}

/** Steel grating bridge running north–south over the molten channel. 22×length. */
export function gratingBridge(length: number): PixelBuffer {
  const b = new PixelBuffer(22, length);
  for (let y = 0; y < length; y++) {
    b.hline(3, y, 16, R('metal', y % 3 === 0 ? 2 : 4));
    for (let x = 4; x < 18; x += 3) b.set(x, y, R('metal', 3));
  }
  for (const x of [1, 19]) {
    b.vline(x, 0, length, R('gold', 3)).vline(x + 1, 0, length, R('gold', 2));
    for (let y = 2; y < length; y += 10) b.rect(x, y, 2, 3, R('metal', 5));
  }
  return finish(b);
}
