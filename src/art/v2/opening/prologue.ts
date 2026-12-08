import { mulberry32 } from '../../noise';
import { PixelBuffer } from '../../pixel';
import { BOSS_PORTRAITS } from '../bosses';
import { pine } from '../flora';
import { buildHero } from '../hero';
import { line, masonry, R } from '../kit';
import * as W1 from '../w1';
import * as W2 from '../w2';
import * as W3 from '../w3';
import * as W4 from '../w4';
import * as W5 from '../w5';
import * as W6 from '../w6';
import { CHRONICLER_LOOP, chronicler } from './chronicler';
import { glow, half, hills, rimmed, road, SCENE_H, SCENE_W, sky, stand, stars, tufts } from './scenery';

export { SCENE_H, SCENE_W } from './scenery';

/**
 * The prologue's six scenes (ADR 0030), 320 × 180, each with a small loop of
 * frames, painted with the map's own painters: the landmarks, the bosses as
 * silhouettes, the explorer and the Chronicler.
 */
export const SCENE_FRAMES = 48;
export const SCENE_FRAME_MS = 150;

/**
 * A slower beat inside the loop: which step a thing is on when it changes every
 * `ticks` frames. Each part of a scene keeps its own pace — a flame quick, a
 * breath slow — instead of everything changing on every frame.
 */
const every = (frame: number, ticks: number) => Math.floor(frame / ticks);

/** The six worlds' landmarks, in order, at full size. */
function landmarks(frame: number): PixelBuffer[] {
  const w6 = new PixelBuffer(30, 70);
  w6.blit(W6.monolith(true), 2, 20).blit(W6.floatingRock(), 6, every(frame, 12) % 2);
  return [W1.observatory(true), half(W2.neuronTree(true)), W3.attentionSpire(true), W4.lighthouse(true, every(frame, 3) % 4), W5.coolingTower(), w6];
}

/** Mist that sways across a band of the scene, back to where it started at the end of a loop. */
function mist(b: PixelBuffer, y: number, frame: number, ramp: string, step: number, seed: number): void {
  const rnd = mulberry32(seed);
  for (let i = 0; i < 10; i++) {
    const w = 30 + Math.floor(rnd() * 30);
    const yy = y + Math.floor(rnd() * 12);
    const sway = Math.round(Math.sin(((frame + i) / SCENE_FRAMES) * 2 * Math.PI) * (2 + (i % 3)));
    const x = Math.floor(rnd() * (SCENE_W + 80)) - 60 + sway;
    b.hline(x, yy, w, R(ramp, step));
    b.hline(x + 6, yy - 1, w - 14, R(ramp, step));
    for (let k = 0; k < w; k += 2) b.set(x + k + (yy % 2), yy + 1, R(ramp, step));
  }
}

/** A small torch on a wall, its flame flickering, with the glow it casts. */
function torch(b: PixelBuffer, x: number, y: number, frame: number): void {
  b.rect(x - 1, y, 3, 6, R('wood', 2)).hline(x - 2, y, 5, R('metal', 4));
  const tall = [3, 4, 3, 5, 4, 3][every(frame, 2) % 6]!;
  b.rect(x - 1, y - tall, 3, tall, R('molten', 4)).vline(x, y - tall - 1, tall, R('molten', 6)).set(x, y - 1, R('molten', 7));
  glow(b, x + 0.5, y - 2, 14 + (every(frame, 3) % 2) * 2, 1.1);
}

