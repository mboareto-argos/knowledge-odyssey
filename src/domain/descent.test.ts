import { describe, expect, it } from 'vitest';

import { STUDY_KITS } from '../content/studyKits';
import {
  centred,
  curvature1,
  curvature2,
  descend1,
  descendCentred,
  descendRaw,
  grad2,
  loss2,
  minimum2,
  secant,
  slope,
  STOP_1D,
  STOP_2D,
  toCentred,
  toRaw,
  type Point,
} from './descent';
import { bestW, mse, runOptimizer } from './learningLoop';

/** The numbers of docs/proposals/w1-observatory-adaptive.md §8, with the exact stopping rules of §8.1 and §8.2. */
const DATA = STUDY_KITS['w1-camp']!.loop!.data;
const SCALE = { centre: 35, unit: 10 };
const START: Point = { w: 0, b: 40 };

describe('one knob (the Great Telescope)', () => {
  it('reads the slope at w = 0.5, and the secants close in on it as h shrinks', () => {
    expect(slope(0.5, DATA)).toBeCloseTo(-3023.33, 2);
    expect(secant(0.5, 1, DATA)).toBeCloseTo(-1506.7, 1);
    expect(secant(0.5, 0.1, DATA)).toBeCloseTo(-2871.7, 1);
    expect(secant(0.5, 0.01, DATA)).toBeCloseTo(-3008.2, 1);
    expect(slope(bestW(DATA), DATA)).toBeCloseTo(0, 9);
    expect(curvature1(DATA)).toBeCloseTo(3033.33, 2);
  });

  it('stops by the documented rule: |w − w*| < 0.005 before a step, at most 60 steps, diverged beyond 100 · d₀', () => {
    expect(STOP_1D).toEqual({ eps: 0.005, maxSteps: 60, blowUp: 100 });
    expect(bestW(DATA)).toBeCloseTo(13620 / 9100, 12);
    const run = (eta: number) => descend1(DATA, 0.5, eta);
    expect([run(0.0001), run(0.0003), run(0.0006)].map((r) => [r.outcome, r.steps])).toEqual([
      ['converged', 15],
      ['converged', 3],
      ['converged', 27],
    ]);
    expect(run(0.0003).path.slice(0, 4).map((w) => +w.toFixed(3))).toEqual([0.5, 1.407, 1.489, 1.496]);
    expect(run(0.0006).path.slice(1, 4).map((w) => +w.toFixed(3))).toEqual([2.314, 0.827, 2.046]);
    const wild = run(0.0007);
    expect([wild.outcome, wild.steps]).toEqual(['diverged', 40]);
    // It leaves the chart's window (w from 0 to 3) at step 4.
    expect(wild.path.findIndex((w) => w < 0 || w > 3)).toBe(4);
  });

  it('never raises the loss at a stable rate, and the camp’s optimiser took 11 tries', () => {
    for (const eta of [0.0001, 0.0003, 0.0006]) {
      const { losses } = descend1(DATA, 0.5, eta);
      for (let k = 1; k < losses.length; k++) expect(losses[k]!).toBeLessThanOrEqual(losses[k - 1]!);
    }
    expect(runOptimizer(DATA, 0.5)).toHaveLength(11);
    expect(descend1(DATA, 0.5, 0.0003).losses[0]).toBe(mse(0.5, DATA));
  });
});

