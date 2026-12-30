import type { Interior, Rect } from '../../../content/interiors';
import { bayer, fbm, hash2, valueNoise } from '../../noise';
import { PixelBuffer } from '../../pixel';
import type { Light } from '../compose';
import { blob, clump, finish, line, R, tube } from '../kit';
import type { InteriorArt, InteriorProp } from './library';

/**
 * The Caravan Rest (docs/proposals/w3-camp-adaptive.md §5 and §6; ADR 0037).
 *
 * A caravan's camp on the sand, in the last hour of sun. The city of scribes
 * stands on the horizon in its own haze, the sun going down beside it, so
 * every shadow in the camp falls long and to the south-west. The great striped
 * tent closes the north, open to the camp, its carpets, cushions and brass
 * lanterns glowing inside; the fire burns in the middle of the floor. What
 * goes to the oracles is written, weighed and loaded here.
 *
 * What moves: the fire and its sparks, the lanterns, the beam of the Toll
 * Scale, the banner, the water in the well and the camel, which chews. Every
 * piece of furniture is drawn at its point's box (interiors.ts).
 */
const FIRE = [255, 165, 85] as const;
const SUN = [255, 205, 135] as const;
const LAMP = [255, 195, 105] as const;

/** A step of a ramp, never below 0 (a negative step would count from the light end). */
const S = (ramp: string, step: number) => R(ramp, Math.max(0, Math.floor(step)));
const inEllipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;

/** Where the sand meets the horizon, and where the tent's floor ends. */
const HORIZON = 44;
const EDGE = 58;
const SUN_AT = { x: 322, y: 32 } as const;

// ── The sky and the city ──────────────────────────────────────────────────

function sky(b: PixelBuffer, d: Interior): void {
  const bands = [S('rose', 3), S('roofR', 5), S('molten', 5), S('gold', 4), S('gold', 5)];
  for (let y = 0; y < HORIZON; y++)
    for (let x = 0; x < d.width; x++) {
      // The bands bend round the sun, so the light has a side.
      const near = Math.hypot((x - SUN_AT.x) / 5.5, y - SUN_AT.y);
      const t = Math.max(0, Math.min(bands.length - 1.01, 4.3 - near / 13 + (y / HORIZON) * 1.6 - 0.6));
      b.set(x, y, bands[Math.floor(t) + (t % 1 > 0.2 + bayer(x, y) * 0.6 ? 1 : 0)]!);
    }
  // Long flat clouds, lit from below.
  for (const [cx, cy, w] of [[40, 9, 46], [18, 17, 30], [96, 5, 34], [300, 8, 52], [352, 15, 40], [286, 19, 26]] as const)
    for (let x = -w; x <= w; x++) {
      const h = (1 - (x / w) ** 2) * (1.2 + valueNoise(cx + x, cy, 9, 4) * 3);
      for (let y = 0; y < h; y++) b.set(cx + x, cy - y, y < 1 ? S('gold', 5) : S('roofR', 6));
    }
  for (let y = -11; y <= 11; y++)
    for (let x = -11; x <= 11; x++) {
      const r = Math.hypot(x + 0.5, y + 0.5);
      if (r < 11 && SUN_AT.y + y < HORIZON) b.set(SUN_AT.x + x, SUN_AT.y + y, r < 8.6 ? S('gold', 6) : S('molten', 7));
    }
}

/** A tower of the city: its cap (a dome, a spire or a flat roof), its lit side to the sun. */
function tower(b: PixelBuffer, x: number, w: number, h: number, cap: 'dome' | 'spire' | 'flat', tone: number): void {
  const top = HORIZON + 2 - h;
  const lit = x < SUN_AT.x ? 1 : -1;
  for (let i = 0; i < w; i++) b.vline(x + i, top, h, S('brick', tone + ((lit > 0 ? i > w * 0.6 : i < w * 0.4) ? 1 : 0)));
  if (cap === 'dome') {
    const r = w / 2 + 0.6;
    for (let yy = -Math.ceil(r * 1.25); yy < 0; yy++)
      for (let xx = -Math.ceil(r); xx <= r; xx++) {
        if ((xx / r) ** 2 + (yy / (r * 1.25)) ** 2 > 1) continue;
        b.set(Math.round(x + w / 2 + xx - 0.5), top + yy, S('lagoon', xx * lit > r * 0.25 ? 5 : xx * lit > -r * 0.4 ? 4 : 3));
      }
    b.vline(Math.round(x + w / 2 - 0.5), top - Math.ceil(r * 1.25) - 2, 3, S('gold', 3));
  } else if (cap === 'spire') {
    for (let yy = 0; yy < 7; yy++) b.hline(Math.round(x + (yy * w) / 14), top - yy, Math.max(1, Math.round(w - (yy * w) / 7)), S('roofR', 3 + (yy > 3 ? 1 : 0)));
    b.vline(Math.round(x + w / 2), top - 9, 3, S('gold', 3));
  } else for (let i = 0; i < w; i += 2) b.set(x + i, top - 1, S('brick', tone + 1));
  for (let yy = top + 3; yy < HORIZON - 1; yy += 4) for (let xx = x + 2; xx < x + w - 1; xx += 3) if (hash2(xx, yy, 6) > 0.5) b.set(xx, yy, S('gold', 5)).set(xx, yy + 1, S('gold', 3));
}

function city(b: PixelBuffer, d: Interior): void {
  // The far wall, in haze, then the towers in front of it.
  for (let x = 0; x < d.width; x++) {
    const h = 4 + Math.floor(valueNoise(x >> 3, 0, 2, 7) * 6);
    b.vline(x, HORIZON - h, h, S('brick', 6));
  }
  const caps = ['flat', 'dome', 'flat', 'spire', 'dome'] as const;
  for (const [from, to, seed] of [[0, 106, 1], [280, 312, 2], [334, 384, 3]] as const) {
    let x = from;
    for (let i = 0; x < to; i++) {
      const w = 5 + Math.floor(hash2(i, seed, 8) * 8);
      tower(b, x, w, 7 + Math.floor(hash2(i, seed, 9) * 13), caps[Math.floor(hash2(i, seed, 10) * caps.length)]!, 4 + (i % 2));
      x += w + Math.floor(hash2(i, seed, 11) * 4);
    }
  }
  // The dunes between the city and the camp.
  for (let x = 0; x < d.width; x++) {
    const y = HORIZON - 1 + Math.sin(x / 31) * 2 + Math.sin(x / 13 + 2) * 1.2;
    for (let yy = Math.floor(y); yy < HORIZON + 8; yy++) b.set(x, yy, S('sand', yy < y + 1 ? 5 : yy < y + 3 ? 4 : 3));
  }
}

// ── The sand ──────────────────────────────────────────────────────────────

/** How trodden a spot is: the trail from the south, the ring round the fire, and the way to the tent. */
function trodden(x: number, y: number): number {
  const wander = Math.sin(y / 15) * 4;
  const trail = y > 128 ? 1 - Math.abs(x - 192 - wander) / 17 : -1;
  const ring = 1.25 - Math.hypot((x - 192) / 52, (y - 134) / 27);
  const north = y < 128 ? 1 - Math.abs(x - 192 + wander) / 21 : -1;
  return Math.max(trail, Math.min(0.75, ring), north) + (valueNoise(x, y, 7, 21) - 0.5) * 0.7;
}