/** 1 — the gate at the end of the road; six shapes beyond the mist. */
function gate(frame: number): PixelBuffer {
  const b = new PixelBuffer(SCENE_W, SCENE_H);
  const horizon = 108;
  sky(b, [[R('violet', 0), 0], [R('violet', 1), 36], [R('violet', 2), 70], [R('violet', 3), 94], [R('rose', 1), 102]], horizon);
  stars(b, every(frame, 6), 70, 50, 11);
  // The moon over the gate.
  b.ellipse(272, 12, 18, 18, R('stone', 7)).ellipse(276, 10, 14, 14, R('violet', 1));
  glow(b, 276, 20, 26, 0.8);
  // Six worlds, far off and dim, each with one light.
  landmarks(0).forEach((m, i) => {
    const s = rimmed(half(m), R('violet', 2), R('violet', 4));
    const cx = 26 + i * 54;
    stand(b, s, cx, horizon + 2);
    b.set(cx, horizon + 2 - s.height + 3, R(['gold', 'neon', 'sand', 'gold', 'molten', 'violet'][i]!, -1));
  });
  hills(b, horizon + 1, horizon + 4, 3, R('violet', 2), 3, R('violet', 3));
  // The plain before the gate.
  const bands = [R('pine', 2), R('pine', 1), R('pine', 0)];
  bands.forEach((c, i) => {
    const y = i ? horizon + 2 + i * 16 : horizon;
    b.rect(0, y, SCENE_W, SCENE_H - y, c);
    if (i) b.dither(0, y, SCENE_W, 2, c, bands[i - 1]!);
  });
  tufts(b, 0, horizon + 6, SCENE_W, SCENE_H - horizon, 'pine', 1, 160, 5);
  mist(b, horizon - 8, frame, 'violet', 4, 3);
  road(b, horizon + 2, SCENE_H, 2, 46, 160, 'dirt', 3, 2);
  // The gate: two pillars, an arch, and a rune that breathes in its keystone.
  masonry(b, 86, 44, 28, 136, 'stone', 3, 1);
  masonry(b, 206, 44, 28, 136, 'stone', 3, 2);
  b.vline(113, 44, 136, R('stone', 1)).vline(233, 44, 136, R('stone', 1));
  b.rect(82, 40, 36, 6, R('stone', 4)).rect(202, 40, 36, 6, R('stone', 4));
  for (let x = 114; x < 206; x++) {
    const t = (x - 160) / 46;
    const y = Math.round(34 + 14 * t * t);
    b.vline(x, 26, y - 26, R('stone', 3));
    b.set(x, y, R('stone', 1)).set(x, y - 1, R('stone', 2));
    if ((x - 114) % 9 === 0) b.vline(x, 28, y - 30, R('stone', 2));
  }
  b.hline(80, 24, 160, R('stone', 5)).rect(80, 25, 160, 3, R('stone', 4)).hline(80, 28, 160, R('stone', 2));
  const rune = [R('gold', 3), R('gold', 4), R('gold', 5), R('gold', 4)][every(frame, 12)]!;
  b.rect(152, 26, 16, 14, R('stone', 5)).rect(153, 27, 14, 12, R('stone', 2));
  b.rect(157, 29, 6, 8, rune).set(160, 28, rune).set(160, 37, rune).set(155, 33, rune).set(164, 33, rune);
  b.vline(160, 30, 6, R('gold', 6));
  if (every(frame, 12) === 2) glow(b, 160, 33, 18, 1);
  // Ivy on the pillars.
  const rnd = mulberry32(17);
  for (const px of [86, 206])
    for (let i = 0; i < 40; i++) {
      const y = 46 + Math.floor(rnd() * rnd() * 110);
      const x = px + Math.floor(rnd() * 28);
      b.set(x, y, R('leaf', 2 + Math.floor(rnd() * 3)));
    }
  torch(b, 100, 70, frame);
  torch(b, 220, 70, frame + 5);
  return b;
}

