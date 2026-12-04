import { describe, expect, it } from 'vitest';

import { CURVE_CONFIG, CURVE_DATA } from '../content/curveBench.data';
import { accuracy, basisOf, cheapest, choose, confusion, cost, errorOn, falsePositiveRate, features, fitRidge, generateCurve, precision, recall, solve, weightNorm, type CurveData } from './models';

/** The Practice Pavilion's numbers (ADR 0020, proposal §8 and §11): properties, not hand-copied numbers. */
const D = CURVE_DATA;

describe('the closed-form fit', () => {
  it('solves small systems exactly, and scales with the training set only', () => {
    expect(solve([[2, 1], [1, 3]], [3, 5]).map((v) => Number(v.toFixed(12)))).toEqual([0.8, 1.4]);
    const b = basisOf([0, 0.5, 1], 2);
    expect(b.mx).toBeCloseTo(0.5, 12);
    // Every scaled column has mean 0 and spread 1 on the training x.
    for (let k = 0; k < 2; k++) {
      const col = [0, 0.5, 1].map((x) => features(b, 2, x)[k]!);
      expect(col.reduce((a, c) => a + c, 0)).toBeCloseTo(0, 12);
      expect(col.reduce((a, c) => a + c * c, 0) / 3).toBeCloseTo(1, 12);
    }
  });

  it('recovers a straight line, and the L2 brake shrinks ‖w‖ without touching b', () => {
    const x = [0, 0.25, 0.5, 0.75, 1];
    const y = x.map((v) => 2 * v + 1);
    const basis = basisOf(x, 1);
    const free = fitRidge(basis, 1, 0, x, y);
    const braked = fitRidge(basis, 1, 0.1, x, y);
    expect(free.b).toBeCloseTo(2, 12);
    expect(braked.b).toBeCloseTo(free.b, 12);
    expect(weightNorm(braked)).toBeLessThan(weightNorm(free));
    // (XᵀX + nλI) w = Xᵀ(y − ȳ) with one standardised column: w = sd(y) / (1 + λ).
    expect(braked.w[0]!).toBeCloseTo(free.w[0]! / 1.1, 12);
  });
});

describe('the Curve Bench’s data (properties)', () => {
  const train0 = D.degrees.map((k) => errorOn(D, 'train', k, 0));
  const val0 = D.degrees.map((k) => errorOn(D, 'validation', k, 0));

  it('(1) with λ = 0, the training error never rises with the degree', () => {
    for (let i = 1; i < train0.length; i++) expect(train0[i]!).toBeLessThanOrEqual(train0[i - 1]! + 1e-12);
    expect(train0[0]!).toBeGreaterThan(10 * train0.at(-1)!);
  });

  it('(2) the validation minimum (λ = 0) is at an intermediate degree, and degree 10 has at least 5× it', () => {
    const min = Math.min(...val0);
    const best = val0.indexOf(min) + 1;
    expect(best).toBeGreaterThan(2);
    expect(best).toBeLessThan(8);
    expect(val0[9]!).toBeGreaterThanOrEqual(5 * min);
    expect(val0[0]!).toBeGreaterThan(2 * min);
  });

  it('(3) at degree 10, some λ > 0 lowers the validation error', () => {
    expect(D.lambdas.filter((l) => l > 0).some((l) => errorOn(D, 'validation', 10, l) < val0[9]!)).toBe(true);
  });

  it('(4) the choice sees only the training fits and the validation set: the chests can be anything', () => {
    const scrambled: CurveData = { ...D, chestA: { x: D.chestA.x, y: D.chestA.y.map((v) => -100 * v) }, chestB: { x: [0.5], y: [1e6] } };
    expect(choose(scrambled, 'validation')).toEqual(choose(D, 'validation'));
  });

  it('(5) the sealed chest flatters the degree it picks for itself: worse on a chest it never saw', () => {
    const byA = choose(D, 'chestA', [0]);
    const byVal = choose(D, 'validation', [0]);
    expect(byA.degree).not.toBe(byVal.degree);
    expect(byA.error).toBeLessThan(errorOn(D, 'chestB', byA.degree, 0));
    expect(errorOn(D, 'chestB', byVal.degree, 0)).toBeLessThan(errorOn(D, 'chestB', byA.degree, 0));
  });

  it('(6) the stored coefficients are the generator’s, to 1e-9, and the file is what it writes', () => {
    const again = generateCurve(CURVE_CONFIG);
    expect(again.train).toEqual(D.train);
    expect(again.chestB).toEqual(D.chestB);
    D.lambdas.forEach((l, li) =>
      D.degrees.forEach((k) => {
        const f = fitRidge(D.basis, k, l, D.train.x, D.train.y);
        const stored = D.fits[li]![k - 1]!;
        expect(Math.abs(f.b - stored.b)).toBeLessThan(1e-9);
        f.w.forEach((w, i) => expect(Math.abs(w - stored.w[i]!), `degree ${k}, λ ${l}, w${i + 1}`).toBeLessThan(1e-9));
      }),
    );
  });

  it('(7) every validation and chest x lies inside the training range, which includes both ends', () => {
    const lo = Math.min(...D.train.x);
    const hi = Math.max(...D.train.x);
    expect([lo, hi]).toEqual([0, 1]);
    for (const s of [D.validation, D.chestA, D.chestB]) for (const x of s.x) expect(x > lo && x < hi).toBe(true);
    expect([D.train, D.validation, D.chestA, D.chestB].map((s) => s.x.length)).toEqual([12, 12, 12, 12]);
  });
});