function sand(b: PixelBuffer, d: Interior): void {
  for (let y = HORIZON + 3; y < d.height; y++)
    for (let x = 0; x < d.width; x++) {
      const broad = fbm(x, y * 1.7, 58, 20);
      const worn = trodden(x, y);
      let v = 3.45 + (broad - 0.5) * 1.5 - Math.max(0, (y - 150) / 190);
      // The wind's ripples: a lit crest and its shade, broken up, and trodden flat where people walk.
      const phase = y * 0.27 + x * 0.035 + fbm(x, y, 46, 22) * 7;
      const cut = phase % 1;
      const where = fbm(x + 90, y * 2, 34, 23);
      if (worn < 0.12 && where > 0.46) v += cut < 0.17 ? 0.85 : cut < 0.38 ? -0.55 : 0;
      if (worn > 0.25) v -= 0.6 + (worn > 0.6 ? 0.25 : 0);
      b.set(x, y, S('sand', Math.max(1, Math.min(5, v + (bayer(x, y) - 0.5) * 0.34))));
    }
  // Footprints along the trail, and the camel's round ones coming in from the east.
  for (let i = 0; i < 15; i++) {
    const y = 218 - i * 5;
    const x = Math.round(192 + Math.sin(y / 15) * 4 + (i % 2 ? 4 : -5));
    b.rect(x, y, 2, 3, S('sand', 1)).set(x + 2, y + 1, S('sand', 4));
  }
  for (let i = 0; i < 9; i++) {
    const x = 368 - i * 8;
    const y = Math.round(118 + Math.sin(i * 1.1) * 2 + (i % 2) * 5 + i * 0.6);
    b.ellipse(x, y, 4, 3, S('sand', 2)).set(x + 1, y + 1, S('sand', 1)).hline(x, y + 3, 4, S('sand', 5));
  }
  // Pebbles and dry tufts, away from where people walk.
  for (let i = 0; i < 90; i++) {
    const x = 14 + Math.floor(hash2(i, 1, 24) * (d.width - 28));
    const y = 62 + Math.floor(hash2(i, 2, 24) * 146);
    if (trodden(x, y) > 0) continue;
    if (i % 3) b.set(x, y, S('sand', 5)).set(x + 1, y, S('sand', 2)).set(x, y + 1, S('sand', 1));
    else for (const [dx, h] of [[0, 3], [1, 5], [2, 4], [4, 3]] as const) line(b, x + 2, y + 2, x + dx, y + 2 - h, S('wheat', dx === 1 ? 4 : 2));
  }
}

/** The camp's edges: sandstone outcrops, dry bushes and a jar or two between them. */
function edges(b: PixelBuffer, d: Interior): void {
  const rock = (x: number, y: number, w: number, h: number, seed: number) => {
    for (let i = 0; i < w * 1.5; i++) b.shift(Math.round(x - 5 + i * 0.9), Math.round(y + h - 1 + (i % 2)), -1);
    blob(b, x, y, w, h, 'sand', 2);
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (inEllipse(xx, yy, x + w / 2, y + h / 2, w / 2, h / 2) && (yy + Math.floor(valueNoise(xx, yy, 5, seed) * 4)) % 5 === 0) b.shift(xx, yy, -1);
  };
  const bush = (x: number, y: number, r: number, seed: number) => {
    clump(b, x, y, r, 'leaf', 2, seed);
    clump(b, x + r * 0.7, y + r * 0.4, r * 0.7, 'leaf', 3, seed + 1);
    for (const dx of [-4, -1, 3]) line(b, Math.round(x + dx), Math.round(y - r + 3), Math.round(x + dx * 1.6), Math.round(y - r - 3), S('wheat', 3));
  };
  for (const [side, seed] of [[0, 30], [1, 31]] as const) {
    let y = 60;
    for (let i = 0; y < d.height - 8; i++) {
      const w = 11 + Math.floor(hash2(i, seed, 32) * 8);
      const h = 10 + Math.floor(hash2(i, seed, 33) * 9);
      const x = side ? d.width - 10 + Math.floor(hash2(i, seed, 34) * 3) - (w > 15 ? 2 : 0) : 10 - w - Math.floor(hash2(i, seed, 34) * 3) + (w > 15 ? 2 : 0);
      if (hash2(i, seed, 35) > 0.42) rock(x, y, w, h, i + seed);
      else bush(side ? d.width - 4 : 4, y + 6, 6, i * 3 + seed);
      y += h - 1 + Math.floor(hash2(i, seed, 36) * 4);
    }
  }
  for (let x = -4, i = 0; x < d.width; i++) {
    const w = 13 + Math.floor(hash2(i, 5, 37) * 13);
    if (x + w < 176 || x > 208) {
      if (hash2(i, 6, 37) > 0.36) rock(x, d.height - 9 - Math.floor(hash2(i, 7, 37) * 3), w, 15, i + 60);
      else bush(x + w / 2, d.height - 4, 6, i * 5);
    }
    x += w - 1;
  }
}

/** A long evening shadow, thrown to the south-west by whatever stands there. */
function cast(b: PixelBuffer, buf: PixelBuffer, x: number, y: number, baseY: number, reach = 1): void {
  const dark = new Set<number>();
  for (let yy = 0; yy < buf.height; yy++)
    for (let xx = 0; xx < buf.width; xx++) {
      if (!buf.isSolid(xx, yy)) continue;
      const h = baseY - (y + yy);
      if (h < 0) continue;
      const gx = Math.round(x + xx - h * 0.85 * reach);
      const gy = Math.round(baseY - 1 + h * 0.2 * reach);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]] as const) if (gx + dx >= 0 && gx + dx < b.width && gy + dy < b.height) dark.add((gy + dy) * b.width + gx + dx);
    }
  for (const i of dark) b.shift(i % b.width, Math.floor(i / b.width), -1);
}

// ── The tent ──────────────────────────────────────────────────────────────

const TENT = { x: 100, w: 184, eave: 23 } as const;
const PEAKS = [150, 234] as const;
/** The top of the cloth: it climbs to the two poles and sags between them. */
function crest(x: number): number {
  const [p, q] = PEAKS;
  if (x < p) return 2 + ((p - x) / (p - TENT.x)) ** 0.75 * (TENT.eave - 2);
  if (x > q) return 2 + ((x - q) / (TENT.x + TENT.w - q)) ** 0.75 * (TENT.eave - 2);
  return 2 + Math.sin(((x - p) / (q - p)) * Math.PI) ** 0.8 * 7;
}

const curtain = (b: PixelBuffer, from: number, dir: 1 | -1) => {
  for (let y = TENT.eave; y < EDGE + 1; y++) {
    // Tied back a third of the way up from the ground: full above, gathered at the tie, loose below.
    const t = (y - TENT.eave) / (EDGE - TENT.eave);
    const w = t < 0.62 ? 20 - t * 17 : 9.5 + (t - 0.62) * 14;
    for (let i = 0; i < w; i++) {
      const u = i / w;
      const fold = Math.sin(u * 15 + (t < 0.62 ? t * 2 : 1));
      const gold = Math.floor(u * 5) % 2 === 1;
      b.set(from + i * dir, y, S(gold ? 'gold' : 'crimson', (gold ? 2.4 : 2.6) + fold * 0.9 + (dir < 0 ? -0.3 : 0.4) - (i > w - 2 ? 1 : 0)));
    }
  }
  const tie = TENT.eave + Math.round((EDGE - TENT.eave) * 0.62);
  for (let i = 0; i < 11; i++) b.set(from + i * dir, tie, S('gold', 5)).set(from + i * dir, tie + 1, S('gold', 3));
  b.vline(from + 9 * dir, tie + 2, 5, S('gold', 4)).vline(from + 10 * dir, tie + 2, 4, S('gold', 2));
};