/** 2 — the six worlds, each landmark on its own ground. */
function worlds(frame: number): PixelBuffer {
  const b = new PixelBuffer(SCENE_W, SCENE_H);
  const ground = 150;
  sky(b, [[R('violet', 1), 0], [R('violet', 2), 46], [R('rose', 1), 84], [R('rose', 2), 108], [R('molten', 3), 128], [R('molten', 4), 140]], ground);
  stars(b, every(frame, 6), 44, 30, 23);
  hills(b, ground - 4, ground, 6, R('rose', 1), 4, R('rose', 2));
  // Each world's ground, blending into the next.
  const lands = [
    { to: 58, ramp: 'grass', base: 3 },
    { to: 110, ramp: 'leaf', base: 2 },
    { to: 168, ramp: 'sand', base: 3 },
    { to: 228, ramp: 'lagoon', base: 3 },
    { to: 278, ramp: 'metal', base: 3 },
    { to: SCENE_W, ramp: 'violet', base: 2 },
  ];
  let from = 0;
  lands.forEach((l, i) => {
    for (let y = ground; y < SCENE_H; y++) {
      const step = l.base - Math.min(2, Math.floor((y - ground) / 10));
      b.hline(from, y, l.to - from, R(l.ramp, step));
    }
    b.hline(from, ground, l.to - from, R(l.ramp, l.base + 1));
    if (i) {
      const prev = lands[i - 1]!;
      for (let y = ground; y < SCENE_H; y++) for (let x = from - 2; x < from + 2; x++) if ((x + y) % 2) b.set(x, y, R(prev.ramp, prev.base - Math.min(2, Math.floor((y - ground) / 10))));
    }
    from = l.to;
  });
  // What grows on each ground.
  tufts(b, 2, ground + 4, 54, 24, 'grass', 3, 30, 3);
  for (const x of [62, 96]) b.blit(W2.glowShroom(x % 2), x, ground + 6);
  for (let i = 0; i < 4; i++) b.hline(114 + i * 13, ground + 8 + (i % 2) * 9, 9, R('sand', 4)).hline(116 + i * 13, ground + 9 + (i % 2) * 9, 6, R('sand', 2));
  for (let i = 0; i < 9; i++) {
    const x = 172 + ((i * 23 + every(frame * 54, SCENE_FRAMES)) % 54);
    b.hline(x, ground + 5 + (i % 3) * 8, 4, R('lagoon', 6));
  }
  for (let x = 232; x < 276; x += 11) b.vline(x, ground + 1, SCENE_H - ground, R('metal', 2)).set(x + 2, ground + 4, R('metal', 6)).set(x + 2, ground + 18, R('metal', 6));
  b.blit(W6.crystalCluster(1), 282, ground + 6).blit(W6.crystalCluster(2), 300, ground + 12);
  // The six landmarks, and the cooling tower's steam rising.
  const marks = landmarks(frame);
  [30, 84, 140, 198, 251, 298].forEach((cx, i) => stand(b, marks[i]!, cx, ground + 3));
  for (let i = 0; i < 4; i++) {
    const t = (every(frame, 6) + i * 2) % 8;
    const y = ground - 64 - t * 3;
    const r = 2 + t / 3;
    b.ellipse(Math.round(250 + t - r), Math.round(y - r), Math.round(r * 2), Math.round(r * 2), R('smoke', t < 3 ? 6 : t < 6 ? 5 : 4));
  }
  glow(b, 198, ground - 92, 16 + (every(frame, 3) % 2) * 4, 1);
  return b;
}

