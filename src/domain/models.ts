import { mulberry32, normal } from './stats';

/**
 * The Practice Pavilion's numbers (ADR 0020, docs/proposals/w1-yard-adaptive.md
 * §8 and §11). Pure functions: the same inputs always give the same numbers.
 *
 * The Curve Bench fits polynomials of one feature with an L2 penalty, in the
 * closed form, to data drawn once by `scripts/curve-bench.ts`; the room stores
 * the coefficients and only evaluates them. The Threshold Gate counts a
 * model's decisions at a threshold. Nothing here trains a model in the game.
 */

// ─── Polynomial features, scaled with the training set only ───────────────

/** How to scale x and each of its powers: the training set's statistics, never the others'. */
export interface Basis {
  /** x is standardised first: z = (x − mx) / sx. */
  readonly mx: number;
  readonly sx: number;
  /** Then each power z^k (k = 1…) is standardised again with its own training mean and spread. */
  readonly means: readonly number[];
  readonly sds: readonly number[];
}

const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
/** The spread with 1/n: the scaling statistic, not an estimate. */
const sd = (xs: readonly number[]) => {
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / xs.length);
};

/** The scaling of x and of its powers up to `maxDegree`, from the training x alone. */
export function basisOf(trainX: readonly number[], maxDegree: number): Basis {
  const mx = mean(trainX);
  const sx = sd(trainX);
  const z = trainX.map((x) => (x - mx) / sx);
  const means: number[] = [];
  const sds: number[] = [];
  for (let k = 1; k <= maxDegree; k++) {
    const col = z.map((v) => v ** k);
    means.push(mean(col));
    sds.push(sd(col));
  }
  return { mx, sx, means, sds };
}

/** The features of one x for a degree: z, z², …, each standardised with the training statistics. */
export function features(basis: Basis, degree: number, x: number): number[] {
  const z = (x - basis.mx) / basis.sx;
  const out: number[] = [];
  for (let k = 1; k <= degree; k++) out.push((z ** k - basis.means[k - 1]!) / basis.sds[k - 1]!);
  return out;
}

/** A fitted polynomial: the weights of the scaled powers, and the intercept. */
export interface Fit {
  readonly w: readonly number[];
  readonly b: number;
}

/** Solve A·x = r by Gaussian elimination with partial pivoting (A square). */
export function solve(a: readonly (readonly number[])[], r: readonly number[]): number[] {
  const n = r.length;
  const m = a.map((row, i) => [...row, r[i]!]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let i = c + 1; i < n; i++) if (Math.abs(m[i]![c]!) > Math.abs(m[p]![c]!)) p = i;
    [m[c], m[p]] = [m[p]!, m[c]!];
    const piv = m[c]![c]!;
    if (Math.abs(piv) < 1e-300) throw new Error('singular system');
    for (let i = c + 1; i < n; i++) {
      const f = m[i]![c]! / piv;
      for (let k = c; k <= n; k++) m[i]![k]! -= f * m[c]![k]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = m[i]![n]!;
    for (let k = i + 1; k < n; k++) s -= m[i]![k]! * x[k]!;
    x[i] = s / m[i]![i]!;
  }
  return x;
}

/**
 * The L2-penalised least-squares fit in the closed form, on the training set:
 * minimise (1/n)·‖Xw + b − y‖² + λ‖w‖², b not penalised. The scaled columns
 * have mean 0 on the training set, so b = ȳ and (XᵀX + nλI)·w = Xᵀ(y − ȳ).
 */
export function fitRidge(basis: Basis, degree: number, lambda: number, x: readonly number[], y: readonly number[]): Fit {
  const n = x.length;
  const X = x.map((v) => features(basis, degree, v));
  const yBar = mean(y);
  const A = Array.from({ length: degree }, (_, i) => Array.from({ length: degree }, (_, j) => X.reduce((s, row) => s + row[i]! * row[j]!, 0) + (i === j ? n * lambda : 0)));
  const r = Array.from({ length: degree }, (_, i) => X.reduce((s, row, k) => s + row[i]! * (y[k]! - yBar), 0));
  return { w: solve(A, r), b: yBar };
}

export const predict = (basis: Basis, fit: Fit, x: number): number => features(basis, fit.w.length, x).reduce((s, f, i) => s + f * fit.w[i]!, fit.b);

/** Mean squared error of a fit on a set. */
export function mse(basis: Basis, fit: Fit, x: readonly number[], y: readonly number[]): number {
  return x.reduce((s, v, i) => s + (predict(basis, fit, v) - y[i]!) ** 2, 0) / x.length;
}

/** ‖w‖, the size the L2 brake holds down. */
export const weightNorm = (fit: Fit): number => Math.sqrt(fit.w.reduce((s, v) => s + v * v, 0));

// ─── The Curve Bench's data ────────────────────────────────────────────────

export interface Sample {
  readonly x: readonly number[];
  readonly y: readonly number[];
}

/** What the generator draws and fits, and what the room stores. */
export interface CurveData {
  readonly seed: number;
  readonly noise: number;
  readonly train: Sample;
  readonly validation: Sample;
  /** The sealed chest, and the fresh one a learner may ask for once. */
  readonly chestA: Sample;
  readonly chestB: Sample;
  readonly degrees: readonly number[];
  readonly lambdas: readonly number[];
  readonly basis: Basis;
  /** fits[λ index][degree − 1]. */
  readonly fits: readonly (readonly Fit[])[];
}