function tent(b: PixelBuffer): void {
  const right = TENT.x + TENT.w;
  // Inside: a dark hanging, warmer toward the lanterns, over a floor of carpets.
  for (let y = TENT.eave; y < 47; y++)
    for (let x = TENT.x + 5; x < right - 5; x++) {
      const warm = Math.max(0, ...[168, 216].map((l) => 1 - Math.hypot((x - l) / 40, (y - 36) / 18)));
      b.set(x, y, S('crimson', 0.55 + warm * 1.5 + (bayer(x, y) - 0.5) * 0.5));
    }
  for (let y = 47; y <= EDGE; y++)
    for (let x = TENT.x + 5; x < right - 5; x++) {
      const k = Math.floor((x - TENT.x + (y - 47) * (x < 192 ? -0.5 : 0.5)) / 46);
      const ramp = (['lagoon', 'crimson', 'violet', 'crimson'] as const)[((k % 4) + 4) % 4]!;
      const pat = (Math.abs((x % 8) - 4) + Math.abs(((y - 47) % 6) - 3)) % 5;
      b.set(x, y, y === 47 ? S('gold', 2) : y >= EDGE - 1 ? S('gold', y === EDGE ? 2 : 4) : S(ramp, pat === 0 ? 4 : pat === 2 ? 3 : 2));
    }
  // A woven map on the back wall, behind the Caravan Master: the road, its stops and the far city.
  b.rect(173, 30, 40, 17, S('gold', 2)).rect(174, 31, 38, 15, S('sand', 2));
  b.hline(174, 32, 38, S('sand', 1)).hline(174, 45, 38, S('sand', 3));
  for (let i = 0; i < 32; i++) if (i % 3) b.set(176 + i, Math.round(42 - i * 0.16 + Math.sin(i / 3.4) * 2), S('crimson', 3));
  b.rect(205, 35, 5, 4, S('lagoon', 3)).rect(206, 34, 3, 1, S('lagoon', 4)).rect(176, 38, 3, 3, S('gold', 3));
  // Cushions and jars, along the back.
  for (const [x, ramp] of [[164, 'lagoon'], [213, 'gold'], [109, 'violet'], [268, 'lagoon']] as const) blob(b, x, 44, 11, 8, ramp, 3);
  // The poles.
  for (const x of [167, 215]) b.rect(x, TENT.eave, 3, EDGE - TENT.eave, S('wood', 3)).vline(x + 2, TENT.eave, EDGE - TENT.eave, S('wood', 5)).vline(x, TENT.eave, EDGE - TENT.eave, S('wood', 1));
  curtain(b, TENT.x + 1, 1);
  curtain(b, right - 2, -1);

  // The cloth: gores from each pole, light on the side that faces the sun.
  for (let x = TENT.x; x < right; x++) {
    const top = crest(x);
    const pole = x < 192 ? PEAKS[0] : PEAKS[1];
    for (let y = Math.ceil(top); y <= TENT.eave; y++) {
      // Away from a pole the cloth is already wide at its crest, so the gores never pinch at the sag.
      const t = Math.max(0.13, 0.8 * Math.min(1, (Math.abs(x - pole) - 3) / 36), (y - 1) / (TENT.eave - 1));
      // Counted out from the pole on both sides, so the two halves meet in the same colour.
      const gore = Math.abs(x + 0.5 - pole) / (t ** 0.8 * 9.4) + 0.5;
      const u = gore % 1;
      const gold = Math.floor(gore) % 2 === 0;
      let v = (gold ? 3.7 : 3.2) + (x > pole ? 0.55 : -0.45) + (u < 0.14 ? -1 : u > 0.72 ? 0.6 : 0) - Math.max(0, 1 - Math.abs(x - 191.5) / 9);
      if (y - top < 1.2) v += 1;
      if (y > TENT.eave - 3) v -= 0.6;
      b.set(x, y, S(gold ? 'gold' : 'crimson', Math.min(gold ? 5 : 5, v + (bayer(x, y) - 0.5) * 0.5)));
    }
  }
  // The valance: braid, scallops in turn, a tassel at each point; the shade it throws inside.
  for (let x = TENT.x; x < right; x++) {
    const k = Math.floor((x - TENT.x) / 8);
    const u = ((x - TENT.x) % 8) - 3.5;
    const drop = 3 + Math.sqrt(Math.max(0, 1 - (u / 4) ** 2)) * 4;
    for (let y = 0; y < drop; y++) b.set(x, TENT.eave + 1 + y, S(k % 2 ? 'gold' : 'crimson', (k % 2 ? 4 : 4) - (y > drop - 2 ? 1 : 0) - (u < -2 ? 1 : 0)));
    b.set(x, TENT.eave, S('gold', x % 3 ? 5 : 3)).set(x, TENT.eave + 1, S('gold', 2));
    if (Math.floor((x - TENT.x) % 8) === 0 && x > TENT.x) b.vline(x, TENT.eave + 4, 4, S('gold', 4)).set(x, TENT.eave + 8, S('gold', 2));
  }
  // Finials, and the guy ropes to their pegs.
  for (const x of PEAKS) b.vline(x, 0, 3, S('gold', 5)).set(x - 1, 1, S('gold', 3)).set(x + 1, 1, S('gold', 6));
  line(b, TENT.x + 1, TENT.eave + 2, 86, EDGE + 2, S('sand', 5));
  line(b, right - 2, TENT.eave + 2, 298, EDGE + 2, S('sand', 5));
  for (const x of [85, 297]) b.rect(x, EDGE, 2, 5, S('wood', 3)).set(x + 1, EDGE, S('wood', 6));
}

const LAMP_FRAMES = 6;
/** The brass lanterns, hung from the ridge: pierced domes round a flame. */
const lantern = (k: number) => (b: PixelBuffer) => {
  const bright = [5, 6, 5, 4, 6, 5][k % LAMP_FRAMES]!;
  b.vline(4, 0, 4, S('gold', 2));
  b.rect(3, 4, 3, 1, S('gold', 4)).rect(2, 5, 5, 1, S('gold', 3)).rect(1, 6, 7, 6, S('gold', 2));
  b.rect(2, 7, 5, 4, S('gold', bright - 1)).rect(3, 7, 3, 4, S('gold', bright)).set(4, 8 + (k % 2), S('molten', 7));
  b.vline(4, 6, 1, S('gold', 4)).rect(2, 12, 5, 1, S('gold', 3)).set(4, 13, S('gold', 4));
  for (const x of [1, 7]) b.vline(x, 6, 6, S('gold', x === 7 ? 4 : 2));
};

// ── The trees and the cart ────────────────────────────────────────────────

function palm(b: PixelBuffer, x: number, foot: number, h: number, lean: number, seed: number): void {
  const at = (t: number) => ({ x: x + lean * t * t, y: foot - h * t });
  for (let s = 0; s <= h * 2; s++) {
    const t = s / (h * 2);
    const { x: cx, y: cy } = at(t);
    const r = 2.6 - t * 1;
    for (let i = -r; i <= r; i++) b.set(Math.round(cx + i), Math.round(cy), S('wood', (i > r * 0.3 ? 5 : i > -r * 0.4 ? 4 : 2) - (Math.round(cy) % 4 === 0 ? 1 : 0)));
  }
  const top = at(1);
  // Fronds: an arched rib with leaflets hanging from it, the far ones first and darker.
  for (const [i, a, len] of [[0, 2.9, 19], [1, 0.25, 19], [2, 2.3, 17], [3, 0.85, 17], [4, 3.55, 16], [5, -0.4, 16], [6, 1.57, 12]] as const)
    for (let s = 0; s <= len; s += 0.5) {
      const t = s / len;
      const fx = top.x + Math.cos(a) * s;
      const fy = top.y - Math.sin(a) * s * 0.75 + t * t * (9 + (hash2(i, seed, 40) - 0.5) * 3);
      b.set(Math.round(fx), Math.round(fy), S('leaf', 5 + (Math.cos(a) > 0 ? 1 : 0)));
      const drop = Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.12)) * 5.5;
      for (let q = 1; q < drop; q++) if ((Math.round(fx) + q) % 3) b.set(Math.round(fx), Math.round(fy) + q, S('leaf', (Math.cos(a) > 0 ? 4 : 3) - (q > drop * 0.6 ? 1 : 0)));
    }
  for (const [dx, dy] of [[-2, 1], [1, 2], [3, 0]] as const) b.rect(Math.round(top.x + dx), Math.round(top.y + dy), 2, 2, S('dirt', 3)).set(Math.round(top.x + dx) + 1, Math.round(top.y + dy), S('dirt', 5));
}

