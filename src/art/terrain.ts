import { fbm, hash2 } from './noise';
import { PixelBuffer } from './pixel';
import type { WorldTheme } from './themes';

/**
 * Terrain rasteriser.
 *
 * The map stores a terrain *layer* per tile corner (a "corner/Wang" grid).
 * Each pixel interpolates its four corners and adds a little noise, so every
 * boundary between layers is organic and unique — no repeating 16-tile
 * autotile seams — while staying fully deterministic for a given seed.
 *
 * Plateaus (`High`) get a cliff face drawn below their southern edge, which is
 * what gives the top-down map its sense of height.
 */
export const Layer = {
  Deep: 0,
  Water: 1,
  Sand: 2,
  Ground: 3,
  High: 4,
} as const;
export type Layer = (typeof Layer)[keyof typeof Layer];

export const TILE = 16;
const CLIFF_HEIGHT = 9;

export interface TerrainSpec {
  readonly cols: number;
  readonly rows: number;
  /** (cols+1) × (rows+1) layer values, row-major. */
  readonly corners: Uint8Array;
  readonly seed: number;
  /** Which world's materials apply at a pixel (biome blending lives here). */
  readonly themeAt: (px: number, py: number) => WorldTheme;
}

export interface TerrainRaster {
  readonly pixels: PixelBuffer;
  /** Final layer per pixel (after cliffs), for water effects and paths. */
  readonly layers: Uint8Array;
  readonly width: number;
  readonly height: number;
}

/** Helper for authoring corner grids from ASCII: `~` deep, `w` water, `s` sand, `g` ground, `h` high. */
export function cornersFromAscii(rows: readonly string[]): { cols: number; rows: number; corners: Uint8Array } {
  const map: Record<string, Layer> = { '~': Layer.Deep, w: Layer.Water, s: Layer.Sand, g: Layer.Ground, h: Layer.High };
  const h = rows.length;
  const w = rows[0]!.length;
  const corners = new Uint8Array(w * h);
  rows.forEach((r, y) => {
    if (r.length !== w) throw new Error(`Corner row ${y} has width ${r.length}, expected ${w}`);
    [...r].forEach((ch, x) => {
      const v = map[ch];
      if (v === undefined) throw new Error(`Unknown terrain char "${ch}"`);
      corners[y * w + x] = v;
    });
  });
  return { cols: w - 1, rows: h - 1, corners };
}

export function classify(spec: Pick<TerrainSpec, "cols" | "corners" | "seed">, width: number, height: number): Uint8Array {
  const { cols, corners, seed } = spec;
  const stride = cols + 1;
  const out = new Uint8Array(width * height);
  for (let py = 0; py < height; py++) {
    const ty = Math.floor(py / TILE);
    const fy = (py % TILE + 0.5) / TILE;
    for (let px = 0; px < width; px++) {
      const tx = Math.floor(px / TILE);
      const fx = (px % TILE + 0.5) / TILE;
      const c00 = corners[ty * stride + tx]!;
      const c10 = corners[ty * stride + tx + 1]!;
      const c01 = corners[(ty + 1) * stride + tx]!;
      const c11 = corners[(ty + 1) * stride + tx + 1]!;
      let layer: number = Layer.Deep;
      for (let L = Layer.High; L >= Layer.Water; L--) {
        const ind =
          (c00 >= L ? 1 : 0) * (1 - fx) * (1 - fy) +
          (c10 >= L ? 1 : 0) * fx * (1 - fy) +
          (c01 >= L ? 1 : 0) * (1 - fx) * fy +
          (c11 >= L ? 1 : 0) * fx * fy;
        if (ind >= 1) {
          layer = L;
          break;
        }
        if (ind <= 0) continue;
        // Only boundary pixels pay for noise.
        const n = (fbm(px, py, 10, seed + L * 31, 3) - 0.5) * 0.6;
        if (ind + n > 0.5) {
          layer = L;
          break;
        }
      }
      out[py * width + px] = layer;
    }
  }
  return out;
}

