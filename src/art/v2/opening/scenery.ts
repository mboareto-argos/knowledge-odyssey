import { bayer, mulberry32 } from '../../noise';
import { PixelBuffer, type Ink } from '../../pixel';
import { R } from '../kit';

/**
 * Shared painting for the opening's wide scenes (ADR 0030): dusk skies,
 * twinkling stars, light pools, distant shapes and roads, all 320 × 180.
 */
export const SCENE_W = 320;
export const SCENE_H = 180;

/** Horizontal bands of sky, top to bottom, each [colour, first row]; the seams are dithered. */
export function sky(b: PixelBuffer, bands: readonly (readonly [Ink, number])[], bottom: number, width = SCENE_W): void {
  bands.forEach(([c, from], i) => {
    const to = bands[i + 1]?.[1] ?? bottom;
    b.rect(0, from, width, to - from, c);
    if (i > 0) {
      const prev = bands[i - 1]![0];
      b.dither(0, from - 2, width, 4, c, prev);
      for (let x = 0; x < width; x += 2) b.set(x + ((from >> 1) % 2), from - 3, c);
    }
  });
}

/** Stars that twinkle: a fixed field, a few brighter on each frame. */
export function stars(b: PixelBuffer, frame: number, rows: number, count: number, seed: number, period = 5): void {
  const rnd = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const x = Math.floor(rnd() * b.width);
    const y = Math.floor(rnd() * rows);
    const bright = (i + frame) % period === 0;
    b.set(x, y, bright ? R('stone', 7) : i % 4 ? R('violet', 4) : R('violet', 5));
    if (bright && i % 3 === 0) b.set(x - 1, y, R('violet', 5)).set(x + 1, y, R('violet', 5)).set(x, y - 1, R('violet', 5)).set(x, y + 1, R('violet', 5));
  }
}

/**
 * A pool of light: painted pixels within `r` of the centre step up their ramp,
 * strongest in the middle and dithered towards the edge.
 */
export function glow(b: PixelBuffer, cx: number, cy: number, r: number, strength = 1, squash = 1): void {
  for (let y = Math.floor(cy - r * squash); y <= cy + r * squash; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) / squash) / r;
      if (d >= 1) continue;
      const lift = (1 - d) * (strength + 0.5);
      const step = Math.floor(lift + bayer(x, y) - 0.5);
      if (step > 0) b.shift(x, y, step);
    }
}

/** Every other pixel, keeping a pixel wherever any of the four it stands for is painted. */
export function half(src: PixelBuffer): PixelBuffer {
  const b = new PixelBuffer(Math.ceil(src.width / 2), Math.ceil(src.height / 2));
  for (let y = 0; y < b.height; y++)
    for (let x = 0; x < b.width; x++) {
      const pick = [src.get(2 * x, 2 * y), src.get(2 * x + 1, 2 * y), src.get(2 * x, 2 * y + 1), src.get(2 * x + 1, 2 * y + 1)].find((v) => v);
      if (pick) b.set(x, y, pick);
    }
  return b;
}

/** A dark shape with a lit rim on its top-left edge: a landmark seen against the dusk. */
export function rimmed(src: PixelBuffer, fill: Ink, rim: Ink): PixelBuffer {
  const b = src.silhouette(fill, fill, 0);
  for (let y = 0; y < b.height; y++)
    for (let x = 0; x < b.width; x++) if (b.isSolid(x, y) && (!b.isSolid(x - 1, y) || !b.isSolid(x, y - 1))) b.set(x, y, rim);
  return b;
}

/** Stand a sprite on a ground line, centred on x. */
export const stand = (b: PixelBuffer, s: PixelBuffer, cx: number, ground: number) => b.blit(s, Math.round(cx - s.width / 2), ground - s.height);

/** A trapezoid road from the bottom of the scene to a point on the horizon, with ruts and stones. */
export function road(b: PixelBuffer, top: number, bottom: number, topHalf: number, bottomHalf: number, cx: number, ramp: string, base: number, seed = 1): void {
  for (let y = top; y < bottom; y++) {
    const t = (y - top) / (bottom - top);
    const hw = Math.round(topHalf + (bottomHalf - topHalf) * t);
    b.hline(cx - hw, y, hw * 2, R(ramp, base));
    // Two worn ruts, darker; the crown between them catches the light.
    const rut = Math.round(hw * 0.5);
    b.set(cx - rut, y, R(ramp, base - 1)).set(cx + rut - 1, y, R(ramp, base - 1));
    if (t > 0.35) b.set(cx - rut + 1, y, R(ramp, base - 1)).set(cx + rut - 2, y, R(ramp, base - 1));
    b.set(cx - hw, y, R(ramp, base - 1)).set(cx + hw - 1, y, R(ramp, base - 2));
  }
  const rnd = mulberry32(seed);
  for (let i = 0; i < 28; i++) {
    const t = rnd();
    const y = Math.round(top + t * t * (bottom - top));
    const hw = topHalf + (bottomHalf - topHalf) * ((y - top) / (bottom - top));
    const x = Math.round(cx + (rnd() * 2 - 1) * hw * 0.9);
    b.set(x, y, R(ramp, base + 1));
    if (t > 0.6) b.set(x + 1, y, R(ramp, base + 2)).set(x, y + 1, R(ramp, base - 1)).set(x + 1, y + 1, R(ramp, base - 1));
  }
}

/** A field of grass blades and tufts over a ground already painted. */
export function tufts(b: PixelBuffer, x: number, y: number, w: number, h: number, ramp: string, base: number, count: number, seed: number): void {
  const rnd = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const t = rnd();
    const ty = Math.round(y + t * h);
    const tx = Math.round(x + rnd() * w);
    const tall = 1 + Math.round(t * 2);
    b.vline(tx, ty - tall, tall, R(ramp, base + 1));
    b.set(tx - 1, ty - 1, R(ramp, base)).set(tx + 1, ty - 1, R(ramp, base));
    if (tall > 2) b.set(tx, ty - tall, R(ramp, base + 2));
  }
}

/** A rolling line of hills from `y` down to `bottom`, the crest set by two waves. */
export function hills(b: PixelBuffer, y: number, bottom: number, amp: number, c: Ink, seed: number, crest?: Ink): void {
  for (let x = 0; x < b.width; x++) {
    const h = Math.round(amp * (0.55 * Math.sin(x / 31 + seed) + 0.35 * Math.sin(x / 13 + seed * 2) + 0.1 * Math.sin(x / 5 + seed)));
    b.vline(x, y - h, bottom - (y - h), c);
    if (crest !== undefined) b.set(x, y - h, crest);
  }
}