/** 3 — the six guardians in a row under the moon; their eyes open one by one. */
function guardians(frame: number): PixelBuffer {
  const b = new PixelBuffer(SCENE_W, SCENE_H);
  const ground = 148;
  sky(b, [[R('violet', 0), 0], [R('violet', 1), 64], [R('violet', 2), 112], [R('violet', 3), 136]], ground);
  stars(b, every(frame, 6), 90, 44, 31);
  b.ellipse(136, 18, 48, 48, R('stone', 6)).ellipse(140, 20, 40, 40, R('stone', 7));
  b.ellipse(148, 30, 8, 6, R('stone', 6)).ellipse(142, 44, 5, 4, R('stone', 6)).ellipse(160, 46, 6, 5, R('stone', 6));
  glow(b, 160, 42, 60, 0.9);
  hills(b, ground - 6, ground, 5, R('violet', 2), 1, R('violet', 3));
  b.rect(0, ground, SCENE_W, SCENE_H - ground, R('ink', 1));
  b.hline(0, ground, SCENE_W, R('violet', 2));
  Object.values(BOSS_PORTRAITS).forEach((paint, i) => {
    const s = rimmed(half(paint(false)), R('ink', 1), R('violet', 3));
    const cx = Math.round(SCENE_W * ((i + 0.5) / 6));
    b.ellipse(cx - 24, ground - 3, 48, 8, R('ink', 0));
    stand(b, s, cx, ground + 1);
    const ey = ground - s.height + Math.round(s.height * 0.35);
    const awake = every(frame, 6) >= 6 || every(frame, 6) === i;
    const eye = awake ? R('rose', 5) : R('rose', 1);
    b.hline(cx - 4, ey, 2, eye).hline(cx + 3, ey, 2, eye);
    if (awake) glow(b, cx + 0.5, ey, 6, 1);
  });
  mist(b, ground - 6, frame, 'violet', 2, 9);
  mist(b, ground + 10, frame + 18, 'violet', 1, 12);
  return b;
}

