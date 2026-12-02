import { bayer, fbm, hash2 } from '../noise';
import { rampIdx, shiftIndex } from '../palette';
import { PixelBuffer } from '../pixel';
import { classify, Layer, TILE, type PathPoint } from '../terrain';

/**
 * v2 ground painter. Same corner-grid layout as v1, but every surface has a
 * hand-shaded material: tufted meadow, stratified cliffs with grass lips,
 * water with depth and an earth bank, or riveted steel plates and molten
 * channels for the industrial world.
 */
export interface GroundStyle {
  /** meadow: organic ground · plates: steel deck · plaza: sandstone flagstones. */
  readonly kind: 'meadow' | 'plates' | 'plaza';
  readonly ground: string;
  readonly groundBase: number;
  readonly cliff: string;
  readonly shore: string;
  /** What fills Water/Deep cells: river water, tropical sea, swamp, molten metal or open space. */
  readonly liquid: 'water' | 'sea' | 'swamp' | 'molten' | 'void';
  readonly path: string;
  readonly flowers: readonly string[];
}

export interface GroundSpec {
  readonly cols: number;
  readonly rows: number;
  readonly corners: Uint8Array;
  readonly seed: number;
  readonly style: GroundStyle;
}

export interface GroundRaster {
  readonly pixels: PixelBuffer;
  readonly layers: Uint8Array;
  readonly width: number;
  readonly height: number;
  /** Distance (px) from each wet pixel to the nearest land; 0 on land. */
  readonly wetDist: Uint8Array;
  /** 1 where a path/road/field has been painted. */
  readonly paved: Uint8Array;
  readonly style: GroundStyle;
}

const R = rampIdx;

function wetDistance(L: Uint8Array, W: number, H: number, max = 14): Uint8Array {
  const d = new Uint8Array(W * H);
  const q: number[] = [];
  for (let i = 0; i < L.length; i++) {
    if (L[i]! > Layer.Water) continue;
    d[i] = 255;
    const x = i % W;
    const y = (i / W) | 0;
    const land = (xx: number, yy: number) => xx >= 0 && yy >= 0 && xx < W && yy < H && L[yy * W + xx]! > Layer.Water;
    if (land(x + 1, y) || land(x - 1, y) || land(x, y + 1) || land(x, y - 1)) {
      d[i] = 1;
      q.push(i);
    }
  }
  for (let h = 0; h < q.length; h++) {
    const i = q[h]!;
    const v = d[i]!;
    if (v >= max) continue;
    const x = i % W;
    const y = (i / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const xx = x + dx;
      const yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      const j = yy * W + xx;
      if (d[j] === 255) {
        d[j] = v + 1;
        q.push(j);
      }
    }
  }
  for (let i = 0; i < d.length; i++) if (d[i] === 255) d[i] = max;
  return d;
}

