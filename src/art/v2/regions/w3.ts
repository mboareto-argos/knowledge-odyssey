import type { PixelBuffer } from '../../pixel';
import { Layer, type PathPoint } from '../../terrain';
import type { Light, SceneObject } from '../compose';
import * as F from '../flora';
import { paintGround, paintPath, type GroundStyle } from '../ground';
import {
  CornerGrid,
  dormant,
  heroV2,
  plateauEdge,
  scatter,
  SUNSET,
  WARM,
  type AnimatedObject,
  type Emitter,
  type Rect,
  type RegionNode,
  type NodeStates,
  type RegionScene,
} from '../region';
import * as W1 from '../w1';
import * as W from '../w3';

/**
 * World 03 — The LLM Frontier, region map. 48×30 tiles (768×480 px).
 *
 * Golden hour in a sandstone city. A canal falls from the gap between two red
 * mesas, turns the Tokenizer Mill and fills the harbour basin. The Scriptorium
 * rises in the west quarter; the Prompt Sphinx guards the south road; the
 * Attention Spire watches everything from the eastern mesa.
 */
const STYLE: GroundStyle = {
  kind: 'plaza',
  ground: 'dirt',
  groundBase: 5,
  cliff: 'brick',
  shore: 'sand',
  liquid: 'water',
  path: 'plaster',
  flowers: [],
};

const COLS = 48;
const ROWS = 30;
const SEED = 3303;

