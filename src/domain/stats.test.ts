import { describe, expect, it } from 'vitest';

import {
  accuracySe,
  baseRateForHalf,
  bce,
  bernoulliNll,
  correlation,
  counts,
  gaussLogLik,
  gaussMle,
  leastSquares,
  likelihoodRatio,
  lineNll,
  mean,
  mulberry32,
  normal,
  paired,
  posterior,
  sampleMeans,
  standardError,
  summary,
  update,
} from './stats';

/** The numbers of docs/proposals/w1-cottage-adaptive.md §6.6, each computed again here. */
const GOOD = [41.8, 42.1, 41.9, 42.3, 42.0, 41.7, 42.2, 42.0, 41.9, 42.1, 42.0];
const ALL = [...GOOD, 48.0];
const CAMP = { x: [10, 20, 30, 40, 50, 60], y: [36, 49, 66, 79, 96, 109] };
const SEED = 22;
const sd = (xs: readonly number[]) => Math.sqrt(xs.reduce((s, x) => s + (x - mean(xs)) ** 2, 0) / (xs.length - 1));

describe('describing the readings', () => {
  it('the eleven good readings: mean and median 42.0, variance 0.02727 by n and 0.030 by n − 1', () => {
    const s = summary(GOOD);
    expect(s.n).toBe(11);
    expect(s.mean).toBeCloseTo(42.0, 10);
    expect(s.median).toBe(42.0);
    expect(s.sdMle ** 2).toBeCloseTo(0.3 / 11, 10);
    expect(s.sdMle).toBeCloseTo(0.1651, 4);
    expect(s.sdSample ** 2).toBeCloseTo(0.03, 10);
    expect(s.sdSample).toBeCloseTo(0.1732, 4);
  });

  it('with the misread: the mean moves to 42.5, the median stays at 42.0, the spread grows ten times', () => {
    const s = summary(ALL);
    expect(s.mean).toBeCloseTo(42.5, 10);
    expect(s.median).toBe(42.0);
    expect(s.sdMle ** 2).toBeCloseTo(2.775, 10);
    expect(s.sdMle).toBeCloseTo(1.666, 3);
    expect(s.sdSample ** 2).toBeCloseTo(3.0273, 4);
    expect(s.sdSample).toBeCloseTo(1.74, 2);
  });
});

describe('seeded samples', () => {
  it('the same seed gives the same sequence, and another seed another one', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    const xs = Array.from({ length: 5 }, () => a());
    expect(Array.from({ length: 5 }, () => b())).toEqual(xs);
    expect(mulberry32(8)()).not.toBe(xs[0]);
    for (const x of xs) expect(x >= 0 && x < 1).toBe(true);
  });

  it('normal(μ, σ) takes the standard deviation: σ = 0.2 spreads 0.2, not √0.2 or 0.04', () => {
    const rng = mulberry32(SEED);
    const xs = Array.from({ length: 20_000 }, () => normal(rng, 42, 0.2));
    expect(sd(xs)).toBeGreaterThan(0.19);
    expect(sd(xs)).toBeLessThan(0.21);
    expect(mean(xs)).toBeCloseTo(42, 2);
  });

  it('the widget’s first Draw with the kit’s seed: these exact 200 means, the same every time', () => {
    const m = sampleMeans(SEED, 1, 200, 42, 0.2);
    expect(m).toHaveLength(200);
    expect(m).toEqual(sampleMeans(SEED, 1, 200, 42, 0.2));
    expect(m[0]).toBeCloseTo(42.02322561861388, 12);
    expect(m[1]).toBeCloseTo(42.03958378022834, 12);
    expect(m[2]).toBeCloseTo(42.1520452739047, 12);
    expect(m[199]).toBeCloseTo(42.00137286974695, 12);
    const spread: Record<number, number> = { 1: 0.19214819881104053, 4: 0.1017682372073051, 16: 0.05071915088416115, 64: 0.02457907843300716 };
    for (const n of [1, 4, 16, 64]) expect(sd(sampleMeans(SEED, n, 200, 42, 0.2)), `n = ${n}`).toBeCloseTo(spread[n]!, 12);
  });

  it('with 2,000 samples and the kit’s seed, the means spread within 5% of σ / √n and centre on 42', () => {
    for (const n of [1, 4, 16, 64]) {
      const se = standardError(0.2, n);
      const m = sampleMeans(SEED, n, 2000, 42, 0.2);
      expect(Math.abs(sd(m) / se - 1), `n = ${n}`).toBeLessThan(0.05);
      expect(Math.abs(mean(m) - 42), `n = ${n}`).toBeLessThan((3 * 0.2) / Math.sqrt(n * 2000));
    }
    expect([1, 4, 16, 64].map((n) => standardError(0.2, n))).toEqual([0.2, 0.1, 0.05, 0.025]);
  });
});

