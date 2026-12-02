import type { PixelBuffer } from '../../pixel';
import { Layer, type PathPoint } from '../../terrain';
import type { Light, SceneObject } from '../compose';
import { paintGround, paintPath, type GroundRaster, type GroundStyle } from '../ground';
import {
  ARCANE,
  CornerGrid,
  crossing,
  dormant,
  heroV2,
  plateauEdge,
  scatter,
  TEAL,
  type AnimatedObject,
  type Emitter,
  type Rect,
  type RegionNode,
  type NodeStates,
  type RegionScene,
} from '../region';
import * as W1 from '../w1';
import * as W from '../w6';

/**
 * World 06 — Beyond Intelligence, region map. 48×30 tiles (768×480 px).
 *
 * Islands adrift in open space. Bridges of hardened light and floating steps
 * join them: the Interpretability Lens on the western isle, the Alignment
 * Compass at the centre, the Paradox Stairs to the south-east, the Silent
 * Monolith on a lone rock, and the Singularity at the far edge.
 */
const STYLE: GroundStyle = {
  kind: 'meadow',
  ground: 'violet',
  groundBase: 3,
  cliff: 'stone',
  shore: 'sand',
  liquid: 'void',
  path: 'plaster',
  flowers: ['neon', 'rose', 'plaster'],
};

const COLS = 48;
const ROWS = 30;
const SEED = 6606;