export function rasterizeTerrain(spec: TerrainSpec): TerrainRaster {
  const width = spec.cols * TILE;
  const height = spec.rows * TILE;
  const L = classify(spec, width, height);
  const at = (x: number, y: number): number =>
    x < 0 || y < 0 || x >= width || y >= height ? L[Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))]! : L[y * width + x]!;
  const isWet = (x: number, y: number) => at(x, y) <= Layer.Water;
  const b = new PixelBuffer(width, height);
  const seed = spec.seed;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const t = spec.themeAt(x, y);
      const layer = at(x, y);
      const h = hash2(x, y, seed);
      let c: string;
      switch (layer) {
        case Layer.Deep:
        case Layer.Water: {
          const d1 = !isWet(x + 1, y) || !isWet(x - 1, y) || !isWet(x, y + 1) || !isWet(x, y - 1);
          const d2 = !isWet(x + 2, y) || !isWet(x - 2, y) || !isWet(x, y + 2) || !isWet(x, y - 2);
          const checker = (x + y) % 2 === 0;
          if (t.liquid === 'void') {
            // World 6: the islands float over a starfield.
            if (d1) c = 'V';
            else if (d2) c = checker ? 'K' : 'k';
            else c = h < 0.004 ? 'w' : h < 0.009 ? 'Z' : fbm(x, y, 30, seed + 5) > 0.68 && checker ? 'K' : 'k';
            break;
          }
          if (layer === Layer.Deep) {
            const nearShallow = at(x + 1, y) === Layer.Water || at(x - 1, y) === Layer.Water || at(x, y + 1) === Layer.Water || at(x, y - 1) === Layer.Water;
            const n = fbm(x, y, 20, seed + 5);
            c = nearShallow && checker ? 'c' : n < 0.26 && checker ? 'a' : 'b';
          } else if (d1) c = 'e';
          else if (d2) c = checker ? 'd' : 'c';
          else {
            // Gentle depth variation: dithered, never blotchy.
            const n = fbm(x, y, 16, seed + 9);
            c = n < 0.24 || (n < 0.32 && checker) ? 'b' : 'c';
          }
          break;
        }
        case Layer.Sand: {
          const [sw, sm, sl] = t.shore;
          const wet = isWet(x, y + 1) || isWet(x, y - 1) || isWet(x + 1, y) || isWet(x - 1, y);
          c = wet ? sw : h < 0.06 ? sw : h > 0.985 ? sl : sm;
          break;
        }
        case Layer.Ground: {
          const [d, m, l] = t.ground;
          const n = fbm(x, y, 22, seed + 13);
          const edge = at(x, y + 1) < Layer.Ground || at(x + 1, y) < Layer.Ground || at(x - 1, y) < Layer.Ground || at(x, y - 1) < Layer.Ground;
          if (edge) c = d;
          else if (n < 0.34) c = d;
          else if (n < 0.4) c = (x + y) % 2 === 0 ? d : m;
          else if (n > 0.7) c = (x + y) % 2 === 0 ? l : m;
          else c = m;
          if (!edge && h < 0.0025) c = t.sprinkles[Math.floor(hash2(y, x, seed) * t.sprinkles.length)]!;
          break;
        }
        default: {
          const [d, m, l] = t.highland;
          const n = fbm(x, y, 18, seed + 17);
          c = n < 0.36 ? d : n > 0.68 ? l : m;
          if (at(x, y + 1) < Layer.High || at(x, y + 2) < Layer.High) c = l; // sunlit lip
          break;
        }
      }
      b.set(x, y, c);
    }
  }

  // Grass tufts: a small 2-pixel blade above a root pixel.
  for (let y = 1; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (at(x, y) !== Layer.Ground || at(x, y - 1) !== Layer.Ground) continue;
      if (hash2(x, y, seed + 3) < 0.012) {
        const [, , l] = spec.themeAt(x, y).ground;
        b.set(x, y, l).set(x, y - 1, l).set(x + 1, y, spec.themeAt(x, y).ground[0]);
      }
    }
  }

  // Cliff faces below plateaus, plus side shading.
  const final = L.slice();
  for (let x = 0; x < width; x++) {
    const crack = hash2(x, 0, seed + 77) < 0.16;
    for (let y = 0; y < height - 1; y++) {
      if (at(x, y) !== Layer.High || at(x, y + 1) === Layer.High) continue;
      const [cd, cm, cl] = spec.themeAt(x, y).cliff;
      let k = 1;
      for (; k <= CLIFF_HEIGHT; k++) {
        const py = y + k;
        if (py >= height || at(x, py) === Layer.High) break;
        let c = cm;
        if (k === 1) c = cl;
        else if (k === CLIFF_HEIGHT) c = cd;
        else if (crack && k > 2) c = cd;
        else if (hash2(x, py, seed + 79) < 0.12) c = cd;
        b.set(x, py, c);
        final[py * width + x] = Layer.High;
      }
      const shadowY = y + k;
      if (k > CLIFF_HEIGHT && shadowY < height && at(x, shadowY) !== Layer.High) {
        const th = spec.themeAt(x, shadowY);
        const shade = at(x, shadowY) <= Layer.Water ? (th.liquid === 'void' ? 'k' : 'b') : th.ground[0];
        b.set(x, shadowY, shade);
      }
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (final[y * width + x] === Layer.High) continue;
      if (final[y * width + x - 1] === Layer.High) b.set(x, y, spec.themeAt(x, y).cliff[0]);
    }
  }

  return { pixels: b, layers: final, width, height };
}

// ───────────────────────────── Paths & bridges ─────────────────────────────

export interface PathPoint {
  readonly x: number;
  readonly y: number;
}

/**
 * Paint a winding path through pixel-space waypoints. Over water it becomes a
 * plank bridge automatically.
 */
export function paintPath(raster: TerrainRaster, points: readonly PathPoint[], theme: WorldTheme, radius = 2.6): void {
  const { width, height, pixels, layers } = raster;
  const mask = new Int32Array(width * height).fill(-1); // along-distance, -1 = not path
  let along = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(len * 2));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const cx = a.x + (b.x - a.x) * t;
      const cy = a.y + (b.y - a.y) * t;
      const dist = along + len * t;
      for (let y = Math.floor(cy - radius); y <= cy + radius; y++) {
        for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
          if (x < 0 || y < 0 || x >= width || y >= height) continue;
          if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= radius * radius) mask[y * width + x] = Math.floor(dist);
        }
      }
    }
    along += len;
  }
  const onPath = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x]! >= 0;
  const [pd, pm, pl] = theme.path;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const m = mask[y * width + x]!;
      if (m < 0) continue;
      const edge = !onPath(x + 1, y) || !onPath(x - 1, y) || !onPath(x, y + 1) || !onPath(x, y - 1);
      const wet = layers[y * width + x]! <= Layer.Water;
      if (wet) {
        pixels.set(x, y, edge ? 'n' : m % 3 === 0 ? 'o' : 'q');
        if (!onPath(x, y + 1) && y + 1 < height) pixels.set(x, y + 1, 'a'); // bridge shadow on water
      } else {
        const h = hash2(x, y, 911);
        pixels.set(x, y, edge ? pd : h < 0.1 ? pl : h > 0.94 ? pd : pm);
      }
    }
  }
}
