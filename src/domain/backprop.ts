import { forward, type Layer, type Vec } from './activations';

/**
 * The Great Neuron Tree's functions (ADR 0029, docs/proposals/w2-tree-adaptive.md
 * §8): a small graph sent back node by node, the three gates, backpropagation
 * through the shrine's network with a softmax and cross-entropy, finite
 * differences to check it, and three optimisers on a quadratic valley.
 * Nothing here trains a network: every weight is given, and the valley's
 * paths are drawn once by scripts/tree-data.ts.
 */

// ─── A graph, node by node ─────────────────────────────────────────────────

export interface GraphNode {
  readonly id: string;
  /** How the node is computed, as the slab shows it. */
  readonly label: string;
  readonly value: number;
  /** ∂L/∂node. */
  readonly grad: number;
}

/**
 * L = (a·b + c)², as m = a·b, u = m + c, L = u²: every node's value going
 * forward and its gradient coming back, the output first.
 */
export function chainGraph(a: number, b: number, c: number): GraphNode[] {
  const m = a * b;
  const u = m + c;
  const L = u * u;
  const dL = 1;
  const du = 2 * u * dL;
  const [dm, dc] = [du, du];
  const [da, db] = [dm * b, dm * a];
  return [
    { id: 'L', label: 'L = u²', value: L, grad: dL },
    { id: 'u', label: 'u = m + c', value: u, grad: du },
    { id: 'm', label: 'm = a·b', value: m, grad: dm },
    { id: 'c', label: 'c', value: c, grad: dc },
    { id: 'a', label: 'a', value: a, grad: da },
    { id: 'b', label: 'b', value: b, grad: db },
  ];
}

export const GATES = ['add', 'multiply', 'max'] as const;
export type Gate = (typeof GATES)[number];

/** What a gate sends back to its two inputs from an upstream gradient g. */
export function gateBack(gate: Gate, x: number, y: number, g: number): [number, number] {
  switch (gate) {
    case 'add':
      return [g, g];
    case 'multiply':
      return [g * y, g * x];
    case 'max':
      return x >= y ? [g, 0] : [0, g];
  }
}

// ─── Backpropagation through a ReLU network ────────────────────────────────

const softmax = (o: Vec): number[] => {
  const top = Math.max(...o);
  const e = o.map((v) => Math.exp(v - top));
  const s = e.reduce((a, v) => a + v, 0);
  return e.map((v) => v / s);
};
const outer = (u: Vec, v: Vec): number[][] => u.map((a) => v.map((b) => a * b));
const transposeTimes = (W: readonly Vec[], d: Vec): number[] => W[0]!.map((_, j) => W.reduce((s, r, i) => s + r[j]! * d[i]!, 0));

/** Cross-entropy of a softmax over the network's output, for one class. */
export function lossOf(net: readonly Layer[], x: Vec, target: number): number {
  const out = forward(net, x, 'relu').at(-1)!.h;
  return -Math.log(softmax(out)[target]!);
}

export interface Blame {
  readonly z1: number[];
  readonly h: number[];
  readonly out: number[];
  readonly p: number[];
  readonly loss: number;
  /** δ₂ = p − y. */
  readonly d2: number[];
  readonly dW2: number[][];
  readonly db2: number[];
  /** ∂L/∂h = W₂ᵀδ₂. */
  readonly dh: number[];
  /** δ₁ = ∂L/∂h ⊙ ReLU′(z₁). */
  readonly d1: number[];
  readonly dW1: number[][];
  readonly db1: number[];
}

/** Backpropagation through two layers, a ReLU between them, a softmax and cross-entropy for one class. */
export function blame(net: readonly [Layer, Layer] | readonly Layer[], x: Vec, target: number): Blame {
  if (net.length !== 2) throw new Error('blame: two layers');
  const l2 = net[1]!;
  const [s1, s2] = forward(net, x, 'relu') as [{ z: number[]; h: number[] }, { z: number[]; h: number[] }];
  const p = softmax(s2.h);
  const y = p.map((_, i) => (i === target ? 1 : 0));
  const d2 = p.map((v, i) => v - y[i]!);
  const dh = transposeTimes(l2.W, d2);
  const d1 = dh.map((v, i) => (s1.z[i]! > 0 ? v : 0));
  return { z1: s1.z, h: s1.h, out: s2.h, p, loss: -Math.log(p[target]!), d2, dW2: outer(d2, s1.h), db2: d2, dh, d1, dW1: outer(d1, x), db1: d1 };
}

