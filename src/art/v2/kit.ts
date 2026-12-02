import { bayer, hash2 } from '../noise';
import { rampIdx, rampLength } from '../palette';
import { PixelBuffer } from '../pixel';

/**
 * Painting kit for v2 sprites: shaded volumes in a 3/4 top-down view, with
 * light from the top-left. Every helper paints ramp steps, never raw colours.
 */
export const R = rampIdx;

/** Leaf/bush clump: a ragged disc shaded as a sphere. */
export function clump(b: PixelBuffer, cx: number, cy: number, r: number, ramp: string, base: number, seed: number): void {
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) {
    for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const notch = Math.sin(ang * 5 + seed) * 0.6 + (hash2(x, y, seed) - 0.5) * 0.9;
      if (d > r + notch) continue;
      const l = (-dx * 0.62 - dy * 0.78) / r + (hash2(y, x, seed + 1) - 0.5) * 0.35;
      let step = base;
      if (l > 0.7) step += 2;
      else if (l > 0.18) step += 1;
      else if (l < -0.6) step -= 2;
      else if (l < -0.15) step -= 1;
      if (d > r - 1 && dy > 0) step = Math.min(step, base - 1);
      b.set(x, y, R(ramp, step));
    }
  }
}

/** Ellipsoid volume (rocks, haystacks, domes). */
export function blob(b: PixelBuffer, x: number, y: number, w: number, h: number, ramp: string, base: number): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const dx = (xx + 0.5 - cx) / (w / 2);
      const dy = (yy + 0.5 - cy) / (h / 2);
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      // Smooth, dithered sphere shading: many steps, no hard terminator.
      const l = -dx * 0.6 - dy * 0.8 + (1 - d) * 0.25;
      const step = base + Math.max(-2, Math.min(2, Math.floor(l * 1.8 + bayer(xx, yy))));
      b.set(xx, yy, R(ramp, step));
    }
  }
}

/** Vertical cylinder: lit on the left, dark on the right. */
export function cylinder(b: PixelBuffer, x: number, y: number, w: number, h: number, ramp: string, base: number): void {
  for (let xx = x; xx < x + w; xx++) {
    const t = (xx + 0.5 - x) / w; // 0 left … 1 right
    const step = base + (t < 0.18 ? 1 : t < 0.32 ? 2 : t < 0.55 ? 1 : t < 0.78 ? 0 : -1);
    b.vline(xx, y, h, R(ramp, step));
  }
}

/** Flat box face with a lit top-left bevel and dark bottom-right bevel. */
export function panel(b: PixelBuffer, x: number, y: number, w: number, h: number, ramp: string, base: number): void {
  b.rect(x, y, w, h, R(ramp, base));
  b.hline(x, y, w, R(ramp, base + 1));
  b.vline(x, y, h, R(ramp, base + 1));
  b.hline(x, y + h - 1, w, R(ramp, base - 1));
  b.vline(x + w - 1, y, h, R(ramp, base - 1));
}

/** Stone block masonry. */
export function masonry(b: PixelBuffer, x: number, y: number, w: number, h: number, ramp: string, base: number, seed = 0): void {
  b.rect(x, y, w, h, R(ramp, base));
  for (let row = 0; row * 5 < h; row++) {
    const yy = y + row * 5;
    b.hline(x, yy + 4, w, R(ramp, base - 1));
    const off = row % 2 ? 4 : 0;
    for (let xx = x + off; xx < x + w; xx += 8) {
      b.vline(xx, yy, 4, R(ramp, base - 1));
      // Each block catches light on its top edge.
      b.hline(xx + 1, yy, Math.min(6, x + w - xx - 1), R(ramp, base + 1));
      if (hash2(xx, yy, seed) < 0.25) b.set(xx + 3, yy + 2, R(ramp, base - 1));
    }
  }
}

/** Hip roof seen from the front-top: shingle rows, lit left slope, dark eave. */
export function hipRoof(b: PixelBuffer, x: number, y: number, w: number, h: number, ramp: string, base: number, inset = 6): void {
  for (let row = 0; row < h; row++) {
    const t = row / Math.max(1, h - 1);
    const ins = Math.round(inset * (1 - t));
    const x0 = x + ins;
    const x1 = x + w - ins;
    for (let xx = x0; xx < x1; xx++) {
      const u = (xx - x0) / Math.max(1, x1 - x0);
      let step = base + (u < 0.45 ? 1 : 0);
      if (xx - x0 < 2) step = base + 2;
      if (x1 - xx <= 2) step = base - 1;
      // Shingle courses every 3 rows, staggered.
      const course = row % 3;
      if (course === 2) step -= 1;
      else if (course === 0 && (xx + Math.floor(row / 3) * 2) % 4 === 0) step -= 1;
      b.set(xx, y + row, R(ramp, step));
    }
  }
  b.hline(x + inset, y, w - inset * 2, R(ramp, base + 2)); // ridge
  b.hline(x, y + h - 1, w, R(ramp, base - 2)); // eave
}

