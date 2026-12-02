import { hash2 } from '../noise';
import type { PixelBuffer } from '../pixel';
import { buildNodeArt, type NodeArt, type NodeVisualState } from '../sprites/nodes';
import { paintBush, paintRock, paintTree } from '../sprites/props';
import type { NodeKind } from '../sprites/structures';
import { cornersFromAscii, Layer, paintPath, rasterizeTerrain, TILE, type PathPoint, type TerrainRaster } from '../terrain';
import type { WorldTheme } from '../themes';

/**
 * Pure scene description for an Art Bible vignette: terrain plus a y-sortable
 * sprite list. No DOM here, so the same scene can be drawn in the browser or
 * exported to PNG from Node for review.
 */
const LAYOUT = [
  'hhhhhhhggggggggssww~~',
  'hhhhhhhggggggggsww~~~',
  'hhhhhhgggggggggsww~~~',
  'hhhhhggggggggggssww~~',
  'ggggggggggggggggsswww',
  'gggggggggggggggggssww',
  'ggggggggggggggggggssw',
  'ggggsswwsgggggggggggs',
  'gggswww~wsggggggggggg',
  'gggswww~wwsgggggghhhg',
  'ggggswwwwsggggggghhhg',
  'gggggsssggggggggghhhg',
  'ggggggggggggggggggggg',
];

export const VIGNETTE_PATH: PathPoint[] = [
  { x: 4, y: 74 },
  { x: 40, y: 78 },
  { x: 84, y: 92 },
  { x: 112, y: 108 },
  { x: 120, y: 132 },
  { x: 124, y: 162 },
  { x: 150, y: 176 },
  { x: 196, y: 170 },
  { x: 232, y: 150 },
  { x: 262, y: 126 },
  { x: 300, y: 118 },
];

interface Placed {
  kind: NodeKind;
  state: NodeVisualState;
  x: number;
  y: number;
}

const NODES: Placed[] = [
  { kind: 'main', state: 'completed', x: 34, y: 6 },
  { kind: 'checkpoint', state: 'mastered', x: 8, y: 80 },
  { kind: 'challenge', state: 'inProgress', x: 150, y: 70 },
  { kind: 'discovery', state: 'available', x: 196, y: 18 },
  { kind: 'side', state: 'available', x: 196, y: 120 },
  { kind: 'main', state: 'locked', x: 276, y: 126 },
];

export interface SceneSprite {
  readonly frames: readonly PixelBuffer[];
  readonly x: number;
  readonly y: number;
  /** Depth: the sprite's ground line. */
  readonly z: number;
  readonly shadow?: readonly [number, number];
  readonly node?: NodeArt;
}

export interface VignetteScene {
  readonly raster: TerrainRaster;
  readonly width: number;
  readonly height: number;
  readonly sprites: SceneSprite[];
  readonly glints: { x: number; y: number; phase: number }[];
  layerAt(x: number, y: number): number;
}

function distToPath(x: number, y: number): number {
  let best = Infinity;
  for (let i = 0; i < VIGNETTE_PATH.length - 1; i++) {
    const p = VIGNETTE_PATH[i]!;
    const q = VIGNETTE_PATH[i + 1]!;
    const l2 = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
    const t = Math.max(0, Math.min(1, ((x - p.x) * (q.x - p.x) + (y - p.y) * (q.y - p.y)) / l2));
    best = Math.min(best, Math.hypot(x - (p.x + t * (q.x - p.x)), y - (p.y + t * (q.y - p.y))));
  }
  return best;
}

export function buildVignetteScene(theme: WorldTheme, seed: number): VignetteScene {
  const { cols, rows, corners } = cornersFromAscii(LAYOUT);
  const raster = rasterizeTerrain({ cols, rows, corners, seed, themeAt: () => theme });
  paintPath(raster, VIGNETTE_PATH, theme);
  const W = cols * TILE;
  const H = rows * TILE;
  const layerAt = (x: number, y: number) => raster.layers[Math.floor(y) * W + Math.floor(x)] ?? Layer.Deep;

  const sprites: SceneSprite[] = [];
  for (const n of NODES) {
    const art = buildNodeArt(n.kind, theme, n.state);
    sprites.push({ frames: art.frames, x: n.x, y: n.y, z: n.y + art.size, shadow: [art.size * 0.42, 3], node: art });
  }

  const nearNode = (x: number, y: number) => NODES.some((n) => x > n.x - 8 && x < n.x + 40 && y > n.y && y < n.y + 44);
  // Ground under a footprint must be uniform (no sprites straddling cliffs or shores).
  const solidFooting = (x: number, y: number, half: number) => {
    const l = layerAt(x, y);
    if (l !== Layer.Ground && l !== Layer.High) return false;
    for (const dx of [-half, 0, half]) for (const dy of [-10, -4, 0, 6]) if (layerAt(x + dx, Math.min(H - 1, Math.max(0, y + dy))) !== l) return false;
    return true;
  };

  let v = 0;
  for (let gy = 4; gy < H; gy += 12) {
    for (let gx = 2; gx < W; gx += 14) {
      const x = gx + Math.floor(hash2(gx, gy, seed) * 10);
      const y = gy + Math.floor(hash2(gy, gx, seed) * 8);
      const h = hash2(x, y, seed + 1);
      // Clusters, not carpet: density follows a slow noise field.
      const cluster = hash2(Math.floor(x / 64), Math.floor(y / 48), seed + 2);
      if (h > 0.2 + cluster * 0.45) continue;
      const footX = x + 8;
      const footY = y + 22;
      if (footY >= H || !solidFooting(footX, footY, 5) || distToPath(footX, footY) < 11 || nearNode(footX, footY)) continue;
      v++;
      if (h < 0.22) {
        sprites.push({ frames: [paintTree(theme.tree, v)], x, y, z: footY + 1, shadow: [5, 2] });
      } else if (h < 0.34) {
        sprites.push({ frames: [paintBush(theme, v)], x: x + 2, y: footY - 9, z: footY, shadow: [5, 1.5] });
      } else {
        sprites.push({ frames: [paintRock(theme, v)], x: x + 2, y: footY - 8, z: footY, shadow: [5, 1.5] });
      }
    }
  }

  const glints: { x: number; y: number; phase: number }[] = [];
  for (let i = 0; glints.length < 10 && i < 600; i++) {
    const x = Math.floor(hash2(i, 3, seed) * (W - 4));
    const y = Math.floor(hash2(3, i, seed) * (H - 2));
    if (layerAt(x, y) <= Layer.Water && layerAt(x + 3, y) <= Layer.Water && distToPath(x, y) > 6) {
      glints.push({ x, y, phase: hash2(i, i, seed) * 4000 });
    }
  }

  return { raster, width: W, height: H, sprites, glints, layerAt };
}