export function buildW6Region(states: NodeStates = {}): RegionScene {
  const grid = new CornerGrid(COLS, ROWS, Layer.Deep, SEED);
  const isles: [number, number, number, number][] = [
    [9, 21, 7, 4.5], [12, 8, 6, 4], [25, 16, 6.5, 4.2], [38, 23, 6, 3.5], [39, 8, 8, 4.8], [26, 4, 3, 2],
    [19, 27, 1.6, 1], [47, 16, 1.5, 1], [31, 10.5, 1.2, 0.8], [3, 12, 1.4, 1], [17, 14.5, 1.1, 0.7],
  ];
  for (const [x, y, rx, ry] of isles) grid.ellipse(x, y, rx, ry, Layer.Ground);
  grid.ellipse(41.5, 6.5, 5.5, 2.8, Layer.High);

  const ground = paintGround({ cols: COLS, rows: ROWS, corners: grid.data, seed: SEED, style: STYLE });

  // ── Crossings ──
  const [b1a, b1b] = crossing(ground, 306, 200, 360);
  const [b2a, b2b] = crossing(ground, 74, 430, 560);
  const stairX = 578;
  const stairEdge = plateauEdge(ground, stairX + 8);
  const stepsAB: PathPoint[] = [{ x: 150, y: 262 }, { x: 186, y: 192 }];
  const stepsCD: PathPoint[] = [{ x: 486, y: 290 }, { x: 548, y: 334 }];
  const stepsDE: PathPoint[] = [{ x: 610, y: 314 }, { x: 622, y: 204 }];
  const main: PathPoint[] = [
    { x: 72, y: 366 }, { x: 150, y: 326 }, { x: b1a - 4, y: 308 }, { x: b1b + 4, y: 308 }, { x: 400, y: 300 }, { x: 480, y: 292 },
    ...stepsCD, { x: 600, y: 326 }, ...stepsDE, { x: 600, y: 180 },
    { x: stairX + 8, y: stairEdge + 18 }, { x: stairX + 8, y: stairEdge - 6 }, { x: 640, y: 126 }, { x: 660, y: 134 },
  ];
  const toLens = [{ x: 150, y: 326 }, ...stepsAB, { x: 187, y: 176 }];
  const toTree = [{ x: 150, y: 326 }, { x: 167, y: 390 }];
  const toStairs = [{ x: 600, y: 326 }, { x: 610, y: 404 }];
  const toMonolith = [{ x: 600, y: 180 }, { x: 552, y: 140 }, { x: b2b + 4, y: 76 }, { x: b2a - 4, y: 76 }, { x: 417, y: 84 }];
  const paths = [main, toLens, toTree, toStairs, toMonolith];
  for (const p of paths) paintPath(ground, p, 2.6);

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

  const campX = 40;
  const campBase = 362;
  const campOn = open({ id: 'w6-camp', kind: 'checkpoint', state: 'completed', label: 'Starfall Camp', x: campX + 18, y: campBase - 48, foot: { x: campX + 18, y: campBase } });
  if (campOn) animated.push({ frames: [0, 1, 2].map((f) => W.starfallCamp(f)), x: campX, y: campBase - 48, baseY: campBase, frameMs: 150 });
  objects.push({ sprite: campOn ? W.starfallCamp(0) : dormant(W.starfallCamp(0)), x: campX, y: campBase - 48, baseY: campBase, shadow: true });
  blocked.push({ x: campX - 4, y: campBase - 36, w: 70, h: 42 });
  if (campOn) lights.push({ x: campX + 33, y: campBase - 6, radius: 36, intensity: 0.7, color: TEAL });

  if (node({ id: 'w6-lens', kind: 'main', state: 'inProgress', label: 'The Interpretability Lens' }, (lit) => W.interpretabilityLens(lit), 150, 172)) {
    lights.push({ x: 187, y: 126, radius: 46, intensity: 0.6, color: TEAL });
  }
  const cX = 362;
  const cBase = 292;
  const cOn = open({ id: 'w6-compass', kind: 'main', state: 'available', label: 'The Alignment Compass', x: cX + 38, y: cBase - 84, foot: { x: cX + 38, y: cBase } });
  objects.push({ sprite: cOn ? W.alignmentCompass(true, 0) : dormant(W.alignmentCompass(false, 0)), x: cX, y: cBase - 84, baseY: cBase, shadow: true });
  if (cOn) animated.push({ frames: [0, 1, 2, 3].map((f) => W.alignmentCompass(true, f)), x: cX, y: cBase - 84, baseY: cBase, frameMs: 260 });
  blocked.push({ x: cX, y: cBase - 40, w: 76, h: 46 });
  if (cOn) lights.push({ x: cX + 38, y: cBase - 52, radius: 44, intensity: 0.6, color: ARCANE });
  if (node({ id: 'w6-tree', kind: 'side', state: 'available', label: 'The Paper Tree' }, (lit) => W.paperTree(lit), 140, 388)) {
    lights.push({ x: 167, y: 360, radius: 30, intensity: 0.4, color: [255, 230, 170] });
  }
  node({ id: 'w6-stairs', kind: 'challenge', state: 'locked', label: 'The Paradox Stairs' }, (lit) => W.paradoxStairs(lit), 570, 404);
  node({ id: 'w6-monolith', kind: 'discovery', state: 'locked', label: 'The Silent Monolith' }, (lit) => W.monolith(lit), 404, 84);
  if (node({ id: 'w6-singularity', kind: 'boss', state: 'locked', label: 'The Singularity' }, (lit) => W.singularity(lit), 600, 134)) {
    lights.push({ x: 660, y: 80, radius: 60, intensity: 0.35, color: ARCANE });
  }

  // Crossings: light bridges and floating steps.
  objects.push({ sprite: W.lightBridge(b1b - b1a + 9), x: b1a - 4, y: 300, baseY: 301, shadow: false });
  objects.push({ sprite: W.lightBridge(b2b - b2a + 9), x: b2a - 4, y: 68, baseY: 69, shadow: false });
  lights.push({ x: (b1a + b1b) / 2, y: 306, radius: 40, intensity: 0.35, color: TEAL });
  const steps = (g: GroundRaster, a: PathPoint, b: PathPoint) => {
    const n = Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 14);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(a.x + ((b.x - a.x) * i) / n);
      const y = Math.round(a.y + ((b.y - a.y) * i) / n);
      if (g.layers[y * g.width + x]! > Layer.Water) continue;
      objects.push({ sprite: W.floatStep(i), x: x - 8, y: y - 6, baseY: y - 2, shadow: false });
    }
  };
  steps(ground, stepsAB[0]!, stepsAB[1]!);
  steps(ground, stepsCD[0]!, stepsCD[1]!);
  steps(ground, stepsDE[0]!, stepsDE[1]!);
  objects.push({ sprite: W1.cliffStairs(17, 'stone'), x: stairX, y: stairEdge - 2, baseY: stairEdge - 3, shadow: false });

  for (const [x, y] of [[120, 330], [214, 302], [330, 296], [470, 280], [590, 316], [560, 150]] as const) {
    place(W.starLamp(true), x, y);
    lights.push({ x: x + 5, y: y - 22, radius: 22, intensity: 0.45, color: TEAL });
  }
  // Rocks adrift in the void.
  for (const [x, y, v] of [[260, 120, 0], [520, 200, 1], [300, 420, 1], [700, 280, 0], [60, 60, 1], [470, 410, 0], [740, 420, 1]] as const) {
    objects.push({ sprite: W.floatingRock(v), x, y, baseY: y + 24, shadow: false });
  }

  // ── Flora ──
  const veg = scatter(
    ground,
    [
      { area: { x: 0, y: 0, w: 768, h: 480 }, step: 26, chance: 0.4, make: (v) => W.crystalTree(v), on: [Layer.Ground, Layer.High] },
      { area: { x: 0, y: 0, w: 768, h: 480 }, step: 24, chance: 0.3, make: (v) => W.crystalCluster(v), on: [Layer.Ground, Layer.High] },
      { area: { x: 0, y: 0, w: 768, h: 480 }, step: 40, chance: 0.2, make: (v) => W.runeStone(v, true), on: [Layer.Ground, Layer.High] },
    ],
    blocked,
    SEED,
  );
  objects.push(...veg);
  for (const o of veg) if (o.sprite.width === 18) lights.push({ x: o.x + 9, y: o.baseY - 8, radius: 14, intensity: 0.3, color: ARCANE });

  emitters.push({ kind: 'mote', x: 40, y: 300, w: 200, h: 80, count: 6 });
  emitters.push({ kind: 'mote', x: 320, y: 220, w: 200, h: 80, count: 6 });
  emitters.push({ kind: 'mote', x: 520, y: 80, w: 220, h: 80, count: 6 });
  emitters.push({ kind: 'mote', x: 520, y: 340, w: 180, h: 60, count: 5 });

  return {
    id: 'w6',
    title: 'World 06 — Beyond Intelligence',
    ground,
    objects,
    animated,
    lights,
    emitters,
    nodes,
    route: main,
    paths,
    grade: { ambient: -1, tint: [0.96, 0.9, 1.12], lightSteps: 3, glow: 0.34 },
    hero: heroV2(),
  };
}
