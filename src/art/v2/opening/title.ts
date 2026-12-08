import { mulberry32 } from '../../noise';
import { PixelBuffer } from '../../pixel';
import { pine } from '../flora';
import { R } from '../kit';
import * as W1 from '../w1';
import * as W2 from '../w2';
import * as W3 from '../w3';
import * as W4 from '../w4';
import * as W5 from '../w5';
import * as W6 from '../w6';
import { glow, half, hills, rimmed, road, SCENE_H, SCENE_W, sky, stars, tufts } from './scenery';

/**
 * The title's vista (ADR 0030): the six worlds on a dusk horizon, seen from the
 * hill of the first camp. Three things move: the clouds drift, the camp's
 * beacon flickers, and each world's light swells in turn.
 */
export const TITLE_FRAMES = 64;
export const TITLE_FRAME_MS = 180;

const HORIZON = 120;

/** Each world's landmark, its light (in the half-size sprite's own pixels) and the ramp of its glow. */
const WORLDS = [
  { paint: () => W1.observatory(true), light: [13, 12], ramp: 'gold' },
  { paint: () => W2.neuronTree(true), light: [24, 39], ramp: 'neon' },
  { paint: () => W3.attentionSpire(true), light: [15, 4], ramp: 'sand' },
  { paint: () => W4.lighthouse(true, 0), light: [16, 9], ramp: 'gold' },
  { paint: () => W5.coolingTower(), light: [11, 3], ramp: 'molten' },
  {
    paint: () => {
      const b = new PixelBuffer(30, 66);
      return b.blit(W6.monolith(true), 2, 16).blit(W6.floatingRock(), 6, 0);
    },
    light: [8, 6],
    ramp: 'violet',
  },
] as const;

/** Where each landmark stands on the horizon, and how far it sinks into it. */
const PLACES = [
  { x: 26, sink: 2 },
  { x: 78, sink: 4 },
  { x: 128, sink: 2 },
  { x: 190, sink: 3 },
  { x: 240, sink: 1 },
  { x: 292, sink: 1 },
];

/** The world lights' swell: each world peaks in turn, a sixth of the loop apart. */
export function worldLight(world: number, frame: number): number {
  const t = (((frame - (world * TITLE_FRAMES) / 6) % TITLE_FRAMES) + TITLE_FRAMES) % TITLE_FRAMES;
  const span = TITLE_FRAMES / 3;
  return t < span ? Math.sin((t / span) * Math.PI) : 0;
}

let layers: { sky: PixelBuffer; land: PixelBuffer } | null = null;

/**
 * Everything that does not move, in two layers so the clouds can pass between
 * them: the sky with its sun, and the land — far ridges, the six landmarks dark
 * against the dusk, the plain and the camp's hill.
 */
function base(): { sky: PixelBuffer; land: PixelBuffer } {
  if (layers) return layers;
  const top = new PixelBuffer(SCENE_W, SCENE_H);
  sky(
    top,
    [
      [R('violet', 0), 0],
      [R('violet', 1), 30],
      [R('violet', 2), 60],
      [R('rose', 1), 84],
      [R('rose', 2), 100],
      [R('molten', 3), 112],
      [R('molten', 4), 117],
    ],
    SCENE_H,
  );
  // The sun, half set, and the light it throws up.
  glow(top, 158, HORIZON - 14, 70, 1.4, 0.5);
  top.ellipse(144, HORIZON - 28, 28, 28, R('gold', 4));
  top.ellipse(147, HORIZON - 25, 22, 22, R('gold', 5));
  top.ellipse(151, HORIZON - 21, 12, 12, R('gold', 6));

  const b = new PixelBuffer(SCENE_W, SCENE_H);
  // Far ridges, the nearer one darker.
  hills(b, HORIZON - 6, HORIZON + 2, 7, R('rose', 1), 2, R('rose', 2));
  hills(b, HORIZON - 1, HORIZON + 2, 4, R('violet', 2), 5, R('rose', 1));
  // The six worlds, dark against the sky, each lit along its sunward edge.
  WORLDS.forEach((w, i) => {
    const s = rimmed(half(w.paint()), R('violet', 1), R('rose', 2));
    const p = PLACES[i]!;
    b.blit(s, Math.round(p.x - s.width / 2), HORIZON + p.sink - s.height);
  });
  // The plain, in bands that darken towards us, with the road out to the worlds.
  const bands = [R('grass', 2), R('grass', 1), R('pine', 2), R('pine', 1)];
  bands.forEach((c, i) => {
    const y = HORIZON + 2 + i * 9;
    b.rect(0, y, SCENE_W, SCENE_H - y, c);
    if (i) b.dither(0, y, SCENE_W, 2, c, bands[i - 1]!);
  });
  b.hline(0, HORIZON + 1, SCENE_W, R('molten', 2));
  glow(b, 160, HORIZON + 6, 70, 0.9, 0.2);
  // The first camp's hill, near and dark, and the trees that frame the view.
  hills(b, 158, SCENE_H, 10, R('pine', 0), 9, R('grass', 1));
  tufts(b, 0, 150, SCENE_W, 30, 'pine', 1, 120, 13);
  // The road, from the camp's hill out to the worlds.
  road(b, HORIZON + 2, SCENE_H, 1, 22, 168, 'dirt', 2, 7);
  glow(b, 168, HORIZON + 4, 40, 1.2, 0.5);
  const tree = (v: number) => rimmed(pine(v), R('pine', 0), R('pine', 1));
  for (const [x, v, flip] of [[-6, 0, false], [10, 1, false], [290, 1, true], [304, 0, true]] as const) {
    const t = flip ? tree(v).flipX() : tree(v);
    b.blit(t, x, SCENE_H + 4 - t.height);
  }
  layers = { sky: top, land: b };
  return layers;
}

