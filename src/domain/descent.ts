import { bestW, mse, type LoopData } from './learningLoop';

/**
 * Gradient descent at the Observatory (docs/proposals/w1-observatory-adaptive.md
 * §8). Pure functions over the camp's data, so the two panels only draw what
 * these return and the tests check the same numbers the learner sees.
 *
 * Notation (§3.4): "the gradient" of a loss is the mean over the dataset, so
 * for squared error it carries 2/n.
 */

/** How a run ended: within tolerance, blown up, or out of steps. */
export type Outcome = 'converged' | 'diverged' | 'stopped';

/**
 * The stopping rules, one place for the panels and the tests. Before each
 * step k the distance d_k to the known minimum is measured: converged at the
 * first k with d_k < eps (k steps taken), diverged at the first k with
 * d_k > blowUp · d_0 or a value that is not finite, stopped at maxSteps.
 */
export const STOP_1D = { eps: 0.005, maxSteps: 60, blowUp: 100 } as const;
export const STOP_2D = { eps: 0.05, maxSteps: 200, maxStepsRaw: 50_000, blowUp: 100 } as const;

// ─── One knob: w, with b fixed (the Great Telescope) ───────────────────────

/** dL/dw of the camp's MSE at w, b fixed: (2/n) Σ (ŷᵢ − yᵢ)·xᵢ. */
export function slope(w: number, data: LoopData): number {
  const n = data.x.length;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += (w * data.x[i]! + data.b - data.y[i]!) * data.x[i]!;
  return (2 / n) * sum;
}

/** The slope of the line through (w, L(w)) and (w + h, L(w + h)). */
export const secant = (w: number, h: number, data: LoopData): number => (mse(w + h, data) - mse(w, data)) / h;

/** d²L/dw², the same everywhere on this bowl: 2Σx²/n. */
export const curvature1 = (data: LoopData): number => (2 * data.x.reduce((s, x) => s + x * x, 0)) / data.x.length;

export interface Run1 {
  /** w before each step: path[0] is the start, path[k] after k steps. */
  readonly path: readonly number[];
  readonly losses: readonly number[];
  readonly outcome: Outcome;
  /** Steps taken when the run ended. */
  readonly steps: number;
}

/** Gradient descent on w alone, from w0 with rate eta, under STOP_1D. */
export function descend1(data: LoopData, w0: number, eta: number, stop = STOP_1D): Run1 {
  const target = bestW(data);
  const d0 = Math.abs(w0 - target);
  const path: number[] = [];
  const losses: number[] = [];
  let w = w0;
  for (let k = 0; ; k++) {
    path.push(w);
    losses.push(mse(w, data));
    const d = Math.abs(w - target);
    if (d < stop.eps) return { path, losses, outcome: 'converged', steps: k };
    if (!Number.isFinite(w) || d > stop.blowUp * d0) return { path, losses, outcome: 'diverged', steps: k };
    if (k === stop.maxSteps) return { path, losses, outcome: 'stopped', steps: k };
    w -= eta * slope(w, data);
  }
}

// ─── Two knobs: w and b (the Contour Table) ────────────────────────────────

export interface Point {
  readonly w: number;
  readonly b: number;
}

/** MSE of y = w·x + b over these inputs. */
export function loss2(p: Point, xs: readonly number[], ys: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < xs.length; i++) sum += (p.w * xs[i]! + p.b - ys[i]!) ** 2;
  return sum / xs.length;
}

/** The dataset gradient: ∂L/∂w = (2/n) Σ (ŷᵢ − yᵢ)·xᵢ and ∂L/∂b = (2/n) Σ (ŷᵢ − yᵢ). */
export function grad2(p: Point, xs: readonly number[], ys: readonly number[]): Point {
  let gw = 0;
  let gb = 0;
  for (let i = 0; i < xs.length; i++) {
    const e = p.w * xs[i]! + p.b - ys[i]!;
    gw += e * xs[i]!;
    gb += e;
  }
  const n = xs.length;
  return { w: (2 / n) * gw, b: (2 / n) * gb };
}

