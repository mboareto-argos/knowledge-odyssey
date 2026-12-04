/**
 * Statistics at the Cartographer's Cottage (docs/proposals/w1-cottage-adaptive.md
 * §6 and §6.6). Pure functions, so the Tally Board and the Parcel Map only
 * draw what these return, and the tests check the same numbers the learner
 * sees.
 *
 * Notation: a Gaussian is Normal(μ, σ) with σ the standard deviation, never
 * the variance — as NumPy's `scale`.
 */

// ─── Describing readings ───────────────────────────────────────────────────

export const mean = (xs: readonly number[]): number => xs.reduce((s, x) => s + x, 0) / xs.length;

export function median(xs: readonly number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** Σ(xᵢ − x̄)². */
const ss = (xs: readonly number[]): number => {
  const m = mean(xs);
  return xs.reduce((s, x) => s + (x - m) ** 2, 0);
};

/** The variance that divides by n: the Gaussian maximum-likelihood estimate (biased low). */
export const varianceMle = (xs: readonly number[]): number => ss(xs) / xs.length;
/** The sample variance, which divides by n − 1. */
export const varianceSample = (xs: readonly number[]): number => ss(xs) / (xs.length - 1);

export interface Summary {
  readonly n: number;
  readonly mean: number;
  readonly median: number;
  readonly sdSample: number;
  readonly sdMle: number;
}

export const summary = (xs: readonly number[]): Summary => ({
  n: xs.length,
  mean: mean(xs),
  median: median(xs),
  sdSample: Math.sqrt(varianceSample(xs)),
  sdMle: Math.sqrt(varianceMle(xs)),
});

// ─── Seeded randomness ─────────────────────────────────────────────────────

/** mulberry32: a small, fast generator; the same seed gives the same sequence, in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One draw from Normal(μ, σ) by Box–Muller. σ is the standard deviation. */
export function normal(rng: () => number, mu: number, sigma: number): number {
  const u = 1 - rng(); // (0, 1], so the log is finite
  const v = rng();
  return mu + sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** The means of `count` samples of n readings each, from Normal(μ, σ), with one seed. */
export function sampleMeans(seed: number, n: number, count: number, mu: number, sigma: number): number[] {
  const rng = mulberry32(seed);
  const out: number[] = [];
  for (let k = 0; k < count; k++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += normal(rng, mu, sigma);
    out.push(s / n);
  }
  return out;
}

/** The standard error of a mean of n readings: σ / √n. */
export const standardError = (sigma: number, n: number): number => sigma / Math.sqrt(n);

// ─── Likelihood ────────────────────────────────────────────────────────────

/** The Gaussian density of Normal(μ, σ) at x. */
export const normalPdf = (x: number, mu: number, sigma: number): number => Math.exp(-((x - mu) ** 2) / (2 * sigma * sigma)) / (sigma * Math.sqrt(2 * Math.PI));

/** ℓ(μ, σ) = −(n/2) log(2πσ²) − Σ(xᵢ − μ)² / (2σ²). */
export function gaussLogLik(xs: readonly number[], mu: number, sigma: number): number {
  const n = xs.length;
  return -(n / 2) * Math.log(2 * Math.PI * sigma * sigma) - xs.reduce((s, x) => s + (x - mu) ** 2, 0) / (2 * sigma * sigma);
}

/** The Gaussian maximum-likelihood estimates: the mean, and the variance that divides by n. */
export const gaussMle = (xs: readonly number[]): { mu: number; sigma2: number } => ({ mu: mean(xs), sigma2: varianceMle(xs) });

/** Least squares for y = w·x + b; under Gaussian noise it is also the maximum-likelihood line, with σ̂² = MSE. */
export function leastSquares(x: readonly number[], y: readonly number[]): { w: number; b: number; mse: number } {
  const mx = mean(x);
  const my = mean(y);
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < x.length; i++) {
    sxy += (x[i]! - mx) * (y[i]! - my);
    sxx += (x[i]! - mx) ** 2;
  }
  const w = sxy / sxx;
  const b = my - w * mx;
  const mse = x.reduce((s, xi, i) => s + (w * xi + b - y[i]!) ** 2, 0) / x.length;
  return { w, b, mse };
}

/** The negative Gaussian log-likelihood of a line, for a fixed σ. */
export function lineNll(x: readonly number[], y: readonly number[], w: number, b: number, sigma: number): number {
  return -gaussLogLik(
    y.map((yi, i) => yi - (w * x[i]! + b)),
    0,
    sigma,
  );
}

export function correlation(x: readonly number[], y: readonly number[]): number {
  const mx = mean(x);
  const my = mean(y);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < x.length; i++) {
    sxy += (x[i]! - mx) * (y[i]! - my);
    sxx += (x[i]! - mx) ** 2;
    syy += (y[i]! - my) ** 2;
  }
  return sxy / Math.sqrt(sxx * syy);
}

