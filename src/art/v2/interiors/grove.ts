import type { Interior, Rect } from '../../../content/interiors';
import { bayer } from '../../noise';
import { PixelBuffer } from '../../pixel';
import type { Light } from '../compose';
import { line, R } from '../kit';
import type { InteriorArt, InteriorProp } from './library';

/**
 * The Lantern Grove (docs/proposals/w2-camp-adaptive.md, §5 and §6; ADR 0027).
 *
 * Stage 1: the blockout. Flat colours only, to check the composition in the
 * game before the final art. A clearing at the edge of the neural forest at
 * dusk: a violet sky behind a line of synapse trees closes the north, with
 * the First Lantern (one lantern, two roots) and the Twin Lanterns (two
 * lanterns feeding a third) among them; forest closes the sides and the
 * south, where the trail from the Guardian's gate opens. Glowing roots cross
 * the dark floor from lantern to lantern, and the campfire, the Embers, sits
 * in the middle with the trail running to it.
 *
 * The fire's warm light and the lanterns' cyan glow are the local lights.
 * Every piece of furniture is drawn at its point's box (interiors.ts), so the
 * art and the stage line up.
 */
const FIRE = [255, 170, 90] as const;
const LANTERN = [110, 235, 225] as const;
const DUSK = [170, 140, 230] as const;

/** A deterministic 0..1 value per cell. */
const hash = (x: number, y: number, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

function prop(r: Rect, baseY: number, paint: (b: PixelBuffer) => void): InteriorProp {
  const buf = new PixelBuffer(r.w, r.h);
  paint(buf);
  return { buf, x: r.x, y: r.y, baseY };
}

/** Darken softly under something standing. */
function shadow(b: PixelBuffer, x: number, y: number, w: number, h: number): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  for (let yy = Math.floor(y); yy < y + h; yy++)
    for (let xx = Math.floor(x); xx < x + w; xx++) if (((xx + 0.5 - cx) / (w / 2)) ** 2 + ((yy + 0.5 - cy) / (h / 2)) ** 2 <= 1) b.shift(xx, yy, -1);
}

/** A lantern 5 wide and 7 tall hanging from (x, y): a cap, a glass lit cyan (or dark), a base. */
function lantern(b: PixelBuffer, x: number, y: number, lit: boolean): void {
  b.set(x + 2, y, R('metal', 3));
  b.hline(x + 1, y + 1, 3, R('metal', 4));
  b.rect(x, y + 2, 5, 4, R('metal', 2));
  b.rect(x + 1, y + 2, 3, 4, lit ? R('neon', 5) : R('stone', 2));
  if (lit) b.set(x + 2, y + 3, R('neon', 6));
  b.hline(x, y + 6, 5, R('metal', 3));
}

/** A synapse tree: a dark trunk that forks into dendrite branches, under a violet crown. */
function synapseTree(b: PixelBuffer, cx: number, top: number, foot: number, crown: number, seed: number): void {
  for (let y = top + crown - 2; y < foot; y++) {
    const w = y > foot - 4 ? 6 : 4;
    b.hline(cx - (w >> 1), y, w, R('wood', y > foot - 4 ? 1 : 2));
    b.set(cx + (w >> 1) - 1, y, R('wood', 3));
  }
  // Roots splaying at the foot.
  line(b, cx - 3, foot - 1, cx - 7, foot + 1, R('wood', 1));
  line(b, cx + 2, foot - 1, cx + 6, foot + 1, R('wood', 1));
  // The crown, a ragged violet mass, lighter on the side of the sky.
  for (let y = top; y < top + crown; y++)
    for (let x = cx - 12; x <= cx + 12; x++) {
      const d = ((x - cx) / 12) ** 2 + ((y - top - crown / 2) / (crown / 2)) ** 2;
      if (d > 1 - hash(x >> 1, y >> 1, seed) * 0.25) continue;
      b.set(x, y, R('violet', y < top + crown / 3 ? 3 : d > 0.6 ? 1 : 2));
    }
}

// ── The sky, the tree line and the floor ───────────────────────────────────

