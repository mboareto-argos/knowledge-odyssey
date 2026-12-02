import { bayer, fbm, hash2 } from '../noise';
import { rampIdx, rampNameOf, rampStepOf, TRANSPARENT } from '../palette';
import { PixelBuffer } from '../pixel';
import { paintCloud } from '../sprites/props';
import { Layer, type PathPoint } from '../terrain';
import type { Light, SceneObject } from './compose';
import * as F from './flora';
import { paintGround, type GroundRaster } from './ground';
import { blob, clump, cylinder, finish, hipRoof, line, masonry, panel, R } from './kit';
import { CornerGrid, dormant, heroV2, WARM, type AnimatedObject, type Emitter, type RegionScene } from './region';
import * as W1 from './w1';
import * as W3 from './w3';
import * as W5 from './w5';

/**
 * The general map: one continent, six worlds. Each world is a biome with its
 * own ground ramp and a landmark; a dotted road links them in order. Worlds
 * not yet reached sit dimmed under drifting cloud banks.
 */
const COLS = 40;
const ROWS = 25;
const SEED = 777;

export interface WorldMarker {
  readonly id: string;
  readonly n: number;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly unlocked: boolean;
}

export const WORLDS: readonly WorldMarker[] = [
  { id: 'w1', n: 1, name: 'The Foundations', x: 118, y: 292, unlocked: true },
  { id: 'w2', n: 2, name: 'The Neural Universe', x: 136, y: 150, unlocked: true },
  { id: 'w3', n: 3, name: 'The LLM Frontier', x: 300, y: 200, unlocked: false },
  { id: 'w4', n: 4, name: 'Agentic Realms', x: 540, y: 330, unlocked: false },
  { id: 'w5', n: 5, name: 'The Production Empire', x: 452, y: 168, unlocked: false },
  { id: 'w6', n: 6, name: 'Beyond Intelligence', x: 572, y: 64, unlocked: false },
];

/** Ground ramp per biome (index = world number - 1). */
const BIOME_RAMP = ['grass', 'pine', 'sand', 'leaf', 'smoke', 'violet'] as const;
const BIOME_SHIFT = [0, 0, 0, 1, 0, 0];