describe('likelihood', () => {
  it('ℓ(μ) peaks at the mean, with σ̂² = 0.02727; the misread moves the peak to 42.5', () => {
    const grid = Array.from({ length: 121 }, (_, i) => 41.6 + i * 0.01);
    const peak = (xs: number[]) => grid.reduce((best, mu) => (gaussLogLik(xs, mu, 0.2) > gaussLogLik(xs, best, 0.2) ? mu : best));
    expect(peak(GOOD)).toBeCloseTo(42.0, 6);
    expect(peak(ALL)).toBeCloseTo(42.5, 6);
    expect(gaussMle(GOOD).mu).toBeCloseTo(42, 10);
    expect(gaussMle(GOOD).sigma2).toBeCloseTo(0.02727, 5);
    // σ̂ is the most likely σ too.
    const s = Math.sqrt(gaussMle(GOOD).sigma2);
    expect(gaussLogLik(GOOD, 42, s)).toBeGreaterThan(gaussLogLik(GOOD, 42, s * 1.05));
    expect(gaussLogLik(GOOD, 42, s)).toBeGreaterThan(gaussLogLik(GOOD, 42, Math.sqrt(0.03)));
  });

  it('the camp’s most likely line is the least-squares line: w 1.48286, b 20.6, σ̂² = MSE 0.9143', () => {
    const ls = leastSquares(CAMP.x, CAMP.y);
    expect(ls.w).toBeCloseTo(259.5 / 175, 10);
    expect(ls.w).toBeCloseTo(1.48286, 5);
    expect(ls.b).toBeCloseTo(20.6, 10);
    expect(ls.mse).toBeCloseTo(0.9143, 4);
    expect(correlation(CAMP.x, CAMP.y)).toBeCloseTo(0.9993, 4);
    // Any other line is less likely, for any fixed σ.
    for (const [dw, db] of [[0.01, 0], [0, 0.5], [-0.02, 1]] as const) expect(lineNll(CAMP.x, CAMP.y, ls.w + dw, ls.b + db, 1)).toBeGreaterThan(lineNll(CAMP.x, CAMP.y, ls.w, ls.b, 1));
    // The camp's errors at w = 1.5, b = 20: −1, 1, −1, 1, −1, 1, mean 0 and variance 1.
    const errs = CAMP.x.map((x, i) => 1.5 * x + 20 - CAMP.y[i]!);
    expect(errs).toEqual([-1, 1, -1, 1, -1, 1]);
    expect(gaussMle(errs)).toEqual({ mu: 0, sigma2: 1 });
  });

  it('the Bernoulli negative log-likelihood, averaged, is binary cross-entropy', () => {
    const p = [0.8, 0.3, 0.6, 0.95, 0.1];
    const y = [1, 0, 1, 1, 0];
    expect(bernoulliNll(p, y)).toBeCloseTo(bce(p, y), 12);
    expect(bernoulliNll([0.8], [1])).toBeCloseTo(-Math.log(0.8), 12);
    expect(bernoulliNll([0.8], [0])).toBeCloseTo(-Math.log(0.2), 12);
  });
});