/** One cloud: overlapping puffs on a flat base, dark on top and lit from below by the setting sun. */
function cloud(b: PixelBuffer, x: number, y: number, w: number, seed: number): void {
  const rnd = mulberry32(seed);
  const h = Math.max(5, Math.round(w / 4));
  const shape = new PixelBuffer(w, h);
  const puffs = 4 + Math.floor(rnd() * 3);
  for (let i = 0; i < puffs; i++) {
    const pw = Math.round(w * (0.3 + rnd() * 0.3));
    const px = Math.round((i / (puffs - 1)) * (w - pw));
    const edge = i === 0 || i === puffs - 1;
    const ph = Math.round(h * (edge ? 0.5 + rnd() * 0.3 : 0.75 + rnd() * 0.5));
    shape.ellipse(px, h - ph, pw, ph * 2, 1);
  }
  // Shade by height: a dark crown, a rosy body and a bright, flat underside.
  const tones = [R('violet', 2), R('violet', 3), R('rose', 1), R('rose', 2), R('rose', 3), R('rose', 4)];
  for (let yy = 0; yy < h; yy++)
    for (let xx = 0; xx < w; xx++) {
      if (!shape.isSolid(xx, yy)) continue;
      const t = (yy + 1) / h;
      let k = Math.min(tones.length - 1, Math.floor(t * (tones.length - 1) + ((xx + yy) % 2) * 0.5));
      if (!shape.isSolid(xx, yy - 1)) k = Math.max(0, k - 1);
      b.set(x + xx, y + yy, tones[k]!);
    }
}

/** Drifting cloud banks. Each layer is a strip that repeats; in one loop it moves exactly one strip's width. */
function clouds(b: PixelBuffer, frame: number): void {
  const layers = [
    { y: 28, period: 160, speed: 2.5, seed: 3, count: 3, size: 34 },
    { y: 56, period: 320, speed: 5, seed: 8, count: 4, size: 56 },
  ] as const;
  for (const l of layers) {
    const rnd = mulberry32(l.seed);
    const ones = Array.from({ length: l.count }, (_, i) => ({ x: ((i + rnd() * 0.5) * l.period) / l.count, w: Math.round(l.size * (0.7 + rnd() * 0.6)), dy: Math.round(rnd() * 14), seed: l.seed * 10 + i }));
    const shift = Math.round(frame * l.speed) % l.period;
    for (let rep = -1; rep <= SCENE_W / l.period + 1; rep++)
      for (const c of ones) {
        const x = Math.round(c.x + rep * l.period - shift);
        if (x > SCENE_W || x + c.w < 0) continue;
        cloud(b, x, l.y + c.dy, c.w, c.seed);
      }
  }
}

const lights: (readonly [number, number])[] = [];
/** Where world `i`'s light shines in the vista, worked out once. */
function lightAt(i: number): readonly [number, number] {
  return (lights[i] ??= (() => {
    const w = WORLDS[i]!;
    const p = PLACES[i]!;
    const s = half(w.paint());
    return [Math.round(p.x - s.width / 2) + w.light[0], HORIZON + p.sink - s.height + w.light[1]] as const;
  })());
}
const camps: PixelBuffer[] = [];

/** The vista at a frame of its loop. */
export function titleVista(frame: number): PixelBuffer {
  const f = ((frame % TITLE_FRAMES) + TITLE_FRAMES) % TITLE_FRAMES;
  const b = new PixelBuffer(SCENE_W, SCENE_H);
  const { sky: bg, land } = base();
  // Sky and stars first, then the clouds, then the land in front of them.
  b.blit(bg, 0, 0);
  stars(b, f, 34, 40, 71, 8);
  clouds(b, f);
  b.blit(land, 0, 0);
  // Each world's light swells in turn.
  WORLDS.forEach((w, i) => {
    const [lx, ly] = lightAt(i);
    const k = worldLight(i, f);
    b.set(lx, ly, R(w.ramp, -1)).set(lx + 1, ly, R(w.ramp, -2)).set(lx, ly + 1, R(w.ramp, -2));
    if (k > 0.05) {
      glow(b, lx + 0.5, ly + 0.5, 5 + k * 10, k * 1.8);
      b.set(lx - 1, ly, R(w.ramp, -2)).set(lx + 2, ly, R(w.ramp, -3));
    }
    if (k > 0.6) b.set(lx, ly - 2, R(w.ramp, -1)).set(lx, ly + 3, R(w.ramp, -2)).set(lx - 2, ly + 1, R(w.ramp, -2)).set(lx + 3, ly + 1, R(w.ramp, -2));
  });
  // The first camp, on the hill in front, its beacon flickering.
  const camp = (camps[f % 4] ??= W1.camp(true, f % 4));
  b.blit(camp, 40, 172 - camp.height);
  const flick = [1, 1.4, 0.8, 1.2][f % 4]!;
  glow(b, 69, 162, 24 + flick * 6, flick * 1.4, 0.7);
  return b;
}