/** The hidden curve the yard's data comes from: a rise, a dip and a climb over x in [0, 1]. */
export const truth = (x: number): number => 1.2 * Math.sin(4.5 * x) + 0.8 * x;

/** n x values in [0, 1]: the two ends, then uniform draws (the training range includes both ends). */
function trainXs(rng: () => number, n: number): number[] {
  const xs = [0, 1];
  while (xs.length < n) xs.push(rng());
  return xs.sort((a, b) => a - b);
}
/** n x values strictly inside the training range, so nothing is extrapolated. */
function insideXs(rng: () => number, n: number, lo: number, hi: number): number[] {
  return Array.from({ length: n }, () => lo + (hi - lo) * (0.02 + 0.96 * rng())).sort((a, b) => a - b);
}

export interface CurveConfig {
  readonly seed: number;
  readonly noise: number;
  readonly sizes: { readonly train: number; readonly validation: number; readonly chest: number };
  readonly maxDegree: number;
  readonly lambdas: readonly number[];
}

/** Draw the four sets from one seed and fit every degree and λ on the training set. */
export function generateCurve(c: CurveConfig): CurveData {
  const rng = mulberry32(c.seed);
  const draw = (xs: number[]): Sample => ({ x: xs, y: xs.map((x) => truth(x) + normal(rng, 0, c.noise)) });
  const train = draw(trainXs(rng, c.sizes.train));
  const lo = Math.min(...train.x);
  const hi = Math.max(...train.x);
  const validation = draw(insideXs(rng, c.sizes.validation, lo, hi));
  const chestA = draw(insideXs(rng, c.sizes.chest, lo, hi));
  const chestB = draw(insideXs(rng, c.sizes.chest, lo, hi));
  const degrees = Array.from({ length: c.maxDegree }, (_, i) => i + 1);
  const basis = basisOf(train.x, c.maxDegree);
  const fits = c.lambdas.map((l) => degrees.map((d) => fitRidge(basis, d, l, train.x, train.y)));
  return { seed: c.seed, noise: c.noise, train, validation, chestA, chestB, degrees, lambdas: [...c.lambdas], basis, fits };
}

/** The fit stored for a degree and a λ. */
export function fitAt(d: CurveData, degree: number, lambda: number): Fit {
  const li = d.lambdas.indexOf(lambda);
  if (li < 0 || !d.degrees.includes(degree)) throw new Error(`no fit for degree ${degree}, λ ${lambda}`);
  return d.fits[li]![degree - 1]!;
}

export type SetName = 'train' | 'validation' | 'chestA' | 'chestB';
export const errorOn = (d: CurveData, set: SetName, degree: number, lambda: number): number => mse(d.basis, fitAt(d, degree, lambda), d[set].x, d[set].y);

/**
 * The choice a validation set makes: the degree and λ with the lowest error
 * on the set given; a tie goes to the larger λ, then the lower degree. It is
 * given only the training fits and one set's error, never a chest's.
 */
export function choose(d: CurveData, set: 'validation' | 'chestA', lambdas: readonly number[] = d.lambdas): { degree: number; lambda: number; error: number } {
  let best: { degree: number; lambda: number; error: number } | null = null;
  for (const lambda of lambdas)
    for (const degree of d.degrees) {
      const error = errorOn(d, set, degree, lambda);
      const better = !best || error < best.error - 1e-12 || (Math.abs(error - best.error) <= 1e-12 && (lambda > best.lambda || (lambda === best.lambda && degree < best.degree)));
      if (better) best = { degree, lambda, error };
    }
  return best!;
}

// ─── The Threshold Gate ────────────────────────────────────────────────────

export interface Confusion {
  readonly tp: number;
  readonly fp: number;
  readonly fn: number;
  readonly tn: number;
}

/** The decisions at threshold t: yes when p ≥ t. A t above 1 always says no. */
export function confusion(pos: readonly number[], neg: readonly number[], t: number): Confusion {
  const tp = pos.filter((p) => p >= t).length;
  const fp = neg.filter((p) => p >= t).length;
  return { tp, fp, fn: pos.length - tp, tn: neg.length - fp };
}

export const accuracy = (c: Confusion): number => (c.tp + c.tn) / (c.tp + c.fp + c.fn + c.tn);
/** Precision, or null when nothing is called positive (0/0). */
export const precision = (c: Confusion): number | null => (c.tp + c.fp ? c.tp / (c.tp + c.fp) : null);
export const recall = (c: Confusion): number => (c.tp + c.fn ? c.tp / (c.tp + c.fn) : 0);
/** The false-positive rate: the share of negatives let through. */
export const falsePositiveRate = (c: Confusion): number => (c.fp + c.tn ? c.fp / (c.fp + c.tn) : 0);
/** What the mistakes cost: c_FP·FP + c_FN·FN. */
export const cost = (c: Confusion, costFp: number, costFn: number): number => costFp * c.fp + costFn * c.fn;

/** The cheapest threshold among candidates; a tie goes to the threshold closest to 0.5. */
export function cheapest(pos: readonly number[], neg: readonly number[], thresholds: readonly number[], costFp: number, costFn: number): { t: number; cost: number } {
  let best: { t: number; cost: number } | null = null;
  for (const t of thresholds) {
    const k = cost(confusion(pos, neg, t), costFp, costFn);
    if (!best || k < best.cost || (k === best.cost && Math.abs(t - 0.5) < Math.abs(best.t - 0.5))) best = { t, cost: k };
  }
  return best!;
}
