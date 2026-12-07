import { describe, expect, it } from 'vitest';

import { SHRINE_DATA } from '../content/shrineData.data';
import { STUDY_KITS } from '../content/studyKits';
import { ACTIVATIONS, act, collapse, deadSample, erf, forward, geluMinimum, Phi, saturationSample, slope, tentPieces, tentPower, type Layer } from './activations';

/** The Perceptron Shrine's functions (ADR 0028, stage 3): the facts the widgets and the units state. */
const NET: Layer[] = [
  { W: [[1, -1], [2, 1]], b: [0, -3] },
  { W: [[1, 1], [-1, 2]], b: [1, 0] },
];

describe('the four activations', () => {
  it('erf and Φ are accurate enough for an exact GELU', () => {
    expect(erf(0)).toBeCloseTo(0, 7);
    expect(erf(1)).toBeCloseTo(0.8427008, 6);
    expect(erf(-1)).toBeCloseTo(-0.8427008, 6);
    expect(Phi(1.96)).toBeCloseTo(0.975, 3);
  });

  it('every slope matches a finite difference, away from ReLU’s kink', () => {
    const h = 1e-5;
    for (const a of ACTIVATIONS)
      for (let z = -6; z <= 6; z += 0.37) expect(slope(a, z), `${a} at ${z}`).toBeCloseTo((act(a, z + h) - act(a, z - h)) / (2 * h), 4);
  });

  it('σ′ is at most 1/4 at 0, tanh′ at most 1, GELU′(0) = ½, and both tails are flat by z = 3', () => {
    let maxS = 0;
    let maxT = 0;
    for (let z = -8; z <= 8; z += 0.01) {
      maxS = Math.max(maxS, slope('sigmoid', z));
      maxT = Math.max(maxT, slope('tanh', z));
    }
    expect(maxS).toBeCloseTo(0.25, 6);
    expect(slope('sigmoid', 0)).toBe(0.25);
    expect(maxT).toBeCloseTo(1, 6);
    expect(slope('gelu', 0)).toBeCloseTo(0.5, 7);
    expect(slope('sigmoid', 3)).toBeCloseTo(0.045, 3);
    expect(slope('tanh', 3)).toBeCloseTo(0.0099, 4);
    expect(slope('sigmoid', 5)).toBeCloseTo(0.0066, 4);
    expect(slope('tanh', 5)).toBeCloseTo(0.00018, 5);
    expect([slope('relu', -1), slope('relu', 0), slope('relu', 2)]).toEqual([0, 0, 1]);
  });

  it('GELU dips to about −0.170 near z ≈ −0.752, and its slope passes 1 at z = 3', () => {
    const m = geluMinimum();
    expect(m.z).toBeCloseTo(-0.752, 3);
    expect(m.value).toBeCloseTo(-0.17, 3);
    expect(slope('gelu', 3)).toBeCloseTo(1.012, 3);
    // The exact GELU and PyTorch’s tanh approximation differ by less than 0.0005 on [−6, 6].
    const approx = (z: number) => 0.5 * z * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (z + 0.044715 * z ** 3)));
    let gap = 0;
    for (let z = -6; z <= 6; z += 0.01) gap = Math.max(gap, Math.abs(act('gelu', z) - approx(z)));
    expect(gap).toBeLessThan(0.0005);
  });
});

