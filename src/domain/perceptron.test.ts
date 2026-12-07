import { describe, expect, it } from 'vitest';

import { CORNERS, folded, forward, GATES, lit, logisticStep, ruleStep, sideBySide, TARGETS, train, type Net } from './perceptron';

/** The Lantern Grove's neurons (ADR 0027, stage 3): the facts the widgets and the units state. */
const TWINS: Net = {
  W1: [
    [1, 1],
    [1, 1],
  ],
  b1: [-0.5, -1.5],
  W2: [1, -1],
  b2: -0.5,
};

describe('the perceptron rule', () => {
  it('moves only on a mistake: the unit’s first step from zero, and nothing when right', () => {
    expect(ruleStep({ w: [0, 0], b: 0 }, [1, 1], 1)).toEqual({ z: 0, yhat: 0, next: { w: [1, 1], b: 1 } });
    expect(ruleStep({ w: [1, 1], b: -1.5 }, [1, 0], 0).next).toEqual({ w: [1, 1], b: -1.5 });
  });

  it('logistic regression moves on every example, by how wrong the probability was', () => {
    expect(logisticStep({ w: [0, 0], b: 0 }, [1, 1], 1)).toEqual({ p: 0.5, next: { w: [0.5, 0.5], b: 0.5 } });
    expect(logisticStep({ w: [0, 0], b: 0 }, [2, 0], 0).next).toEqual({ w: [-1, 0], b: -0.5 });
  });

  it('AND reaches zero mistakes in epoch 6 at w = (2, 1), b = −2', () => {
    const r = train('and');
    expect(r.end).toBe('converged');
    expect(r.epochs).toHaveLength(6);
    expect(r.epochs.at(-1)!.mistakes).toBe(0);
    expect(r.next).toEqual({ w: [2, 1], b: -2 });
  });

  it('OR reaches zero mistakes in epoch 4 at w = (1, 1), b = 0', () => {
    const r = train('or');
    expect(r.end).toBe('converged');
    expect(r.epochs).toHaveLength(4);
    expect(r.next).toEqual({ w: [1, 1], b: 0 });
  });

  it('XOR loops: epoch 4 would start where epoch 3 did, at w = (−1, 0), b = 1', () => {
    const r = train('xor');
    expect(r.end).toBe('loop');
    expect(r.epochs).toHaveLength(3);
    expect(r.repeats).toBe(3);
    expect(r.next).toEqual({ w: [-1, 0], b: 1 });
    expect(r.epochs[2]!.start).toEqual(r.next);
    expect(r.epochs.every((e) => e.mistakes > 0)).toBe(true);
  });

  it('every run is four steps an epoch, each chaining from the one before, and a converged line gets every corner right', () => {
    for (const g of GATES) {
      const r = train(g);
      expect(r.steps).toHaveLength(4 * r.epochs.length);
      let at = { w: [0, 0] as const, b: 0 } as { w: readonly [number, number]; b: number };
      r.steps.forEach((s, i) => {
        expect(s.corner).toBe(i % 4);
        expect(ruleStep(at, CORNERS[s.corner]!, TARGETS[g][s.corner]!).next).toEqual(s.after);
        at = s.after;
      });
      if (r.end === 'converged') CORNERS.forEach((x, i) => expect(ruleStep(r.next, x, TARGETS[g][i]!).yhat).toBe(TARGETS[g][i]));
    }
  });

  it('side by side on AND: the perceptron moves once in the first epoch, logistic regression four times', () => {
    const s = sideBySide('and');
    const moved = (a: { w: readonly number[]; b: number }, b: { w: readonly number[]; b: number }) => a.b !== b.b || a.w.some((v, i) => v !== b.w[i]);
    let p = { w: [0, 0], b: 0 } as { w: readonly number[]; b: number };
    let l = p;
    let pm = 0;
    let lm = 0;
    for (const x of s) {
      if (moved(p, x.perceptron.after)) pm++;
      if (moved(l, x.logistic.after)) lm++;
      p = x.perceptron.after;
      l = x.logistic.after;
    }
    expect([pm, lm]).toEqual([1, 4]);
  });
});

describe('two lanterns before a third', () => {
  it('the hidden layer sends the corners to (0, 0), (1, 0), (1, 0), (1, 1), and the last lantern draws XOR', () => {
    const r = CORNERS.map((x) => forward(TWINS, x, 'step'));
    expect(r.map((x) => x.h)).toEqual([
      [0, 0],
      [1, 0],
      [1, 0],
      [1, 1],
    ]);
    expect(r.map((x) => x.out)).toEqual(TARGETS.xor);
  });

  it('without the bend the layers fold into W₂W₁ = [0, 0]: the same output everywhere', () => {
    expect(folded(TWINS)).toEqual({ w: [0, 0], b: 0.5 });
    const outs = CORNERS.map((x) => forward(TWINS, x, 'identity').out);
    expect(new Set(outs).size).toBe(1);
    expect(CORNERS.filter((x) => lit(forward(TWINS, x, 'identity').out, 'identity'))).toHaveLength(4);
  });

  it('softened, a steep enough sigmoid still draws XOR, and a gentle one blurs it', () => {
    const right = (k: number) => CORNERS.every((x, i) => lit(forward(TWINS, x, { sigmoid: k }).out, { sigmoid: k }) === (TARGETS.xor[i] === 1));
    expect(right(1)).toBe(false);
    expect(right(4)).toBe(true);
    expect(right(10)).toBe(true);
  });
});
