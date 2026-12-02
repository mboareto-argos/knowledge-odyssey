import type { PixelBuffer } from '../../pixel';
import { Layer, type PathPoint } from '../../terrain';
import type { Light, SceneObject } from '../compose';
import * as F from '../flora';
import { paintGround, paintPath, type GroundStyle } from '../ground';
import {
  CornerGrid,
  crossing,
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
import * as W1 from '../w1';
import * as W3 from '../w3';
import * as W from '../w4';

/**
 * World 04 — Agentic Realms, region map. 48×30 tiles (768×480 px).
 *
 * Noon over an archipelago. Each island is an outpost that works on its own:
 * the Tool Forge, the Messenger Roost, the Relay Tower. Rope bridges and tidal
 * causeways join them; the Planner's Lighthouse stands in the middle, and the
 * Kraken Engine is coiled on the north-eastern rock.
 */
const STYLE: GroundStyle = {
  kind: 'meadow',
  ground: 'leaf',
  groundBase: 5,
  cliff: 'smoke',
  shore: 'sand',
  liquid: 'sea',
  path: 'sand',
  flowers: ['crimson', 'gold', 'rose'],
};

const COLS = 48;
const ROWS = 30;
const SEED = 4404;

export function buildW4Region(states: NodeStates = {}): RegionScene {
  const grid = new CornerGrid(COLS, ROWS, Layer.Deep, SEED);
  const isles: [number, number, number, number][] = [
    [8, 22, 7, 5], [14, 10, 6, 4.5], [27, 17, 6, 4.2], [39, 7, 7.5, 5], [41.5, 21, 5.5, 3.8],
    [28, 3.5, 2.2, 1.4], [21, 26.5, 2.5, 1.4], [46, 15, 1.8, 1.3],
  ];
  for (const [x, y, rx, ry] of isles) grid.ellipse(x, y, rx + 2.6, ry + 2.2, Layer.Water, (c) => c === Layer.Deep);
  for (const [x, y, rx, ry] of isles) grid.ellipse(x, y, rx + 0.9, ry + 0.8, Layer.Sand);
  // Tidal causeways.
  grid.river([{ x: 9, y: 17.5 }, { x: 11.5, y: 14.2 }], 0.9, Layer.Sand);
  grid.river([{ x: 41, y: 17.6 }, { x: 39.5, y: 11.6 }], 0.9, Layer.Sand);
  grid.river([{ x: 29.5, y: 4 }, { x: 32.5, y: 6.5 }], 0.8, Layer.Sand);
  for (const [x, y, rx, ry] of isles) if (rx > 2) grid.ellipse(x, y, rx, ry, Layer.Ground);
  grid.ellipse(13, 8.5, 3.2, 2.2, Layer.High);
  grid.ellipse(41.5, 5.5, 5, 3.4, Layer.High);

  const ground = paintGround({ cols: COLS, rows: ROWS, corners: grid.data, seed: SEED, style: STYLE });

  // ── Crossings ──
  const [b1a, b1b] = crossing(ground, 322, 150, 400);
  const [b2a, b2b] = crossing(ground, 300, 480, 640);
  const stairX = 590;
  const stairEdge = plateauEdge(ground, stairX + 8);
  const main: PathPoint[] = [
    { x: 72, y: 368 }, { x: 150, y: 338 }, { x: b1a - 4, y: 324 }, { x: b1b + 4, y: 324 }, { x: 410, y: 312 },
    { x: b2a - 4, y: 302 }, { x: b2b + 4, y: 302 }, { x: 648, y: 292 }, { x: 650, y: 250 }, { x: 628, y: 190 },
    { x: stairX + 8, y: stairEdge + 18 }, { x: stairX + 8, y: stairEdge - 6 }, { x: 640, y: 122 }, { x: 668, y: 128 },
  ];
  const toForge = [{ x: 150, y: 338 }, { x: 144, y: 282 }, { x: 184, y: 228 }, { x: 192, y: 206 }];
  const toRoost = [{ x: 150, y: 338 }, { x: 168, y: 414 }];
  const toRelay = [{ x: 648, y: 292 }, { x: 678, y: 384 }];
  const toShrine = [{ x: 628, y: 190 }, { x: 560, y: 140 }, { x: 512, y: 98 }, { x: 476, y: 84 }];
  const paths = [main, toForge, toRoost, toRelay, toShrine];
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

  const campX = 24;
  const campBase = 364;
  const campOn = open({ id: 'w4-camp', kind: 'checkpoint', state: 'completed', label: 'Harbour Camp', x: campX + 16, y: campBase - 46, foot: { x: campX + 16, y: campBase } });
  if (campOn) animated.push({ frames: [0, 1, 2].map((f) => W.harbourCamp(f)), x: campX, y: campBase - 46, baseY: campBase, frameMs: 150 });
  objects.push({ sprite: campOn ? W.harbourCamp(0) : dormant(W.harbourCamp(0)), x: campX, y: campBase - 46, baseY: campBase, shadow: true });
  blocked.push({ x: campX - 4, y: campBase - 36, w: 74, h: 42 });
  if (campOn) lights.push({ x: campX + 14, y: campBase - 6, radius: 30, intensity: 0.5, color: WARM });
  if (campOn) emitters.push({ kind: 'smoke', x: campX + 14, y: campBase - 12 });

  if (node({ id: 'w4-forge', kind: 'main', state: 'inProgress', label: 'The Tool Forge' }, (lit) => W.toolForge(lit), 150, 202)) {
    emitters.push({ kind: 'smoke', x: 205, y: 140 });
    lights.push({ x: 207, y: 170, radius: 26, intensity: 0.5, color: WARM });
  }
  const lhX = 400;
  const lhBase = 304;
  const lhOn = open({ id: 'w4-lighthouse', kind: 'main', state: 'available', label: "The Planner's Lighthouse", x: lhX + 32, y: lhBase - 104, foot: { x: lhX + 32, y: lhBase } });
  objects.push({ sprite: lhOn ? W.lighthouse(true) : dormant(W.lighthouse(false)), x: lhX, y: lhBase - 104, baseY: lhBase, shadow: true });
  if (lhOn) animated.push({ frames: [0, 1, 2, 3].map((f) => W.lighthouse(true, f)), x: lhX, y: lhBase - 104, baseY: lhBase, frameMs: 420 });
  blocked.push({ x: lhX, y: lhBase - 40, w: 64, h: 46 });
  if (lhOn) lights.push({ x: lhX + 32, y: lhBase - 88, radius: 34, intensity: 0.5, color: WARM });
  node({ id: 'w4-roost', kind: 'side', state: 'available', label: 'The Messenger Roost' }, (lit) => W.messengerRoost(lit), 146, 414);
  node({ id: 'w4-relay', kind: 'challenge', state: 'locked', label: 'The Relay Tower' }, (lit) => W.relayTower(lit), 656, 384);
  node({ id: 'w4-shrine', kind: 'discovery', state: 'locked', label: 'The Sunken Shrine' }, (lit) => W.sunkenShrine(lit), 424, 84);
  if (node({ id: 'w4-kraken', kind: 'boss', state: 'locked', label: 'The Kraken Engine' }, (lit) => W.krakenEngine(lit), 612, 124)) {
    emitters.push({ kind: 'steam', x: 685, y: 34, count: 3 });
  }

  objects.push({ sprite: W.ropeBridge(b1b - b1a + 9), x: b1a - 4, y: 312, baseY: 313, shadow: false });
  objects.push({ sprite: W.ropeBridge(b2b - b2a + 9), x: b2a - 4, y: 290, baseY: 291, shadow: false });
  objects.push({ sprite: W1.cliffStairs(17, 'smoke'), x: stairX, y: stairEdge - 2, baseY: stairEdge - 3, shadow: false });

  // Village life on the islands.
  for (const [x, y, v] of [[60, 448, 0], [236, 228, 1], [470, 236, 2], [690, 420, 1], [700, 230, 0]] as const) place(W.stiltHut(v, true), x, y);
  place(W.netRack(), 102, 408);
  place(W.netRack(), 600, 356);
  for (const [x, y] of [[300, 432], [700, 300], [110, 120]] as const) objects.push({ sprite: W.buoy(), x, y, baseY: y - 6, shadow: false });
  for (const [x, y, v] of [[250, 400, 0], [560, 380, 1], [380, 140, 1], [86, 470, 0]] as const) objects.push({ sprite: W.canoe(v), x, y, baseY: y - 8, shadow: false });
  for (const [x, y, v] of [[220, 300, 0], [300, 360, 1], [520, 260, 2], [600, 430, 3], [80, 180, 1], [700, 140, 2], [360, 420, 0]] as const) objects.push({ sprite: W.coral(v), x, y, baseY: y - 12, shadow: false });
  for (const [x, y, v] of [[332, 438, 1], [726, 250, 0]] as const) objects.push({ sprite: W3.boat(v), x, y, baseY: y - 8, shadow: false });

  // ── Vegetation ──
  const veg = scatter(
    ground,
    [
      { area: { x: 0, y: 0, w: 768, h: 480 }, step: 26, chance: 0.55, make: (v) => W3.palm(v), on: [Layer.Ground, Layer.Sand] },
      { area: { x: 0, y: 0, w: 768, h: 480 }, step: 22, chance: 0.4, make: (v) => W.hibiscus(v) },
      { area: { x: 0, y: 0, w: 768, h: 480 }, step: 28, chance: 0.25, make: (v) => F.bush(v, 'leaf', v % 2 ? 'crimson4' : undefined), on: [Layer.Ground, Layer.High] },
      { area: { x: 0, y: 0, w: 768, h: 480 }, step: 34, chance: 0.2, make: (v) => F.rock(v, 'smoke'), on: [Layer.Sand, Layer.High] },
      { area: { x: 0, y: 0, w: 768, h: 480 }, step: 16, chance: 0.16, make: (v) => F.tuft(v, 'leaf'), shadow: false },
    ],
    blocked,
    SEED,
  );
  objects.push(...veg);

  emitters.push({ kind: 'gull', x: -60, y: 40, w: 900, h: 300, count: 6 });
  emitters.push({ kind: 'butterfly', x: 100, y: 340, w: 120, h: 80, count: 3 });

  return {
    id: 'w4',
    title: 'World 04 — Agentic Realms',
    ground,
    objects,
    animated,
    lights,
    emitters,
    nodes,
    route: main,
    paths,
    grade: { ambient: 0, tint: [0.99, 1.02, 1.04], lightSteps: 2, glow: 0.1 },
    hero: heroV2(),
  };
}