/** The loaded cart, drawn up behind the camel: bales, a rolled carpet and jars, over two spoked wheels. */
function cart(b: PixelBuffer, x: number, y: number): void {
  // The load, back to front.
  blob(b, x + 6, y - 1, 17, 13, 'plaster', 3);
  blob(b, x + 20, y - 4, 18, 16, 'cloth', 3);
  for (const i of [0, 1, 2]) line(b, x + 24 + i * 5, y - 3, x + 24 + i * 5, y + 9, S('sand', 4));
  tube(b, [{ x: x + 5, y: y + 9 }, { x: x + 41, y: y + 6 }], 3.2, 'crimson', 3);
  for (const i of [10, 20, 30]) b.vline(x + i, y + 5, 6, S('gold', 4));
  b.ellipse(x + 38, y + 3, 6, 6, S('gold', 3)).ellipse(x + 39, y + 4, 4, 4, S('crimson', 4)).set(x + 41, y + 6, S('gold', 5));
  // The bed, its rail and the shaft.
  b.rect(x, y + 11, 48, 6, S('wood', 3)).hline(x, y + 11, 48, S('wood', 6)).hline(x, y + 16, 48, S('wood', 1));
  for (let i = 4; i < 48; i += 9) b.vline(x + i, y + 12, 4, S('wood', 1)).set(x + i + 1, y + 13, S('gold', 4));
  line(b, x, y + 15, x - 13, y + 21, S('wood', 4));
  line(b, x, y + 16, x - 13, y + 22, S('wood', 2));
  for (const cx of [x + 11, x + 37]) {
    for (let yy = -8; yy <= 8; yy++)
      for (let xx = -8; xx <= 8; xx++) {
        const r = Math.hypot(xx, yy);
        const a = Math.atan2(yy, xx);
        const spoke = Math.abs(Math.sin(a * 4)) < 1.6 / Math.max(2, r);
        if (r > 8.3) continue;
        if (r > 6.3) b.set(cx + xx, y + 18 + yy, S('wood', xx - yy > 3 ? 5 : xx - yy > -4 ? 3 : 2));
        else if (r < 2.2) b.set(cx + xx, y + 18 + yy, S('gold', 4));
        else if (spoke) b.set(cx + xx, y + 18 + yy, S('wood', 4));
        else b.set(cx + xx, y + 18 + yy, S('wood', 0));
      }
  }
}

/** A clay jar with a painted band. */
function jar(b: PixelBuffer, x: number, y: number, h: number, ramp = 'roofR'): void {
  blob(b, x, y + 2, Math.round(h * 0.8), h - 2, ramp, 4);
  const w = Math.round(h * 0.8);
  b.rect(x + Math.floor(w / 2) - 2, y, 4, 3, S(ramp, 5)).hline(x + Math.floor(w / 2) - 2, y, 4, S(ramp, 6)).hline(x + 1, y + Math.round(h * 0.55), w - 2, S('sand', 4));
}

// ── The fire ──────────────────────────────────────────────────────────────

export const FIRE_FRAMES = 8;
const FIRE_RISE = 16;
const fire = (k: number) => (b: PixelBuffer) => {
  const [cx, floor] = [24, FIRE_RISE + 25];
  const t = (k / FIRE_FRAMES) * Math.PI * 2;
  // The bed of embers, and the ring: far stones first, the near ones over the flames.
  const ring = (front: boolean) => {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.2;
      const y = floor + 1 + Math.sin(a) * 7.5;
      if (Math.sin(a) > 0.05 !== front) continue;
      const w = 7 + Math.floor(hash2(i, 1, 60) * 3);
      blob(b, Math.round(cx + Math.cos(a) * 19 - w / 2), Math.round(y - 3), w, 7, 'stone', front ? 3 : 4);
      // The side that faces the fire glows.
      b.hline(Math.round(cx + Math.cos(a) * 17 - 2), Math.round(y - (front ? 3 : -2)), 4, S('molten', front ? 5 : 4));
    }
  };
  ring(false);
  for (let y = floor - 6; y < floor + 7; y++) for (let x = 6; x < 42; x++) if (inEllipse(x, y, cx, floor + 1, 16, 5.5)) b.set(x, y, S('molten', 1 + Math.floor(valueNoise(x + k * 3, y * 2, 3, 61) * 4.5)));
  for (const [x0, y0, x1, y1] of [[10, 3, 33, -3], [38, 3, 15, -3], [24, 5, 24, -4]] as const) {
    tube(b, [{ x: x0, y: floor + y0 }, { x: x1, y: floor + y1 }], 2, 'wood', 1);
    line(b, x0, floor + y0 - 1, Math.round((x0 + x1) / 2), Math.round(floor + (y0 + y1) / 2 - 1), S('molten', 4 + ((k + x0) % 2)));
  }
  // Three tongues that lean and stretch out of step, the middle one tallest.
  for (const [dx, h, w, p] of [[-7, 17, 5.2, 1.3], [7, 19, 5.4, 3.6], [0, 30, 8.2, 0]] as const) {
    const tall = h + Math.sin(t + p) * 2.5 + Math.sin(t * 2 + p * 2) * 1.5;
    for (let y = 0; y < tall; y++) {
      const u = y / tall;
      const lean = Math.sin(t + p + u * 3.2) * 3.2 * u + Math.sin(t * 2 - u * 6 + p) * 1.3 * u;
      const half = w * (1 - u) ** 0.72 * (0.72 + 0.6 * Math.sin(Math.min(1, u * 2.4 + 0.25) * Math.PI * 0.6));
      for (let x = Math.ceil(cx + dx + lean - half); x < cx + dx + lean + half; x++) {
        const e = Math.abs(x + 0.5 - cx - dx - lean) / half + u * 0.55;
        const now = e < 0.42 ? 7 : e < 0.72 ? 6 : e < 1 ? 5 : 4;
        const y0 = floor + 2 - y;
        if (y0 >= 0) b.set(x, y0, S('molten', now));
      }
    }
  }
  // Sparks.
  for (const [x, at, sway] of [[17, 0, 2], [30, 3, -2], [23, 5, 3], [27, 6, 1]] as const) {
    const p = ((k + at) % FIRE_FRAMES) / FIRE_FRAMES;
    const y = Math.round(FIRE_RISE + 2 - p * 17);
    if (y >= 0 && p < 0.9) b.set(Math.round(x + Math.sin(p * 5) * sway), y, S('molten', p < 0.45 ? 7 : 5));
  }
  ring(true);
};

// ── The furniture ─────────────────────────────────────────────────────────

/** A carpet lying flat: a fringe at each end, two borders and a field of lozenges round a medallion. */
function carpet(b: PixelBuffer, x: number, y: number, w: number, h: number, field: string, other: string): void {
  for (let yy = 0; yy < h; yy++)
    for (let xx = 0; xx < w; xx++) {
      const e = Math.min(xx - 2, w - 3 - xx, yy, h - 1 - yy);
      if (xx < 2 || xx >= w - 2) {
        if (yy % 2 && yy < h - 1) b.set(x + xx, y + yy, S('sand', 5));
        continue;
      }
      let ink: number;
      const [ax, ay] = [Math.abs(xx - w / 2 + 0.5), Math.abs(yy - h / 2 + 0.5)];
      const mid = ax / (w * 0.27) + ay / (h * 0.4);
      if (e < 1) ink = S('gold', 3);
      else if (e < 4) ink = (xx + yy * 2) % 6 < 2 ? S('gold', 4) : S(other, 2);
      else if (e < 5) ink = S('gold', 4);
      else if (mid < 1) ink = mid > 0.82 ? S('gold', 4) : mid > 0.5 ? S(other, 3) : S(field, 4);
      else ink = (xx + yy) % 8 === 0 || (xx - yy + 80) % 8 === 0 ? S(field, 5) : (xx % 8 === 4 && yy % 8 === 2) ? S('gold', 4) : S(field, 3);
      b.set(x + xx, y + yy, ink);
    }
  for (let i = 2; i < w - 2; i++) b.shift(x + i, y + h - 1, -1);
}

/** One die as a small solid cube: its top, its lit east face and its shaded south one. */
function die(b: PixelBuffer, x: number, y: number, top: readonly (readonly [number, number])[], front: readonly (readonly [number, number])[]): void {
  b.rect(x + 2, y, 9, 5, S('plaster', 5)).rect(x, y + 4, 10, 8, S('plaster', 4)).hline(x, y + 4, 10, S('plaster', 5)).hline(x, y + 11, 10, S('plaster', 2));
  // The far side, in two steps up to the corner.
  for (let i = 0; i < 3; i++) b.vline(x + 10 + (i > 0 ? 1 : 0), y + 3 - i, 8, S('plaster', 3));
  b.hline(x + 1, y + 2, 1, S('plaster', 5)).hline(x + 1, y + 3, 9, S('plaster', 5));
  for (const [dx, dy] of top) b.rect(x + dx, y + dy, 2, 1, S('ink', 1));
  for (const [dx, dy] of front) b.rect(x + dx, y + dy, 2, 2, S('ink', 1));
}