export function paintGround(spec: GroundSpec): GroundRaster {
  const { style, seed } = spec;
  const W = spec.cols * TILE;
  const H = spec.rows * TILE;
  const L = classify(spec, W, H);
  // Nothing washes up in open space: the shore band belongs to the island.
  if (style.liquid === 'void') for (let i = 0; i < L.length; i++) if (L[i] === Layer.Sand) L[i] = Layer.Ground;
  const at = (x: number, y: number) => L[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))]!;
  const wetDist = wetDistance(L, W, H);
  const b = new PixelBuffer(W, H);
  const meadow = style.kind === 'meadow';
  const plaza = style.kind === 'plaza';
  const organic = style.kind !== 'plates';
  const bank = plaza ? style.cliff : style.liquid === 'sea' ? 'sand' : 'dirt';

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const layer = at(x, y);
      const i = y * W + x;
      const dith = bayer(x, y);
      let c: number;

      if (layer <= Layer.Water) {
        const d = wetDist[i]!;
        const k = at(x, y - 1) > Layer.Water ? 1 : at(x, y - 2) > Layer.Water ? 2 : at(x, y - 3) > Layer.Water ? 3 : 0;
        if (style.liquid === 'void') {
          // Open space: a dark sky with nebula banks and stars.
          const n = fbm(x, y, 46, seed + 61);
          const n2 = fbm(x + 300, y, 20, seed + 62);
          const h = hash2(x, y, seed + 63);
          c = R('ink', n > 0.56 ? 2 : n > 0.44 ? 1 : 0);
          if (n > 0.62 && dith < (n - 0.62) * 5) c = R(n2 > 0.5 ? 'violet' : 'roofB', 1);
          if (n > 0.7 && n2 > 0.55 && dith < 0.5) c = R('violet', 2);
          if (h < 0.0035) c = R('plaster', 5);
          else if (h < 0.005) c = R('neon', 5);
          else if (h < 0.0062) c = R('violet', 6);
          else if (h < 0.0068) c = R('gold', 6);
        } else if (style.liquid === 'swamp') {
          // Still, dark water; duckweed and glowing algae.
          const weed = fbm(x, y, 14, seed + 71);
          if (k === 1) c = R('dirt', 1);
          else if (k === 2) c = R('ink', 2);
          else if (d <= 1) c = R('cloth', 3);
          else if (d <= 3) c = dith < 0.5 ? R('cloth', 2) : R('cloth', 1);
          else c = layer === Layer.Deep && d > 6 ? (dith < 0.5 ? R('cloth', 0) : R('ink', 2)) : dith < 0.3 ? R('cloth', 1) : R('cloth', 0);
          if (weed > 0.66 && d > 1) c = weed > 0.72 ? R('pine', 4) : R('pine', 3);
          else if (weed > 0.62 && d > 1 && dith < 0.5) c = R('pine', 2);
        } else if (style.liquid === 'sea') {
          // Turquoise shallows over a reef, deep blue beyond; foam at the shore.
          if (k === 1) c = R('sand', 1);
          else if (k === 2) c = R('lagoon', 3);
          else if (d <= 1) c = R('plaster', 5);
          else if (d === 2) c = dith < 0.5 ? R('lagoon', 7) : R('plaster', 5);
          else if (d <= 4) c = R('lagoon', 6);
          else if (d <= 7) c = dith < 0.6 ? R('lagoon', 5) : R('lagoon', 4);
          else if (layer !== Layer.Deep) c = fbm(x, y, 8, seed + 72) < 0.38 ? R('lagoon', 3) : R('lagoon', 4);
          else if (d <= 11) c = dith < 0.5 ? R('lagoon', 3) : R('water', 3);
          else c = dith < 0.3 ? R('water', 3) : R('water', 2);
        } else if (style.liquid === 'water') {
          // North bank: an earth (or quay) wall and its dark reflection.
          if (k === 1) c = R(bank, 2);
          else if (k === 2) c = R(bank, 1);
          else if (k === 3) c = R('water', 1);
          else if (d <= 1) c = dith < 0.5 ? R('water', 7) : R('water', 6);
          else if (d === 2) c = R('water', 6);
          else if (d <= 4) c = dith < 0.75 ? R('water', 5) : R('water', 4);
          else if (d <= 8) c = layer === Layer.Deep && dith < 0.5 ? R('water', 3) : R('water', 4);
          else c = layer === Layer.Deep ? (dith < 0.6 ? R('water', 2) : R('water', 3)) : R('water', 3);
        } else {
          // Molten metal: cool crust at the edges, bright flowing core.
          const flow = fbm(x * 0.6, y * 2.2, 9, seed + 41);
          const crust = fbm(x, y, 11, seed + 43);
          if (d <= 1) c = R('metal', 1);
          else if (d === 2) c = R('molten', 2);
          else if (d <= 4) c = dith < 0.5 ? R('molten', 3) : R('molten', 4);
          else if (crust < 0.3) c = crust < 0.22 ? R('molten', 1) : R('molten', 2);
          else c = flow > 0.62 ? R('molten', 7) : flow > 0.5 ? R('molten', 6) : R('molten', 5);
        }
      } else if (layer === Layer.Sand) {
        const nearWet = (at(x, y + 1) <= Layer.Water || at(x, y + 2) <= Layer.Water || at(x + 1, y) <= Layer.Water || at(x - 1, y) <= Layer.Water);
        if (plaza) {
          // Cut-stone quay: courses of blocks, lit top edges.
          const row = Math.floor(y / 5);
          const bx = (x + (row % 2) * 5) % 10;
          const h = hash2(Math.floor((x + (row % 2) * 5) / 10), row, seed + 8);
          c = R(style.shore, 3 + (h < 0.3 ? -1 : 0));
          if (y % 5 === 4 || bx === 0) c = R(style.shore, 1);
          else if (y % 5 === 0) c = R(style.shore, 4);
          if (nearWet && y % 5 !== 4) c = shiftIndex(c, -1);
        } else if (meadow) {
          const h = hash2(x, y, seed + 7);
          c = nearWet ? R('sand', 2) : h < 0.05 ? R('sand', 2) : h > 0.96 ? R('sand', 5) : fbm(x, y, 12, seed) < 0.4 ? R('sand', 3) : R('sand', 4);
        } else {
          // Concrete curb with hazard striping along the molten channel.
          const nearLiquid = nearWet || at(x, y + 3) <= Layer.Water || at(x, y - 2) <= Layer.Water || at(x + 2, y) <= Layer.Water || at(x - 2, y) <= Layer.Water;
          if (nearLiquid) c = ((x + y) >> 2) % 2 ? R('gold', 3) : R('metal', 1);
          else c = hash2(x, y, seed) < 0.06 ? R('smoke', 3) : R('smoke', 4);
        }
      } else {
        const high = layer === Layer.High;
        if (meadow) {
          const n = fbm(x, y, 42, seed + (high ? 11 : 1)) + (fbm(x, y, 9, seed + 2) - 0.5) * 0.14;
          let step = style.groundBase + (high ? 1 : 0);
          if (n < 0.36) step -= 1;
          else if (n < 0.4) step -= dith < 0.5 ? 1 : 0;
          else if (n > 0.66) step += 1;
          else if (n > 0.62) step += dith < 0.5 ? 1 : 0;
          c = R(style.ground, step);
        } else if (plaza) {
          // Sandstone flagstones in staggered courses, with drifts of sand.
          const drift = fbm(x, y, 60, seed + 31) + (fbm(x, y, 8, seed + 32) - 0.5) * 0.12;
          if (high) {
            // Mesa top: wind-cut red rock with pale scrub.
            const n = fbm(x, y, 20, seed + 37) + (fbm(x, y, 5, seed + 38) - 0.5) * 0.2;
            c = R(style.cliff, n < 0.38 ? 3 : n > 0.62 ? 5 : 4);
            if (n > 0.66 && dith < 0.5) c = R(style.cliff, 6);
            const hh = hash2(x, y, seed + 39);
            if (hh < 0.012) c = R('leaf', 3);
            else if (hh < 0.02) c = R('wheat', 3);
          } else if (drift < 0.38) {
            const rip = Math.sin((x * 0.25 + y * 0.9) + fbm(x, y, 24, seed + 33) * 9);
            c = R('sand', rip > 0.75 ? 5 : rip < -0.8 ? 3 : 4);
            if (drift > 0.355 && dith < 0.5) c = R('sand', 3);
          } else {
            const SH = 11;
            const row = Math.floor(y / SH);
            const SW = 18 + (row % 3) * 3;
            const off = Math.floor(hash2(row, 0, seed + 34) * SW);
            const col = Math.floor((x + off) / SW);
            const sx = (x + off) % SW;
            const sy = y % SH;
            const h = hash2(col, row, seed + 35);
            const base = style.groundBase + (high ? 1 : 0) + (h < 0.22 ? -1 : h > 0.85 ? 1 : 0);
            c = R(style.ground, base);
            const wear = fbm(x, y, 7, seed + 40);
            if (sy === SH - 1 || sx === SW - 1) c = R(style.ground, base - 1);
            else if (sy === 0) c = R(style.ground, base + 1);
            else if (wear < 0.3 && dith < 0.5) c = R(style.ground, base - 1);
            else if (hash2(x, y, seed + 36) < 0.02) c = R(style.ground, base - 1);
            if (drift < 0.44 && dith < (0.44 - drift) * 14) c = R('sand', 4); // sand blown over the stones
          }
        } else {
          // Large deck plates over poured concrete; the two alternate in broad zones.
          const P = 32;
          const px = x % P;
          const py = y % P;
          const zone = fbm(x, y, 90, seed + 21);
          if (!high && zone < 0.46) {
            // Concrete: speckled, with expansion joints every 48 px.
            const h = hash2(x, y, seed + 22);
            c = R('smoke', h < 0.08 ? 2 : h > 0.95 ? 4 : 3);
            if (x % 48 === 0 || y % 48 === 0) c = R('smoke', 2);
          } else {
            const plate = hash2(Math.floor(x / P), Math.floor(y / P), seed + 3);
            const base = (high ? 4 : 3) + (plate < 0.3 ? -1 : 0);
            if (px === 0 || py === 0) c = R('metal', base - 1);
            else if (px === 1 || py === 1) c = R('metal', base + 1);
            else if ((px === 3 || px === P - 4) && (py === 3 || py === P - 4)) c = R('metal', base + 2);
            else if (plate > 0.6 && (px + py) % 6 === 0 && px > 5 && py > 5 && px < P - 5 && py < P - 5) c = R('metal', base + 1);
            else c = R('metal', base);
          }
          if (fbm(x, y, 18, seed + 5) < 0.24) c = shiftIndex(c, -1); // oil and soot
        }
        // Sunlit lip along the southern edge of a plateau.
        if (high && (at(x, y + 1) !== Layer.High || at(x, y + 2) !== Layer.High)) c = shiftIndex(c, 2);
      }
      b.data[i] = c;
    }
  }

  // Grass blades and flowers (meadow only).
  if (meadow) {
    for (let y = 1; y < H - 2; y++) {
      for (let x = 1; x < W - 1; x++) {
        const layer = at(x, y);
        if (layer < Layer.Ground || at(x, y + 1) !== layer || at(x, y + 2) !== layer) continue;
        const h = hash2(x, y, seed + 5);
        const patch = fbm(x, y, 30, seed + 9);
        if (h < 0.05) {
          b.shift(x, y, 2).shift(x - 1, y + 1, 1).shift(x + 1, y + 1, 1).shift(x, y + 1, -1);
        } else if (h < 0.062) {
          b.shift(x, y, -1).shift(x + 1, y, -1);
        } else if (h > 1 - (patch > 0.6 ? 0.012 : 0.0025) && style.flowers.length) {
          const petal = R(style.flowers[Math.floor(hash2(y, x, seed) * style.flowers.length)]!, 4);
          b.set(x, y, 'gold5').set(x - 1, y, petal).set(x + 1, y, petal).set(x, y - 1, petal).shift(x, y + 1, -2);
        }
      }
    }
  }

  // Cliff faces below plateaus.
  const CH = organic ? 16 : 12;
  for (let x = 0; x < W; x++) {
    const crack = hash2(Math.floor(x / 2), 0, seed + 77) < 0.12;
    const strataOff = Math.floor(hash2(Math.floor(x / 7), 1, seed + 78) * 6);
    for (let y = 0; y < H - 1; y++) {
      if (at(x, y) !== Layer.High || at(x, y + 1) === Layer.High) continue;
      let k = 1;
      for (; k <= CH; k++) {
        const py = y + k;
        if (py >= H || at(x, py) === Layer.High) break;
        let c: number;
        if (organic) {
          const r = (k + strataOff) % 6;
          c = r === 0 ? R(style.cliff, 2) : r === 1 ? R(style.cliff, 6) : fbm(x, py, 3, seed + 80) < 0.4 ? R(style.cliff, 3) : R(style.cliff, 4);
          if (k > CH - 4) c = shiftIndex(c, -1); // the foot of the cliff sits in shade
          if (crack && k > 3 && k < CH - 1) c = R(style.cliff, 1);
          const lip = plaza ? style.cliff : style.ground;
          if (k === 1) c = R(lip, plaza ? 3 : 2);
          else if (k === 2 && hash2(x, py, seed) < 0.7) c = R(lip, plaza ? 2 : 1);
          else if (k === 3 && hash2(x, py, seed) < 0.3) c = R(lip, 1);
        } else {
          // Industrial retaining wall: panels and a warning band.
          const pane = x % 12 === 0;
          c = pane ? R('metal', 1) : k <= 2 ? R('gold', 3) : k === 3 ? R('metal', 1) : k % 4 === 0 ? R('metal', 2) : R('metal', 3);
          if (k <= 2 && ((x >> 2) % 2 === 0)) c = R('metal', 1);
        }
        if (k === CH) c = R(organic ? style.cliff : 'metal', 0);
        b.data[py * W + x] = c;
      }
      if (k > CH) {
        for (let s = 0; s < 3; s++) {
          const py = y + CH + 1 + s;
          if (py < H && at(x, py) !== Layer.High) b.shift(x, py, s === 0 ? -2 : -1);
        }
      }
    }
  }
  // Plateaus throw a shadow to the east; their west faces catch the light.
  for (let y = 0; y < H; y++) {
    for (let x = 1; x < W - 3; x++) {
      if (at(x, y) === Layer.High) continue;
      if (at(x - 1, y) === Layer.High && at(x - 1, y + 1) === Layer.High) {
        b.shift(x, y, -2).shift(x + 1, y, -1);
      }
      if (at(x + 1, y) === Layer.High && at(x + 1, y + 1) === Layer.High) {
        b.set(x, y, R(organic ? style.cliff : 'metal', organic ? 4 : 5));
      }
    }
  }

  // Static ripples on open water; wave crests at sea.
  if (style.liquid === 'water' || style.liquid === 'sea') {
    const sea = style.liquid === 'sea';
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W - 8; x++) {
        if (wetDist[y * W + x]! < (sea ? 6 : 4) || hash2(x, y, seed + 90) > (sea ? 0.006 : 0.004)) continue;
        const len = (sea ? 4 : 3) + Math.floor(hash2(y, x, seed) * 3);
        const deep = L[y * W + x] === Layer.Deep && wetDist[y * W + x]! > 9;
        const lo = sea ? R(deep ? 'water' : 'lagoon', deep ? 5 : 6) : R('water', 5);
        const hi = sea ? R(deep ? 'water' : 'lagoon', deep ? 6 : 7) : R('water', 6);
        for (let i = 0; i < len; i++) {
          if (wetDist[y * W + x + i]! < 3) continue;
          b.set(x + i, y, i === 0 || i === len - 1 ? lo : hi);
          if (sea && i > 0 && i < len - 1) b.set(x + i, y + 1, R(deep ? 'water' : 'lagoon', deep ? 2 : 3));
        }
      }
    }
  }

  // Floating islands: rocky undersides hang into the void, roots and crystals below.
  if (style.liquid === 'void') {
    for (let x = 0; x < W; x++) {
      for (let y = 1; y < H - 1; y++) {
        if (at(x, y) <= Layer.Water || at(x, y + 1) > Layer.Water) continue;
        let thick = 0;
        while (thick < 120 && at(x, y - thick) > Layer.Water) thick++;
        const depth = Math.max(3, Math.min(30, Math.round(thick * 0.42 + (fbm(x, 0, 6, seed + 64) - 0.5) * 10)));
        const strata = Math.floor(hash2(Math.floor(x / 6), 2, seed + 65) * 5);
        for (let k = 1; k <= depth; k++) {
          const py = y + k;
          if (py >= H || at(x, py) > Layer.Water) break;
          const t = k / depth;
          let c = R(style.cliff, t < 0.2 ? 4 : t < 0.5 ? 3 : t < 0.8 ? 2 : 1);
          if ((k + strata) % 5 === 0) c = shiftIndex(c, -1);
          if (k === 1) c = R(style.ground, 2);
          else if (k === 2) c = R(style.ground, 1);
          if (k === depth) c = R(style.cliff, 0);
          b.data[py * W + x] = c;
        }
        const h = hash2(x, y, seed + 66);
        const tip = y + depth + 1;
        if (h < 0.06) for (let k = 0; k < 3 + Math.floor(h * 90); k++) b.set(x, tip + k, R('pine', k > 4 ? 1 : 2));
        else if (h > 0.975) b.set(x, tip, R('neon', 5)).set(x, tip + 1, R('neon', 4)).set(x, tip + 2, R('neon', 3));
      }
    }
  }

  return { pixels: b, layers: L, width: W, height: H, wetDist, paved: new Uint8Array(W * H), style };
}