/** 4 — the engineer at night before screens of logs; hat and lantern wait by the door. */
function engineer(frame: number): PixelBuffer {
  const b = new PixelBuffer(SCENE_W, SCENE_H);
  const floor = 140;
  b.rect(0, 0, SCENE_W, floor, R('violet', 1));
  for (let x = 0; x < SCENE_W; x += 8) b.vline(x, 0, floor, R('violet', 0));
  b.rect(0, floor - 8, SCENE_W, 8, R('wood', 1)).hline(0, floor - 8, SCENE_W, R('wood', 3));
  b.rect(0, floor, SCENE_W, SCENE_H - floor, R('wood', 2));
  for (let y = floor + 6; y < SCENE_H; y += 8) b.hline(0, y, SCENE_W, R('wood', 1));
  for (let y = floor; y < SCENE_H; y += 8) for (let x = (y / 8) % 2 ? 0 : 20; x < SCENE_W; x += 40) b.vline(x, y, 6, R('wood', 1));
  // The window: the night outside, the moon and the city's lights.
  b.rect(238, 20, 66, 62, R('wood', 3)).rect(241, 23, 60, 56, R('water', 0));
  const rnd = mulberry32(41);
  for (let i = 0; i < 14; i++) b.set(242 + Math.floor(rnd() * 58), 24 + Math.floor(rnd() * 30), (i + every(frame, 6)) % 4 === 0 ? R('stone', 7) : R('water', 3));
  b.ellipse(280, 30, 10, 10, R('stone', 7)).ellipse(283, 29, 8, 8, R('water', 0));
  for (let x = 241; x < 301; x += 5) {
    const h = 6 + Math.floor(rnd() * 14);
    b.rect(x, 79 - h, 5, h, R('water', 1));
    if (rnd() < 0.6) b.set(x + 2, 79 - h + 3, (x + every(frame, 12)) % 7 ? R('gold', 4) : R('gold', 2));
  }
  b.vline(271, 23, 56, R('wood', 3)).hline(241, 50, 60, R('wood', 3)).hline(236, 82, 70, R('wood', 4));
  // A shelf with books and a plant.
  b.rect(150, 36, 70, 3, R('wood', 4));
  for (let x = 152, i = 0; x < 196; i++) {
    const w = 3 + (i % 3);
    const h = 10 + ((i * 5) % 7);
    const ramp = ['roofR', 'roofB', 'cloth', 'gold'][i % 4]!;
    b.rect(x, 36 - h, w, h, R(ramp, 2)).vline(x, 36 - h, h, R(ramp, 3));
    x += w + 1;
  }
  b.rect(204, 28, 10, 8, R('brick', 4)).rect(203, 27, 12, 2, R('brick', 5));
  for (const [x, y] of [[206, 20], [209, 17], [212, 21], [204, 23], [210, 24]] as const) b.ellipse(x - 2, y, 5, 6, R('leaf', 4)).set(x, y + 1, R('leaf', 6));
  // Desk, three screens of scrolling logs, their light on the wall and desk; all sized to the explorer, drawn at twice the map's scale.
  b.rect(62, 120, 176, 5, R('wood', 4)).hline(62, 120, 176, R('wood', 5)).hline(62, 124, 176, R('wood', 2));
  b.rect(66, 125, 4, 15, R('wood', 2)).rect(230, 125, 4, 15, R('wood', 2));
  [78, 130, 182].forEach((sx, k) => {
    glow(b, sx + 20, 102, 34, 0.9);
    b.rect(sx, 90, 40, 26, R('metal', 2)).rect(sx + 2, 92, 36, 20, R('neon', 0));
    b.rect(sx + 18, 116, 4, 4, R('metal', 2)).rect(sx + 14, 119, 12, 1, R('metal', 3));
    for (let i = 0; i < 5; i++) {
      const y = 93 + ((i * 4 + 20 - ((every(frame * 20, SCENE_FRAMES) + k * 7) % 20)) % 20);
      const len = 6 + ((i * 7 + k * 5) % 24);
      if (y < 111) b.hline(sx + 4, y, len, i % 5 === 3 ? R('rose', 3) : i % 2 ? R('neon', 3) : R('neon', 2));
    }
    b.set(sx + 36, 114, every(frame, 4) % 2 ? R('neon', 5) : R('neon', 2));
  });
  // A mug, still steaming.
  b.rect(214, 114, 5, 6, R('plaster', 4)).vline(214, 114, 6, R('plaster', 5)).set(219, 116, R('plaster', 3)).set(219, 117, R('plaster', 3)).hline(215, 114, 3, R('dirt', 1));
  for (let i = 0; i < 3; i++) b.set(216 + ((every(frame, 4) + i) % 2), 111 - i * 2 - (every(frame, 4) % 2), R('smoke', 6 - i));
  // The door, the hat on its peg, the lantern on the floor.
  b.rect(12, 70, 32, 70, R('wood', 1)).rect(15, 73, 26, 67, R('wood', 3));
  b.rect(18, 77, 20, 24, R('wood', 2)).rect(18, 106, 20, 30, R('wood', 2)).set(37, 108, R('gold', 4)).set(37, 109, R('gold', 5));
  b.set(50, 86, R('metal', 5)).rect(45, 81, 12, 3, R('dirt', 3)).rect(47, 76, 8, 5, R('dirt', 2)).hline(47, 80, 8, R('crimson', 3)).hline(45, 81, 12, R('dirt', 4));
  b.rect(50, 130, 7, 9, R('metal', 3)).rect(52, 132, 3, 5, every(frame, 3) % 5 ? R('gold', 4) : R('gold', 5)).hline(51, 129, 5, R('metal', 4)).hline(50, 138, 7, R('metal', 2));
  glow(b, 53, 134, 10, 0.8, 0.6);
  // The engineer, seen from behind, before the screens.
  // A slow breath: in for most of two seconds, out for the rest.
  const hero = twice(buildHero().idle.up[every(frame, 12) % 2]!);
  b.blit(hero, 150 - hero.width / 2, floor + 12 - hero.height);
  return b;
}

/** A sprite at twice its size, every pixel a 2 × 2 block. */
function twice(s: PixelBuffer): PixelBuffer {
  const b = new PixelBuffer(s.width * 2, s.height * 2);
  for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) if (s.isSolid(x, y)) b.rect(x * 2, y * 2, 2, 2, s.get(x, y));
  return b;
}