describe('two knobs (the Contour Table)', () => {
  const s = centred(DATA.x, SCALE);

  it('has its minimum at (14.8286, 72.5), and the gradient vanishes there', () => {
    const m = minimum2(s, DATA.y);
    expect(m.w).toBeCloseTo(259.5 / 17.5, 10);
    expect(m.w).toBeCloseTo(14.8286, 4);
    expect(m.b).toBeCloseTo(72.5, 10);
    expect(loss2(m, s, DATA.y)).toBeCloseTo(0.9143, 4);
    const g = grad2(m, s, DATA.y);
    expect(Math.hypot(g.w, g.b)).toBeLessThan(1e-9);
  });

  it('computes the dataset gradient with 2/n, matching a finite difference', () => {
    const p = { w: 3, b: 50 };
    const g = grad2(p, s, DATA.y);
    const h = 1e-6;
    expect(g.w).toBeCloseTo((loss2({ ...p, w: p.w + h }, s, DATA.y) - loss2({ ...p, w: p.w - h }, s, DATA.y)) / (2 * h), 4);
    expect(g.b).toBeCloseTo((loss2({ ...p, b: p.b + h }, s, DATA.y) - loss2({ ...p, b: p.b - h }, s, DATA.y)) / (2 * h), 4);
  });

  it('stops by the documented rule in the centred space: 62 / 10 / 74 steps, and diverges at step 58', () => {
    expect(STOP_2D).toEqual({ eps: 0.05, maxSteps: 200, maxStepsRaw: 50_000, blowUp: 100 });
    const m = minimum2(s, DATA.y);
    expect(Math.hypot(START.w - m.w, START.b - m.b)).toBeCloseTo(35.72, 2);
    const run = (eta: number) => descendCentred(DATA, SCALE, START, eta);
    expect([0.05, 0.25, 0.33, 0.36].map((eta) => [run(eta).outcome, run(eta).steps])).toEqual([
      ['converged', 62],
      ['converged', 10],
      ['converged', 74],
      ['diverged', 58],
    ]);
    for (const eta of [0.05, 0.25, 0.33]) {
      const { losses } = run(eta);
      for (let k = 1; k < losses.length; k++) expect(losses[k]!).toBeLessThanOrEqual(losses[k - 1]!);
    }
  });

  it('in raw kilobytes takes 20,633 steps to the same tolerance, measured in the centred space', () => {
    const raw = descendRaw(DATA, SCALE, START, 0.0006);
    expect([raw.outcome, raw.steps]).toEqual(['converged', 20633]);
    const end = toCentred(raw.path.at(-1)!, SCALE);
    const m = minimum2(s, DATA.y);
    expect(Math.hypot(end.w - m.w, end.b - m.b)).toBeLessThan(STOP_2D.eps);
  });

  it('has a round bowl when centred and a narrow canyon in kilobytes', () => {
    const c = curvature2(s);
    expect(c.matrix[0][0]).toBeCloseTo(5.833, 3);
    expect(c.matrix[0][1]).toBeCloseTo(0, 12);
    expect(c.condition).toBeCloseTo(2.917, 3);
    expect(c.maxEta).toBeCloseTo(0.343, 3);
    const r = curvature2(DATA.x);
    expect(r.matrix).toEqual([[r.matrix[0][0], 70], [70, 2]]);
    expect(r.matrix[0][0]).toBeCloseTo(3033.33, 2);
    expect(r.steep).toBeCloseTo(3034.9, 1);
    expect(r.flat).toBeCloseTo(0.384, 3);
    expect(Math.round(r.condition)).toBe(7895);
    expect(r.maxEta).toBeCloseTo(0.000659, 6);
  });
});

describe('centred and raw: the same model, another ruler', () => {
  it('converts both ways, back to the same point', () => {
    for (const p of [START, { w: 14.8286, b: 72.5 }, { w: -3.2, b: 11.7 }]) {
      const back = toCentred(toRaw(p, SCALE), SCALE);
      expect(back.w).toBeCloseTo(p.w, 12);
      expect(back.b).toBeCloseTo(p.b, 12);
    }
    // w = 0 is the same line in both: the start is one point in either space.
    expect(toRaw(START, SCALE)).toEqual(START);
  });

  it('predicts the same for every example, so the loss and the minimum are the same', () => {
    const s = centred(DATA.x, SCALE);
    const p = { w: 9.1, b: 61 };
    const r = toRaw(p, SCALE);
    DATA.x.forEach((x, i) => expect(r.w * x + r.b).toBeCloseTo(p.w * s[i]! + p.b, 10));
    expect(loss2(r, DATA.x, DATA.y)).toBeCloseTo(loss2(p, s, DATA.y), 10);
    const m = toRaw(minimum2(s, DATA.y), SCALE);
    expect(m.w).toBeCloseTo(1.4829, 4);
    expect(m.b).toBeCloseTo(20.6, 10);
    const closed = minimum2(DATA.x, DATA.y);
    expect(m.w).toBeCloseTo(closed.w, 10);
    expect(m.b).toBeCloseTo(closed.b, 10);
  });
});