function sky(b: PixelBuffer, d: Interior): void {
  const bands: readonly [number, string, number][] = [
    [0, 'violet', 1],
    [10, 'violet', 2],
    [20, 'violet', 3],
    [28, 'rose', 1],
  ];
  for (let y = 0; y < 34; y++) {
    let k = 0;
    while (k + 1 < bands.length && y >= bands[k + 1]![0]) k++;
    const [, ramp, step] = bands[k]!;
    b.hline(0, y, d.width, R(ramp, step));
  }
  // A few early stars.
  for (let i = 0; i < 14; i++) b.set(Math.floor(hash(i, 1, 9) * d.width), Math.floor(hash(i, 2, 9) * 16), R('violet', 6));
}

/** The forest wall to the north, behind the points' trees: a dark mass of trunks and crowns. */
function treeLine(b: PixelBuffer, d: Interior): void {
  for (let x = 0; x < d.width; x++) {
    const top = 18 + Math.floor(hash(x >> 3, 0, 4) * 10);
    for (let y = top; y < 54; y++) b.set(x, y, R(y < top + 3 ? 'violet' : 'pine', y < top + 3 ? 1 : 0));
  }
  for (let i = 0; i < 18; i++) {
    const x = 6 + Math.floor(i * 18.4);
    b.rect(x, 30 + Math.floor(hash(i, 5, 4) * 6), 3, 24, R('wood', 0));
  }
}

const TRAIL = 'dirt';

function ground(b: PixelBuffer, d: Interior): void {
  for (let y = 54; y < d.height; y++)
    for (let x = 0; x < d.width; x++) {
      const n = hash(x >> 2, y >> 2, 11);
      b.set(x, y, R('pine', n < 0.2 ? 1 : n > 0.85 ? 3 : 2));
    }
  // The trail from the south opening to the fire, worn wider towards the opening, its edges ragged.
  for (let y = 142; y < d.height; y++) {
    const half = 8 + (y - 142) / 6;
    for (let x = Math.floor(168 - half - 2); x < 168 + half + 2; x++) {
      const edge = Math.abs(x + 0.5 - 168) > half;
      if (edge ? bayer(x, y) < 0.4 : bayer(x, y) < 0.9) b.set(x, y, R(TRAIL, y > 170 ? 2 : 1));
    }
  }
}

/** Glowing roots, the axons of the floor, from each lantern tree towards the fire. */
function roots(b: PixelBuffer): void {
  const paths: readonly (readonly [number, number, number, number])[] = [
    [118, 56, 148, 126],
    [228, 56, 188, 126],
    [212, 56, 244, 56],
    [46, 56, 118, 58],
    [292, 56, 228, 58],
  ];
  for (const [x0, y0, x1, y1] of paths) {
    line(b, x0, y0, x1, y1, R('neon', 3));
    line(b, x0, y0 + 1, x1, y1 + 1, R('neon', 1));
  }
}

/** The forest closing the sides and the south, and the four thickets that round the clearing. */
function walls(b: PixelBuffer, d: Interior): void {
  for (const s of d.solid.slice(1, 9))
    for (let y = s.y; y < s.y + s.h; y++)
      for (let x = s.x; x < s.x + s.w; x++) b.set(x, y, R('pine', hash(x >> 1, y >> 1, 3) < 0.3 ? 1 : 0));
}

// ── The points ───────────────────────────────────────────────────────────────

const firstLantern = (w: number, h: number) => (b: PixelBuffer) => {
  synapseTree(b, w / 2, 0, h, 22, 1);
  // One branch reaching out, with the lantern hanging from it, lit.
  line(b, w / 2 + 2, 26, w / 2 + 12, 22, R('wood', 2));
  lantern(b, w / 2 + 10, 23, true);
};

const twinLanterns = (w: number, h: number) => (b: PixelBuffer) => {
  synapseTree(b, w / 2, 0, h, 22, 2);
  // Two lanterns on the lower branches feed a third, higher up.
  line(b, w / 2 - 2, 30, w / 2 - 16, 26, R('wood', 2));
  line(b, w / 2 + 2, 30, w / 2 + 16, 26, R('wood', 2));
  lantern(b, w / 2 - 19, 27, true);
  lantern(b, w / 2 + 14, 27, true);
  lantern(b, w / 2 - 2, 14, true);
  line(b, w / 2 - 15, 27, w / 2, 20, R('neon', 3));
  line(b, w / 2 + 15, 27, w / 2 + 2, 20, R('neon', 3));
};