// ───────────────────────────── Paths, roads, rails, fields ─────────────────────────────

interface Stamp {
  along: Float32Array;
  across: Float32Array;
  mask: Uint8Array;
}

function stampPolyline(W: number, H: number, points: readonly PathPoint[], radius: number): Stamp {
  const along = new Float32Array(W * H);
  const across = new Float32Array(W * H).fill(99);
  const mask = new Uint8Array(W * H);
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const c = points[i + 1]!;
    const len = Math.hypot(c.x - a.x, c.y - a.y);
    const ux = (c.x - a.x) / len;
    const uy = (c.y - a.y) / len;
    const x0 = Math.max(0, Math.floor(Math.min(a.x, c.x) - radius - 1));
    const x1 = Math.min(W - 1, Math.ceil(Math.max(a.x, c.x) + radius + 1));
    const y0 = Math.max(0, Math.floor(Math.min(a.y, c.y) - radius - 1));
    const y1 = Math.min(H - 1, Math.ceil(Math.max(a.y, c.y) + radius + 1));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5 - a.x;
        const py = y + 0.5 - a.y;
        const t = Math.max(0, Math.min(len, px * ux + py * uy));
        const off = px * -uy + py * ux;
        const d = Math.hypot(px - ux * t, py - uy * t);
        if (d > radius) continue;
        const i = y * W + x;
        if (d < Math.abs(across[i]!)) {
          across[i] = Math.sign(off) * d;
          along[i] = total + t;
          mask[i] = 1;
        }
      }
    }
    total += len;
  }
  return { along, across, mask };
}

