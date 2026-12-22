/**
 * Attention (ADR 0034): the Trial's arithmetic. One head of scaled dot-product
 * attention with and without its scale and its causal mask, several heads
 * concatenated, sinusoidal positions, and the shapes and parameter counts of a
 * small GPT. Pure functions: nothing here is trained, and the widgets only
 * show what scripts/trial-data.ts makes with them.
 */
import { normal } from './stats';

export type Row = readonly number[];
export type Matrix = readonly Row[];

const dot = (a: Row, b: Row) => a.reduce((t, x, i) => t + x * b[i]!, 0);

/** Softmax, stable: the row's maximum is subtracted first. A score of −∞ gets a weight of exactly 0. */
export function softmax(row: Row): number[] {
  const top = Math.max(...row);
  const e = row.map((x) => (x === -Infinity ? 0 : Math.exp(x - top)));
  const sum = e.reduce((t, x) => t + x, 0);
  return e.map((x) => x / sum);
}

export interface Attended {
  /** QKᵀ, before the scale and the mask. */
  readonly scores: number[][];
  /** One row per asking token; each sums to 1. */
  readonly weights: number[][];
  /** The weights times the values. */
  readonly out: number[][];
}

/** softmax(QKᵀ / √d) V. The causal mask sets every score after the asking token to −∞, before the softmax. */
export function attention(q: Matrix, k: Matrix, v: Matrix, { mask = false, scale = true }: { mask?: boolean; scale?: boolean } = {}): Attended {
  const by = scale ? Math.sqrt(k[0]!.length) : 1;
  const scores = q.map((a) => k.map((b) => dot(a, b)));
  const weights = scores.map((row, t) => softmax(row.map((s, j) => (mask && j > t ? -Infinity : s / by))));
  const out = weights.map((w) => v[0]!.map((_, c) => w.reduce((t, x, j) => t + x * v[j]![c]!, 0)));
  return { scores, weights, out };
}

/** The heads' outputs side by side, token by token. */
export const concat = (outs: readonly Matrix[]): number[][] => outs[0]!.map((_, t) => outs.flatMap((o) => [...o[t]!]));

/** The original paper's position vector: sines on the even entries, cosines on the odd ones. */
export const sinusoid = (pos: number, d: number): number[] => Array.from({ length: d }, (_, i) => (i % 2 ? Math.cos(pos / 10000 ** ((i - 1) / d)) : Math.sin(pos / 10000 ** (i / d))));

export interface GptConfig {
  /** Batch, context, width, heads, layers, vocabulary. */
  readonly B: number;
  readonly T: number;
  readonly C: number;
  readonly h: number;
  readonly L: number;
  readonly V: number;
}
export interface Counted {
  readonly name: string;
  readonly n: number;
}

/** The parameters of a pre-LN GPT, part by part: Q, K and V without bias, everything else with it, an MLP four times wider, a learned position table. */
export function gptParams({ T, C, L, V }: GptConfig): Counted[] {
  return [
    { name: 'Token table, V × C', n: V * C },
    { name: 'Position table, T × C', n: T * C },
    { name: `Attention, ${L} × (4C² + C)`, n: L * (4 * C * C + C) },
    { name: `MLP, ${L} × (8C² + 5C)`, n: L * (8 * C * C + 5 * C) },
    { name: `Layer norms, ${L} × 4C + 2C`, n: L * 4 * C + 2 * C },
    { name: 'Output head, C × V + V', n: C * V + V },
  ];
}

export interface Shaped {
  readonly step: string;
  readonly names: readonly string[];
  readonly shape: readonly number[];
}

/** The shape of every tensor from the ids to the logits, through one attention layer. */
export function gptShapes({ B, T, C, h, V }: GptConfig): Shaped[] {
  if (C % h) throw new Error(`C = ${C} does not divide by ${h} heads`);
  const d = C / h;
  return [
    { step: 'Token ids', names: ['B', 'T'], shape: [B, T] },
    { step: 'Embeddings, x', names: ['B', 'T', 'C'], shape: [B, T, C] },
    { step: 'Queries, split into heads', names: ['B', 'h', 'T', 'd'], shape: [B, h, T, d] },
    { step: 'Scores, QKᵀ', names: ['B', 'h', 'T', 'T'], shape: [B, h, T, T] },
    { step: 'Weights times values', names: ['B', 'h', 'T', 'd'], shape: [B, h, T, d] },
    { step: 'Concatenated and projected', names: ['B', 'T', 'C'], shape: [B, T, C] },
    { step: 'Logits', names: ['B', 'T', 'V'], shape: [B, T, V] },
  ];
}

export interface ScaleRow {
  readonly d: number;
  /** The standard deviation of the scores. */
  readonly spread: number;
  /** The mean largest weight, without and with the scale. */
  readonly raw: number;
  readonly scaled: number;
}

/** What √d is for: random queries and keys of variance 1, and how much of the softmax its largest weight takes. */
export function scaleRow(d: number, keys: number, draws: number, random: () => number): ScaleRow {
  const vec = () => Array.from({ length: d }, () => normal(random, 0, 1));
  let sum = 0;
  let squares = 0;
  let raw = 0;
  let scaled = 0;
  for (let i = 0; i < draws; i++) {
    const q = vec();
    const scores = Array.from({ length: keys }, () => dot(q, vec()));
    for (const s of scores) {
      sum += s;
      squares += s * s;
    }
    raw += Math.max(...softmax(scores));
    scaled += Math.max(...softmax(scores.map((s) => s / Math.sqrt(d))));
  }
  const n = draws * keys;
  return { d, spread: Math.sqrt(squares / n - (sum / n) ** 2), raw: raw / draws, scaled: scaled / draws };
}

// ── What scripts/trial-data.ts writes ──

export interface HeadData {
  readonly id: string;
  readonly label: string;
  /** What the head's queries look for. */
  readonly asks: string;
  readonly q: Matrix;
  readonly scores: Matrix;
  /** Every token sees every token. */
  readonly open: { readonly weights: Matrix; readonly unscaled: Matrix; readonly out: Matrix };
  /** Under the causal mask. */
  readonly causal: { readonly weights: Matrix; readonly out: Matrix };
}
export interface OrderData {
  readonly tokens: readonly string[];
  /** The weights and the output of the token asked about, without and with positions. */
  readonly plain: { readonly weights: Row; readonly out: Row };
  readonly placed: { readonly weights: Row; readonly out: Row };
}
export interface TrialData {
  readonly tokens: readonly string[];
  readonly dims: readonly string[];
  readonly features: readonly string[];
  readonly k: Matrix;
  readonly v: Matrix;
  readonly heads: readonly HeadData[];
  readonly scale: { readonly keys: number; readonly draws: number; readonly rows: readonly ScaleRow[] };
  readonly order: { readonly asks: string; readonly cases: readonly OrderData[] };
  readonly configs: readonly { readonly id: string; readonly label: string; readonly config: GptConfig; readonly shapes: readonly Shaped[]; readonly params: readonly Counted[]; readonly total: number }[];
}
