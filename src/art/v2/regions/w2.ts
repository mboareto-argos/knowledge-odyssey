import { fbm, hash2 } from '../../noise';
import type { PixelBuffer } from '../../pixel';
import { Layer, type PathPoint } from '../../terrain';
import type { Light, SceneObject } from '../compose';
import * as F from '../flora';
import { paintGround, paintPath, type GroundRaster, type GroundStyle } from '../ground';
import { R } from '../kit';
import {
  CornerGrid,
  dormant,
  heroV2,
  plateauEdge,
  scatter,
  TEAL,
  WARM,
  type AnimatedObject,
  type Emitter,
  type Rect,
  type RegionNode,
  type NodeStates,
  type RegionScene,
} from '../region';
import * as W1 from '../w1';
import * as W from '../w2';

/**
 * World 02 — The Neural Universe, region map. 48×30 tiles (768×480 px).
 *
 * Dusk in an old forest. The Great Neuron Tree stands on the western ridge;
 * a waterfall drops from it into a stream that feeds a dark swamp. The forest
 * folk keep their shrine and trial circle in the clearings, and the Hydra of
 * Many Layers sleeps in its root mound on the eastern ridge. Glowing roots run
 * between the great places like axons between neurons.
 */
const STYLE: GroundStyle = {
  kind: 'meadow',
  ground: 'pine',
  groundBase: 3,
  cliff: 'stone',
  shore: 'sand',
  liquid: 'swamp',
  path: 'dirt',
  flowers: ['violet', 'neon'],
};

const COLS = 48;
const ROWS = 30;
const SEED = 2027;

/** A glowing root between two places: dark bark with a pulse of light inside. */
function paintAxon(g: GroundRaster, a: PathPoint, b: PathPoint, seed: number): void {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const nx = -(b.y - a.y) / len;
  const ny = (b.x - a.x) / len;
  for (let s = 0; s <= len; s += 0.5) {
    const t = s / len;
    const bend = Math.sin(t * Math.PI) * (fbm(seed, 0, 1, seed) - 0.5) * 60 + (fbm(s, seed, 22, seed + 1) - 0.5) * 14;
    const x = Math.round(a.x + (b.x - a.x) * t + nx * bend);
    const y = Math.round(a.y + (b.y - a.y) * t + ny * bend);
    if (x < 1 || y < 1 || x >= g.width - 1 || y >= g.height - 1) continue;
    const i = y * g.width + x;
    if (g.layers[i]! <= Layer.Water || g.paved[i]) continue;
    g.pixels.set(x - 1, y, R('pine', 0)).set(x + 1, y, R('pine', 0)).set(x, y + 1, R('pine', 0));
    g.pixels.set(x, y, Math.floor(s) % 9 < 2 ? R('neon', 4) : R('cloth', 2));
    // Small rootlets.
    if (hash2(Math.floor(s), seed, 3) < 0.015) {
      const dir = hash2(seed, Math.floor(s), 4) < 0.5 ? -1 : 1;
      for (let k = 1; k < 6; k++) g.pixels.set(x + Math.round(nx * k * dir), y + Math.round(ny * k * dir) + (k >> 1), R('pine', k < 4 ? 0 : 1));
    }
  }
}