describe('Bayes', () => {
  it('by counts out of 1,000: 18 flagged fraud, 2 missed, 49 flagged honest, 931 not — 18 / 67', () => {
    const c = counts(1000, 0.02, 0.9, 0.05);
    expect(c).toEqual({ tp: 18, fn: 2, fp: 49, tn: 931, rounded: false });
    expect(c.tp / (c.tp + c.fp)).toBeCloseTo(0.26866, 5);
    expect(c.tp / (c.tp + c.fn)).toBe(0.9);
  });

  it('by the formula: the same 0.26866', () => {
    expect(posterior(0.02, 0.9, 0.05)).toBeCloseTo(0.018 / 0.067, 12);
    expect(posterior(0.02, 0.9, 0.05)).toBeCloseTo(0.26866, 5);
  });

  it('says when a count is rounded to a whole parcel', () => {
    expect(counts(1000, 0.001, 0.9, 0.05).rounded).toBe(true);
    expect(counts(1000, 0.2, 0.9, 0.05).rounded).toBe(false);
  });

  it('the base rate where a flag means fraud half the time, and the curve', () => {
    expect(baseRateForHalf(0.9, 0.05)).toBeCloseTo(0.05 / 0.95, 12);
    expect(baseRateForHalf(0.9, 0.05)).toBeCloseTo(0.05263, 5);
    expect(posterior(baseRateForHalf(0.9, 0.05), 0.9, 0.05)).toBeCloseTo(0.5, 12);
    expect(posterior(0.001, 0.9, 0.05)).toBeCloseTo(0.0177, 4);
    expect(posterior(0.2, 0.9, 0.05)).toBeCloseTo(0.8182, 4);
    expect(posterior(0.5, 0.9, 0.05)).toBeCloseTo(0.9474, 4);
  });

  it('a second clue, independent given the class (sensitivity 0.9, false positives 0.05): 324 / 373 ≈ 0.868633', () => {
    const prior = 18 / 67;
    const u = update(prior, 0.9, 0.05);
    expect(u.p).toBeCloseTo(324 / 373, 12);
    expect(u.p).toBeCloseTo(0.868633, 6);
    // In odds: 18 : 49 times the likelihood ratio 18 is 324 : 49.
    expect(likelihoodRatio(0.9, 0.05)).toBeCloseTo(18, 12);
    expect(u.odds[0] / u.odds[1]).toBeCloseTo(324 / 49, 10);
    // The first clue did the same from 1 : 49.
    expect(posterior(0.02, 0.9, 0.05) / (1 - posterior(0.02, 0.9, 0.05))).toBeCloseTo((1 / 49) * 18, 10);
  });
});

describe('how sure', () => {
  it('an accuracy’s standard error: 0.0252 for 85% and 0.0230 for 88% on 200 examples', () => {
    expect(accuracySe(0.85, 200)).toBeCloseTo(0.0252, 4);
    expect(accuracySe(0.88, 200)).toBeCloseTo(0.023, 4);
  });

  it('the paired comparison (162, 8, 14, 16): only the 22 disagreements decide, z ≈ 1.28 both ways', () => {
    const p = paired(8, 14, 200);
    expect(p.diff).toBeCloseTo(0.03, 12);
    expect(p.se).toBeCloseTo(0.0234, 4);
    expect(p.z).toBeCloseTo(1.28, 2);
    expect(p.disagreements).toBe(22);
    expect(p.expected).toBe(11);
    expect(p.spread).toBeCloseTo(2.345, 3);
    expect(p.zDisagree).toBeCloseTo(1.28, 2);
    expect((162 + 8) / 200).toBe(0.85);
    expect((162 + 14) / 200).toBe(0.88);
  });

  it('ten times as many examples at the same rates puts the gap at about 4 spreads', () => {
    expect(paired(80, 140, 2000).zDisagree).toBeCloseTo(4.05, 2);
  });
});
