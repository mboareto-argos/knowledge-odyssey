import { bayer } from '../noise';
import { isEmissive, RGBA, shiftIndex, TRANSPARENT } from '../palette';
import { PixelBuffer } from '../pixel';

/**
 * Scene composition for the v2 art style.
 *
 *   ground → cast shadows (palette-correct darkening) → y-sorted objects
 *          → ambient grade + point lights (ramp shifts, dithered)
 *          → soft additive glow (the only non-palette step, for bloom)
 *
 * Everything up to the glow stays inside the palette, so lighting looks
 * hand-shaded rather than filtered.
 */
export interface SceneObject {
  readonly sprite: PixelBuffer;
  readonly x: number;
  readonly y: number;
  /** Screen row where the object touches the ground (depth + shadow origin). */
  readonly baseY: number;
  readonly shadow?: boolean;
}

export interface Light {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  /** 0..1 */
  readonly intensity: number;
  readonly color: readonly [number, number, number];
}

export interface Grade {
  /** Ramp steps applied to every non-emissive pixel (night ≈ -2). */
  readonly ambient: number;
  /** Per-channel multiply after palette lookup (subtle colour grading). */
  readonly tint: readonly [number, number, number];
  /** How many ramp steps a full-strength light can add. */
  readonly lightSteps: number;
  /** Strength of the additive glow. */
  readonly glow: number;
}

const SHADOW_X = 0.55;
const SHADOW_Y = 0.3;

/** Cast every object's shadow onto the ground, then draw objects in depth order. */
export function bakeScene(ground: PixelBuffer, objects: readonly SceneObject[]): PixelBuffer {
  const out = ground.clone();
  const W = out.width;
  const H = out.height;
  const shade = new Uint8Array(W * H);

  for (const o of objects) {
    if (o.shadow === false) continue;
    const s = o.sprite;
    for (let sy = 0; sy < s.height; sy++) {
      for (let sx = 0; sx < s.width; sx++) {
        if (!s.isSolid(sx, sy)) continue;
        const py = o.y + sy;
        const h = Math.max(0, o.baseY - py);
        const gx = Math.round(o.x + sx + h * SHADOW_X);
        const gy = Math.round(o.baseY - 1 + h * SHADOW_Y);
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]] as const) {
          const x = gx + dx;
          const y = gy + dy;
          if (x >= 0 && y >= 0 && x < W && y < H) shade[y * W + x] = 1;
        }
      }
    }
    // Contact occlusion right under the base.
    const cx = o.x + s.width / 2;
    const rx = s.width * 0.42;
    for (let y = o.baseY - 2; y <= o.baseY + 1; y++) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const t = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - o.baseY) / 2.2) ** 2;
        if (t <= 1 && x >= 0 && y >= 0 && x < W && y < H) shade[y * W + x] = 2;
      }
    }
  }

  for (let i = 0; i < shade.length; i++) {
    if (!shade[i]) continue;
    const v = out.data[i]!;
    if (v === TRANSPARENT || isEmissive(v)) continue;
    out.data[i] = shiftIndex(v, shade[i] === 2 ? -3 : -2);
  }

  const sorted = [...objects].sort((a, b) => a.baseY - b.baseY);
  for (const o of sorted) out.blit(o.sprite, Math.round(o.x), Math.round(o.y));
  return out;
}

/** Darken a sprite for the world's ambient light (used for animated sprites). */
export function gradeSprite(buf: PixelBuffer, ambient: number): PixelBuffer {
  if (!ambient) return buf;
  const out = buf.clone();
  for (let i = 0; i < out.data.length; i++) {
    const v = out.data[i]!;
    if (v !== TRANSPARENT && !isEmissive(v)) out.data[i] = shiftIndex(v, ambient);
  }
  return out;
}

/** Apply grade + lights and return RGBA bytes (with glow). */
export function lightScene(buf: PixelBuffer, lights: readonly Light[], grade: Grade): Uint8ClampedArray {
  const W = buf.width;
  const H = buf.height;
  const out = new Uint8ClampedArray(W * H * 4);
  const level = new Float32Array(W * H);
  const glow = new Float32Array(W * H * 3);

  for (const l of lights) {
    const r = l.radius;
    const x0 = Math.max(0, Math.floor(l.x - r));
    const x1 = Math.min(W - 1, Math.ceil(l.x + r));
    const y0 = Math.max(0, Math.floor(l.y - r));
    const y1 = Math.min(H - 1, Math.ceil(l.y + r));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        // Slightly flattened: light pools spread wider than tall in 3/4 view.
        const d = Math.hypot(x - l.x, (y - l.y) * 1.25) / r;
        if (d >= 1) continue;
        const f = (1 - d) * (1 - d);
        const i = y * W + x;
        level[i]! += f * l.intensity;
        const g = f * l.intensity * grade.glow;
        glow[i * 3]! += l.color[0] * g;
        glow[i * 3 + 1]! += l.color[1] * g;
        glow[i * 3 + 2]! += l.color[2] * g;
      }
    }
  }

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      let v = buf.data[i]!;
      if (v === TRANSPARENT) continue;
      if (!isEmissive(v)) {
        const steps = Math.floor(Math.min(1, level[i]!) * grade.lightSteps + bayer(x, y));
        v = shiftIndex(v, grade.ambient + Math.max(0, steps));
      }
      const c = RGBA[v]!;
      out[i * 4] = c[0] * grade.tint[0] + glow[i * 3]!;
      out[i * 4 + 1] = c[1] * grade.tint[1] + glow[i * 3 + 1]!;
      out[i * 4 + 2] = c[2] * grade.tint[2] + glow[i * 3 + 2]!;
      out[i * 4 + 3] = 255;
    }
  }
  return out;
}
