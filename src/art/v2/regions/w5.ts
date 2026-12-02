import type { PixelBuffer } from '../../pixel';
import { Layer, type PathPoint } from '../../terrain';
import type { Light, SceneObject } from '../compose';
import { paintGround, paintPath, paintRail, type GroundStyle } from '../ground';
import {
  BADGES,
  COOL,
  CornerGrid,
  dormant,
  heroV2,
  MOLTEN,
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
import { cliffStairs } from '../w1';
import * as I from '../w5';

/**
 * World 05 — The Production Empire, region map. 48×30 tiles.
 *
 * Night shift. A channel of molten metal cuts the district in two. The
 * server hall stands on the western terrace, the Colossus on the eastern one;
 * between them the foundry, the container yard and the assembly line.
 */
const STYLE: GroundStyle = {
  kind: 'plates',
  ground: 'metal',
  groundBase: 3,
  cliff: 'metal',
  shore: 'smoke',
  liquid: 'molten',
  path: 'smoke',
  flowers: [],
};

const COLS = 48;
const ROWS = 30;
const SEED = 5150;

const CHANNEL: PathPoint[] = [
  { x: -1, y: 19 }, { x: 10, y: 17.5 }, { x: 18, y: 20 }, { x: 27, y: 17 }, { x: 34, y: 14.5 }, { x: 41, y: 15 }, { x: 49, y: 12.5 },
];

export function buildW5Region(states: NodeStates = {}): RegionScene {
  const grid = new CornerGrid(COLS, ROWS, Layer.Ground, SEED);
  grid.rect(36, 0, 48, 9, Layer.High);
  grid.rect(2, 0, 15, 6, Layer.High);
  const notHigh = (c: number) => c !== Layer.High;
  grid.river(CHANNEL, 2.4, Layer.Sand, notHigh);
  grid.river(CHANNEL, 1.4, Layer.Water, notHigh);

  const ground = paintGround({ cols: COLS, rows: ROWS, corners: grid.data, seed: SEED, style: STYLE });

  const nwStair = 150;
  const neStair = 640;
  const nwEdge = plateauEdge(ground, nwStair + 8);
  const neEdge = plateauEdge(ground, neStair + 8);
  const main: PathPoint[] = [
    { x: 48, y: 236 }, { x: 110, y: 236 }, { x: 200, y: 244 }, { x: 330, y: 240 }, { x: 420, y: 232 },
    { x: 420, y: 330 }, { x: 470, y: 344 }, { x: 540, y: 352 }, { x: 604, y: 322 }, { x: neStair + 8, y: neEdge + 20 },
    { x: neStair + 8, y: neEdge - 8 }, { x: 678, y: 130 },
  ];
  const toHall: PathPoint[] = [{ x: 200, y: 244 }, { x: nwStair + 8, y: nwEdge + 20 }, { x: nwStair + 8, y: nwEdge - 8 }, { x: 110, y: 92 }];
  const toLine: PathPoint[] = [{ x: 420, y: 330 }, { x: 370, y: 380 }, { x: 330, y: 404 }];
  const toScrap: PathPoint[] = [{ x: 330, y: 240 }, { x: 300, y: 176 }, { x: 290, y: 150 }];
  const paths = [main, toHall, toLine, toScrap];
  for (const p of paths) paintPath(ground, p, 5);
  paintRail(ground, [{ x: -4, y: 452 }, { x: 300, y: 456 }, { x: 560, y: 448 }, { x: 772, y: 452 }]);

  const objects: SceneObject[] = [];
  const animated: AnimatedObject[] = [];
  const lights: Light[] = [];
  const emitters: Emitter[] = [];
  const nodes: RegionNode[] = [];
  const blocked: Rect[] = [];
  const place = (sprite: PixelBuffer, x: number, baseY: number, shadow = true) => {
    objects.push({ sprite, x, y: baseY - sprite.height, baseY, shadow });
    blocked.push({ x: x - 4, y: baseY - Math.min(sprite.height, 44), w: sprite.width + 8, h: Math.min(sprite.height, 44) + 10 });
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

  // Checkpoint: the maintenance post where the night shift starts.
  const post = { x: 22, base: 226 };
  const postOn = open({ id: 'w5-post', kind: 'checkpoint', state: 'completed', label: 'Night-Shift Post', x: post.x + 25, y: post.base - 44, foot: { x: post.x + 25, y: post.base } });
  objects.push({ sprite: postOn ? I.maintenancePost(true, 0) : dormant(I.maintenancePost(false, 0)), x: post.x, y: post.base - 44, baseY: post.base, shadow: true });
  if (postOn) animated.push({ frames: [0, 1, 2].map((f) => I.maintenancePost(true, f)), x: post.x, y: post.base - 44, baseY: post.base, frameMs: 130 });
  blocked.push({ x: post.x - 4, y: post.base - 36, w: 58, h: 40 });
  if (postOn) lights.push({ x: post.x + 12, y: post.base - 18, radius: 44, intensity: 0.9, color: MOLTEN });
  if (postOn) emitters.push({ kind: 'ember', x: post.x + 12, y: post.base - 26 });

  if (node({ id: 'w5-foundry', kind: 'main', state: 'inProgress', label: 'The Inference Foundry' }, (lit) => I.foundry(lit), 290, 228)) {
    lights.push({ x: 332, y: 214, radius: 60, intensity: 1, color: MOLTEN });
    for (const x of [303, 357]) emitters.push({ kind: 'smoke', x: x + 1, y: 228 - 74 });
  }
  if (node({ id: 'w5-hall', kind: 'main', state: 'available', label: 'The Observability Hall' }, (lit) => I.serverHall(lit), 64, 94)) {
    lights.push({ x: 102, y: 74, radius: 58, intensity: 0.7, color: COOL });
  }
  if (node({ id: 'w5-booth', kind: 'side', state: 'available', label: 'Dispatch: Model Routing' }, (lit) => I.dispatchBooth(lit), 500, 336)) {
    lights.push({ x: 518, y: 318, radius: 34, intensity: 0.6, color: COOL });
  }
  node({ id: 'w5-line', kind: 'challenge', state: 'locked', label: 'The Caching Line' }, (lit) => I.assemblyLine(lit), 296, 418);
  node({ id: 'w5-scrap', kind: 'discovery', state: 'locked', label: 'The Prompt-Injection Wreck' }, (lit) => I.scrapHeap(lit), 264, 150);
  node({ id: 'w5-colossus', kind: 'boss', state: 'locked', label: 'The Production Colossus' }, (lit) => I.colossus(lit), 620, 132);

  // Terrace stairs and the bridge over the channel.
  objects.push({ sprite: cliffStairs(14, 'metal'), x: nwStair, y: nwEdge - 1, baseY: nwEdge - 2, shadow: false });
  objects.push({ sprite: cliffStairs(14, 'metal'), x: neStair, y: neEdge - 1, baseY: neEdge - 2, shadow: false });
  objects.push({ sprite: I.gratingBridge(96), x: 409, y: 228, baseY: 229, shadow: false });

  // Industry.
  place(I.coolingTower(), 158, 210);
  place(I.coolingTower(), 206, 222);
  emitters.push({ kind: 'steam', x: 181, y: 152 }, { kind: 'steam', x: 229, y: 164 });
  const colors = ['blue', 'red', 'teal', 'yellow'] as const;
  [[556, 398], [592, 398], [628, 398], [556, 420], [600, 420], [574, 376], [640, 420]].forEach(([x, y], i) => place(I.container(colors[i % 4]), x!, y!));
  place(I.crane(true), 676, 430);
  lights.push({ x: 694, y: 352, radius: 16, intensity: 0.5, color: [255, 80, 80] });
  place(I.pipeRun(120), 470, 210);
  place(I.pipeRun(84), 40, 330);
  place(I.oilDrums(), 236, 300);
  place(I.crates(), 470, 410);
  place(I.crates(), 120, 420);
  for (const x of [20, 720]) place(I.pylon(), x, 470);

  for (const [x, y] of [[96, 228], [252, 236], [376, 226], [452, 330], [584, 344], [700, 300], [150, 236], [36, 300], [356, 470], [520, 470]] as const) {
    place(I.sodiumLamp(true), x, y);
    lights.push({ x: x + 10, y: y - 26, radius: 40, intensity: 0.75, color: WARM });
  }

  // The channel glows.
  for (let i = 0; i < CHANNEL.length - 1; i++) {
    const a = CHANNEL[i]!;
    const b = CHANNEL[i + 1]!;
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2.2);
    for (let s = 0; s < n; s++) {
      const x = (a.x + ((b.x - a.x) * s) / n) * 16;
      const y = (a.y + ((b.y - a.y) * s) / n) * 16;
      lights.push({ x, y, radius: 50, intensity: 0.4, color: MOLTEN });
      if (s % 2 === 0) emitters.push({ kind: 'ember', x, y });
    }
  }
  emitters.push({ kind: 'spark', x: 336, y: 400 });

  const veg = scatter(
    ground,
    [
      { area: { x: 0, y: 0, w: 768, h: 480 }, step: 60, chance: 0.12, make: () => I.crates() },
      { area: { x: 0, y: 0, w: 768, h: 480 }, step: 64, chance: 0.12, make: () => I.oilDrums() },
    ],
    blocked,
    SEED,
  );
  objects.push(...veg);

  return {
    id: 'w5',
    title: 'World 05 — The Production Empire',
    ground,
    objects,
    animated,
    lights,
    emitters,
    nodes,
    route: main,
    paths,
    grade: { ambient: -2, tint: [0.86, 0.9, 1.12], lightSteps: 3, glow: 0.3 },
    hero: heroV2(),
  };
}

export { BADGES };
