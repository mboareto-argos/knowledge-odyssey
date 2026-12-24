import { softmax } from './attention';
import { ASK, int, mat, n, nonzero, pick, round, vec, type Draft, type Makers, type Rng, type TabletsConfig } from './reckoning';

/**
 * The Shed Scales' problems (ADR 0036, docs/proposals/w2-hydra-adaptive.md
 * §8.1): ten kinds, from a forward pass to a transformer's parameter count,
 * drawn once by scripts/titan-data.ts. Every gradient is checked against a
 * central difference as it is drawn, so a wrong formula cannot be stored.
 */

type V2 = readonly [number, number];
type M2 = readonly [V2, V2];

const relu = (z: number): number => Math.max(0, z);
const dot = (a: readonly number[], b: readonly number[]): number => a.reduce((s, x, i) => s + x * b[i]!, 0);
const xent = (o: readonly number[], y: number): number => -Math.log(softmax(o)[y]!);
const vec2 = (rng: Rng, lo: number, hi: number): V2 => [nonzero(rng, lo, hi), nonzero(rng, lo, hi)];
const mat2 = (rng: Rng, lo: number, hi: number): M2 => [vec2(rng, lo, hi), vec2(rng, lo, hi)];
const IDENTITY: M2 = [[1, 0], [0, 1]];

/** The gradient `g` of `f` at `x`, or an error: the check that no wrong formula is stored. */
function checked(g: number, f: (x: number) => number, x: number): number {
  const e = 1e-5;
  const near = (f(x + e) - f(x - e)) / (2 * e);
  if (Math.abs(near - g) > 1e-4 * Math.max(1, Math.abs(g))) throw new Error(`gradient ${g} against a central difference of ${near}`);
  return g;
}

/** Three decimals asked for; an answer near 0 or a probability near 1 would not test anything. */
const three = (text: string, answer: number, slips: Draft['slips']): Draft | null =>
  Math.abs(answer) < 0.02 ? null : { text: `${text}${ASK[3]}`, answer: round(answer, 6), decimals: 3, slips: slips.map((s) => ({ ...s, value: round(s.value, 6) })) };
const whole = (text: string, answer: number, slips: Draft['slips']): Draft => ({ text, answer: answer || 0, decimals: 0, slips });

/** One entry of a matrix moved, to measure a gradient. */
const moved = (m: M2, i: number, j: number, to: number): number[][] => m.map((r, a) => r.map((v, b) => (a === i && b === j ? to : v)));

const NTH = ['1st', '2nd', '3rd', '4th'];
/** Is every class still in play? A softmax that is nearly sure leaves nothing to work out. */
const open2 = (p: readonly number[]): boolean => p.every((v) => v > 0.02 && v < 0.98);
/** a·h₁ + b·h₂, written as a person would. */
const sum2 = (a: number, b: number): string => `${a === 1 ? '' : a === -1 ? '−' : n(a)}h₁ ${b < 0 ? '−' : '+'} ${Math.abs(b) === 1 ? '' : Math.abs(b)}h₂`;