/** The Dice Rug's low table: a brass tray on carved legs, two great dice, the leather cup. */
function diceTable(b: PixelBuffer): void {
  for (const x of [11, 24, 41]) b.rect(x, 20, 4, 9, S('wood', 2)).vline(x + 3, 20, 9, S('wood', 4));
  b.ellipse(5, 12, 46, 13, S('gold', 1)).ellipse(5, 10, 46, 13, S('gold', 3)).ellipse(6, 10, 44, 12, S('gold', 4)).ellipse(8, 11, 40, 9, S('gold', 3));
  for (let x = 10; x < 46; x++) if (inEllipse(x, 12, 28, 15.5, 19, 4)) b.set(x, 12, S('gold', x > 28 ? 6 : 4));
  for (let x = 6; x < 50; x += 3) b.set(x, 17 + Math.round(5 * Math.sqrt(Math.max(0, 1 - ((x - 28) / 23) ** 2))), S('gold', 5));
  die(b, 10, 4, [[5, 2]], [[1, 5], [7, 5], [1, 8], [7, 8]]);
  die(b, 23, 7, [[3, 3], [8, 1]], [[1, 5], [4, 7], [7, 9]]);
  // The cup on its side, its mouth to the dice.
  b.ellipse(37, 5, 10, 11, S('wood', 3)).rect(38, 5, 7, 2, S('wood', 5)).ellipse(36, 6, 5, 9, S('wood', 0)).vline(41, 5, 10, S('gold', 3)).vline(45, 7, 7, S('gold', 4));
}

/** The Story Rug's stand: a folding rest with an open book, a teapot, a glass, and a cushion to sit on. */
function storyStand(b: PixelBuffer): void {
  for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) if ((x > 0 && x < 15) || (y > 0 && y < 7)) b.set(1 + x, 17 + y, S('violet', y < 2 ? 5 : y > 5 ? 2 : (x + y) % 5 === 0 ? 5 : 4));
  for (const [x, y] of [[0, 16], [17, 16], [0, 25], [17, 25]] as const) b.set(x, y, S('gold', 4));
  b.hline(1, 22, 16, S('gold', 3)).set(8, 19, S('gold', 5)).set(9, 19, S('gold', 5)).set(8, 20, S('gold', 3));
  line(b, 19, 26, 31, 15, S('wood', 4));
  line(b, 20, 26, 32, 15, S('wood', 2));
  line(b, 33, 26, 21, 15, S('wood', 5));
  line(b, 32, 26, 20, 15, S('wood', 3));
  // The book, its pages rising from the gutter.
  for (let i = 0; i < 11; i++) {
    const y = 6 + Math.round(Math.abs(Math.sin((i / 11) * Math.PI)) * -2 + 2);
    b.vline(26 - i, y, 9, S('plaster', i === 0 ? 2 : i > 8 ? 4 : 5)).vline(27 + i, y, 9, S('plaster', i === 0 ? 3 : 5));
    b.set(26 - i, y + 9, S('crimson', 2)).set(27 + i, y + 9, S('crimson', 3));
    if (i > 1 && i < 9) for (const l of [2, 4, 6]) b.set(26 - i, y + l, S('stone', 3)).set(27 + i, y + l, (l === 2 && i < 5) ? S('crimson', 3) : S('stone', 3));
  }
  b.vline(29, 15, 4, S('gold', 4));
  // The tea.
  b.ellipse(38, 17, 8, 8, S('metal', 5)).ellipse(38, 17, 6, 5, S('metal', 7)).rect(41, 15, 2, 2, S('metal', 6)).set(37, 19, S('metal', 6)).set(36, 18, S('metal', 7)).vline(46, 18, 4, S('metal', 4)).hline(39, 24, 6, S('metal', 2));
}

/** The Supply Chest: a travelling chest, its domed lid banded in brass, corners shod, a bedroll strapped on top. */
function chest(b: PixelBuffer): void {
  // The bedroll.
  tube(b, [{ x: 8, y: 4 }, { x: 32, y: 4 }], 3.4, 'cloth', 3);
  b.ellipse(30, 1, 6, 7, S('cloth', 4)).ellipse(31, 2, 4, 5, S('cloth', 2)).set(33, 4, S('cloth', 5));
  for (const x of [12, 25]) b.vline(x, 1, 8, S('wood', 1)).vline(x + 1, 1, 8, S('wood', 5));
  // The lid.
  for (let y = 7; y < 16; y++) {
    const half = 18.5 - Math.max(0, (10 - y) * 0.9);
    for (let x = Math.ceil(20 - half); x < 20 + half; x++) b.set(x, y, S('wood', 5 - (y - 7) * 0.32 + (x > 28 ? 0.6 : 0) - ((x + 1) % 9 === 0 ? 1 : 0)));
  }
  b.rect(1, 16, 38, 13, S('wood', 3)).hline(1, 16, 38, S('wood', 1)).hline(1, 17, 38, S('wood', 5)).hline(1, 22, 38, S('wood', 2)).hline(1, 23, 38, S('wood', 4)).hline(1, 28, 38, S('wood', 1));
  for (const x of [6, 31]) b.rect(x, 7, 3, 22, S('gold', 3)).vline(x + 2, 7, 22, S('gold', 5)).vline(x, 7, 22, S('gold', 1));
  for (const x of [6, 31]) for (const y of [9, 13, 19, 25]) b.set(x + 1, y, S('gold', 5));
  for (const x of [1, 36]) b.rect(x, 25, 3, 4, S('gold', 3)).set(x + 1, 26, S('gold', 5));
  // The lock, and the key left in it.
  b.rect(16, 13, 8, 9, S('gold', 3)).hline(16, 13, 8, S('gold', 5)).vline(23, 13, 9, S('gold', 4)).hline(16, 21, 8, S('gold', 1)).rect(19, 16, 2, 4, S('ink', 0)).rect(19, 18, 2, 5, S('metal', 6)).ellipse(18, 22, 4, 4, S('metal', 7)).rect(19, 23, 2, 2, S('ink', 1));
}

/** The Letter Desk: a folding desk under a cloth, letters sealed and unsealed, a quill, ink, and the seal in its wax. */
function desk(b: PixelBuffer): void {
  for (const x of [3, 36]) {
    line(b, x, 29, x + 5, 16, S('wood', 3));
    line(b, x + 5, 29, x, 16, S('wood', 4));
  }
  b.rect(0, 11, 44, 7, S('wood', 4)).hline(0, 11, 44, S('wood', 6)).hline(0, 14, 44, S('wood', 3)).hline(0, 17, 44, S('wood', 1));
  // The runner over the front, with its fringe.
  for (let x = 13; x < 31; x++) {
    b.vline(x, 11, 13, S('lagoon', x === 13 || x === 30 ? 2 : (x + 1) % 6 === 0 ? 4 : 3)).set(x, 22, S('gold', 4));
    if (x % 2) b.vline(x, 24, 2, S('gold', 4));
  }
  b.rect(20, 18, 4, 3, S('gold', 4)).set(19, 19, S('gold', 3)).set(24, 19, S('gold', 5));
  // The pile of letters, tied; the one being written; a sealed one.
  for (let i = 0; i < 4; i++) b.rect(2, 9 - i * 2, 11, 2, S('plaster', 4 + (i % 2))).hline(2, 10 - i * 2, 11, S('plaster', 2));
  b.vline(7, 3, 8, S('crimson', 4)).set(6, 2, S('crimson', 5)).set(8, 2, S('crimson', 5));
  b.rect(16, 6, 13, 8, S('plaster', 5)).hline(16, 13, 13, S('plaster', 3)).vline(28, 6, 8, S('plaster', 3));
  for (const y of [8, 10]) b.hline(18, y, 8, S('ink', 2));
  b.hline(18, 12, 4, S('ink', 2));
  line(b, 24, 11, 29, 1, S('plaster', 5));
  line(b, 25, 11, 30, 2, S('lagoon', 5));
  b.rect(32, 7, 5, 6, S('roofB', 2)).hline(33, 6, 3, S('roofB', 4)).vline(36, 7, 6, S('roofB', 4));
  b.rect(39, 4, 3, 5, S('gold', 3)).vline(41, 4, 5, S('gold', 5)).rect(38, 9, 5, 4, S('crimson', 4)).hline(38, 9, 5, S('crimson', 5));
}