describe('the Threshold Gate (proposal §11)', () => {
  const POS = [0.95, 0.92, 0.88, 0.85, 0.81, 0.78, 0.74, 0.71, 0.68, 0.64, 0.61, 0.58, 0.55, 0.52, 0.47, 0.43, 0.38, 0.33, 0.27, 0.18];
  const NEG = [0.82, 0.73, 0.66, 0.59, 0.54, 0.49, 0.45, 0.42, 0.39, 0.35, 0.31, 0.28, 0.25, 0.22, 0.19, 0.16, 0.13, 0.1, 0.07, 0.04];
  const MORE = [0.3, 0.26, 0.24, 0.21, 0.17, 0.15, 0.12, 0.11, 0.09, 0.08, 0.06, 0.05, 0.04, 0.03, 0.03, 0.02, 0.02, 0.01];

  it('reproduces the balanced table: counts, metrics and both costs', () => {
    const rows = [0.1, 0.3, 0.5, 0.7, 0.9].map((t) => {
      const c = confusion(POS, NEG, t);
      return [t, c.tp, c.fp, c.fn, c.tn, Number(accuracy(c).toFixed(3)), Number(precision(c)!.toFixed(3)), Number(recall(c).toFixed(2)), cost(c, 1, 1), cost(c, 1, 5)];
    });
    expect(rows).toEqual([
      [0.1, 20, 18, 0, 2, 0.55, 0.526, 1, 18, 18],
      [0.3, 18, 11, 2, 9, 0.675, 0.621, 0.9, 13, 21],
      [0.5, 14, 5, 6, 15, 0.725, 0.737, 0.7, 11, 35],
      [0.7, 8, 2, 12, 18, 0.65, 0.8, 0.4, 14, 62],
      [0.9, 2, 0, 18, 20, 0.55, 1, 0.1, 18, 90],
    ]);
    expect(cheapest(POS, NEG, [0.1, 0.3, 0.5, 0.7, 0.9], 1, 1)).toEqual({ t: 0.5, cost: 11 });
    expect(cheapest(POS, NEG, [0.1, 0.3, 0.5, 0.7, 0.9], 1, 5)).toEqual({ t: 0.1, cost: 18 });
  });

  it('reproduces the imbalanced table: always saying no is 95% accurate and finds nothing', () => {
    const pos = [0.81, 0.44];
    const neg = [...NEG, ...MORE];
    expect(neg).toHaveLength(38);
    const no = confusion(pos, neg, Infinity);
    expect(no).toEqual({ tp: 0, fp: 0, fn: 2, tn: 38 });
    expect(accuracy(no)).toBe(0.95);
    expect(recall(no)).toBe(0);
    expect(precision(no)).toBeNull();
    const rows = [0.4, 0.5, 0.7].map((t) => {
      const c = confusion(pos, neg, t);
      return [t, c.tp, c.fp, c.fn, c.tn, Number(accuracy(c).toFixed(3)), Number(precision(c)!.toFixed(3)), recall(c)];
    });
    expect(rows).toEqual([
      [0.4, 2, 8, 0, 30, 0.8, 0.2, 1],
      [0.5, 1, 5, 1, 33, 0.85, 0.167, 0.5],
      [0.7, 1, 2, 1, 36, 0.925, 0.333, 0.5],
    ]);
  });

  it('counts p = t as yes, and the false-positive rate as the share of negatives let through', () => {
    expect(confusion([0.5], [0.5], 0.5)).toEqual({ tp: 1, fp: 1, fn: 0, tn: 0 });
    expect(falsePositiveRate(confusion(POS, NEG, 0.5))).toBe(0.25);
  });
});
