import type { PixelBuffer } from '../../pixel';
import { Layer } from '../../terrain';
import type { Light, SceneObject } from '../compose';
import * as F from '../flora';
import { paintField, paintGround, paintPath, type GroundStyle } from '../ground';
import {
  BADGES,
  CornerGrid,
  dormant,
  heroV2,
  plateauEdge,
  scatter,
  WARM,
  type AnimatedObject,
  type Emitter,
  type Rect,
  type RegionNode,
  type NodeStates,
  type RegionScene,
} from '../region';
import * as W from '../w1';

/**
 * World 01 — The Foundations, region map. 48×30 tiles (768×480 px).
 *
 * Morning light. A river comes down from the north between two hills: the
 * observatory hill (west) and the Guardian's plateau (east). The village sits
 * on the west bank around the Great Library; fields and the windmill on the
 * east bank; the old standing stones in the south-east meadow.
 */
const STYLE: GroundStyle = {
  kind: 'meadow',
  ground: 'grass',
  groundBase: 4,
  cliff: 'stone',
  shore: 'sand',
  liquid: 'water',
  path: 'dirt',
  flowers: ['rose', 'plaster', 'gold', 'roofB'],
};

const COLS = 48;
const ROWS = 30;
const SEED = 4242;

export function buildW1Region(states: NodeStates = {}): RegionScene {
  const grid = new CornerGrid(COLS, ROWS, Layer.Ground, SEED);
  const notHigh = (c: number) => c !== Layer.High;
  grid.ellipse(4, 2, 9.5, 7.2, Layer.High).ellipse(11, 1, 5, 4, Layer.High);
  grid.ellipse(44, 3, 9, 6.2, Layer.High).ellipse(38, 1, 4, 3, Layer.High);
  grid.ellipse(20, 23.5, 7.8, 5.4, Layer.Sand);
  grid.river([{ x: 29, y: -1 }, { x: 28, y: 4 }, { x: 26, y: 9 }, { x: 25, y: 13 }, { x: 23, y: 17 }, { x: 21, y: 21 }], 1.25, Layer.Water, notHigh);
  grid.ellipse(20, 23.5, 6.4, 4.4, Layer.Water).ellipse(20.5, 23.8, 3.2, 2.1, Layer.Deep);

  const ground = paintGround({ cols: COLS, rows: ROWS, corners: grid.data, seed: SEED, style: STYLE });

  // ── Paths ──
  const nwStairX = 146;
  const neStairX = 648;
  const nwEdge = plateauEdge(ground, nwStairX + 8);
  const neEdge = plateauEdge(ground, neStairX + 8);
  const main = [
    { x: 40, y: 352 }, { x: 96, y: 334 }, { x: 150, y: 296 }, { x: 206, y: 268 }, { x: 238, y: 222 },
    { x: 300, y: 226 }, { x: 362, y: 216 }, { x: 434, y: 216 }, { x: 476, y: 228 }, { x: 560, y: 232 },
    { x: 628, y: 222 }, { x: neStairX + 8, y: neEdge + 18 }, { x: neStairX + 8, y: neEdge - 6 }, { x: 662, y: 126 },
  ];
  const toObservatory = [{ x: 238, y: 222 }, { x: 200, y: 200 }, { x: nwStairX + 8, y: nwEdge + 18 }, { x: nwStairX + 8, y: nwEdge - 6 }, { x: 110, y: 112 }, { x: 88, y: 120 }];
  const toYard = [{ x: 476, y: 228 }, { x: 470, y: 290 }, { x: 460, y: 346 }];
  const toStones = [{ x: 560, y: 232 }, { x: 610, y: 290 }, { x: 664, y: 336 }];
  const toCottage = [{ x: 206, y: 268 }, { x: 172, y: 252 }];
  const paths = [main, toObservatory, toYard, toStones, toCottage];
  for (const p of paths) paintPath(ground, p);
  paintField(ground, 530, 168, 84, 36);
  paintField(ground, 530, 246, 72, 30);

  // ── Structures (nodes) ──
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

  // Camp — start of the journey.
  const campX = 18;
  const campBase = 348;
  const campOn = open({ id: 'w1-camp', kind: 'checkpoint', state: 'completed', label: 'Trailhead Camp', x: campX + 26, y: campBase - 42, foot: { x: campX + 26, y: campBase } });
  if (campOn) animated.push({ frames: [0, 1, 2].map((f) => W.camp(true, f)), x: campX, y: campBase - 42, baseY: campBase, frameMs: 140 });
  objects.push({ sprite: campOn ? W.camp(true, 0) : dormant(W.camp(false, 0)), x: campX, y: campBase - 42, baseY: campBase, shadow: true });
  blocked.push({ x: campX - 4, y: campBase - 30, w: 60, h: 36 });
  if (campOn) lights.push({ x: campX + 32, y: campBase - 8, radius: 40, intensity: 0.8, color: WARM });
  if (campOn) emitters.push({ kind: 'smoke', x: campX + 32, y: campBase - 16 });

  if (node({ id: 'w1-library', kind: 'main', state: 'inProgress', label: 'The Great Library' }, (lit) => W.library(lit), 200, 202)) {
    lights.push({ x: 238, y: 196, radius: 34, intensity: 0.5, color: WARM });
  }
  node({ id: 'w1-observatory', kind: 'main', state: 'available', label: 'The Observatory' }, (lit) => W.observatory(lit), 62, 120);
  node({ id: 'w1-cottage', kind: 'side', state: 'available', label: "The Cartographer's Cottage" }, (lit) => W.cottage(lit), 112, 248);
  place(W.noticeBoard(), 160, 254);
  emitters.push({ kind: 'smoke', x: 145, y: 202 });
  node({ id: 'w1-yard', kind: 'challenge', state: 'locked', label: 'Practice Pavilion' }, (lit) => W.practiceYard(lit), 432, 350);
  node({ id: 'w1-stones', kind: 'discovery', state: 'locked', label: 'The Standing Stones' }, (lit) => W.stoneCircle(lit), 640, 352);
  node({ id: 'w1-guardian', kind: 'boss', state: 'locked', label: 'Gate of the Mathematical Guardian' }, (lit) => W.guardianGate(lit), 610, 124);
  for (const bx of [596, 716]) {
    place(W.brazier(false), bx, 122);
  }

  // Village and farm dressing.
  place(W.cottage(true, 'roofB'), 300, 244);
  lights.push({ x: 322, y: 230, radius: 22, intensity: 0.35, color: WARM });
  emitters.push({ kind: 'smoke', x: 333, y: 198 });
  place(W.well(), 84, 290);
  place(W.windmill(true), 478, 222);
  animated.push({ frames: [0, 1, 2, 3, 4, 5].map((f) => W.windmillSails(f)), x: 478 + 22 - 30, y: 222 - 72 + 16 - 30, baseY: 224, frameMs: 170 });
  place(W.haystack(), 620, 214);
  place(W.haystack(), 612, 282);
  place(W.fence(84), 530, 166, false);
  place(W.fence(72), 530, 244, false);
  for (const [x, y] of [[270, 218], [352, 210], [440, 208]] as const) {
    place(W.lampPost(true), x, y);
    lights.push({ x: x + 9, y: y - 20, radius: 18, intensity: 0.35, color: WARM });
  }
  for (const [x, y] of [[262, 250], [276, 252], [204, 300]] as const) place(W.barrel(), x, y);

  // Stairs and the bridge.
  objects.push({ sprite: W.cliffStairs(17), x: nwStairX, y: nwEdge - 2, baseY: nwEdge - 3, shadow: false });
  objects.push({ sprite: W.cliffStairs(17), x: neStairX, y: neEdge - 2, baseY: neEdge - 3, shadow: false });
  objects.push({ sprite: W.bridge(76), x: 362, y: 206, baseY: 207, shadow: false });

  // Waterside.
  const lilies: [number, number][] = [[300, 372], [340, 392], [262, 356], [356, 352], [318, 402]];
  lilies.forEach(([x, y], i) => objects.push({ sprite: F.lilyPad(i), x, y, baseY: y - 20, shadow: false }));
  for (const [x, y] of [[214, 330], [412, 352], [376, 300], [232, 412]] as const) objects.push({ sprite: F.reeds(), x, y: y - 12, baseY: y, shadow: false });

  // ── Vegetation ──
  const oak = (v: number) => F.oak(v);
  const mixed = (v: number) => (v % 3 === 0 ? F.pine(v) : F.oak(v));
  const veg = scatter(
    ground,
    [
      { area: { x: 0, y: 380, w: 210, h: 110 }, step: 18, chance: 0.75, make: mixed },
      { area: { x: 0, y: 150, w: 60, h: 160 }, step: 20, chance: 0.6, make: mixed },
      { area: { x: 290, y: 20, w: 140, h: 150 }, step: 24, chance: 0.5, make: oak },
      { area: { x: 700, y: 170, w: 80, h: 320 }, step: 20, chance: 0.65, make: mixed },
      { area: { x: 460, y: 380, w: 180, h: 110 }, step: 26, chance: 0.45, make: oak },
      { area: { x: 0, y: 0, w: 768, h: 480 }, step: 30, chance: 0.12, make: (v) => F.bush(v, 'leaf', v % 2 ? 'crimson4' : undefined) },
      { area: { x: 0, y: 0, w: 768, h: 480 }, step: 34, chance: 0.1, make: (v) => F.rock(v), on: [Layer.Ground, Layer.High] },
      { area: { x: 0, y: 0, w: 768, h: 160 }, step: 30, chance: 0.4, make: oak, on: [Layer.High] },
      { area: { x: 0, y: 0, w: 768, h: 480 }, step: 16, chance: 0.16, make: (v) => F.tuft(v), shadow: false },
      { area: { x: 0, y: 0, w: 768, h: 480 }, step: 40, chance: 0.12, make: (v) => F.flowers((['rose', 'roofB', 'plaster'] as const)[v % 3]), shadow: false },
      { area: { x: 0, y: 380, w: 220, h: 100 }, step: 40, chance: 0.3, make: () => F.mushrooms() },
    ],
    blocked,
    SEED,
  );
  objects.push(...veg);

  emitters.push({ kind: 'butterfly', x: 520, y: 150, w: 120, h: 140, count: 4 });
  emitters.push({ kind: 'butterfly', x: 80, y: 260, w: 140, h: 90, count: 3 });

  return {
    id: 'w1',
    title: 'World 01 — The Foundations',
    ground,
    objects,
    animated,
    lights,
    emitters,
    nodes,
    route: main,
    paths,
    grade: { ambient: 0, tint: [1.03, 1.0, 0.94], lightSteps: 2, glow: 0.16 },
    hero: heroV2(),
  };
}

export { BADGES };