export function buildW2Region(states: NodeStates = {}): RegionScene {
  const grid = new CornerGrid(COLS, ROWS, Layer.Ground, SEED);
  grid.ellipse(18, 2, 13, 6.5, Layer.High).ellipse(8, 1, 5, 4, Layer.High);
  grid.ellipse(43, 3, 7.5, 6, Layer.High).ellipse(47, 1, 3, 3, Layer.High);
  const notHigh = (c: number) => c !== Layer.High;
  grid.river([{ x: 27.2, y: 7.6 }, { x: 28, y: 12 }, { x: 27, y: 16.5 }, { x: 25.5, y: 20 }], 1.1, Layer.Water, notHigh);
  grid.ellipse(25, 22.5, 10, 5.5, Layer.Water).ellipse(25.5, 23, 5, 2.6, Layer.Deep);
  grid.ellipse(14, 25.5, 3.5, 2, Layer.Water);

  const ground = paintGround({ cols: COLS, rows: ROWS, corners: grid.data, seed: SEED, style: STYLE });

  // ── Paths ──
  const nwStairX = 330;
  const neStairX = 600;
  const nwEdge = plateauEdge(ground, nwStairX + 8);
  const neEdge = plateauEdge(ground, neStairX + 8);
  const main: PathPoint[] = [
    { x: 50, y: 398 }, { x: 110, y: 372 }, { x: 158, y: 322 }, { x: 230, y: 300 }, { x: 300, y: 266 },
    { x: 400, y: 262 }, { x: 470, y: 262 }, { x: 540, y: 270 }, { x: 590, y: 236 },
    { x: neStairX + 8, y: neEdge + 18 }, { x: neStairX + 8, y: neEdge - 6 }, { x: 640, y: 110 }, { x: 690, y: 128 },
  ];
  const toTree = [{ x: 300, y: 266 }, { x: nwStairX + 8, y: 210 }, { x: nwStairX + 8, y: nwEdge + 18 }, { x: nwStairX + 8, y: nwEdge - 6 }, { x: 300, y: 112 }, { x: 288, y: 120 }];
  const toHut = [{ x: 110, y: 372 }, { x: 80, y: 300 }, { x: 66, y: 242 }];
  const toTrial = [{ x: 540, y: 270 }, { x: 568, y: 330 }, { x: 618, y: 400 }, { x: 664, y: 444 }];
  const anchors: PathPoint[] = [
    { x: 288, y: 116 }, { x: 158, y: 296 }, { x: 46, y: 388 }, { x: 576, y: 326 }, { x: 664, y: 436 }, { x: 690, y: 124 },
    { x: 70, y: 150 }, { x: 740, y: 260 }, { x: 420, y: 430 }, { x: 240, y: 430 }, { x: 480, y: 180 },
  ];
  const links: [number, number][] = [[0, 1], [1, 2], [1, 6], [0, 10], [10, 5], [10, 3], [3, 4], [3, 7], [1, 9], [9, 8], [8, 4], [5, 7], [2, 9]];
  links.forEach(([a, b], i) => paintAxon(ground, anchors[a]!, anchors[b]!, 100 + i));
  const paths = [main, toTree, toHut, toTrial];
  for (const p of paths) paintPath(ground, p, 3);

  // ── Structures ──
  const objects: SceneObject[] = [];
  const animated: AnimatedObject[] = [];
  const lights: Light[] = [];
  const emitters: Emitter[] = [];
  const nodes: RegionNode[] = [];
  const blocked: Rect[] = [];
  const place = (sprite: PixelBuffer, x: number, baseY: number, shadow = true) => {
    objects.push({ sprite, x, y: baseY - sprite.height, baseY, shadow });
    blocked.push({ x: x - 4, y: baseY - Math.min(sprite.height, 40), w: sprite.width + 8, h: Math.min(sprite.height, 40) + 10 });
  };
  /** Place a quest structure; lit when open, dormant when locked. Returns whether it is open. */
  const node = (n: Omit<RegionNode, 'x' | 'y'>, make: (lit: boolean) => PixelBuffer, x: number, baseY: number): boolean => {
    const state = states[n.id] ?? n.state;
    const on = state !== 'locked';
    const sprite = make(on);
    place(on ? sprite : dormant(sprite), x, baseY);
    nodes.push({ ...n, state, x: x + Math.floor(sprite.width / 2), y: baseY - sprite.height, foot: { x: x + Math.floor(sprite.width / 2), y: baseY } });
    return on;
  };
  /** Register a hand-placed node (camps, animated structures); returns whether it is open. */
  const open = (n: RegionNode): boolean => {
    const state = states[n.id] ?? n.state;
    nodes.push({ ...n, state });
    return state !== 'locked';
  };

  // Checkpoint: the lantern grove.
  const campX = 16;
  const campBase = 394;
  const campOn = open({ id: 'w2-camp', kind: 'checkpoint', state: 'completed', label: 'Lantern Grove', x: campX + 30, y: campBase - 46, foot: { x: campX + 30, y: campBase } });
  if (campOn) animated.push({ frames: [0, 1, 2].map((f) => W.lanternCamp(f)), x: campX, y: campBase - 46, baseY: campBase, frameMs: 160 });
  objects.push({ sprite: campOn ? W.lanternCamp(0) : dormant(W.lanternCamp(0)), x: campX, y: campBase - 46, baseY: campBase, shadow: true });
  blocked.push({ x: campX - 4, y: campBase - 36, w: 68, h: 42 });
  if (campOn) lights.push({ x: campX + 42, y: campBase - 6, radius: 44, intensity: 0.85, color: WARM });
  if (campOn) lights.push({ x: campX + 28, y: campBase - 36, radius: 30, intensity: 0.35, color: WARM });
  if (campOn) emitters.push({ kind: 'smoke', x: campX + 42, y: campBase - 12 });

  if (node({ id: 'w2-shrine', kind: 'main', state: 'inProgress', label: 'The Perceptron Shrine' }, (lit) => W.perceptronShrine(lit), 120, 300)) {
    lights.push({ x: 158, y: 268, radius: 46, intensity: 0.7, color: TEAL });
  }
  if (node({ id: 'w2-tree', kind: 'main', state: 'available', label: 'The Great Neuron Tree' }, (lit) => W.neuronTree(lit), 240, 118)) {
    lights.push({ x: 288, y: 90, radius: 40, intensity: 0.6, color: TEAL });
    lights.push({ x: 300, y: 62, radius: 26, intensity: 0.4, color: WARM });
  }
  if (node({ id: 'w2-hut', kind: 'side', state: 'available', label: "The Hermit's Toadstool" }, (lit) => W.mushroomHut(lit), 40, 238)) {
    lights.push({ x: 66, y: 216, radius: 24, intensity: 0.45, color: WARM });
  }
  node({ id: 'w2-trial', kind: 'challenge', state: 'locked', label: 'The Trial of Gradients' }, (lit) => W.trialDais(lit), 540, 330);
  node({ id: 'w2-well', kind: 'discovery', state: 'locked', label: 'The Moonwell' }, (lit) => W.moonwell(lit), 640, 444);
  node({ id: 'w2-hydra', kind: 'boss', state: 'locked', label: 'Lair of the Many-Layered Hydra' }, (lit) => W.hydraLair(lit), 632, 126);

  // Waterfall off the western ridge.
  const fallX = 27 * 16 - 10;
  const fallTop = plateauEdge(ground, fallX + 12) - 2;
  animated.push({ frames: [0, 1, 2].map((f) => W.waterfall(f)), x: fallX, y: fallTop, baseY: fallTop + 1, frameMs: 110 });
  objects.push({ sprite: W.waterfall(0), x: fallX, y: fallTop, baseY: fallTop + 1, shadow: false });
  emitters.push({ kind: 'steam', x: fallX + 12, y: fallTop + 24 });

  // Stairs and crossings.
  objects.push({ sprite: W1.cliffStairs(17), x: nwStairX, y: nwEdge - 2, baseY: nwEdge - 3, shadow: false });
  objects.push({ sprite: W1.cliffStairs(17), x: neStairX, y: neEdge - 2, baseY: neEdge - 3, shadow: false });
  objects.push({ sprite: W.rootBridge(64), x: 404, y: 250, baseY: 251, shadow: false });

  // Lanterns along the main way.
  for (const [x, y] of [[96, 360], [214, 292], [372, 254], [520, 258], [588, 222]] as const) {
    place(W.spiritLantern(true), x, y);
    lights.push({ x: x + 5, y: y - 14, radius: 22, intensity: 0.5, color: TEAL });
  }
  // Giant toadstools that light the clearings.
  for (const [x, y, v] of [[236, 214, 0], [500, 206, 1], [700, 330, 0], [120, 180, 1], [380, 170, 0]] as const) {
    place(W.giantShroom(v), x, y);
    lights.push({ x: x + 14, y: y - 28, radius: 26, intensity: 0.45, color: v ? [170, 120, 255] : TEAL });
  }
  for (const [x, y, v] of [[176, 330, 0], [66, 300, 1], [204, 236, 2], [722, 410, 1]] as const) place(W.ruinPillar(v), x, y);
  place(W.fallenLog(), 440, 214);
  place(W.fallenLog(), 120, 446);

  // Swamp.
  const lilies: [number, number][] = [[330, 352], [366, 368], [414, 392], [460, 356], [300, 378], [388, 334]];
  lilies.forEach(([x, y], i) => objects.push({ sprite: F.lilyPad(i), x, y, baseY: y - 20, shadow: false }));
  for (const [x, y, v] of [[440, 372, 0], [456, 380, 1], [472, 386, 2]] as const) objects.push({ sprite: W.steppingStone(v), x, y, baseY: y - 10, shadow: false });
  for (const [x, y] of [[250, 352], [520, 360], [280, 412], [500, 420], [212, 410]] as const) objects.push({ sprite: F.reeds(), x, y: y - 12, baseY: y, shadow: false });
  emitters.push({ kind: 'bubble', x: 400, y: 368, w: 120, h: 40, count: 6 });

  // ── Vegetation ──
  const elder = (v: number) => W.elderTree(v);
  const veg = scatter(
    ground,
    [
      { area: { x: 0, y: 0, w: 240, h: 140 }, step: 20, chance: 0.6, make: elder, on: [Layer.High, Layer.Ground] },
      { area: { x: 360, y: 0, w: 220, h: 130 }, step: 20, chance: 0.6, make: elder, on: [Layer.High, Layer.Ground] },
      { area: { x: 0, y: 140, w: 120, h: 220 }, step: 20, chance: 0.55, make: elder },
      { area: { x: 0, y: 410, w: 768, h: 80 }, step: 20, chance: 0.6, make: (v) => (v % 3 ? W.elderTree(v) : W.willow(v)) },
      { area: { x: 220, y: 300, w: 340, h: 120 }, step: 26, chance: 0.5, make: (v) => W.willow(v) },
      { area: { x: 660, y: 160, w: 110, h: 240 }, step: 20, chance: 0.6, make: elder },
      { area: { x: 360, y: 150, w: 200, h: 90 }, step: 24, chance: 0.45, make: elder },
      { area: { x: 0, y: 0, w: 768, h: 480 }, step: 22, chance: 0.2, make: (v) => W.fern(v), shadow: false, on: [Layer.Ground, Layer.High] },
      { area: { x: 0, y: 0, w: 768, h: 480 }, step: 30, chance: 0.14, make: (v) => W.glowShroom(v), shadow: false, on: [Layer.Ground, Layer.High] },
      { area: { x: 0, y: 0, w: 768, h: 480 }, step: 34, chance: 0.1, make: (v) => F.bush(v, 'pine'), on: [Layer.Ground, Layer.High] },
      { area: { x: 0, y: 0, w: 768, h: 480 }, step: 40, chance: 0.08, make: (v) => F.rock(v), on: [Layer.Ground, Layer.High] },
    ],
    blocked,
    SEED,
  );
  objects.push(...veg);

  emitters.push({ kind: 'firefly', x: 20, y: 140, w: 200, h: 200, count: 8 });
  emitters.push({ kind: 'firefly', x: 220, y: 300, w: 300, h: 140, count: 10 });
  emitters.push({ kind: 'firefly', x: 540, y: 180, w: 220, h: 260, count: 8 });
  emitters.push({ kind: 'mote', x: 130, y: 300, w: 56, h: 10, count: 5 });
  emitters.push({ kind: 'mote', x: 646, y: 430, w: 34, h: 6, count: 4 });

  return {
    id: 'w2',
    title: 'World 02 — The Neural Universe',
    ground,
    objects,
    animated,
    lights,
    emitters,
    nodes,
    route: main,
    paths,
    grade: { ambient: -1, tint: [0.9, 0.98, 1.1], lightSteps: 3, glow: 0.3 },
    hero: heroV2(),
  };
}