/** 5 — the Chronicler and the journal, which writes itself a line at a time. */
function journal(frame: number): PixelBuffer {
  const b = new PixelBuffer(SCENE_W, SCENE_H);
  const floor = 150;
  b.rect(0, 0, SCENE_W, floor, R('violet', 1));
  const spines = ['roofR', 'roofB', 'cloth', 'gold', 'violet', 'crimson', 'wheat'] as const;
  const rnd = mulberry32(5);
  for (const sy of [10, 46, 82]) {
    b.rect(0, sy, SCENE_W, 26, R('wood', 1));
    b.rect(0, sy + 26, SCENE_W, 4, R('wood', 3)).hline(0, sy + 26, SCENE_W, R('wood', 5)).hline(0, sy + 29, SCENE_W, R('wood', 1));
    for (let x = 4; x < SCENE_W - 6; ) {
      const w = 3 + Math.floor(rnd() * 4);
      const h = 16 + Math.floor(rnd() * 9);
      const ramp = spines[Math.floor(rnd() * spines.length)]!;
      if (rnd() < 0.08) {
        // A book leaning on its neighbour.
        line(b, x, sy + 25, x + 5, sy + 26 - h + 2, R(ramp, 3));
        line(b, x + 1, sy + 25, x + 6, sy + 26 - h + 2, R(ramp, 2));
        x += 7;
        continue;
      }
      b.rect(x, sy + 26 - h, w, h, R(ramp, 2)).vline(x, sy + 26 - h, h, R(ramp, 3));
      if (h > 20) b.hline(x, sy + 26 - h + 3, w, R('gold', 3));
      x += w + (rnd() < 0.15 ? 6 : 1);
    }
  }
  for (const x of [0, 106, 212, 318]) b.rect(x, 0, 2, floor, R('wood', 2));
  b.rect(0, floor, SCENE_W, SCENE_H - floor, R('wood', 1)).hline(0, floor, SCENE_W, R('wood', 3));
  for (let y = floor + 7; y < SCENE_H; y += 7) b.hline(0, y, SCENE_W, R('wood', 0));
  // A rug before the lectern.
  b.ellipse(84, floor + 8, 152, 22, R('crimson', 2)).ellipse(92, floor + 11, 136, 16, R('crimson', 3));
  b.ellipse(120, floor + 14, 80, 8, R('gold', 2));
  // Lectern and the open book.
  b.rect(146, 126, 28, 26, R('wood', 3)).rect(150, 126, 20, 26, R('wood', 2)).rect(138, 120, 44, 6, R('wood', 4));
  b.rect(152, 132, 16, 10, R('wood', 1)).rect(154, 134, 12, 6, R('gold', 2));
  b.rect(142, 150, 36, 3, R('wood', 3));
  b.rect(118, 100, 84, 22, R('plaster', 4)).rect(120, 102, 38, 18, R('plaster', 5)).rect(162, 102, 38, 18, R('plaster', 5));
  b.vline(160, 100, 22, R('plaster', 2)).hline(118, 121, 84, R('dirt', 2)).vline(159, 102, 18, R('plaster', 3));
  const lines = every(frame, 6) + 1;
  for (let i = 0; i < 8 && i < lines; i++) {
    const right = i >= 4;
    const y = 105 + (i % 4) * 4;
    b.hline(right ? 165 : 123, y, i === lines - 1 ? 16 : 32, R('ink', 1));
  }
  if (lines <= 8) {
    const i = lines - 1;
    b.set((i >= 4 ? 165 : 123) + 17, 104 + (i % 4) * 4, R('gold', 6));
  }
  glow(b, 160, 110, 34, 0.9, 0.7);
  // Motes of gold rising from the page.
  for (let i = 0; i < 6; i++) {
    const t = (every(frame, 3) + i * 3) % 8;
    b.set(132 + i * 11 + (t % 2), 98 - t * 3, R('gold', t < 4 ? 6 : 4));
  }
  // Candles either side.
  for (const cx of [104, 214]) {
    b.rect(cx, 108, 4, 14, R('plaster', 5)).vline(cx + 3, 108, 14, R('plaster', 3)).rect(cx - 2, 122, 8, 2, R('gold', 2));
    const tall = (every(frame, 2) + cx) % 3 === 0;
    b.rect(cx + 1, tall ? 102 : 104, 2, tall ? 6 : 4, R('gold', 5)).set(cx + 1, 107, R('molten', 4));
    glow(b, cx + 2, 104, 20, 1);
  }
  const keeper = twice(chronicler(CHRONICLER_LOOP[every(frame, 3)]!));
  b.blit(keeper, 228, floor + 4 - keeper.height);
  return b;
}

