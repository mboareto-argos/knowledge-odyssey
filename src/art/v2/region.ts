import { hash2 } from '../noise';
import { shiftIndex } from '../palette';
import { PixelBuffer } from '../pixel';
import type { CharacterSheet } from '../sprites/character';
import { buildHero } from './hero';
import { BEACON, PADLOCK, PENNANT, SEAL, STAR } from '../sprites/props';
import type { NodeVisualState } from '../sprites/nodes';
import type { NodeKind } from '../sprites/structures';
import { Layer, TILE, type PathPoint } from '../terrain';
import type { Grade, Light, SceneObject } from './compose';
import type { GroundRaster } from './ground';
import { R } from './kit';

/**
 * A region map: the "inside a world" level of the two-level map. Pure data
 * (no DOM) so it can be drawn live or exported to PNG.
 */
export interface AnimatedObject {
  readonly frames: readonly PixelBuffer[];
  readonly x: number;
  readonly y: number;
  readonly baseY: number;
  readonly frameMs: number;
}

export type EmitterKind = 'smoke' | 'steam' | 'ember' | 'firefly' | 'butterfly' | 'spark' | 'mote' | 'gull' | 'bubble';
export interface Emitter {
  readonly kind: EmitterKind;
  readonly x: number;
  readonly y: number;
  /** Spread area for ambient emitters (fireflies, butterflies). */
  readonly w?: number;
  readonly h?: number;
  readonly count?: number;
}

export interface RegionNode {
  readonly id: string;
  readonly kind: NodeKind;
  readonly state: NodeVisualState;
  readonly label: string;
  /** Badge anchor (top-centre of the structure). */
  readonly x: number;
  readonly y: number;
  /** Where the structure meets the ground (for finding its stop on the paths). */
  readonly foot?: PathPoint;
}

/** Visual state per node id, as derived by the domain. Missing ids keep the builder's demo state. */
export type NodeStates = Readonly<Record<string, NodeVisualState>>;

export interface RegionScene {
  readonly id: string;
  readonly title: string;
  readonly ground: GroundRaster;
  readonly objects: SceneObject[];
  readonly animated: AnimatedObject[];
  readonly lights: Light[];
  readonly emitters: Emitter[];
  readonly nodes: RegionNode[];
  /** The explorer's demo walk. */
  readonly route: PathPoint[];
  /** Every walkable polyline; junctions share exact points. */
  readonly paths?: PathPoint[][];
  readonly grade: Grade;
  readonly hero: CharacterSheet;
}

// ───────────────────────────── Layout helpers ─────────────────────────────

/** Corner grid painter: start from one layer, carve shapes with ragged edges. */
export class CornerGrid {
  readonly data: Uint8Array;
  constructor(
    readonly cols: number,
    readonly rows: number,
    fill: Layer,
    private readonly seed: number,
  ) {
    this.data = new Uint8Array((cols + 1) * (rows + 1)).fill(fill);
  }

  private put(x: number, y: number, v: Layer, onlyOver?: (cur: number) => boolean) {
    if (x < 0 || y < 0 || x > this.cols || y > this.rows) return;
    const i = y * (this.cols + 1) + x;
    if (!onlyOver || onlyOver(this.data[i]!)) this.data[i] = v;
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, v: Layer, onlyOver?: (cur: number) => boolean): this {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) {
      for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (hash2(x, y, this.seed) - 0.5) * 0.3;
        if (d <= 1) this.put(x, y, v, onlyOver);
      }
    }
    return this;
  }

  river(points: readonly PathPoint[], width: number, v: Layer, onlyOver?: (cur: number) => boolean): this {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i]!;
      const b = points[i + 1]!;
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 3);
      for (let s = 0; s <= n; s++) {
        const cx = a.x + ((b.x - a.x) * s) / n;
        const cy = a.y + ((b.y - a.y) * s) / n;
        for (let y = Math.floor(cy - width - 1); y <= cy + width + 1; y++)
          for (let x = Math.floor(cx - width - 1); x <= cx + width + 1; x++)
            if (Math.hypot(x - cx, y - cy) <= width) this.put(x, y, v, onlyOver);
      }
    }
    return this;
  }

  rect(x0: number, y0: number, x1: number, y1: number, v: Layer): this {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.put(x, y, v);
    return this;
  }
}

export const px = (corner: number) => corner * TILE;

/** Last row of a plateau in column x (the top of its cliff face), scanning from y0. */
export function plateauEdge(g: GroundRaster, x: number, y0 = 0): number {
  let last = -1;
  for (let y = y0; y < g.height; y++) {
    if (g.layers[y * g.width + x] === Layer.High) last = y;
    else if (last >= 0) break;
  }
  return last;
}