export const TRANSFORMER_PROBLEMS: Makers = {
  forward(rng, hard) {
    const [x, W, b] = [vec2(rng, -3, 3), mat2(rng, -3, 3), vec2(rng, -2, 2)];
    const z = W.map((r, i) => dot(r, x) + b[i]!);
    const h = z.map(relu);
    const setting = `x = ${vec(x)}, W₁ = ${mat(W)}, b₁ = ${vec(b)} and h = ReLU(W₁x + b₁).`;
    if (!hard) {
      const i = int(rng, 0, 1);
      if (h[i] === 0) return null;
      const turned = relu(W[0][i]! * x[0] + W[1][i]! * x[1] + b[i]!);
      return whole(`${setting} What is h${i ? '₂' : '₁'}?`, h[i]!, [
        { value: h[i]! - b[i]!, note: 'the bias left out' },
        { value: turned, note: `column ${i + 1} of W₁ used, not row ${i + 1}` },
      ]);
    }
    if (h.every((v) => v > 0) || h.every((v) => v === 0)) return null;
    const w = vec2(rng, -3, 3);
    return whole(`${setting} Then o = ${sum2(w[0], w[1])}. What is o?`, dot(w, h), [{ value: dot(w, z), note: 'the ReLU left out: a negative sum passed through' }]);
  },

  softmaxLoss(rng, hard) {
    const o = Array.from({ length: hard ? 3 : 2 }, () => int(rng, -2, 4));
    const y = int(rng, 0, o.length - 1);
    if (new Set(o).size < o.length) return null;
    const loss = xent(o, y);
    return three(`The logits are ${vec(o)} and the right class is the ${NTH[y]}. What is the softmax cross-entropy loss, with the natural log?`, loss, [
      { value: softmax(o)[y]!, note: 'the probability itself: the loss is minus its log' },
      { value: loss / Math.LN10, note: 'log base 10, not the natural log' },
    ]);
  },

  logitGradient(rng, hard) {
    const o = Array.from({ length: hard ? 3 : 2 }, () => int(rng, -2, 4));
    const y = int(rng, 0, o.length - 1);
    // The hard one asks at the right class, where the minus one is what is forgotten.
    const k = hard ? y : (y + 1) % 2;
    if (new Set(o).size < o.length) return null;
    const p = softmax(o);
    const g = checked(p[k]! - (k === y ? 1 : 0), (v) => xent(o.map((a, i) => (i === k ? v : a)), y), o[k]!);
    return three(`The logits are ${vec(o)}, the right class is the ${NTH[y]}, and L is the softmax cross-entropy. What is ∂L/∂o for the ${NTH[k]} logit?`, g, k === y
      ? [{ value: p[k]!, note: 'the 1 of the right class left out: the gradient is p − y' }, { value: -g, note: 'the sign turned: p − y, not y − p' }]
      : [{ value: p[k]! - 1, note: 'the 1 subtracted at a wrong class: only the right one has y = 1' }, { value: -g, note: 'the sign turned: p − y, not y − p' }]);
  },

  outputWeight(rng, hard) {
    const h: V2 = [int(rng, 1, 4), int(rng, 1, 4)];
    const W = hard ? mat2(rng, -1, 1) : IDENTITY;
    const y = int(rng, 0, 1);
    const [i, j] = [int(rng, 0, 1), int(rng, 0, 1)];
    if (h[0] === h[1]) return null;
    const out = (m: readonly (readonly number[])[]) => m.map((r) => dot(r, h));
    const p = softmax(out(W));
    if (!open2(p)) return null;
    const e = p[i]! - (i === y ? 1 : 0);
    const g = checked(e * h[j]!, (v) => xent(out(moved(W, i, j, v)), y), W[i]![j]!);
    return three(`h = ${vec(h)}, the logits are o = W₂h with W₂ = ${mat(W)}, the right class is the ${NTH[y]}, and L is the softmax cross-entropy. What is ∂L/∂W₂ at row ${i + 1}, column ${j + 1}?`, g, [
      { value: e, note: 'the h that enters through that column left out' },
      { value: e * h[1 - j]!, note: 'the other hidden unit used: the column says which h' },
    ]);
  },

  hiddenWeight(rng, hard) {
    const [x, W1, W2] = [vec2(rng, -2, 3), mat2(rng, -2, 2), hard ? mat2(rng, -2, 2) : IDENTITY];
    const y = int(rng, 0, 1);
    const [i, j] = [int(rng, 0, 1), int(rng, 0, 1)];
    const z = W1.map((r) => dot(r, x));
    if (z[i]! <= 0 || z[1 - i] === 0 || x[0] === x[1] || z.some((v) => Math.abs(v) > 4)) return null;
    const out = (m: readonly (readonly number[])[]) => {
      const h = m.map((r) => relu(dot(r, x)));
      return W2.map((r) => dot(r, h));
    };
    const p = softmax(out(W1));
    if (!open2(p)) return null;
    const e = p.map((v, k) => v - (k === y ? 1 : 0));
    const back = e[0]! * W2[0][i]! + e[1]! * W2[1][i]!;
    const g = checked(back * x[j]!, (v) => xent(out(moved(W1, i, j, v)), y), W1[i]![j]!);
    const net = `x = ${vec(x)}, W₁ = ${mat(W1)}, h = ReLU(W₁x) and ${hard ? `o = W₂h with W₂ = ${mat(W2)}` : 'the logits are h itself'}.`;
    return three(`${net} The right class is the ${NTH[y]}, and L is the softmax cross-entropy. What is ∂L/∂W₁ at row ${i + 1}, column ${j + 1}?`, g, [
      { value: back, note: 'the input x that enters through that column left out' },
      hard ? { value: e[i]! * x[j]!, note: 'W₂ skipped on the way back: the blame passes through its column' } : { value: back * x[1 - j]!, note: 'the other input used: the column says which x' },
    ]);
  },

  gate(rng, hard) {
    const [x, W, b, g] = [vec2(rng, -3, 3), mat2(rng, -3, 3), vec2(rng, -2, 2), vec2(rng, -3, 3)];
    const z = W.map((r, i) => dot(r, x) + b[i]!);
    if (z.some((v) => v === 0)) return null;
    const j = int(rng, 0, 1);
    const open = z.map((v) => (v > 0 ? 1 : 0));
    if (!hard) {
      const w = W[0];
      const answer = open[0]! * g[0] * x[j]!;
      checked(answer, (v) => g[0] * relu(dot(w.map((a, k) => (k === j ? v : a)), x) + b[0]), w[j]!);
      return whole(`A hidden unit is h = ReLU(w·x + b), with w = ${vec(w)}, x = ${vec(x)} and b = ${n(b[0])}. The loss sends back ∂L/∂h = ${n(g[0])}. What is ∂L/∂w${j ? '₂' : '₁'}?`, answer, open[0]
        ? [{ value: g[0], note: 'the input x left out of the last step' }, { value: g[0] * w[j]!, note: 'the weight used where the input belongs: that is ∂L/∂x' }]
        : [{ value: g[0] * x[j]!, note: 'the ReLU ignored: the sum is negative, so the unit is off and no blame passes' }]);
    }
    if (open[0] === open[1]) return null;
    const answer = g[0] * open[0]! * W[0][j]! + g[1] * open[1]! * W[1][j]!;
    checked(answer, (v) => { const to = x.map((a, k) => (k === j ? v : a)); return W.reduce((s, r, i) => s + g[i]! * relu(dot(r, to) + b[i]!), 0); }, x[j]!);
    return whole(`h = ReLU(Wx + b), with W = ${mat(W)}, x = ${vec(x)} and b = ${vec(b)}. The loss sends back ∂L/∂h = ${vec(g)}. What is ∂L/∂x${j ? '₂' : '₁'}?`, answer, [
      { value: g[0] * W[0][j]! + g[1] * W[1][j]!, note: 'the ReLU ignored: a unit that is off passes no blame' },
    ]);
  },

  attentionWeight(rng, hard) {
    const d = hard ? 4 : pick(rng, [4, 16]);
    const root = Math.sqrt(d);
    const q = Array.from({ length: 4 }, () => int(rng, -1, 2));
    const K = Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => int(rng, -1, 2)));
    const s = hard ? K.map((k) => dot(q, k)) : Array.from({ length: 3 }, () => int(rng, 0, 4) * (root / 2));
    if (new Set(s).size < 3) return null;
    const j = int(rng, 0, 2);
    const w = (by: number) => softmax(s.map((v) => v / by))[j]!;
    if (w(root) < 0.05 || w(root) > 0.95) return null;
    const setting = hard ? `q = ${vec(q)}, and the three keys are ${K.map(vec).join(', ')}.` : `A query of d = ${d} numbers has the dot products ${vec(s)} with three keys.`;
    return three(`${setting} What is the attention weight on the ${NTH[j]} key, with scaled dot-product attention?`, w(root), [
      { value: w(1), note: 'the scale left out: divide the scores by √d first' },
      { value: w(d), note: 'divided by d, not √d' },
    ]);
  },

  maskedWeight(rng, hard) {
    const s = Array.from({ length: 4 }, () => int(rng, -1, 3));
    const t = int(rng, 1, 2);
    const j = int(rng, 0, t);
    const v = Array.from({ length: 4 }, () => int(rng, -4, 5));
    if (new Set(s).size < 4 || new Set(v).size < 4) return null;
    const seen = softmax(s.slice(0, t + 1));
    const all = softmax(s);
    const zeroed = softmax(s.map((x, i) => (i <= t ? x : 0)));
    const setting = `Four tokens; the ${NTH[t]} one asks. Its scores, already divided by √d, are ${vec(s)}. With a causal mask,`;
    if (!hard)
      return three(`${setting} what is its weight on the ${NTH[j]} token?`, seen[j]!, [
        { value: all[j]!, note: 'the mask left out: the later tokens took a share' },
        { value: zeroed[j]!, note: 'the masked scores set to 0, not −∞: e⁰ is still 1' },
      ]);
    return three(`${setting} and with the values ${vec(v)}, one number each, what is its output?`, dot(seen, v.slice(0, t + 1)), [
      { value: dot(all, v), note: 'the mask left out: the later tokens were mixed in' },
      { value: dot(all.slice(0, t + 1), v.slice(0, t + 1)), note: 'masked after the softmax: the weights no longer sum to 1' },
    ]);
  },

  headsShape(rng, hard) {
    const [B, T, C, h] = [pick(rng, [2, 4, 8, 16]), pick(rng, [32, 64, 128, 256]), pick(rng, [64, 128, 256]), pick(rng, [2, 4, 8])];
    const scores = B * h * T * T;
    const setting = `Multi-head attention with B = ${B}, T = ${T}, C = ${C} and h = ${h}.`;
    if (!hard)
      return whole(`${setting} How many numbers are in the tensor of attention scores?`, scores, [
        { value: B * T * T, note: 'the heads left out: each head has its own T × T table' },
        { value: B * T * C, note: 'the shape of the output, (B, T, C), not of the scores' },
      ]);
    const L = pick(rng, [2, 4, 8]);
    const mib = (v: number) => (v * 4) / 2 ** 20;
    if (!Number.isInteger(mib(scores * L))) return null;
    return whole(`${setting} The scores of L = ${L} layers are kept for the backward pass, in float32. How many MiB is that? (1 MiB = 2²⁰ bytes)`, mib(scores * L), [
      { value: mib(scores), note: 'one layer counted, not all' },
      { value: mib(scores * L) / 4, note: 'one byte a number: float32 takes four' },
    ]);
  },

  parameters(rng, hard) {
    const C = pick(rng, hard ? [32, 48, 64, 96, 128] : [16, 32, 64, 128, 256]);
    if (!hard)
      return whole(`A transformer block’s MLP goes from C = ${C} to 4C and back, both layers with biases. How many parameters does it have?`, 8 * C * C + 5 * C, [
        { value: 8 * C * C, note: 'the biases left out: 4C in the first layer and C in the second' },
        { value: 4 * C * C + 4 * C, note: 'only the first layer counted' },
      ]);
    return whole(`One transformer block with C = ${C}: query, key and value projections without biases, an output projection with them, an MLP to 4C and back with biases, and two layer norms with a scale and a shift. How many parameters does it have?`, 12 * C * C + 10 * C, [
      { value: 12 * C * C + 6 * C, note: 'the layer norms left out: each has 2C' },
      { value: 12 * C * C, note: 'the biases and the layer norms left out' },
    ]);
  },
};

/** The first seed that repeats no answer of a kind across the lists, and turns exactly one of A, B and C's ReLUs off. */
export const TITAN_TABLETS: TabletsConfig = {
  seed: 363,
  lists: [
    { id: 'A', label: 'List A', hard: false },
    { id: 'B', label: 'List B', hard: false },
    { id: 'C', label: 'List C', hard: false },
    { id: 'H', label: 'The hard list', hard: true },
  ],
};