const embers = (w: number, h: number) => (b: PixelBuffer) => {
  // A ring of stones round the fire, logs crossed in it, and the flames.
  b.ellipse(2, h - 20, w - 4, 18, R('stone', 3));
  b.ellipse(6, h - 17, w - 12, 12, R('ink', 1));
  line(b, 12, h - 8, w - 12, h - 14, R('wood', 3));
  line(b, 12, h - 14, w - 12, h - 8, R('wood', 2));
  for (let y = 4; y < h - 10; y++) {
    const half = Math.max(0, (y - 4) / 2.2);
    for (let x = Math.floor(w / 2 - half); x < w / 2 + half; x++) b.set(x, y, R('molten', y < 10 ? 7 : y < 16 ? 6 : 5));
  }
};

const hollowLog = (w: number, h: number) => (b: PixelBuffer) => {
  // A great hollow trunk set on its side, scrolls and books inside.
  b.ellipse(0, 10, w, h - 10, R('wood', 2));
  b.ellipse(6, 16, w - 12, h - 22, R('wood', 0));
  for (let i = 0; i < 6; i++) b.rect(10 + i * 5, h - 18, 4, 8, R(['crimson', 'roofB', 'wheat', 'cloth', 'violet', 'gold'][i]!, 3));
};

const fireflyBench = (w: number, h: number) => (b: PixelBuffer) => {
  // A split-log bench and a jar of fireflies on it.
  b.rect(0, h - 12, w, 6, R('wood', 3));
  b.hline(0, h - 12, w, R('wood', 4));
  b.rect(4, h - 6, 4, 6, R('wood', 1));
  b.rect(w - 8, h - 6, 4, 6, R('wood', 1));
  b.rect(w / 2 - 3, h - 22, 7, 10, R('neon', 1));
  for (const [x, y] of [
    [1, 3],
    [4, 6],
    [2, 8],
  ] as const)
    b.set(w / 2 - 3 + x, h - 22 + y, R('gold', 5));
};

const stumpDesk = (w: number, h: number) => (b: PixelBuffer) => {
  // A broad stump with an open journal and an inkwell.
  b.ellipse(0, h - 20, w, 10, R('wood', 4));
  b.rect(2, h - 15, w - 4, 15, R('wood', 2));
  b.rect(10, h - 20, 16, 6, R('plaster', 4));
  b.vline(18, h - 20, 6, R('plaster', 2));
  b.rect(29, h - 19, 3, 3, R('ink', 1));
};

const echoHollow = (w: number, h: number) => (b: PixelBuffer) => {
  synapseTree(b, w / 2, 0, h, 20, 3);
  // A hollow in the trunk where a voice comes back.
  b.rect(w / 2 - 5, h - 20, 10, 14, R('wood', 1));
  b.ellipse(w / 2 - 4, h - 19, 8, 12, R('ink', 0));
};

const campBanner = (w: number, h: number) => (b: PixelBuffer) => {
  // The checkpoint's banner pole, its flag violet with a cyan neuron.
  b.rect(w / 2 - 1, 0, 2, h, R('wood', 3));
  b.rect(w / 2 + 1, 4, 12, 14, R('violet', 3));
  b.set(w / 2 + 7, 10, R('neon', 5));
  line(b, w / 2 + 3, 8, w / 2 + 7, 10, R('neon', 4));
  line(b, w / 2 + 3, 14, w / 2 + 7, 10, R('neon', 4));
  b.rect(w / 2 - 6, h - 6, 12, 6, R('stone', 3));
};