/** First and last liquid pixel crossed along row y between x0 and x1 (for sizing bridges). */
export function crossing(g: GroundRaster, y: number, x0: number, x1: number): [number, number] {
  let a = -1;
  let b = -1;
  for (let x = x0; x <= x1; x++) {
    if (g.layers[y * g.width + x]! <= Layer.Water) {
      if (a < 0) a = x;
      b = x;
    }
  }
  return [a, b];
}

// ───────────────────────────── Scatter ─────────────────────────────

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ScatterRule {
  readonly area: Rect;
  /** Grid step in px; smaller = denser. */
  readonly step: number;
  /** 0..1 chance per grid cell. */
  readonly chance: number;
  readonly make: (v: number) => PixelBuffer;
  /** Which ground layers are allowed under the footprint. */
  readonly on?: readonly number[];
  readonly shadow?: boolean;
}

/**
 * Deterministic placement that respects water, cliffs, paths and buildings.
 * Footprints are checked at the sprite's base so trunks never stand in rivers.
 */
export function scatter(g: GroundRaster, rules: readonly ScatterRule[], blocked: readonly Rect[], seed: number): SceneObject[] {
  const out: SceneObject[] = [];
  const taken: Rect[] = [...blocked];
  const overlaps = (r: Rect) => taken.some((t) => r.x < t.x + t.w && r.x + r.w > t.x && r.y < t.y + t.h && r.y + r.h > t.y);
  let v = 0;
  rules.forEach((rule, ri) => {
    for (let gy = rule.area.y; gy < rule.area.y + rule.area.h; gy += rule.step) {
      for (let gx = rule.area.x; gx < rule.area.x + rule.area.w; gx += rule.step) {
        const h = hash2(gx, gy, seed + ri * 17);
        if (h > rule.chance) continue;
        const sprite = rule.make(v++);
        const x = Math.round(gx + (hash2(gy, gx, seed) - 0.5) * rule.step * 0.8);
        const baseY = Math.round(gy + (hash2(gx + 3, gy, seed) - 0.5) * rule.step * 0.8);
        const foot: Rect = { x: x + sprite.width * 0.25, y: baseY - 4, w: sprite.width * 0.5, h: 6 };
        if (!footingOk(g, foot, rule.on ?? [Layer.Ground])) continue;
        if (overlaps(foot)) continue;
        taken.push(foot);
        out.push({ sprite, x, y: baseY - sprite.height, baseY, shadow: rule.shadow ?? true });
      }
    }
  });
  return out;
}

function footingOk(g: GroundRaster, r: Rect, on: readonly number[]): boolean {
  for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]] as const) {
    const x = Math.floor(r.x + r.w * fx);
    const y = Math.floor(r.y + r.h * fy);
    if (x < 0 || y < 0 || x >= g.width || y >= g.height) return false;
    const i = y * g.width + x;
    if (!on.includes(g.layers[i]!)) return false;
    if (g.paved[i]) return false;
    // Keep clear of cliff faces: a few px below must still be the same layer.
    if (g.layers[Math.min(g.height - 1, y + 14) * g.width + x] !== g.layers[i]) return false;
  }
  return true;
}

// ───────────────────────────── Node looks & badges ─────────────────────────────

/** Locked structures fall dormant: darkened and colder. */
export function dormant(buf: PixelBuffer): PixelBuffer {
  const out = buf.clone();
  for (let i = 0; i < out.data.length; i++) if (out.data[i]) out.data[i] = shiftIndex(out.data[i]!, -2);
  return out;
}


const BADGE_COLORS: Record<string, string> = {
  k: 'ink1',
  Y: 'gold5',
  U: 'gold3',
  w: 'gold6',
  S: 'crimson4',
  T: 'crimson5',
  o: 'wood3',
  '4': 'grass5',
  '5': 'grass6',
  '3': 'grass3',
  g: 'stone5',
};

export const BADGES: Record<NodeVisualState, readonly PixelBuffer[]> = {
  locked: [PADLOCK.recolor(BADGE_COLORS)],
  available: BEACON.map((b) => b.recolor(BADGE_COLORS)),
  inProgress: PENNANT.map((b) => b.recolor(BADGE_COLORS)),
  completed: [SEAL.recolor(BADGE_COLORS)],
  mastered: [STAR.recolor(BADGE_COLORS)],
};

let heroSheet: CharacterSheet | undefined;
/** The explorer, drawn for v2 (see hero.ts). Built once and shared by every scene. */
export function heroV2(): CharacterSheet {
  return (heroSheet ??= buildHero());
}

export const WARM: readonly [number, number, number] = [255, 196, 110];
export const COOL: readonly [number, number, number] = [120, 220, 255];
export const MOLTEN: readonly [number, number, number] = [255, 120, 40];
export const TEAL: readonly [number, number, number] = [90, 255, 210];
export const ARCANE: readonly [number, number, number] = [190, 120, 255];
export const SUNSET: readonly [number, number, number] = [255, 150, 80];
export { R };