/** Window with frame, glass reflection or warm light. */
export function windowLit(b: PixelBuffer, x: number, y: number, w: number, h: number, lit: boolean, frame = 'wood'): void {
  b.rect(x - 1, y - 1, w + 2, h + 2, R(frame, 1));
  if (lit) {
    b.rect(x, y, w, h, R('gold', 4));
    b.rect(x, y, w, 1, R('gold', 5));
    b.set(x, y, R('gold', 6));
    b.hline(x, y + h - 1, w, R('gold', 3));
  } else {
    b.rect(x, y, w, h, R('roofB', 1));
    b.set(x, y, R('roofB', 4)).set(x + 1, y + 1, R('roofB', 3));
  }
  if (w >= 4) b.vline(x + Math.floor(w / 2), y, h, R(frame, 2));
  if (h >= 4) b.hline(x, y + Math.floor(h / 2), w, R(frame, 2));
  b.hline(x - 1, y + h + 1, w + 2, R(frame, 3)); // sill
}

/** Wooden door with planks and an arch. */
export function door(b: PixelBuffer, x: number, y: number, w: number, h: number, open = false): void {
  b.rect(x, y + 2, w, h - 2, R('wood', open ? 0 : 3));
  b.hline(x + 1, y + 1, w - 2, R('wood', open ? 0 : 3));
  b.hline(x + 2, y, w - 4, R('wood', open ? 0 : 3));
  if (!open) {
    for (let xx = x + 2; xx < x + w; xx += 3) b.vline(xx, y + 2, h - 2, R('wood', 2));
    b.vline(x, y + 2, h - 2, R('wood', 4));
    b.set(x + w - 3, y + Math.floor(h / 2), R('gold', 4));
  }
}

/** Draw a thick line (for poles, ropes, telescopes). */
export function line(b: PixelBuffer, x0: number, y0: number, x1: number, y1: number, c: number | string): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) b.set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
}

/** Finish a sprite: selective outline. */
export function finish(b: PixelBuffer): PixelBuffer {
  return b.selout();
}

/** Thick organic tube along a polyline (roots, serpents, pipes): shaded as a cylinder. */
export function tube(b: PixelBuffer, pts: readonly { x: number; y: number }[], r: number | ((t: number) => number), ramp: string, base: number): void {
  const total = pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i]!.x, p.y - pts[i]!.y), 0);
  let run = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const c = pts[i + 1]!;
    const len = Math.hypot(c.x - a.x, c.y - a.y);
    for (let s = 0; s <= len; s += 0.5) {
      const cx = a.x + ((c.x - a.x) * s) / len;
      const cy = a.y + ((c.y - a.y) * s) / len;
      const rr = typeof r === 'number' ? r : r((run + s) / total);
      for (let y = Math.floor(cy - rr); y <= cy + rr; y++) {
        for (let x = Math.floor(cx - rr); x <= cx + rr; x++) {
          const dx = x + 0.5 - cx;
          const dy = y + 0.5 - cy;
          if (dx * dx + dy * dy > rr * rr) continue;
          const l = (-dx * 0.6 - dy * 0.8) / Math.max(1, rr);
          b.set(x, y, R(ramp, base + (l > 0.45 ? 2 : l > 0.05 ? 1 : l < -0.55 ? -1 : 0)));
        }
      }
    }
    run += len;
  }
}

/** Glowing orb: a bright core with a soft rim (pair it with a Light). */
export function orb(b: PixelBuffer, cx: number, cy: number, r: number, ramp: string, lit = true): void {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) {
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
      if (d > 1) continue;
      const top = rampLength(ramp) - 1;
      const step = lit ? (d < 0.4 ? top : d < 0.75 ? top - 1 : top - 3) : d < 0.5 ? 3 : 2;
      b.set(x, y, R(ramp, step));
    }
  }
  if (r >= 2) b.set(Math.floor(cx - r / 2), Math.floor(cy - r / 2), R('plaster', 5));
}
