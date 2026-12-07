/**
 * The Lantern Grove's neurons (ADR 0027, docs/proposals/w2-camp-adaptive.md
 * §8): one lantern, the perceptron rule, and two lanterns before a third.
 * Pure functions. The rule's runs are made once, offline, by
 * scripts/grove-data.ts; the room only steps through them and evaluates the
 * fixed two-layer network.
 */
export type Vec2 = readonly [number, number];
export type Bit = 0 | 1;

export const GATES = ['and', 'or', 'xor'] as const;
export type Gate = (typeof GATES)[number];

/** The four corners of the square, in the order every run takes them. */
export const CORNERS: readonly Vec2[] = [
  [0, 0],
  [0, 1],
  [1, 0],
  [1, 1],
];

/** What each gate wants at the four corners, in CORNERS' order. */
export const TARGETS: Record<Gate, readonly Bit[]> = { and: [0, 0, 0, 1], or: [0, 1, 1, 1], xor: [0, 1, 1, 0] };

export interface Weights {
  readonly w: Vec2;
  readonly b: number;
}

export const score = ({ w, b }: Weights, x: Vec2) => w[0] * x[0] + w[1] * x[1] + b;
/** The lantern lights when its score is above zero. */
export const step = (z: number): Bit => (z > 0 ? 1 : 0);
export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

/** One step of the perceptron rule: w ← w + η(y − ŷ)x, b ← b + η(y − ŷ). */
export function ruleStep(at: Weights, x: Vec2, y: Bit, eta = 1): { z: number; yhat: Bit; next: Weights } {
  const z = score(at, x);
  const yhat = step(z);
  const e = y - yhat;
  return { z, yhat, next: { w: [at.w[0] + eta * e * x[0], at.w[1] + eta * e * x[1]], b: at.b + eta * e } };
}

/** One step of logistic regression on the same example: w ← w + η(y − σ(z))x. */
export function logisticStep(at: Weights, x: Vec2, y: Bit, eta = 1): { p: number; next: Weights } {
  const p = sigmoid(score(at, x));
  const e = y - p;
  return { p, next: { w: [at.w[0] + eta * e * x[0], at.w[1] + eta * e * x[1]], b: at.b + eta * e } };
}

export interface RuleTrace {
  readonly epoch: number;
  /** The corner's index in CORNERS. */
  readonly corner: number;
  readonly z: number;
  readonly yhat: Bit;
  /** The weights after the step. */
  readonly after: Weights;
}

export interface Run {
  readonly gate: Gate;
  /** Every step, epoch after epoch. */
  readonly steps: readonly RuleTrace[];
  /** Each epoch's starting weights and its mistakes. */
  readonly epochs: readonly { readonly start: Weights; readonly mistakes: number }[];
  /**
   * converged: the last epoch made no mistake. loop: the next epoch would
   * start where epoch `repeats` (1-based) started, so it would repeat forever.
   */
  readonly end: 'converged' | 'loop';
  readonly repeats: number | null;
  /** Where the next epoch would start (for a loop, the weights seen before). */
  readonly next: Weights;
}

const same = (a: Weights, b: Weights) => a.w[0] === b.w[0] && a.w[1] === b.w[1] && a.b === b.b;

/**
 * The rule from zero weights, η = 1, corners in order, until an epoch makes
 * no mistake or an epoch would start with weights an earlier one started with.
 */
export function train(gate: Gate, maxEpochs = 50): Run {
  const ys = TARGETS[gate];
  let at: Weights = { w: [0, 0], b: 0 };
  const steps: RuleTrace[] = [];
  const epochs: { start: Weights; mistakes: number }[] = [];
  for (let e = 1; e <= maxEpochs; e++) {
    const seen = epochs.findIndex((x) => same(x.start, at));
    if (seen >= 0) return { gate, steps, epochs, end: 'loop', repeats: seen + 1, next: at };
    const start = at;
    let mistakes = 0;
    CORNERS.forEach((x, i) => {
      const r = ruleStep(at, x, ys[i]!);
      if (r.yhat !== ys[i]) mistakes++;
      at = r.next;
      steps.push({ epoch: e, corner: i, z: r.z, yhat: r.yhat, after: at });
    });
    epochs.push({ start, mistakes });
    if (mistakes === 0) return { gate, steps, epochs, end: 'converged', repeats: null, next: at };
  }
  throw new Error(`${gate}: no end within ${maxEpochs} epochs`);
}

/** One epoch of each rule side by side, from zero weights, on the same corners. */
export interface SideBySide {
  readonly corner: number;
  readonly perceptron: { readonly yhat: Bit; readonly after: Weights };
  readonly logistic: { readonly p: number; readonly after: Weights };
}

export function sideBySide(gate: Gate): SideBySide[] {
  let a: Weights = { w: [0, 0], b: 0 };
  let c: Weights = a;
  return CORNERS.map((x, i) => {
    const y = TARGETS[gate][i]!;
    const r = ruleStep(a, x, y);
    const l = logisticStep(c, x, y);
    a = r.next;
    c = l.next;
    return { corner: i, perceptron: { yhat: r.yhat, after: a }, logistic: { p: l.p, after: c } };
  });
}

// ── Two lanterns before a third ──

/** A 2-2-1 network: h = act(W₁x + b₁), out = act(W₂h + b₂). */
export interface Net {
  readonly W1: readonly Vec2[];
  readonly b1: Vec2;
  readonly W2: Vec2;
  readonly b2: number;
}

export type Activation = 'step' | 'identity' | { readonly sigmoid: number };

const act = (a: Activation, z: number) => (a === 'step' ? step(z) : a === 'identity' ? z : sigmoid(a.sigmoid * z));

/** The hidden point and the output for one input. A soft bend scales every score by its steepness. */
export function forward(net: Net, x: Vec2, a: Activation): { h: Vec2; out: number } {
  const h: Vec2 = [act(a, net.W1[0]![0] * x[0] + net.W1[0]![1] * x[1] + net.b1[0]), act(a, net.W1[1]![0] * x[0] + net.W1[1]![1] * x[1] + net.b1[1])];
  return { h, out: act(a, net.W2[0] * h[0] + net.W2[1] * h[1] + net.b2) };
}

/** Without the bend the two layers fold into one: W = W₂W₁ and b = W₂b₁ + b₂. */
export function folded(net: Net): Weights {
  const { W1, b1, W2, b2 } = net;
  return { w: [W2[0] * W1[0]![0] + W2[1] * W1[1]![0], W2[0] * W1[0]![1] + W2[1] * W1[1]![1]], b: W2[0] * b1[0] + W2[1] * b1[1] + b2 };
}

/** Whether the output lights: a step's 1, or a soft output above one half, or a linear one above zero. */
export function lit(out: number, a: Activation): boolean {
  return a === 'step' ? out === 1 : a === 'identity' ? out > 0 : out > 0.5;
}

/** What scripts/grove-data.ts writes: the three runs and the side-by-side epoch on AND. */
export interface GroveData {
  readonly runs: readonly Run[];
  readonly side: readonly SideBySide[];
}
