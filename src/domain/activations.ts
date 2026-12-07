import { mulberry32, normal } from './stats';

/**
 * The Perceptron Shrine's functions (ADR 0028, docs/proposals/w2-shrine-adaptive.md §8):
 * four activations and their slopes, a layer, the forward pass of any depth,
 * the affine map a network folds into without its activations, D2L's tent,
 * and the offline data for the Four Flames. Nothing here is trained: every
 * weight is given, and the samples are drawn once with a fixed seed by
 * scripts/shrine-data.ts.
 */

export const ACTIVATIONS = ['relu', 'sigmoid', 'tanh', 'gelu'] as const;
export type Activation = (typeof ACTIVATIONS)[number];
/** An activation, or none: the layer stays affine. */
export type Bend = Activation | 'identity';

export const ACTIVATION_NAME: Record<Bend, string> = { relu: 'ReLU', sigmoid: 'Sigmoid', tanh: 'Tanh', gelu: 'GELU', identity: 'None' };

/** erf to about 1e-7 (Abramowitz and Stegun 7.1.26), odd in x. */
export function erf(x: number): number {
  const s = Math.sign(x);
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return s * y;
}
/** The standard normal's CDF Φ and density φ. */
export const Phi = (z: number) => 0.5 * (1 + erf(z / Math.SQRT2));
export const phi = (z: number) => Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI);
export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

/** φ(z) for an activation: GELU is the exact z·Φ(z). */
export function act(a: Bend, z: number): number {
  switch (a) {
    case 'relu':
      return Math.max(0, z);
    case 'sigmoid':
      return sigmoid(z);
    case 'tanh':
      return Math.tanh(z);
    case 'gelu':
      return z * Phi(z);
    case 'identity':
      return z;
  }
}

/** φ′(z): ReLU's slope is 0 at z = 0, by convention. */
export function slope(a: Bend, z: number): number {
  switch (a) {
    case 'relu':
      return z > 0 ? 1 : 0;
    case 'sigmoid':
      return sigmoid(z) * (1 - sigmoid(z));
    case 'tanh':
      return 1 - Math.tanh(z) ** 2;
    case 'gelu':
      return Phi(z) + z * phi(z);
    case 'identity':
      return 1;
  }
}

/** Where GELU dips lowest: the zero of its slope below 0, by bisection. */
export function geluMinimum(): { z: number; value: number } {
  let lo = -3;
  let hi = 0;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (slope('gelu', m) < 0) lo = m;
    else hi = m;
  }
  const z = (lo + hi) / 2;
  return { z, value: act('gelu', z) };
}

// ─── Layers and networks ───────────────────────────────────────────────────

export type Vec = readonly number[];
export type Mat = readonly Vec[];
export interface Layer {
  readonly W: Mat;
  readonly b: Vec;
}

export const matVec = (W: Mat, x: Vec): number[] => W.map((r) => r.reduce((s, w, i) => s + w * x[i]!, 0));
export const matMul = (A: Mat, B: Mat): number[][] => A.map((r) => B[0]!.map((_, j) => r.reduce((s, a, k) => s + a * B[k]![j]!, 0)));
const add = (a: Vec, b: Vec): number[] => a.map((v, i) => v + b[i]!);

/** One step of the signal: a layer's pre-activations z and what it passes on, h. */
export interface Stage {
  readonly z: number[];
  readonly h: number[];
}

/**
 * The forward pass, one input as a column: z = Wx + b, h = φ(z) for every
 * layer but the last, which stays affine (its output goes to a loss).
 */
export function forward(layers: readonly Layer[], x: Vec, a: Bend): Stage[] {
  let h: Vec = x;
  return layers.map((l, i) => {
    if (l.W[0]!.length !== h.length) throw new Error(`layer ${i + 1}: W has ${l.W[0]!.length} columns for ${h.length} inputs`);
    const z = add(matVec(l.W, h), l.b);
    const out = i === layers.length - 1 ? z : z.map((v) => act(a, v));
    h = out;
    return { z, h: out };
  });
}

/** Without activations the layers fold into one: W = Wₖ⋯W₁ and b = Wₖ(⋯(W₂b₁ + b₂)⋯) + bₖ. */
export function collapse(layers: readonly Layer[]): { W: number[][]; b: number[] } {
  let W = layers[0]!.W.map((r) => [...r]);
  let b = [...layers[0]!.b];
  for (const l of layers.slice(1)) {
    W = matMul(l.W, W);
    b = add(matVec(l.W, b), l.b);
  }
  return { W, b };
}

/** One layer applied to a point of the plane, bent by an activation: where the Folding Glass sends its grid. */
export const bendPoint = (l: Layer, p: Vec, a: Bend): number[] => add(matVec(l.W, p), l.b).map((v) => act(a, v));