export const CAMEL_FRAMES = 10;
/** The camel, kneeling, facing the camp: saddle cloth, bags full of scrolls, a bridle with tassels. It chews, blinks and flicks an ear. */
const camel = (k: number) => (b: PixelBuffer) => {
  const hide = 'dirt';
  // The far side of the saddle load, then the rump, the body and the hump.
  b.rect(54, 27, 3, 5, S(hide, 2)).set(56, 32, S('wood', 1)).set(57, 33, S('wood', 1));
  blob(b, 37, 16, 19, 20, hide, 4);
  blob(b, 14, 15, 36, 21, hide, 4);
  for (let y = 3; y < 20; y++) {
    const half = 10.5 * Math.sqrt(Math.max(0, 1 - ((20 - y) / 17.5) ** 2.6));
    for (let x = Math.ceil(33 - half); x < 33 + half; x++) b.set(x, y, S(hide, x > 36 ? 6 : x > 29 ? 5 : 4 - (x < 26 ? 1 : 0)));
  }
  for (let x = 29; x < 38; x++) b.set(x, 3 + Math.floor(hash2(x, 1, 70) * 2), S(hide, 3));
  // The folded legs.
  for (const [x, w] of [[12, 17], [38, 17]] as const) b.rect(x, 34, w, 4, S(hide, 3)).hline(x, 34, w, S(hide, 5)).hline(x + 1, 38, w - 2, S(hide, 1)).rect(x, 35, 3, 3, S('wood', 1));
  // The neck, down and up again, with its beard of longer hair.
  tube(b, [{ x: 19, y: 25 }, { x: 13, y: 29 }, { x: 8.5, y: 25 }, { x: 8.5, y: 17 }, { x: 11, y: 10 }], (t) => 5 - t * 1.6, hide, 4);
  for (let i = 0; i < 9; i++) b.set(6 + (i > 5 ? 1 : 0) + Math.round(i * 0.5), 23 + i, S(hide, 2)).set(5 + Math.round(i * 0.7), 24 + i, S(hide, 2));
  // The head: skull, long muzzle, the jaw that goes round.
  const chew = [0, 1, 1, 0, -1, 0, 1, 1, 0, 0][k]!;
  b.ellipse(6, 3, 10, 9, S(hide, 5)).ellipse(7, 3, 7, 4, S(hide, 6));
  b.rect(1, 7, 9, 4, S(hide, 5)).hline(2, 6, 6, S(hide, 6)).vline(0, 8, 2, S(hide, 4)).set(1, 8, S('ink', 1)).set(2, 7, S(hide, 3));
  b.rect(2 + (chew < 0 ? 1 : 0), 11 + (chew > 0 ? 1 : 0), 7, 2, S(hide, 3)).hline(2, 11, 6, S('wood', 1));
  b.set(8, 6, k === 7 ? S(hide, 3) : S('ink', 0)).set(9, 6, S('ink', 0)).set(8, 5, S(hide, 3)).set(9, 5, S(hide, 3));
  const flick = k === 3 || k === 4;
  b.rect(flick ? 16 : 14, flick ? 3 : 1, 2, 3, S(hide, 5)).set(flick ? 16 : 14, flick ? 4 : 2, S('rose', 2)).set(13, 3, S(hide, 3));
  b.rect(8, 1, 5, 2, S(hide, 3)).set(9, 0, S(hide, 4));
  // The bridle.
  b.vline(5, 6, 6, S('crimson', 4)).hline(5, 4, 9, S('crimson', 4)).set(5, 9, S('gold', 5)).vline(12, 5, 4, S('crimson', 4)).set(12, 9, S('gold', 5)).vline(12, 10, 2, S('gold', 4));
  // The saddle cloth, over the hump, with its border and fringe.
  for (let x = 20; x < 47; x++) {
    const top = 13 - Math.round(5.5 * Math.sqrt(Math.max(0, 1 - ((x - 33) / 12) ** 2)));
    for (let y = top; y < 30; y++) b.set(x, y, y > 27 ? S('gold', 4) : y === top || x === 20 || x === 46 ? S('gold', 4) : (x + y) % 6 === 0 || (x - y + 60) % 6 === 0 ? S('crimson', 5) : S('crimson', x > 36 ? 4 : 3));
    if (x % 2) b.vline(x, 30, 3, S('gold', x % 4 === 1 ? 4 : 2));
  }
  // The two bags: buckled leather, scrolls and a book looking out.
  for (const [x, ramp] of [[17, 'plaster'], [34, 'sand']] as const) {
    for (const [dx, h] of [[3, 5], [6, 7], [9, 4]] as const) b.rect(x + dx, 17 - h, 3, h + 2, S(ramp, 4)).vline(x + dx + 2, 17 - h, h + 2, S(ramp, 5)).set(x + dx + 1, 17 - h, S(ramp, 2)).hline(x + dx, 18 - h + 1, 3, S('crimson', 3));
    b.rect(x, 17, 15, 14, S('wood', 3)).vline(x + 14, 17, 14, S('wood', 5)).vline(x, 17, 14, S('wood', 1)).hline(x, 30, 15, S('wood', 1));
    b.rect(x, 17, 15, 6, S('wood', 4)).hline(x, 17, 15, S('wood', 6)).hline(x, 22, 15, S('wood', 1));
    for (const dx of [3, 10]) b.vline(x + dx, 18, 8, S('wood', 1)).rect(x + dx - 1, 23, 3, 3, S('gold', 4)).set(x + dx, 24, S('wood', 1));
  }
};

export const SCALE_FRAMES = 12;
const SCALE_RISE = 6;
/** The Toll Scale: a brass balance on a counter, a bundle of letters in one pan, coins in the other. It never quite rests. */
const scale = (k: number) => (b: PixelBuffer) => {
  const y0 = SCALE_RISE;
  // The counter: planks, brass corners, a drape down the front with the caravan's mark.
  b.rect(2, y0 + 24, 40, 17, S('wood', 3));
  for (let x = 2; x < 42; x += 8) b.vline(x, y0 + 27, 14, S('wood', 1)).vline(x + 1, y0 + 27, 14, S('wood', 4));
  b.rect(1, y0 + 23, 42, 4, S('wood', 5)).hline(1, y0 + 23, 42, S('wood', 6)).hline(1, y0 + 27, 42, S('wood', 1)).hline(2, y0 + 40, 40, S('wood', 1));
  for (let x = 14; x < 30; x++) {
    const long = 13 - Math.round(Math.abs(x - 21.5) * 0.5);
    b.vline(x, y0 + 24, long, S('crimson', x % 5 === 0 ? 2 : x > 23 ? 4 : 3)).set(x, y0 + 24 + long, S('gold', 4));
  }
  b.rect(20, y0 + 28, 4, 4, S('gold', 4)).set(21, y0 + 29, S('crimson', 3)).set(22, y0 + 30, S('crimson', 3));
  // The pillar and its finial.
  b.ellipse(14, y0 + 20, 16, 5, S('gold', 2)).ellipse(15, y0 + 19, 14, 4, S('gold', 4)).hline(19, y0 + 20, 7, S('gold', 5));
  b.rect(20, y0 - 1, 4, 21, S('gold', 3)).vline(23, y0 - 1, 21, S('gold', 5)).vline(20, y0 - 1, 21, S('gold', 1)).rect(19, y0 + 7, 6, 2, S('gold', 4)).rect(20, y0 - 5, 4, 4, S('gold', 4)).set(22, y0 - 5, S('gold', 6)).set(21, y0 - 6, S('gold', 5));
  // The beam and the pans: the letters weigh more.
  const tilt = 2 + Math.sin((k / SCALE_FRAMES) * Math.PI * 2) * 1.6;
  const end = (dir: 1 | -1) => ({ x: 22 + dir * 15, y: Math.round(y0 + 2 - dir * tilt) });
  const [l, r] = [end(-1), end(1)];
  line(b, l.x, l.y, r.x, r.y, S('gold', 5));
  line(b, l.x, l.y + 1, r.x, r.y + 1, S('gold', 2));
  b.rect(20, y0 + 1, 4, 4, S('gold', 4)).set(21, y0 + 2, S('crimson', 5));
  for (const [p, load] of [[l, 'letters'], [r, 'coins']] as const) {
    const pan = p.y + 11;
    for (const dx of [-6, 6]) line(b, p.x, p.y, p.x + dx, pan, S('gold', dx > 0 ? 4 : 2));
    if (load === 'letters') {
      b.rect(p.x - 5, pan - 4, 10, 4, S('plaster', 5)).hline(p.x - 5, pan - 3, 10, S('plaster', 2)).rect(p.x - 4, pan - 7, 9, 3, S('plaster', 4)).hline(p.x - 4, pan - 7, 9, S('plaster', 5)).vline(p.x, pan - 7, 7, S('crimson', 4));
    } else for (const [dx, h] of [[-4, 2], [-1, 4], [2, 3]] as const) for (let i = 0; i < h; i++) b.hline(p.x + dx, pan - 1 - i, 3, S('gold', i % 2 ? 3 : 5));
    for (let x = -7; x <= 7; x++) b.vline(p.x + x, pan, 1 + Math.round(3 * Math.sqrt(1 - (x / 7.6) ** 2)), S('gold', x > 2 ? 5 : x > -3 ? 4 : 2));
    b.hline(p.x - 7, pan, 15, S('gold', 6));
  }
};