/** −(1/n) log Π pᵢ^yᵢ (1 − pᵢ)^(1 − yᵢ): the Bernoulli negative log-likelihood, averaged. */
export function bernoulliNll(p: readonly number[], y: readonly number[]): number {
  return -p.reduce((s, pi, i) => s + Math.log(pi ** y[i]! * (1 - pi) ** (1 - y[i]!)), 0) / p.length;
}

/** Binary cross-entropy, written as the loss usually is. */
export function bce(p: readonly number[], y: readonly number[]): number {
  return -p.reduce((s, pi, i) => s + (y[i]! * Math.log(pi) + (1 - y[i]!) * Math.log(1 - pi)), 0) / p.length;
}

// ─── Bayes ─────────────────────────────────────────────────────────────────

export interface Counts {
  readonly tp: number;
  readonly fn: number;
  readonly fp: number;
  readonly tn: number;
  /** Whether any count was rounded to a whole parcel. */
  readonly rounded: boolean;
}

/** A clue's results out of `total` parcels, in whole parcels. */
export function counts(total: number, base: number, recall: number, fpr: number): Counts {
  const fraudExact = total * base;
  const fraud = Math.round(fraudExact);
  const honest = total - fraud;
  const tpExact = fraud * recall;
  const fpExact = honest * fpr;
  const tp = Math.round(tpExact);
  const fp = Math.round(fpExact);
  const off = (a: number) => Math.abs(a - Math.round(a)) > 1e-9;
  return { tp, fn: fraud - tp, fp, tn: honest - fp, rounded: off(fraudExact) || off(tpExact) || off(fpExact) };
}

/** P(fraud | flag) = recall · base / (recall · base + fpr · (1 − base)). */
export const posterior = (base: number, recall: number, fpr: number): number => (recall * base) / (recall * base + fpr * (1 - base));

/** The base rate at which a flag means fraud half the time: fpr / (recall + fpr). */
export const baseRateForHalf = (recall: number, fpr: number): number => fpr / (recall + fpr);

/** The likelihood ratio of a clue: recall / false-positive rate. */
export const likelihoodRatio = (recall: number, fpr: number): number => recall / fpr;

/**
 * A second clue, independent of the first given the true class: the first
 * clue's posterior becomes the prior. Returned as odds (for : against) and as
 * a probability.
 */
export function update(prior: number, recall: number, fpr: number): { odds: readonly [number, number]; p: number } {
  const p = posterior(prior, recall, fpr);
  return { odds: [prior * recall, (1 - prior) * fpr], p };
}

// ─── How sure ──────────────────────────────────────────────────────────────

/** The standard error of an accuracy (a mean of yes/no results): √(p(1 − p)/n). */
export const accuracySe = (p: number, n: number): number => Math.sqrt((p * (1 - p)) / n);

export interface Paired {
  /** B's accuracy minus A's. */
  readonly diff: number;
  /** The standard error of that difference over shared examples. */
  readonly se: number;
  readonly z: number;
  /** The disagreements, what B would expect if the models were equally good, and that count's spread. */
  readonly disagreements: number;
  readonly expected: number;
  readonly spread: number;
  /** How many spreads B's wins sit above the expected count. */
  readonly zDisagree: number;
}

/**
 * Two models on the same n examples: onlyA is where A alone is right, onlyB
 * where B alone is right. Only the disagreements decide; the shared examples
 * say nothing about which is better.
 */
export function paired(onlyA: number, onlyB: number, n: number): Paired {
  const diff = (onlyB - onlyA) / n;
  const varD = (onlyA + onlyB) / n - diff * diff;
  const se = Math.sqrt(varD / n);
  const disagreements = onlyA + onlyB;
  const expected = disagreements / 2;
  const spread = Math.sqrt(disagreements / 4);
  return { diff, se, z: diff / se, disagreements, expected, spread, zDisagree: (onlyB - expected) / spread };
}