/** D2L's tent on [0, 1]: g(z) = 2·ReLU(z) − 4·ReLU(z − ½), composed m times. */
export const tent = (z: number) => 2 * Math.max(0, z) - 4 * Math.max(0, z - 0.5);
export function tentPower(z: number, m: number): number {
  let y = z;
  for (let i = 0; i < m; i++) y = tent(y);
  return y;
}

/** The linear pieces of gᵐ on [0, 1], counted where the slope changes on a grid of 2^12 cells (exact for m ≤ 10: every kink is on the grid). */
export function tentPieces(m: number): number {
  const n = 4096;
  let pieces = 1;
  let last = NaN;
  for (let i = 0; i < n; i++) {
    const s = Math.round((tentPower((i + 1) / n, m) - tentPower(i / n, m)) * n * 1e6) / 1e6;
    if (i > 0 && s !== last) pieces++;
    last = s;
  }
  return pieces;
}

// ─── The Four Flames' data ─────────────────────────────────────────────────

/** Beyond this, a sigmoid or tanh unit counts as saturated (D2L 4.1.4: "beyond ∼3"). */
export const SATURATED = 3;

export interface SaturationScale {
  /** The weights' standard deviation. */
  readonly s: number;
  /** The pre-activations' standard deviation measured on the sample. */
  readonly std: number;
  /** The fraction of pre-activations beyond |z| > 3 on the sample. */
  readonly frac: number;
  /** What a Normal(0, s√d) gives: 2(1 − Φ(3 / (s√d))). */
  readonly expected: number;
  /** How many pre-activations fall in each bin of `edges`, clipped to the ends. */
  readonly hist: readonly number[];
}

export interface DeadShift {
  /** How far every bias is pushed down. */
  readonly shift: number;
  /** For each unit, on how many of the inputs it lights (z > 0). */
  readonly lit: readonly number[];
}

export interface ShrineData {
  readonly saturation: { readonly d: number; readonly n: number; readonly units: number; readonly edges: readonly number[]; readonly scales: readonly SaturationScale[] };
  readonly dead: { readonly d: number; readonly n: number; readonly shifts: readonly DeadShift[] };
}

const r4 = (x: number) => Math.round(x * 1e4) / 1e4;

/**
 * A sigmoid layer of `units` units with d inputs, on n inputs drawn from
 * Normal(0, 1), its weights from Normal(0, s) and no bias: the spread of its
 * pre-activations and the fraction past the flat tails, for each scale.
 */
export function saturationSample(seed: number, d = 100, n = 256, units = 16, scales: readonly number[] = [1, 0.3, 0.1]) {
  const rng = mulberry32(seed);
  const X = Array.from({ length: n }, () => Array.from({ length: d }, () => normal(rng, 0, 1)));
  const U = Array.from({ length: units }, () => Array.from({ length: d }, () => normal(rng, 0, 1)));
  const edges = Array.from({ length: 25 }, (_, i) => -12 + i);
  return {
    d,
    n,
    units,
    edges,
    scales: scales.map((s): SaturationScale => {
      const z = X.flatMap((x) => U.map((u) => s * u.reduce((acc, w, i) => acc + w * x[i]!, 0)));
      const mean = z.reduce((a, v) => a + v, 0) / z.length;
      const std = Math.sqrt(z.reduce((a, v) => a + (v - mean) ** 2, 0) / z.length);
      const hist = Array.from({ length: edges.length - 1 }, () => 0);
      for (const v of z) hist[Math.min(hist.length - 1, Math.max(0, Math.floor(v - edges[0]!)))]!++;
      return { s, std: r4(std), frac: r4(z.filter((v) => Math.abs(v) > SATURATED).length / z.length), expected: r4(2 * (1 - Phi(SATURATED / (s * Math.sqrt(d))))), hist };
    }),
  };
}

/**
 * Eight ReLU units with d inputs on n inputs drawn from Normal(0, 1), their
 * weights from Normal(0, 1) and biases from Normal(0, 0.5): on how many inputs
 * each lights as every bias is pushed further down.
 */
export function deadSample(seed: number, d = 4, n = 64, units = 8, shifts: readonly number[] = [0, -1, -2, -3, -4, -5]) {
  const rng = mulberry32(seed);
  const X = Array.from({ length: n }, () => Array.from({ length: d }, () => normal(rng, 0, 1)));
  const U = Array.from({ length: units }, () => ({ w: Array.from({ length: d }, () => normal(rng, 0, 1)), b: normal(rng, 0, 0.5) }));
  return {
    d,
    n,
    shifts: shifts.map((shift): DeadShift => ({ shift, lit: U.map((u) => X.filter((x) => u.w.reduce((a, w, i) => a + w * x[i]!, 0) + u.b + shift > 0).length) })),
  };
}