export function buildW3Region(states: NodeStates = {}): RegionScene {
  const grid = new CornerGrid(COLS, ROWS, Layer.Ground, SEED);
  grid.ellipse(9, 1, 11, 6, Layer.High).ellipse(2, 6, 4, 3, Layer.High);
  grid.ellipse(38, 2, 12, 7, Layer.High).ellipse(47, 9, 3, 3, Layer.High);
  const notHigh = (c: number) => c !== Layer.High;
  const canal = [{ x: 23.5, y: -1 }, { x: 23.5, y: 6 }, { x: 23, y: 12 }, { x: 24, y: 19.5 }];
  grid.river(canal, 1.9, Layer.Sand, notHigh);
  grid.ellipse(24, 23.5, 7.5, 4.4, Layer.Sand);
  grid.river(canal, 1.0, Layer.Water, notHigh);
  grid.ellipse(24, 23.5, 6, 3.2, Layer.Water).ellipse(24, 24, 3, 1.4, Layer.Deep);

  const ground = paintGround({ cols: COLS, rows: ROWS, corners: grid.data, seed: SEED, style: STYLE });

  // ── Streets ──
  const neStairX = 500;
  const neEdge = plateauEdge(ground, neStairX + 8);
  const main: PathPoint[] = [
    { x: 50, y: 428 }, { x: 120, y: 400 }, { x: 150, y: 330 }, { x: 196, y: 292 }, { x: 290, y: 288 }, { x: 350, y: 282 },
    { x: 430, y: 282 }, { x: 470, y: 284 }, { x: neStairX + 8, y: 220 }, { x: neStairX + 8, y: neEdge + 18 },
    { x: neStairX + 8, y: neEdge - 6 }, { x: 570, y: 112 }, { x: 650, y: 134 },
  ];
  const archiveX = 52;
  const archiveEdge = plateauEdge(ground, archiveX + 20);
  const toMill = [{ x: 470, y: 284 }, { x: 452, y: 216 }];
  const toSphinx = [{ x: 470, y: 284 }, { x: 540, y: 330 }, { x: 562, y: 394 }];
  const toArchive = [{ x: 150, y: 330 }, { x: 100, y: 250 }, { x: archiveX + 20, y: archiveEdge + 26 }];
  const toStall = [{ x: 120, y: 400 }, { x: 92, y: 340 }];
  const paths = [main, toMill, toSphinx, toArchive, toStall];
  for (const p of paths) paintPath(ground, p, 4);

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

  const campX = 14;
  const campBase = 424;
  const campOn = open({ id: 'w3-camp', kind: 'checkpoint', state: 'completed', label: 'The Caravan Rest', x: campX + 22, y: campBase - 46, foot: { x: campX + 22, y: campBase } });
  if (campOn) animated.push({ frames: [0, 1, 2].map((f) => W.caravanCamp(f)), x: campX, y: campBase - 46, baseY: campBase, frameMs: 180 });
  objects.push({ sprite: campOn ? W.caravanCamp(0) : dormant(W.caravanCamp(0)), x: campX, y: campBase - 46, baseY: campBase, shadow: true });
  blocked.push({ x: campX - 4, y: campBase - 36, w: 70, h: 42 });
  if (campOn) lights.push({ x: campX + 40, y: campBase - 22, radius: 28, intensity: 0.5, color: WARM });

  if (node({ id: 'w3-scriptorium', kind: 'main', state: 'inProgress', label: 'The Scriptorium of Tokens' }, (lit) => W.scriptorium(lit), 150, 270)) {
    lights.push({ x: 196, y: 248, radius: 44, intensity: 0.5, color: WARM });
  }
  node({ id: 'w3-mill', kind: 'main', state: 'available', label: 'The Tokenizer Mill' }, (lit) => W.tokenMill(lit), 412, 208);
  animated.push({ frames: [0, 1, 2, 3].map((f) => W.millWheel(f)), x: 382, y: 168, baseY: 209, frameMs: 150 });
  emitters.push({ kind: 'steam', x: 398, y: 200, count: 3 });
  lights.push({ x: 440, y: 180, radius: 30, intensity: 0.4, color: WARM });
  node({ id: 'w3-stall', kind: 'side', state: 'available', label: "The Scribe's Stall" }, (lit) => W.scribeStall(lit), 70, 336);
  node({ id: 'w3-sphinx', kind: 'challenge', state: 'locked', label: 'The Prompt Sphinx' }, (lit) => W.promptSphinx(lit), 520, 394);
  node({ id: 'w3-archive', kind: 'discovery', state: 'locked', label: 'The Hidden Archive' }, (lit) => W.archiveDoor(lit), archiveX, archiveEdge + 22);
  node({ id: 'w3-spire', kind: 'boss', state: 'locked', label: 'The Attention Spire' }, (lit) => W.attentionSpire(lit), 620, 130);

  objects.push({ sprite: W1.cliffStairs(17, 'brick'), x: neStairX, y: neEdge - 2, baseY: neEdge - 3, shadow: false });
  objects.push({ sprite: W.stoneBridge(84), x: 340, y: 270, baseY: 271, shadow: false });

  // Plaza furniture.
  place(W.fountain(), 252, 340);
  for (const [x, y] of [[330, 266], [438, 266]] as const) place(W.obelisk(), x, y);
  for (const [x, y] of [[132, 386], [236, 286], [300, 276], [462, 272], [500, 330], [540, 214]] as const) {
    place(W.brassLamp(true), x, y);
    lights.push({ x: x + 5, y: y - 22, radius: 20, intensity: 0.45, color: WARM });
  }
  for (const [x, y, v] of [[128, 344, 0], [62, 352, 1], [250, 268, 2], [252, 278, 1], [560, 404, 0], [610, 400, 2]] as const) place(W.urn(v), x, y);
  // Boats in the harbour.
  for (const [x, y, v] of [[300, 386, 0], [416, 360, 1], [356, 414, 0]] as const) objects.push({ sprite: W.boat(v), x, y, baseY: y - 6, shadow: false });

  // ── City blocks and palms ──
  const house = (v: number) => W.flatHouse(v, true);
  const city = scatter(
    ground,
    [
      { area: { x: 560, y: 180, w: 208, h: 140 }, step: 52, chance: 0.75, make: house },
      { area: { x: 610, y: 330, w: 158, h: 150 }, step: 54, chance: 0.7, make: house },
      { area: { x: 150, y: 400, w: 120, h: 80 }, step: 44, chance: 0.85, make: house },
      { area: { x: 230, y: 160, w: 120, h: 110 }, step: 44, chance: 0.75, make: house },
      { area: { x: 440, y: 420, w: 140, h: 60 }, step: 44, chance: 0.8, make: house },
      { area: { x: 0, y: 140, w: 768, h: 340 }, step: 34, chance: 0.4, make: (v) => W.palm(v) },
      { area: { x: 0, y: 0, w: 768, h: 160 }, step: 40, chance: 0.25, make: (v) => F.bush(v, 'leaf'), on: [Layer.High] },
      { area: { x: 0, y: 0, w: 768, h: 160 }, step: 44, chance: 0.2, make: (v) => F.rock(v, 'brick'), on: [Layer.High] },
      { area: { x: 0, y: 140, w: 768, h: 340 }, step: 40, chance: 0.15, make: (v) => W.urn(v), shadow: false },
    ],
    blocked,
    SEED,
  );
  objects.push(...city);
  for (const o of city) if (o.sprite.width > 30 && o.sprite.height > 30 && o.sprite.height < 46) lights.push({ x: o.x + 10, y: o.baseY - 22, radius: 14, intensity: 0.25, color: WARM });

  emitters.push({ kind: 'gull', x: -40, y: 60, w: 860, h: 120, count: 4 });
  emitters.push({ kind: 'mote', x: 100, y: 300, w: 500, h: 160, count: 8 });

  return {
    id: 'w3',
    title: 'World 03 — The LLM Frontier',
    ground,
    objects,
    animated,
    lights: [...lights, { x: 740, y: 40, radius: 260, intensity: 0.25, color: SUNSET }],
    emitters,
    nodes,
    route: main,
    paths,
    grade: { ambient: 0, tint: [1.1, 0.97, 0.85], lightSteps: 2, glow: 0.18 },
    hero: heroV2(),
  };
}
