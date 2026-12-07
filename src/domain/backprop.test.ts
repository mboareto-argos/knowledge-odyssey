import { describe, expect, it } from 'vitest';

import { TREE_DATA } from '../content/treeData.data';
import { sameData, treeData, NET } from '../../scripts/tree-data';
import { adamFirstStep, blame, chainGraph, differences, gateBack, gradOf, params, paramName, relError, runOn, sgdLimit, type Valley } from './backprop';

/** The Great Neuron Tree's functions and data (ADR 0029, proposal §8 and §15, stage 3). */
const X = [1, 2];
const VALLEY: Valley = { a: 1, b: 25, start: [-4, 1], tol: 1e-3, blowup: 1e6, maxSteps: 500 };

describe('the Roots of Blame', () => {
  it('Chain: L = (a·b + c)² at a = 2, b = −3, c = 10 sends back 8, 8, −24 and 16', () => {
    const g = Object.fromEntries(chainGraph(2, -3, 10).map((n) => [n.id, [n.value, n.grad]]));
    expect(g).toEqual({ L: [16, 1], u: [4, 8], m: [-6, 8], c: [10, 8], a: [2, -24], b: [-3, 16] });
  });

  it('Gates: add copies, multiply swaps, max routes', () => {
    expect(gateBack('add', 3, -4, 2)).toEqual([2, 2]);
    expect(gateBack('multiply', 3, -4, 2)).toEqual([-8, 6]);
    expect(gateBack('max', 3, -4, 2)).toEqual([2, 0]);
    expect(gateBack('max', -1, 0, 2)).toEqual([0, 2]);
  });

  it('Blame: the shrine’s network at x = (1, 2) gives the proposal’s gradients, and the dark unit’s row is zero', () => {
    const b = blame(NET, X, 0);
    expect(b.out).toEqual([2, 2]);
    expect(b.loss).toBeCloseTo(Math.LN2, 12);
    expect(b.d2).toEqual([-0.5, 0.5]);
    expect(b.dW2.map((r) => r.map((v) => v + 0))).toEqual([[0, -0.5], [0, 0.5]]);
    expect(b.dh).toEqual([-1, 0.5]);
    expect(b.d1).toEqual([0, 0.5]);
    expect(b.dW1).toEqual([[0, 0], [0.5, 1]]);
    expect(b.db1).toEqual([0, 0.5]);
    expect(b.dW1[0]!.every((v) => v === 0)).toBe(true);
  });

  it('Blame agrees with central differences on every parameter, at both inputs', () => {
    for (const x of [X, [2, 1], [0.5, -1]]) {
      const b = blame(NET, x, 0);
      for (const p of params(NET)) {
        const n = differences(NET, x, 0, p, 1e-5).central;
        expect(Math.abs(gradOf(b, p) - n), `${paramName(p)} at (${x})`).toBeLessThan(1e-8);
      }
    }
  });

  it('Check: the central difference’s error falls as h², the forward one’s as h, until rounding wins', () => {
    const { rows, grad } = TREE_DATA.check;
    const err = (k: 'central' | 'forward') => rows.map((r) => relError(grad, r[k]));
    const [c, f] = [err('central'), err('forward')];
    // From h = 0.1 to 1e-3: the central error drops about 10⁴ times, the forward one about 10² times.
    expect(c[0]! / c[2]!).toBeGreaterThan(5e3);
    expect(f[0]! / f[2]!).toBeGreaterThan(50);
    expect(f[0]! / f[2]!).toBeLessThan(200);
    for (let i = 0; i < 5; i++) expect(c[i]!, `h = ${rows[i]!.h}`).toBeLessThan(f[i]!);
    // Rounding: at h = 1e-8 the central error is worse than at 1e-5.
    expect(c[7]!).toBeGreaterThan(c[4]!);
    expect(Math.min(...c)).toBeLessThan(1e-9);
  });

  it('Check: a nudge that crosses the ReLU’s kink reads about −0.13 where the gradient is 0', () => {
    const k = TREE_DATA.check.kink;
    expect(k.grad).toBe(0);
    expect(k.central).toBeCloseTo(-0.1266, 3);
    expect(differences(NET, X, 0, k.param, 1e-5).central).toBe(0);
  });
});

describe('the Three Winds', () => {
  it('Valley: SGD, momentum and Adam reach the floor in 88, 48 and 61 steps', () => {
    expect(TREE_DATA.winds.map((w) => [w.kind, w.run.reached])).toEqual([
      ['sgd', 88],
      ['momentum', 48],
      ['adam', 61],
    ]);
    for (const w of TREE_DATA.winds) expect(w.run.path).toHaveLength(w.run.reached! + 1);
  });

  it('Too fast: SGD converges below η = 2/25 = 0.08 and diverges above', () => {
    expect(sgdLimit(VALLEY)).toBe(0.08);
    for (const eta of [0.02, 0.05, 0.07, 0.079, 0.0799]) expect(runOn({ ...VALLEY, maxSteps: 5000 }, 'sgd', { eta }).reached, `η = ${eta}`).not.toBeNull();
    for (const eta of [0.0801, 0.081, 0.09, 0.1]) expect(runOn({ ...VALLEY, maxSteps: 5000 }, 'sgd', { eta }).diverged, `η = ${eta}`).not.toBeNull();
    expect(TREE_DATA.rates.map((r) => [r.eta, r.run.reached, r.run.diverged])).toEqual([
      [0.02, 223, null],
      [0.05, 88, null],
      [0.07, 62, null],
      [0.079, 187, null],
      [0.081, null, 229],
      [0.09, null, 26],
    ]);
  });

  it('Memory: β = 0.9 is the one that reaches the floor within 200 steps at η = 0.005', () => {
    expect(TREE_DATA.memory.map((m) => [m.beta, m.run.reached !== null])).toEqual([
      [0, false],
      [0.5, false],
      [0.9, true],
      [0.99, false],
    ]);
  });

  it('Correction: Adam’s first step is η·sign(g) with the correction, and about 3.16·η without', () => {
    expect(adamFirstStep(5, 0.3, true)).toBeCloseTo(0.3, 6);
    expect(adamFirstStep(-25, 0.3, true)).toBeCloseTo(-0.3, 6);
    expect(adamFirstStep(5, 0.3, false) / 0.3).toBeCloseTo(0.1 / Math.sqrt(0.001), 4);
    const [withC, without] = TREE_DATA.correction;
    const step = (r: typeof withC) => Math.abs(r!.run.path[1]![0] - r!.run.path[0]![0]);
    expect(step(withC)).toBeCloseTo(0.3, 3);
    expect(step(without)).toBeCloseTo(0.9487, 3);
  });

  it('the data file is what the generator writes, to within the rounding a platform adds at tiny h', () => {
    expect(sameData(TREE_DATA, JSON.parse(JSON.stringify(treeData())))).toBe(true);
    // The tolerance still catches a real change: a nudged rate, or a check row a millionth off.
    const moved = JSON.parse(JSON.stringify(TREE_DATA));
    moved.rates[0].eta = 0.021;
    expect(sameData(TREE_DATA, moved)).toBe(false);
    const row = JSON.parse(JSON.stringify(TREE_DATA));
    row.check.rows[3].central += 2e-6;
    expect(sameData(TREE_DATA, row)).toBe(false);
  });
});