/** Where a parameter lives in a two-layer network: a weight W[k][i][j], or a bias b[k][i]. */
export type Param = { readonly layer: 0 | 1; readonly kind: 'W'; readonly i: number; readonly j: number } | { readonly layer: 0 | 1; readonly kind: 'b'; readonly i: number };

/** The network with one parameter nudged by h. */
export function nudge(net: readonly Layer[], at: Param, h: number): Layer[] {
  return net.map((l, k) => {
    if (k !== at.layer) return l;
    if (at.kind === 'W') return { W: l.W.map((r, i) => (i === at.i ? r.map((v, j) => (j === at.j ? v + h : v)) : r)), b: l.b };
    return { W: l.W, b: l.b.map((v, i) => (i === at.i ? v + h : v)) };
  });
}

/** The gradient blame() gives for one parameter. */
export function gradOf(b: Blame, at: Param): number {
  if (at.kind === 'W') return (at.layer === 0 ? b.dW1 : b.dW2)[at.i]![at.j]!;
  return (at.layer === 0 ? b.db1 : b.db2)[at.i]!;
}

/** The central and forward differences of the loss for one parameter. */
export function differences(net: readonly Layer[], x: Vec, target: number, at: Param, h: number): { central: number; forward: number } {
  const L = lossOf(net, x, target);
  const up = lossOf(nudge(net, at, h), x, target);
  const down = lossOf(nudge(net, at, -h), x, target);
  return { central: (up - down) / (2 * h), forward: (up - L) / h };
}

/** |a − n| / max(|a|, |n|), and 0 when both are 0. */
export const relError = (a: number, n: number) => (a === 0 && n === 0 ? 0 : Math.abs(a - n) / Math.max(Math.abs(a), Math.abs(n)));

/** Every parameter of a two-layer network, weights then biases, layer by layer. */
export function params(net: readonly Layer[]): Param[] {
  return net.flatMap((l, k) => [
    ...l.W.flatMap((r, i) => r.map((_, j): Param => ({ layer: k as 0 | 1, kind: 'W', i, j }))),
    ...l.b.map((_, i): Param => ({ layer: k as 0 | 1, kind: 'b', i })),
  ]);
}

/** A parameter as the slab names it: W₁[1][0], b₂[0]. */
export const paramName = (p: Param) => `${p.kind}${p.layer === 0 ? '₁' : '₂'}[${p.i}]${p.kind === 'W' ? `[${p.j}]` : ''}`;

// ─── Three optimisers on a quadratic valley ────────────────────────────────

export const OPTIMISERS = ['sgd', 'momentum', 'adam'] as const;
export type Optimiser = (typeof OPTIMISERS)[number];
export const OPTIMISER_NAME: Record<Optimiser, string> = { sgd: 'SGD', momentum: 'Momentum', adam: 'Adam' };

/** f(x, y) = ½(a·x² + b·y²): a valley whose steepest curvature is max(a, b). */
export interface Valley {
  readonly a: number;
  readonly b: number;
  readonly start: readonly [number, number];
  /** The run stops once f falls below this. */
  readonly tol: number;
  /** A run that passes this has diverged. */
  readonly blowup: number;
  /** The longest run. */
  readonly maxSteps: number;
}

export const valueAt = (v: Valley, p: Vec) => 0.5 * (v.a * p[0]! ** 2 + v.b * p[1]! ** 2);
const gradAt = (v: Valley, p: Vec): [number, number] => [v.a * p[0]!, v.b * p[1]!];

export interface RunSettings {
  readonly eta: number;
  /** Momentum's β, or Adam's β₁. */
  readonly beta?: number;
  readonly beta2?: number;
  readonly eps?: number;
  /** Adam's bias correction (on by default). */
  readonly correct?: boolean;
}

export interface Run {
  /** Every point from the start, while the run lasts. */
  readonly path: [number, number][];
  /** The step at which f fell below tol, or null. */
  readonly reached: number | null;
  /** The step at which f passed blowup, or null. */
  readonly diverged: number | null;
}