function biomeAt(x: number, y: number): number {
  let best = 0;
  let bestD = Infinity;
  const jx = (fbm(x, y, 40, SEED) - 0.5) * 70;
  const jy = (fbm(y, x, 40, SEED + 1) - 0.5) * 70;
  WORLDS.forEach((w, i) => {
    const d = Math.hypot(x + jx - w.x, (y + jy - w.y) * 1.2);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/** Re-ink the meadow per biome, keep every pixel on its ramp step. */
function tintBiomes(g: GroundRaster): Uint8Array {
  const biome = new Uint8Array(g.width * g.height);
  const b = g.pixels;
  for (let y = 0; y < g.height; y++) {
    for (let x = 0; x < g.width; x++) {
      const i = y * g.width + x;
      const k = biomeAt(x, y);
      biome[i] = k;
      const v = b.data[i]!;
      if (v === TRANSPARENT) continue;
      const ramp = rampNameOf(v);
      const layer = g.layers[i]!;
      if (k === 5 && layer <= Layer.Water) {
        // World 6 floats over a starfield instead of the sea.
        const h = hash2(x, y, 66);
        const n = fbm(x, y, 30, 67);
        b.data[i] = h < 0.004 ? rampIdx('violet', 7) : h < 0.008 ? rampIdx('neon', 5) : n > 0.62 && bayer(x, y) < 0.5 ? rampIdx('violet', 1) : rampIdx('ink', n > 0.5 ? 2 : 1);
        continue;
      }
      if ((k === 2 || k === 4 || k === 5) && (ramp === 'rose' || ramp === 'plaster' || ramp === 'gold') && layer >= Layer.Ground) {
        b.data[i] = rampIdx(BIOME_RAMP[k]!, 3); // no meadow flowers on ash or crystal
        continue;
      }
      if (ramp === 'grass') {
        const step = rampStepOf(v) + BIOME_SHIFT[k]!;
        const target = BIOME_RAMP[k]!;
        b.data[i] = rampIdx(target, target === 'pine' ? Math.max(0, step - 2) : target === 'smoke' ? Math.max(1, step - 1) : target === 'violet' ? step - 1 : target === 'sand' ? Math.max(1, step - 2) : step);
      } else if (ramp === 'stone' && k === 4) b.data[i] = rampIdx('metal', rampStepOf(v));
      else if (ramp === 'stone' && k === 2) b.data[i] = rampIdx('brick', rampStepOf(v));
      else if (ramp === 'stone' && k === 5) b.data[i] = rampIdx('violet', rampStepOf(v) - 1);
    }
  }
  return biome;
}

// ───────────────────────────── Landmarks ─────────────────────────────

function neuralTree(): PixelBuffer {
  const b = new PixelBuffer(56, 64);
  cylinder(b, 24, 34, 9, 28, 'violet', 2);
  for (const [x0, x1] of [[26, 12], [30, 44]] as const) line(b, x0, 60, x1, 63, R('violet', 2));
  b.ellipse(4, 4, 48, 38, R('pine', 1));
  const cl: [number, number, number][] = [[16, 14, 10], [38, 14, 10], [27, 8, 11], [12, 26, 9], [42, 26, 9], [27, 24, 12]];
  cl.forEach(([x, y, r], i) => clump(b, x, y, r, 'pine', i < 3 ? 4 : 3, i + 90));
  for (let i = 0; i < 18; i++) {
    const x = 6 + Math.floor(hash2(i, 2, 4) * 44);
    const y = 4 + Math.floor(hash2(2, i, 4) * 32);
    if (b.isSolid(x, y)) b.set(x, y, R('neon', i % 3 ? 5 : 6));
  }
  return finish(b);
}

/** W3 landmark: a sandstone quarter with a turquoise dome and the Attention Spire. 64×70. */
function sandstoneCity(): PixelBuffer {
  const b = new PixelBuffer(64, 70);
  for (let y = 8; y < 62; y++) {
    const half = Math.round(3 + ((y - 8) / 54) * 4);
    for (let x = 48 - half; x < 48 + half; x++) b.set(x, y, R('sand', x < 48 - half + 2 ? 5 : x > 48 + half - 3 ? 2 : 3));
    if (y % 8 === 4) for (let x = 48 - half + 2; x < 48 + half - 2; x += 3) b.set(x, y, R('neon', 5));
  }
  b.ellipse(43, 1, 10, 8, R('lagoon', 4));
  b.set(48, 0, R('gold', 6));
  masonry(b, 4, 40, 40, 28, 'sand', 4, 3);
  for (let i = 0; i < 4; i++) {
    const x = 8 + i * 9;
    b.rect(x, 52, 5, 12, R('gold', 4));
    b.hline(x + 1, 51, 3, R('gold', 4));
  }
  b.rect(14, 32, 20, 9, R('sand', 3));
  blob(b, 10, 14, 28, 22, 'lagoon', 4);
  b.vline(24, 9, 5, R('gold', 4));
  b.set(24, 8, R('gold', 6));
  panel(b, 40, 50, 22, 18, 'sand', 3);
  b.rect(46, 58, 4, 10, R('wood', 2));
  b.rect(54, 54, 3, 3, R('gold', 5));
  return finish(b);
}

/** W4 landmark: the Planner's Lighthouse on its rock. 34×64. */
function smallLighthouse(): PixelBuffer {
  const b = new PixelBuffer(34, 64);
  blob(b, 2, 52, 30, 12, 'smoke', 3);
  for (let y = 18; y < 56; y++) {
    const half = Math.round(5 + ((y - 18) / 38) * 4);
    const band = Math.floor((y - 18) / 8) % 2 === 1;
    for (let x = 17 - half; x < 17 + half; x++) {
      const u = (x - (17 - half)) / (half * 2);
      b.set(x, y, R(band ? 'crimson' : 'plaster', (band ? 3 : 4) + (u < 0.3 ? 1 : u > 0.75 ? -1 : 0)));
    }
  }
  b.rect(14, 48, 6, 8, R('wood', 2));
  b.rect(9, 16, 16, 3, R('metal', 4));
  b.rect(12, 7, 10, 9, R('metal', 2));
  b.rect(13, 8, 8, 7, R('gold', 5));
  b.set(16, 10, R('gold', 6)).set(17, 10, R('gold', 6));
  hipRoof(b, 10, 1, 14, 7, 'crimson', 3, 6);
  for (let k = 0; k < 9; k++) b.set(23 + k, 11 + (k % 2), R('gold', 6)); // a short beam
  return finish(b);
}

function floatingIsle(): PixelBuffer {
  const b = new PixelBuffer(52, 60);
  // Rock underside tapering to a point, roots dangling.
  for (let y = 26; y < 56; y++) {
    const half = 22 * (1 - (y - 26) / 30) ** 0.8;
    for (let x = Math.round(26 - half); x < Math.round(26 + half); x++) b.set(x, y, R('violet', x < 26 ? 3 : 2));
  }
  for (const x of [14, 22, 33]) line(b, x, 34, x + 2, 52, R('pine', 2));
  b.ellipse(2, 18, 48, 14, R('grass', 4));
  b.ellipse(6, 18, 30, 8, R('grass', 5));
  const shard = (x: number, h: number, ramp: string) => {
    for (let i = 0; i < h; i++) {
      const w = Math.max(1, Math.round((i / h) * 4));
      for (let k = 0; k < w; k++) b.set(x - Math.floor(w / 2) + k, 22 - h + i, R(ramp, k === 0 ? 7 : 5));
    }
  };
  shard(26, 22, 'violet');
  shard(18, 13, 'rose');
  shard(34, 15, 'violet');
  return finish(b);
}

function plaque(n: number, unlocked: boolean): PixelBuffer {
  const DIG: Record<string, string[]> = {
    '0': ['###', '#.#', '#.#', '#.#', '###'],
    '1': ['.#.', '##.', '.#.', '.#.', '###'],
    '2': ['###', '..#', '###', '#..', '###'],
    '3': ['###', '..#', '.##', '..#', '###'],
    '4': ['#.#', '#.#', '###', '..#', '..#'],
    '5': ['###', '#..', '###', '..#', '###'],
    '6': ['###', '#..', '###', '#.#', '###'],
  };
  const b = new PixelBuffer(17, 11);
  panel(b, 0, 0, 17, 9, unlocked ? 'crimson' : 'stone', 3);
  b.hline(1, 9, 15, R('ink', 1));
  const ink = R(unlocked ? 'gold' : 'stone', unlocked ? 5 : 6);
  [...`0${n}`].forEach((d, i) => DIG[d]!.forEach((row, y) => [...row].forEach((c, x) => c === '#' && b.set(4 + i * 5 + x, 2 + y, ink))));
  return b.selout();
}

/** Dotted road between worlds, Super-Mario-World style but in our palette. */
function dots(buf: PixelBuffer, g: GroundRaster, pts: readonly PathPoint[], open = true): void {
  let carry = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    for (let t = carry; t < len; t += 7) {
      const x = Math.round(a.x + ((b.x - a.x) * t) / len);
      const y = Math.round(a.y + ((b.y - a.y) * t) / len);
      const wet = g.layers[y * g.width + x]! <= Layer.Water;
      const c = !open ? (wet ? R('water', 4) : R('dirt', 3)) : wet ? R('water', 8) : R('sand', 5);
      if (open) buf.rect(x - 2, y - 1, 4, 3, wet ? R('water', 1) : R('dirt', 1));
      buf.rect(x - 1, y - 1, 2, 2, c);
      carry = t + 7 - len;
    }
  }
}

/** Index in the overworld route where each world's marker sits (same order as WORLDS). */
export const WORLD_STOPS: readonly number[] = [0, 3, 5, 8, 10, 12];

/** Worlds open in the art preview when no progress is given. */
const DEMO_UNLOCKED: ReadonlySet<string> = new Set(WORLDS.filter((w) => w.unlocked).map((w) => w.id));

export interface OverworldScene extends RegionScene {
  readonly worlds: readonly WorldMarker[];
  /** Route index of each world's marker, in WORLDS order. */
  readonly stops: readonly number[];
  readonly clouds: { sprite: PixelBuffer; x: number; y: number; speed: number }[];
}

/**
 * Build the overworld for a set of unlocked worlds. Locked worlds keep their
 * landmark but dormant; the road beyond the furthest open world is faint.
 */
export function buildOverworld(unlocked: ReadonlySet<string> = DEMO_UNLOCKED): OverworldScene {
  const worlds = WORLDS.map((w) => ({ ...w, unlocked: unlocked.has(w.id) }));
  const grid = new CornerGrid(COLS, ROWS, Layer.Deep, SEED);
  const notHigh = (c: number) => c !== Layer.High;
  grid.ellipse(17, 13, 16, 10.5, Layer.Sand).ellipse(17, 13, 15, 9.6, Layer.Ground);
  grid.ellipse(29, 9, 8.5, 6.5, Layer.Sand).ellipse(29, 9, 7.6, 5.8, Layer.Ground);
  grid.ellipse(6, 17, 6, 6, Layer.Ground);
  for (const [x, y, rx, ry] of [[33.5, 20, 2.8, 2], [37.5, 18, 2.2, 1.6], [36.5, 22.5, 2.3, 1.6], [30.5, 22.5, 1.9, 1.4]] as const) {
    grid.ellipse(x, y, rx + 0.8, ry + 0.7, Layer.Sand).ellipse(x, y, rx, ry, Layer.Ground);
  }
  // Sounds between the eastern islands make World 4 a true archipelago.
  grid.river([{ x: 26, y: 16.5 }, { x: 30, y: 18.2 }, { x: 34.5, y: 17.6 }, { x: 41, y: 16.5 }], 0.85, Layer.Water);
  grid.river([{ x: 32.5, y: 15 }, { x: 33, y: 19 }, { x: 34.5, y: 26 }], 0.8, Layer.Water);
  grid.river([{ x: 36, y: 19.5 }, { x: 41, y: 21 }], 0.7, Layer.Water);
  grid.ellipse(20, 6, 4, 2, Layer.High).ellipse(12, 9.5, 3, 1.6, Layer.High).ellipse(25, 15, 2.5, 1.5, Layer.High);
  grid.ellipse(10.5, 21, 2.6, 1.6, Layer.Water, notHigh);
  grid.river([{ x: 20, y: 8 }, { x: 18, y: 12 }, { x: 19, y: 17 }, { x: 17, y: 23.5 }], 0.9, Layer.Water, notHigh);
  // World 6: floating islands over the void (top-right).
  grid.rect(32, 0, 40, 6, Layer.Deep);
  grid.ellipse(35.5, 3.5, 2.6, 1.5, Layer.High).ellipse(31.5, 1.5, 1.4, 0.9, Layer.High).ellipse(38.5, 1.8, 1.2, 0.8, Layer.High);

  const ground = paintGround({
    cols: COLS,
    rows: ROWS,
    corners: grid.data,
    seed: SEED,
    style: { kind: 'meadow', ground: 'grass', groundBase: 4, cliff: 'stone', shore: 'sand', liquid: 'water', path: 'dirt', flowers: ['rose', 'plaster'] },
  });
  tintBiomes(ground);

  const route: PathPoint[] = [
    { x: 118, y: 300 }, { x: 96, y: 240 }, { x: 128, y: 196 }, { x: 140, y: 160 }, { x: 214, y: 176 },
    { x: 300, y: 210 }, { x: 386, y: 250 }, { x: 470, y: 300 }, { x: 540, y: 340 }, { x: 520, y: 250 },
    { x: 456, y: 178 }, { x: 520, y: 110 }, { x: 572, y: 72 },
  ];
  const reach = worlds.reduce((r, w, i) => (w.unlocked ? WORLD_STOPS[i]! : r), 0);
  dots(ground.pixels, ground, route.slice(0, reach + 1));
  dots(ground.pixels, ground, route.slice(reach), false);

  const objects: SceneObject[] = [];
  const animated: AnimatedObject[] = [];
  const lights: Light[] = [];
  const emitters: Emitter[] = [];
  const landmark = (w: WorldMarker, sprite: PixelBuffer, dx = 0) => {
    const s = w.unlocked ? sprite : dormant(sprite);
    objects.push({ sprite: s, x: Math.round(w.x - s.width / 2 + dx), y: w.y - s.height, baseY: w.y });
  };
  const [w1, w2, w3, w4, w5, w6] = worlds as [WorldMarker, WorldMarker, WorldMarker, WorldMarker, WorldMarker, WorldMarker];
  landmark(w1, W1.observatory(true), -22);
  landmark(w1, W1.cottage(true), 26);
  if (w1.unlocked) lights.push({ x: w1.x, y: w1.y - 20, radius: 30, intensity: 0.3, color: WARM });
  landmark(w2, neuralTree());
  landmark(w3, sandstoneCity());
  landmark(w4, smallLighthouse());
  landmark(w5, W5.coolingTower(), 26);
  landmark(w5, W5.foundry(true), -26);
  if (w5.unlocked) emitters.push({ kind: 'steam', x: w5.x + 26, y: w5.y - 60 });
  landmark(w6, floatingIsle());

  // Forests and hills to fill the land between worlds.
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(hash2(i, 1, SEED) * ground.width);
    const y = Math.floor(hash2(1, i, SEED) * ground.height);
    const k = biomeAt(x, y);
    const L = ground.layers[y * ground.width + x]!;
    if (L !== Layer.Ground || ground.layers[Math.min(ground.height - 1, y + 10) * ground.width + x] !== Layer.Ground) continue;
    if (worlds.some((w) => Math.abs(x - w.x) < 50 && y > w.y - 90 && y < w.y + 12)) continue;
    if (route.some((p, j) => j < route.length - 1 && Math.hypot(p.x - x, p.y - y) < 16)) continue;
    const sprite = k === 1 ? F.pine(i) : k === 4 ? W5.pylon() : k === 5 ? F.rock(i, 'violet') : k === 2 || k === 3 ? W3.palm(i) : F.oak(i);
    if (k === 4 && i % 3) continue;
    if (k === 2 && i % 2) continue; // the desert is sparse
    objects.push({ sprite: worlds[k]!.unlocked ? sprite : dormant(sprite), x: x - Math.floor(sprite.width / 2), y: y - sprite.height, baseY: y });
  }

  for (const w of worlds) objects.push({ sprite: plaque(w.n, w.unlocked), x: w.x - 8, y: w.y + 4, baseY: w.y + 16, shadow: false });

  const clouds = [
    { x: 250, y: 150, v: 0 }, { x: 330, y: 220, v: 1 }, { x: 420, y: 120, v: 2 }, { x: 500, y: 190, v: 0 },
    { x: 520, y: 300, v: 1 }, { x: 590, y: 360, v: 2 }, { x: 540, y: 30, v: 0 }, { x: 600, y: 90, v: 1 },
  ].map((c, i) => ({ sprite: paintCloud(c.v).recolor({ l: 'plaster4', w: 'plaster5', g: 'plaster3' }), x: c.x, y: c.y, speed: 0.004 + (i % 3) * 0.002 }));

  return {
    id: 'overworld',
    title: 'The Knowledge Odyssey — Overworld',
    ground,
    objects,
    animated,
    lights,
    emitters,
    nodes: [],
    route,
    grade: { ambient: 0, tint: [1.02, 1.0, 0.97], lightSteps: 2, glow: 0.2 },
    hero: heroV2(),
    worlds,
    stops: WORLD_STOPS,
    clouds,
  };
}