describe('the shrine’s network', () => {
  it('traces x = (1, 2): z₁ = (−1, 1), h = (0, 1), out = (2, 2), the last layer left affine', () => {
    const [l1, l2] = forward(NET, [1, 2], 'relu');
    expect(l1).toEqual({ z: [-1, 1], h: [0, 1] });
    expect(l2).toEqual({ z: [2, 2], h: [2, 2] });
  });

  it('without the bend, it folds into W₂W₁ = [[3, 0], [3, 3]] and (−2, −6), the same map the forward pass gives', () => {
    const c = collapse(NET);
    expect(c).toEqual({ W: [[3, 0], [3, 3]], b: [-2, -6] });
    for (const x of [[1, 2], [0, 0], [-1.5, 0.5], [3, -2]]) {
      const out = forward(NET, x, 'identity').at(-1)!.h;
      expect(out).toEqual(c.W.map((r, i) => r[0]! * x[0]! + r[1]! * x[1]! + c.b[i]!));
    }
    expect(forward(NET, [1, 2], 'identity').at(-1)!.h).toEqual([1, 3]);
  });

  it('runs any depth, and refuses a layer whose shape does not fit', () => {
    const deep = [...NET.slice(0, 1), { W: [[1, 0], [0, 1]], b: [0, 0] }, ...NET.slice(1)];
    expect(forward(deep, [1, 2], 'relu').at(-1)!.h).toEqual([2, 2]);
    expect(() => forward([{ W: [[1, 2, 3]], b: [0] }], [1, 2], 'relu')).toThrow(/3 columns for 2 inputs/);
  });

  it('is the network the kit and the guided step give', () => {
    const glass = STUDY_KITS['w2-shrine']!.glass!;
    expect(glass.net).toEqual(NET);
    expect(glass.x).toEqual([1, 2]);
  });
});

describe('the tent', () => {
  it('folds [0, 1] onto itself, doubling its linear pieces with each layer of two units', () => {
    expect([1, 2, 3, 4].map(tentPieces)).toEqual([2, 4, 8, 16]);
    for (const m of [1, 2, 3, 4])
      for (let i = 0; i <= 64; i++) {
        expect(tentPower(i / 64, m)).toBeGreaterThanOrEqual(0);
        expect(tentPower(i / 64, m)).toBeLessThanOrEqual(1);
      }
    expect(tentPower(0.25, 2)).toBe(1);
  });
});

describe('the Four Flames’ data (scripts/shrine-data.ts)', () => {
  it('is what the generator writes', () => {
    expect(SHRINE_DATA).toEqual({ saturation: saturationSample(28), dead: deadSample(3) });
  });

  it('saturates less as the weights shrink, close to 76%, 32% and 0.3%', () => {
    const sc = SHRINE_DATA.saturation.scales;
    expect(sc.map((x) => x.s)).toEqual([1, 0.3, 0.1]);
    expect(sc.map((x) => x.expected)).toEqual([0.7642, 0.3173, 0.0027]);
    for (let i = 1; i < sc.length; i++) expect(sc[i]!.frac).toBeLessThan(sc[i - 1]!.frac);
    for (const x of sc) {
      expect(Math.abs(x.frac - x.expected)).toBeLessThan(0.03);
      expect(x.std / (x.s * Math.sqrt(SHRINE_DATA.saturation.d))).toBeGreaterThan(0.9);
      expect(x.std / (x.s * Math.sqrt(SHRINE_DATA.saturation.d))).toBeLessThan(1.1);
      expect(x.hist.reduce((a, v) => a + v, 0)).toBe(SHRINE_DATA.saturation.n * SHRINE_DATA.saturation.units);
    }
  });

  it('never revives a unit as the biases go down, and kills some but not all on the way', () => {
    const sh = SHRINE_DATA.dead.shifts;
    for (let i = 1; i < sh.length; i++) sh[i]!.lit.forEach((v, u) => expect(v).toBeLessThanOrEqual(sh[i - 1]!.lit[u]!));
    const dead = sh.map((s) => s.lit.filter((v) => v === 0).length);
    expect(dead[0]).toBe(0);
    for (let i = 1; i < dead.length; i++) expect(dead[i]).toBeGreaterThanOrEqual(dead[i - 1]!);
    expect(dead.at(-1)).toBeGreaterThan(0);
    expect(dead.at(-1)).toBeLessThan(8);
    expect(sh.every((s) => s.lit.length === 8 && s.lit.every((v) => v <= SHRINE_DATA.dead.n))).toBe(true);
  });
});