/** Dirt trail (meadow) or asphalt road (plates). Skips water: bridges are objects. */
export function paintPath(g: GroundRaster, points: readonly PathPoint[], radius = 3.2): void {
  const { width: W, height: H, pixels: b, layers, style } = g;
  const s = stampPolyline(W, H, points, radius);
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && s.mask[y * W + x] === 1 && layers[y * W + x]! > Layer.Water;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!on(x, y)) continue;
      const h = hash2(x, y, 313);
      const topEdge = !on(x, y - 1);
      const edge = topEdge || !on(x, y + 1) || !on(x - 1, y) || !on(x + 1, y);
      if (style.kind === 'meadow') {
        if (edge && h < 0.3) continue; // grass creeps over the edge
        const P = style.path;
        let c = fbm(x, y, 10, 5) < 0.42 ? R(P, 4) : R(P, 5);
        if (topEdge) c = R(P, 3);
        else if (edge) c = R(P, 4);
        else if (h < 0.025) c = R(P, 6);
        else if (h > 0.975) c = R(P, 3);
        b.data[i] = c;
        if (h < 0.025 && !edge) b.set(x, y + 1, R(P, 3));
      } else if (style.kind === 'plaza') {
        // Paved avenue: pale square setts with dark joints and a kerb.
        const a = Math.abs(s.across[i]!);
        const t = s.along[i]!;
        const P = style.path;
        let c = R(P, (Math.floor(t / 4) + Math.floor((s.across[i]! + 8) / 4)) % 2 ? 4 : 3);
        if (t % 4 < 1 || (s.across[i]! + 8) % 4 < 1) c = R(P, 2);
        if (a > radius - 1.2) c = topEdge ? R(P, 5) : R(P, 1);
        b.data[i] = c;
      } else {
        const a = Math.abs(s.across[i]!);
        let c = hash2(x, y, 9) < 0.08 ? R('smoke', 1) : R('smoke', 2);
        if (a > radius - 1.2) c = R('metal', 5); // kerb
        else if (a < 0.7 && s.along[i]! % 12 < 6) c = R('gold', 4); // lane dashes
        b.data[i] = c;
      }
      g.paved[i] = 1;
    }
  }
}