/** The least-squares line, in closed form. */
export function minimum2(xs: readonly number[], ys: readonly number[]): Point {
  const n = xs.length;
  const mx = xs.reduce((s, x) => s + x, 0) / n;
  const my = ys.reduce((s, y) => s + y, 0) / n;
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i]! - mx) * (ys[i]! - my);
    sxx += (xs[i]! - mx) ** 2;
  }
  const w = sxy / sxx;
  return { w, b: my - w * mx };
}

/** How the size is centred and scaled: s = (x − centre) / unit. */
export interface Scale {
  readonly centre: number;
  readonly unit: number;
}

export const centred = (xs: readonly number[], s: Scale): number[] => xs.map((x) => (x - s.centre) / s.unit);

/** Raw (ms/KB, ms) to centred (ms, ms): w_s = unit · w_x, b_s = b_x + centre · w_x. */
export const toCentred = (p: Point, s: Scale): Point => ({ w: s.unit * p.w, b: p.b + s.centre * p.w });

/** Centred to raw: w_x = w_s / unit, b_x = b_s − (centre / unit) · w_s. */
export const toRaw = (p: Point, s: Scale): Point => ({ w: p.w / s.unit, b: p.b - (s.centre / s.unit) * p.w });

/** The bowl's shape: the matrix of second derivatives, its two curvatures and their ratio. */
export interface Curvature {
  readonly matrix: readonly [readonly [number, number], readonly [number, number]];
  readonly steep: number;
  readonly flat: number;
  readonly condition: number;
  /** The largest stable rate, 2 / steep. */
  readonly maxEta: number;
}

export function curvature2(xs: readonly number[]): Curvature {
  const n = xs.length;
  const a = (2 * xs.reduce((s, x) => s + x * x, 0)) / n;
  const c = (2 * xs.reduce((s, x) => s + x, 0)) / n;
  const d = 2;
  const mid = (a + d) / 2;
  const r = Math.sqrt(((a - d) / 2) ** 2 + c * c);
  const steep = mid + r;
  const flat = mid - r;
  return { matrix: [[a, c], [c, d]], steep, flat, condition: steep / flat, maxEta: 2 / steep };
}

export interface Run2 {
  /** The point before each step, in the space the run was made in. */
  readonly path: readonly Point[];
  readonly losses: readonly number[];
  readonly outcome: Outcome;
  readonly steps: number;
}

/**
 * Gradient descent on (w, b) over these inputs. The distance to the minimum
 * is always measured in the centred space: `measure` takes a point of this
 * run to that space (the identity when the run is already centred), so a raw
 * run is judged by the same rule and w_x and b_x are never added together.
 */
export function descend2(
  xs: readonly number[],
  ys: readonly number[],
  p0: Point,
  eta: number,
  target: Point,
  measure: (p: Point) => Point = (p) => p,
  maxSteps: number = STOP_2D.maxSteps,
): Run2 {
  const dist = (p: Point) => {
    const m = measure(p);
    return Math.hypot(m.w - target.w, m.b - target.b);
  };
  const d0 = dist(p0);
  const path: Point[] = [];
  const losses: number[] = [];
  let p = p0;
  for (let k = 0; ; k++) {
    path.push(p);
    losses.push(loss2(p, xs, ys));
    const d = dist(p);
    if (d < STOP_2D.eps) return { path, losses, outcome: 'converged', steps: k };
    if (!Number.isFinite(d) || d > STOP_2D.blowUp * d0) return { path, losses, outcome: 'diverged', steps: k };
    if (k === maxSteps) return { path, losses, outcome: 'stopped', steps: k };
    const g = grad2(p, xs, ys);
    p = { w: p.w - eta * g.w, b: p.b - eta * g.b };
  }
}

/** The Contour Table's two runs on the camp's data: centred and scaled, or in raw kilobytes. */
export function descendCentred(data: LoopData, scale: Scale, p0: Point, eta: number): Run2 {
  const s = centred(data.x, scale);
  return descend2(s, data.y, p0, eta, minimum2(s, data.y));
}

export function descendRaw(data: LoopData, scale: Scale, p0: Point, eta: number): Run2 {
  const target = minimum2(centred(data.x, scale), data.y);
  return descend2(data.x, data.y, p0, eta, target, (p) => toCentred(p, scale), STOP_2D.maxStepsRaw);
}