/** 6 — the explorer on the road at dusk; ahead, the first camp's fire is lit. */
function road6(frame: number): PixelBuffer {
  const b = new PixelBuffer(SCENE_W, SCENE_H);
  const horizon = 104;
  sky(b, [[R('violet', 1), 0], [R('violet', 2), 36], [R('rose', 1), 66], [R('rose', 2), 84], [R('molten', 3), 96]], horizon);
  stars(b, every(frame, 6), 34, 26, 61);
  // Far off, the six worlds, small against the last light.
  [40, 92, 140, 196, 246, 290].forEach((cx, i) => {
    const s = rimmed(half(half(landmarks(0)[i]!)), R('violet', 3), R('rose', 2));
    stand(b, s, cx, horizon - 3);
  });
  hills(b, horizon - 6, horizon + 1, 8, R('violet', 3), 1, R('rose', 2));
  hills(b, horizon, horizon + 1, 4, R('violet', 2), 4, R('violet', 3));
  for (let y = horizon; y < SCENE_H; y++) {
    const band = Math.min(4, 1 + Math.floor((y - horizon) / 18));
    if (band > 1 && (y - horizon) % 18 < 2) b.dither(0, y, SCENE_W, 1, R('grass', band), R('grass', band - 1));
    else b.hline(0, y, SCENE_W, R('grass', band));
  }
  tufts(b, 0, horizon + 8, SCENE_W, SCENE_H - horizon, 'grass', 3, 140, 9);
  const tree = (v: number) => pine(v);
  b.blit(tree(0), 6, 92).blit(tree(1), 26, 104).blit(tree(1).flipX(), 282, 90).blit(tree(0).flipX(), 262, 108);
  road(b, horizon, SCENE_H, 3, 30, 160, 'dirt', 4, 4);
  const fire = W1.camp(true, every(frame, 2) % 4);
  b.blit(fire, 134, horizon + 6 - fire.height);
  glow(b, 166, horizon + 2, 40 + (every(frame, 3) % 2) * 4, 1.2, 0.6);
  // Fireflies along the road.
  const rnd = mulberry32(8);
  for (let i = 0; i < 10; i++) {
    const x = Math.floor(rnd() * SCENE_W);
    const y = horizon + 12 + Math.floor(rnd() * 60);
    const f = every(frame, 4);
    if ((i + f) % 4 !== 0) b.set(x + ((f + i) % 3) - 1, y - (f % 2), R('gold', 5));
  }
  const hero = buildHero().walk.up[every(frame, 3) % 4]!;
  b.blit(hero, 151, SCENE_H - 4 - hero.height);
  return b;
}

const SCENES: readonly ((frame: number) => PixelBuffer)[] = [gate, worlds, guardians, engineer, journal, road6];

/** Scene `i` (0–5) at a frame of its loop. */
export function prologueScene(i: number, frame: number): PixelBuffer {
  const paint = SCENES[i];
  if (!paint) throw new Error(`No prologue scene ${i}`);
  return paint(((frame % SCENE_FRAMES) + SCENE_FRAMES) % SCENE_FRAMES);
}

export const PROLOGUE_SCENES = SCENES.length;