export function buildGrove(d: Interior): InteriorArt {
  const b = new PixelBuffer(d.width, d.height);
  sky(b, d);
  treeLine(b, d);
  ground(b, d);
  roots(b);
  walls(b, d);

  const box = (id: string) => d.points.find((p) => p.id === id)!.box;
  const props: InteriorProp[] = [];
  const at = (id: string, paint: (w: number, h: number) => (q: PixelBuffer) => void, shade = true) => {
    const r = box(id);
    if (shade) shadow(b, r.x - 2, r.y + r.h - 5, r.w + 4, 9);
    props.push(prop(r, r.y + r.h, paint(r.w, r.h)));
  };
  at('first-lantern', firstLantern, false);
  at('twin-lanterns', twinLanterns, false);
  at('hollow-log', hollowLog, false);
  at('echo-hollow', echoHollow, false);
  at('embers', embers);
  at('firefly-bench', fireflyBench);
  at('stump-desk', stumpDesk);
  at('camp-banner', campBanner);
  // The Lamplighter's own shadow, where they stand.
  shadow(b, 160, 80, 16, 6);

  const fire = box('embers');
  const first = box('first-lantern');
  const twins = box('twin-lanterns');
  const flame = { x: fire.x + fire.w / 2, y: fire.y + 14, radius: 90, intensity: 0.55, color: FIRE };
  const lights: Light[] = [
    // Dusk from the sky over the whole clearing, the fire, and the lit lanterns.
    { x: 168, y: 0, radius: 240, intensity: 0.22, color: DUSK },
    flame,
    { x: first.x + first.w / 2 + 12, y: first.y + 26, radius: 46, intensity: 0.45, color: LANTERN },
    { x: twins.x + twins.w / 2, y: twins.y + 24, radius: 56, intensity: 0.45, color: LANTERN },
  ];
  return { base: b, props, lights, flicker: [flame], grade: { ambient: -1, tint: [0.97, 0.96, 1.06], lightSteps: 2, glow: 0.18 } };
}

// ── The Lamplighter (18×28), a stand-in until stage 4 ───────────────────────

/** A hooded keeper of lanterns: a dark cloak, a lighting pole with a cyan tip, wicks at the belt. */
const LEGEND: Readonly<Record<string, readonly [string, number]>> = {
  k: ['ink', 1], h: ['skin', 2], H: ['skin', 3], E: ['ink', 0], c: ['violet', 1], C: ['violet', 2],
  n: ['neon', 4], N: ['neon', 6], w: ['wood', 3], m: ['wheat', 3],
};

const STAND = [
  '..............kNk.',
  '..............knk.',
  '.......kkk.....w..',
  '......kcCck....w..',
  '.....kcCCcck...w..',
  '.....kcHHHck...w..',
  '.....kHEHEhk...w..',
  '.....kcHHHck...w..',
  '....kccCCCcck..w..',
  '...kcCCCCCCcck.w..',
  '...kcCCCCCCcckhw..',
  '...kcCCCCCCcckHk..',
  '...kcCmmmmmcck.w..',
  '...kcCCmCmCcck.w..',
  '...kcCCCCCCcck.w..',
  '...kcCCCCCCcck.w..',
  '...kcCCCCCCcck.w..',
  '...kcCCCCCCcck.w..',
  '...kcCCCCCCcck.w..',
  '...kcCCCCCCcck.w..',
  '...kcCCCCCCcck.w..',
  '...kcCCCCCCcck.w..',
  '....kcCCCCCck..w..',
  '....kcCCCCCck..w..',
  '....kccccccck..w..',
  '.....kk...kk...w..',
  '....kkk...kkk..w..',
  '...............w..',
];

function grid(rows: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(18, 28);
  rows.forEach((row, y) => {
    if (row.length !== 18) throw new Error(`lamplighter row ${y} is ${row.length} wide`);
    [...row].forEach((ch, x) => {
      const ink = LEGEND[ch];
      if (ink) b.set(x, y, R(ink[0], ink[1]));
    });
  });
  return b;
}

/** Idle frames for the stand-in: standing and blinking (stage 4 brings the four poses). */
export function lamplighterFrames(): PixelBuffer[] {
  const blink = STAND.map((r, i) => (i === 6 ? '.....kHHHHhk...w..' : r));
  return [STAND, STAND, STAND, blink].map(grid);
}