export const WELL_FRAMES = 6;
/** The Listening Well: sandstone with a course of blue tiles, a little roofed frame, the rope and its bucket. */
const well = (k: number) => (b: PixelBuffer) => {
  const [cx, cy, rx, ry] = [22, 23, 20, 7];
  // The wall: blocks, then tiles, then blocks.
  for (let x = 2; x < 42; x++) {
    const a = Math.asin(Math.max(-1, Math.min(1, (x + 0.5 - cx) / rx)));
    const edge = cy + ry * Math.cos(a);
    const block = (a / Math.PI + 0.5) * 14;
    for (let y = Math.round(edge); y < Math.round(edge) + 14; y++) {
      const down = y - Math.round(edge);
      const light = a > 0.35 ? 1 : a < -0.7 ? -1 : 0;
      if (down > 3 && down < 9) {
        const tile = Math.floor(block * 1.5);
        const u = (block * 1.5) % 1;
        const lozenge = Math.abs(u - 0.5) * 5 + Math.abs(down - 6) < 2.1;
        b.set(x, y, down === 4 || down === 8 ? S('gold', 2 + light) : u < 0.12 ? S('lagoon', 1) : S('lagoon', lozenge ? 6 : (tile % 2 ? 3 : 4) + light));
      } else b.set(x, y, (block + (down > 8 ? 0.5 : 0)) % 1 < 0.1 ? S('sand', 0) : S('sand', 2 + light - (down > 11 ? 1 : 0)));
    }
  }
  // The rim, the shaft and the water in it.
  for (let y = cy - ry; y < cy + ry; y++)
    for (let x = 2; x < 42; x++) {
      if (!inEllipse(x, y, cx, cy, rx, ry)) continue;
      const r = Math.hypot((x + 0.5 - cx) / 15.5, (y + 0.5 - cy) / 4.6);
      if (r > 1) b.set(x, y, S('sand', (Math.floor((Math.atan2(y - cy, x - cx) / Math.PI + 1) * 8) % 2 ? 4 : 5) - (r < 1.1 ? 2 : 0)));
      else if (!inEllipse(x, y, cx, cy + 2, 15.5, 4.6)) b.set(x, y, S('sand', 0));
      else b.set(x, y, S('water', Math.sin(x * 0.7 + y * 2 + (k / WELL_FRAMES) * Math.PI * 2) > 0.72 ? 6 : y > cy + 2 ? 4 : 3));
    }
  // The frame, its small roof, the drum and the rope.
  for (const x of [3, 38]) b.rect(x, 8, 3, 18, S('wood', 3)).vline(x + 2, 8, 18, S('wood', 5)).vline(x, 8, 18, S('wood', 1));
  b.rect(5, 12, 34, 3, S('wood', 4)).hline(5, 12, 34, S('wood', 6)).hline(5, 14, 34, S('wood', 1));
  for (let x = 18; x < 26; x += 2) b.vline(x, 11, 5, S('sand', 4)).vline(x + 1, 11, 5, S('sand', 1));
  b.vline(22, 15, 6, S('sand', 4));
  for (let y = 0; y < 9; y++) {
    const half = 14 + y * 0.95;
    for (let x = Math.ceil(22 - half); x < 22 + half; x++) b.set(x, y, S('lagoon', y === 0 ? 6 : y === 8 ? 1 : (y % 3 === 2 ? 2 : (x + (Math.floor(y / 3) % 2) * 2) % 5 === 0 ? 2 : x > 22 ? 4 : 3)));
  }
  // The bucket, drawn up.
  b.rect(18, 21, 9, 7, S('wood', 4)).vline(26, 21, 7, S('wood', 5)).vline(18, 21, 7, S('wood', 2)).hline(18, 23, 9, S('metal', 6)).hline(18, 26, 9, S('metal', 5)).ellipse(18, 19, 9, 4, S('wood', 5)).ellipse(19, 20, 7, 2, S('water', 6));
};

export const BANNER_FRAMES = 8;
/** The Road Banner: a tall teal cloth on a pole, the road worked on it in gold, planted in a cairn. */
const banner = (k: number) => (b: PixelBuffer) => {
  const t = (k / BANNER_FRAMES) * Math.PI * 2;
  b.rect(12, 0, 3, 42, S('wood', 3)).vline(14, 0, 42, S('wood', 5)).vline(12, 0, 42, S('wood', 1)).rect(12, 0, 3, 2, S('gold', 5));
  b.rect(1, 4, 26, 2, S('wood', 4)).hline(1, 4, 26, S('wood', 6)).rect(0, 3, 2, 4, S('gold', 4)).rect(26, 3, 2, 4, S('gold', 5));
  for (let y = 0; y < 29; y++) {
    const sway = Math.sin(t - y * 0.24) * 1.9 * (y / 29);
    for (let px = 0; px < 28; px++) {
      const x = px - 3 - Math.round(sway);
      // A swallow tail.
      if (x < 0 || x > 21 || (y > 22 && Math.abs(x - 10.5) < (y - 22) * 0.95)) continue;
      const edge = x < 1 || x > 20 || y < 1 || (y > 21 && Math.abs(x - 10.5) < (y - 22) * 0.95 + 1.2);
      // The road, narrowing as it climbs from the camp to the star over the city.
      const road = y > 9 && Math.abs(x - 10.5 - Math.sin(y * 0.5 + 0.6) * (y - 7) * 0.2) < 0.5 + (y - 9) * 0.09;
      const star = Math.min(Math.abs(x - 10.5) + Math.abs(y - 5) * 0.6, Math.abs(y - 5) + Math.abs(x - 10.5) * 0.6) < 2.1;
      const fold = Math.sin(t - y * 0.24 + x * 0.42);
      b.set(px, 6 + y, S(edge || star || road ? 'gold' : 'lagoon', edge ? 3 : star ? 5 : road ? 4 : 3 + (fold > 0.5 ? 1 : fold < -0.6 ? -1 : 0)));
    }
  }
  for (const [x, y, w, h] of [[3, 40, 11, 8], [14, 40, 11, 8], [8, 37, 12, 8]] as const) blob(b, x, y, w, h, 'stone', 4);
};