/** Railway: sleepers and two steel rails. */
export function paintRail(g: GroundRaster, points: readonly PathPoint[]): void {
  const { width: W, height: H, pixels: b } = g;
  const s = stampPolyline(W, H, points, 4.5);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!s.mask[i]) continue;
      const a = s.across[i]!;
      const t = s.along[i]!;
      let c: number | null = null;
      if (Math.abs(a) < 4.5 && t % 5 < 2) c = t % 5 < 1 ? R('wood', 3) : R('wood', 2);
      else if (Math.abs(a) < 4) c = R('smoke', 2); // ballast
      if (Math.abs(Math.abs(a) - 2.6) < 0.6) c = a > 0 ? R('metal', 7) : R('metal', 6);
      else if (Math.abs(Math.abs(a) - 3.4) < 0.4) c = R('metal', 1);
      if (c !== null) b.data[i] = c;
      g.paved[i] = 1;
    }
  }
}

/** Tilled field with rows of wheat. */
export function paintField(g: GroundRaster, x0: number, y0: number, w: number, h: number): void {
  const b = g.pixels;
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const r = (y - y0) % 5;
      const hs = hash2(x, y, 51);
      let c: string;
      if (x === x0 || x === x0 + w - 1 || y === y0 + h - 1) c = 'dirt3';
      else if (r === 0) c = 'dirt2';
      else if (r === 1) c = hs < 0.5 ? 'wheat5' : 'wheat4';
      else if (r === 2) c = hs < 0.3 ? 'wheat5' : 'wheat3';
      else if (r === 3) c = hs < 0.4 ? 'wheat3' : 'wheat2';
      else c = 'dirt3';
      b.set(x, y, c);
      g.paved[y * g.width + x] = 1;
    }
  }
}