/** One optimiser from the valley's start, step by step, until it reaches the floor, diverges or runs out of steps. */
export function runOn(v: Valley, kind: Optimiser, s: RunSettings): Run {
  const beta = s.beta ?? 0.9;
  const beta2 = s.beta2 ?? 0.999;
  const eps = s.eps ?? 1e-8;
  const correct = s.correct ?? true;
  let p: [number, number] = [v.start[0], v.start[1]];
  const vel = [0, 0];
  const m = [0, 0];
  const sq = [0, 0];
  const path: [number, number][] = [[...p]];
  for (let t = 1; t <= v.maxSteps; t++) {
    const g = gradAt(v, p);
    const next: [number, number] = [0, 0];
    for (let i = 0; i < 2; i++) {
      if (kind === 'sgd') next[i] = p[i]! - s.eta * g[i]!;
      else if (kind === 'momentum') {
        vel[i] = beta * vel[i]! + g[i]!;
        next[i] = p[i]! - s.eta * vel[i]!;
      } else {
        m[i] = beta * m[i]! + (1 - beta) * g[i]!;
        sq[i] = beta2 * sq[i]! + (1 - beta2) * g[i]! ** 2;
        const mh = correct ? m[i]! / (1 - beta ** t) : m[i]!;
        const vh = correct ? sq[i]! / (1 - beta2 ** t) : sq[i]!;
        next[i] = p[i]! - (s.eta * mh) / (Math.sqrt(vh) + eps);
      }
    }
    p = next;
    path.push([...p]);
    const f = valueAt(v, p);
    if (f < v.tol) return { path, reached: t, diverged: null };
    if (!(f < v.blowup)) return { path, reached: null, diverged: t };
  }
  return { path, reached: null, diverged: null };
}

/** SGD on a quadratic converges only while η < 2 / (the steepest curvature). */
export const sgdLimit = (v: Valley) => 2 / Math.max(v.a, v.b);

/**
 * Adam's first step, coordinate by coordinate, from a gradient g: with the
 * bias correction it is η·sign(g); without it, η·(1 − β₁)/√(1 − β₂) ≈ 3.16·η.
 */
export function adamFirstStep(g: number, eta: number, correct: boolean, beta1 = 0.9, beta2 = 0.999, eps = 1e-8): number {
  const m = (1 - beta1) * g;
  const v = (1 - beta2) * g * g;
  const mh = correct ? m / (1 - beta1) : m;
  const vh = correct ? v / (1 - beta2) : v;
  return (eta * mh) / (Math.sqrt(vh) + eps);
}

/** The data scripts/tree-data.ts writes for the Three Winds and the Roots of Blame's check. */
export interface TreeData {
  readonly valley: Valley;
  /** The three optimisers at their own rates: the Valley station. */
  readonly winds: readonly { readonly kind: Optimiser; readonly settings: RunSettings; readonly run: Run }[];
  /** SGD at rising rates: the Too fast station. */
  readonly rates: readonly { readonly eta: number; readonly run: Run }[];
  /** Momentum at one rate with rising β: the Memory station. */
  readonly memory: readonly { readonly beta: number; readonly run: Run }[];
  /** Adam's first steps with and without the bias correction: the Correction station. */
  readonly correction: readonly { readonly correct: boolean; readonly run: Run }[];
  /** The Roots of Blame's check: one parameter's differences at shrinking h, and a nudge that crosses a kink. */
  readonly check: {
    /** The input the check uses: one where the softmax is not split evenly, so the central difference's error shows. */
    readonly x: readonly number[];
    readonly param: Param;
    readonly grad: number;
    readonly rows: readonly { readonly h: number; readonly central: number; readonly forward: number }[];
    readonly kink: { readonly param: Param; readonly grad: number; readonly h: number; readonly central: number };
  };
}

/** Rounded to 4 decimals for the data file, a run's path cut to its first `keep` points. */
export function trimRun(r: Run, keep: number): Run {
  const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
  return { ...r, path: r.path.slice(0, keep).map(([x, y]) => [r4(x), r4(y)]) };
}
