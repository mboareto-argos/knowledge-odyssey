import { hash2 } from '../noise';
import { PixelBuffer } from '../pixel';
import { blob, clump, cylinder, finish, line, R } from './kit';

/** Broadleaf tree, 32×40: rooted trunk, a crown built from shaded clumps. */
export function oak(variant = 0, ramp = 'leaf'): PixelBuffer {
  const b = new PixelBuffer(34, 42);
  const s = variant * 13 + 1;
  // Trunk and roots.
  cylinder(b, 14, 22, 6, 17, 'wood', 3);
  b.set(12, 38, R('wood', 3)).set(13, 37, R('wood', 3)).set(13, 38, R('wood', 2));
  b.set(21, 38, R('wood', 2)).set(20, 37, R('wood', 2)).set(20, 38, R('wood', 1));
  for (let y = 24; y < 38; y += 4) b.set(15 + (y % 3), y, R('wood', 1));
  line(b, 17, 26, 10, 20, R('wood', 2));
  line(b, 18, 27, 24, 21, R('wood', 2));
  // Crown: a shadowed core so gaps between clumps read as depth, not holes.
  b.ellipse(4, 4, 27, 24, R(ramp, 1));
  // Back clumps first, front clumps last.
  const clumps: [number, number, number, number][] = [
    [11, 11, 7, 3], [22, 10, 7, 3], [17, 7, 8, 4],
    [8, 18, 7, 2], [26, 18, 7, 2], [17, 16, 8, 3],
    [12, 22, 6, 2], [23, 22, 6, 2],
  ];
  clumps.forEach(([x, y, r, base], i) => {
    const jx = Math.round((hash2(i, variant, 3) - 0.5) * 3);
    const jy = Math.round((hash2(variant, i, 4) - 0.5) * 2);
    clump(b, x + jx, y + jy, r - (variant % 2), ramp, base, s + i);
  });
  // Underside of the crown sits in shade.
  for (let x = 0; x < b.width; x++) {
    for (let y = b.height - 1; y > 0; y--) {
      if (b.isSolid(x, y) && y < 30 && y > 18) {
        b.shift(x, y, -1);
        break;
      }
    }
  }
  if (variant % 3 === 1) {
    // Fruit.
    for (const [x, y] of [[10, 14], [24, 12], [19, 20], [28, 19]] as const) b.set(x, y, R('crimson', 4)).set(x, y - 1, R('crimson', 5));
  }
  return finish(b);
}

/** Conifer, 22×40. */
export function pine(variant = 0): PixelBuffer {
  const b = new PixelBuffer(24, 42);
  cylinder(b, 10, 30, 4, 10, 'wood', 2);
  const tiers = 5;
  for (let t = 0; t < tiers; t++) {
    const top = 2 + t * 6;
    const hgt = 11;
    for (let row = 0; row < hgt; row++) {
      const half = 2 + (row / hgt) * (4 + t * 1.6);
      for (let x = Math.round(12 - half); x <= Math.round(12 + half) - 1; x++) {
        const u = (x - (12 - half)) / (half * 2);
        const jag = row === hgt - 1 && (x + t + variant) % 3 === 0;
        if (jag) continue;
        let step = 2 + (u < 0.35 ? 1 : u > 0.7 ? -1 : 0);
        if (row < 2) step += 1;
        if (row >= hgt - 2) step -= 1;
        b.set(x, top + row, R('pine', step));
      }
    }
  }
  b.set(12, 1, R('pine', 4));
  return finish(b);
}

export function bush(variant = 0, ramp = 'leaf', berries?: string): PixelBuffer {
  const b = new PixelBuffer(20, 14);
  b.ellipse(2, 3, 16, 10, R(ramp, 1));
  clump(b, 6, 8, 5, ramp, 2, variant + 30);
  clump(b, 13, 8, 5, ramp, 2, variant + 31);
  clump(b, 10, 5, 5, ramp, 3, variant + 32);
  if (berries) for (const [x, y] of [[6, 6], [11, 4], [14, 8], [8, 10]] as const) b.set(x, y, berries);
  return finish(b);
}

export function rock(variant = 0, ramp = 'stone'): PixelBuffer {
  const b = new PixelBuffer(18, 13);
  blob(b, 1, 2 + (variant % 2), 15, 10 - (variant % 2), ramp, 3);
  // A facet line and a couple of chips sell the hardness.
  for (let x = 4; x < 12; x++) b.set(x, 6 + Math.floor((x - 4) / 3), R(ramp, 2));
  b.set(5, 5, R(ramp, 5)).set(6, 5, R(ramp, 5)).set(12, 9, R(ramp, 1));
  return finish(b);
}

/** Tall grass tuft (no outline, it melts into the meadow). */
export function tuft(variant = 0, ramp = 'grass'): PixelBuffer {
  const b = new PixelBuffer(9, 7);
  const blades = [[1, 3], [3, 1], [4, 0], [5, 2], [7, 3]] as const;
  for (const [x, top] of blades) {
    for (let y = top; y < 7; y++) b.set(x + ((y + variant) % 2 === 0 && y < 3 ? 0 : 0), y, R(ramp, y < top + 2 ? 6 : y > 5 ? 3 : 5));
  }
  b.hline(1, 6, 7, R(ramp, 2));
  return b;
}

export function reeds(): PixelBuffer {
  const b = new PixelBuffer(10, 12);
  for (const [x, top] of [[1, 3], [3, 0], [5, 2], [7, 1], [8, 4]] as const) {
    for (let y = top; y < 12; y++) b.set(x, y, R('grass', y < top + 3 ? 5 : 3));
    if (top < 2) b.rect(x, top + 1, 1, 3, R('wood', 3)).set(x, top + 1, R('wood', 4)); // cattail
  }
  return b;
}

export function lilyPad(variant = 0): PixelBuffer {
  const b = new PixelBuffer(9, 6);
  b.ellipse(0, 0, 9, 6, R('grass', 4));
  b.ellipse(1, 0, 5, 3, R('grass', 6));
  b.set(4, 2, R('water', 3)).set(5, 3, R('water', 3));
  if (variant % 2) b.set(6, 1, R('rose', 5)).set(7, 1, R('rose', 4)).set(6, 0, R('rose', 5));
  return b;
}

export function mushrooms(): PixelBuffer {
  const b = new PixelBuffer(10, 8);
  for (const [x, y, s] of [[1, 3, 4], [6, 1, 4]] as const) {
    b.rect(x + 1, y + 2, 2, 3, R('plaster', 5));
    b.rect(x, y, s, 2, R('crimson', 4));
    b.set(x, y, R('crimson', 5)).set(x + 1, y, R('plaster', 5));
  }
  return finish(b);
}

/** Sunflower-ish meadow bloom cluster. */
export function flowers(color = 'rose'): PixelBuffer {
  const b = new PixelBuffer(12, 9);
  for (const [x, y] of [[2, 2], [7, 1], [5, 5], [9, 5]] as const) {
    b.vline(x, y + 1, 9 - y - 1, R('grass', 3));
    b.set(x, y, R('gold', 5)).set(x - 1, y, R(color, 4)).set(x + 1, y, R(color, 4)).set(x, y - 1, R(color, 5));
  }
  return b;
}