export function buildCaravan(d: Interior): InteriorArt {
  const b = new PixelBuffer(d.width, d.height);
  const box = (id: string): Rect => d.points.find((q) => q.id === id)!.box;
  sky(b, d);
  city(b, d);
  sand(b, d);

  // Everything that stands still behind the camp, with its shadow on the sand.
  const still = (paint: (q: PixelBuffer) => void, baseY: number, reach: number) => {
    const q = new PixelBuffer(d.width, d.height);
    paint(q);
    cast(b, q, 0, 0, baseY, reach);
    b.blit(finish(q), 0, 0);
  };
  still((q) => palm(q, 38, 60, 33, -7, 1), 60, 0.55);
  still((q) => palm(q, 80, 57, 30, 7, 2), 57, 0.55);
  still((q) => cart(q, 312, 35), 61, 0.7);
  still(tent, EDGE + 1, 0.16);
  still((q) => {
    jar(q, 88, 47, 13);
    jar(q, 96, 51, 9, 'gold');
    jar(q, 284, 49, 12, 'lagoon');
  }, 60, 0.7);
  edges(b, d);

  const props: InteriorProp[] = [];
  const place = (r: Rect, baseY: number, paint: (k: number) => (q: PixelBuffer) => void, n = 1, frameMs = 0, reach = 1) => {
    const frames = Array.from({ length: n }, (_, k) => {
      const f = new PixelBuffer(r.w, r.h);
      paint(k)(f);
      return finish(f);
    });
    if (reach) cast(b, frames[0]!, r.x, r.y, baseY, reach);
    props.push(n > 1 ? { buf: frames[0]!, frames, frameMs, x: r.x, y: r.y, baseY } : { buf: frames[0]!, x: r.x, y: r.y, baseY });
  };
  const at = (id: string, paint: (k: number) => (q: PixelBuffer) => void, n = 1, frameMs = 0, rise = 0, reach = 1) => {
    const r = box(id);
    place({ x: r.x, y: r.y - rise, w: r.w, h: r.h + rise }, r.y + r.h, paint, n, frameMs, reach);
  };
  // The carpets lie on the sand; what is on them stands.
  const [dice, story] = [box('dice-rug'), box('story-rug')];
  carpet(b, dice.x - 6, dice.y + 6, dice.w + 12, dice.h + 1, 'crimson', 'lagoon');
  carpet(b, story.x - 3, story.y + 6, story.w + 6, story.h - 1, 'lagoon', 'crimson');

  at('supply-chest', () => chest, 1, 0, 0, 0);
  at('letter-desk', () => desk, 1, 0, 0, 0);
  at('saddlebags', camel, CAMEL_FRAMES, 260, 0, 0.8);
  at('toll-scale', scale, SCALE_FRAMES, 210, SCALE_RISE, 0.75);
  at('listening-well', well, WELL_FRAMES, 240, 0, 0.8);
  at('road-banner', banner, BANNER_FRAMES, 150, 0, 0.7);
  at('dice-rug', () => diceTable, 1, 0, 0, 0.4);
  at('story-rug', () => storyStand, 1, 0, 0, 0.4);
  at('embers', fire, FIRE_FRAMES, 95, FIRE_RISE, 0);
  // The lanterns hang under the valance, behind everyone.
  for (const [i, x] of [164, 212].entries()) place({ x, y: 28, w: 9, h: 14 }, 50, (k) => lantern(k + i * 2), LAMP_FRAMES, 230, 0);
  // The Caravan Master's own shadow, where they stand.
  const who = new PixelBuffer(12, 26);
  who.rect(1, 0, 10, 26, 'k');
  cast(b, who, 186, 57, 83, 0.8);

  const e = box('embers');
  const glow: Light = { x: e.x + e.w / 2, y: e.y + 14, radius: 82, intensity: 0.8, color: FIRE };
  return {
    base: b,
    props,
    lights: [
      { x: SUN_AT.x, y: SUN_AT.y, radius: 96, intensity: 0.45, color: SUN },
      glow,
      { x: 168, y: 37, radius: 38, intensity: 0.75, color: LAMP },
      { x: 216, y: 37, radius: 38, intensity: 0.75, color: LAMP },
    ],
    flicker: [glow],
    grade: { ambient: 0, tint: [1.03, 0.96, 0.93], lightSteps: 1, glow: 0.14 },
  };
}

// ── The Caravan Master (18×28) ────────────────────────────────────────────

/** A white turban with a jewel, a teal travelling coat over a gold-edged robe, a crimson sash, and the account book always at hand. */
const LEGEND: Readonly<Record<string, readonly [string, number]>> = {
  k: ['ink', 1], E: ['ink', 0],
  W: ['plaster', 5], w: ['plaster', 4], v: ['plaster', 2],
  J: ['crimson', 5], G: ['gold', 5], g: ['gold', 3],
  H: ['skin', 3], h: ['skin', 2], s: ['skin', 1], m: ['skin', 0],
  L: ['lagoon', 5], C: ['lagoon', 4], c: ['lagoon', 3], d: ['lagoon', 2], D: ['lagoon', 1],
  R: ['crimson', 4], r: ['crimson', 3], q: ['crimson', 2],
  S: ['sand', 4], x: ['sand', 2],
  B: ['wood', 4], b: ['wood', 2], P: ['plaster', 5], p: ['plaster', 3], T: ['wood', 1], t: ['wood', 3],
};
const STAND = [
  '......kkkkkk......',
  '....kkvwwWWWkk....',
  '...kvwwvwWWwWWk...',
  '..kvwwvwGGwWwWWk..',
  '..kvwvwwGJGwWwWk..',
  '..kvvwvwwGwWwWwk..',
  '...kvvvwwwwwwwk...',
  '...kshhhhhHHHkwk..',
  '...kshEhhhHEHkwk..',
  '...kshEhhhHEHkwk..',
  '....kshhhshHHkwk..',
  '....kshhssHHhkwk..',
  '.....kshhhHhkwvk..',
  '....kdkshhhkcwvk..',
  '...kdcckSSkccvLCk.',
  '..kdccdgSSGvkcCLk.',
  '..kdcdcgSxGccdCCk.',
  '..kdcdcgSxGcckCCk.',
  '..kDcdqqrrRRRkCck.',
  '..kDckbbbbbqRkcck.',
  '..khhkbPPPpBkkHHk.',
  '..kshkbPPPpBhHHk..',
  '...kkkbbbbbBkkk...',
  '...kDcdgSxGccCk...',
  '...kDcdgSxGccCk...',
  '...kDDdgxxGcdck...',
  '....kkTTkkttkk....',
  '.....kkkk.kkkk....',
];
/** Writing: the book lifted and open, the quill going to and fro. */
const WRITE = STAND.map(
  (row, y) =>
    ({
      14: '...kdcckSSkccvLwk.',
      15: '..kdccdgSSGvkcwPk.',
      16: '.kbbbbbbkbbbbbPwk.',
      17: '.kbPPPPPkPPPPwPBk.',
      18: '.kbPvvvPkPvvkHHBk.',
      19: '.khPPPPPkPPPkhHkk.',
      20: '.khbbbbbkbbbbbBk..',
      21: '..kkDcqqrrRRkkkk..',
      22: '...kDcdgSxGccCk...',
    })[y] ?? row,
);
const WRITE_ON = WRITE.map(
  (row, y) =>
    ({
      14: '...kdcckSSkccvLwk.',
      15: '..kdccdgSSGvkwPkk.',
      17: '.kbPPPPPkPwPPPPBk.',
      18: '.kbPvvvPkkHHkPPBk.',
      19: '.khPPPPPkPkhHkkkk.',
    })[y] ?? row,
);

function grid(rows: readonly string[]): PixelBuffer {
  const b = new PixelBuffer(18, 28);
  if (rows.length !== 28) throw new Error(`caravan-master has ${rows.length} rows`);
  rows.forEach((row, y) => {
    if (row.length !== 18) throw new Error(`caravan-master row ${y} is ${row.length} wide`);
    [...row].forEach((c, x) => {
      const ink = LEGEND[c];
      if (ink) b.set(x, y, R(ink[0], ink[1]));
      else if (c !== '.') throw new Error(`caravan-master row ${y} uses "${c}"`);
    });
  });
  return b;
}

/** Idle: standing, breathing, blinking, and writing in the account book. */
export function caravanMasterFrames(): PixelBuffer[] {
  const breathe = ['..................', ...STAND.slice(0, 23), ...STAND.slice(24)];
  const blink = STAND.map((r, i) => (i === 8 ? '...kshhhhhHHHkwk..' : i === 9 ? '...kshshhhHsHkwk..' : r));
  return [STAND, breathe, STAND, blink, STAND, breathe, WRITE, WRITE_ON, WRITE, WRITE_ON, STAND].map(grid);
}
