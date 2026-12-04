import { describe, expect, it } from 'vitest';

import { STUDY_KITS } from '../content/studyKits';
import { bestW, mse, OPTIMIZER, predict, runOptimizer, startOptimizer, trialStep } from './learningLoop';

const LOOP = STUDY_KITS['w1-camp']!.loop!;
const D = LOOP.data;

describe('the Learning Loop', () => {
  it('uses the approved data: sizes 10–60 KB, times in ms, b = 20 fixed, w starts at 0.5', () => {
    expect(D.x).toEqual([10, 20, 30, 40, 50, 60]);
    expect(D.y).toEqual([36, 49, 66, 79, 96, 109]);
    expect(D.b).toBe(20);
    expect(LOOP.wStart).toBe(0.5);
    expect(predict(1.5, 20, 40)).toBe(80);
  });

  it('measures the mean squared error, always with w and b named', () => {
    expect(mse(1.0, D)).toBeCloseTo(375.17, 2);
    expect(mse(0.5, D)).toBeCloseTo(1507.67, 2);
    expect(mse(0.9, D)).toBeCloseTo(541.0, 6);
    expect(bestW(D)).toBeCloseTo(13620 / 9100, 10);
    expect(bestW(D)).toBeCloseTo(1.4967, 4);
    expect(mse(bestW(D), D)).toBeCloseTo(0.9835, 4);
  });

  it('keeps a try only when it lowers the loss, and halves the step otherwise', () => {
    const s = startOptimizer(1.5, D, 0.2);
    const t = trialStep(s, D);
    expect(t.kept).toBe(false);
    expect(t.next).toEqual({ ...s, step: 0.1 });
    const first = trialStep(startOptimizer(0.5, D), D);
    expect(first).toMatchObject({ tried: 0.9, kept: true });
    expect(first.triedLoss).toBeCloseTo(541.0, 6);
  });

  it('learns w from 0.5 in 11 tries, ending near the best w, and the loss never rises', () => {
    const trials = runOptimizer(D, LOOP.wStart);
    expect(trials).toHaveLength(11);
    const end = trials.at(-1)!.next;
    expect(end.w).toBeCloseTo(1.4937, 4);
    expect(end.loss).toBeCloseTo(0.997, 3);
    expect(Math.abs(end.w - bestW(D))).toBeLessThan(0.01);
    expect(end.step).toBeLessThan(OPTIMIZER.minStep);
    let loss = mse(LOOP.wStart, D);
    for (const t of trials) {
      expect(t.next.loss).toBeLessThanOrEqual(loss);
      if (t.kept) expect(t.triedLoss).toBeLessThan(loss);
      loss = t.next.loss;
    }
  });

  it('stops after 60 tries even when the step never gets small', () => {
    const far = { ...D, y: D.x.map((x) => 1000 * x + 20) };
    expect(runOptimizer(far, 0)).toHaveLength(OPTIMIZER.maxTries);
  });
});
