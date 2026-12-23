/**
 * The smallest language model there is (ADR 0035): a table of 27 × 27 scores
 * that predicts the next letter from the one before, trained by gradient
 * descent on counts of letter pairs. The model sees one letter back; the
 * learner's own sees 128. The Moonwell's widgets show its numbers, made
 * offline by scripts/well-data.ts.
 */
export type Table = readonly (readonly number[])[];

/** A space, then the letters: every other sign is folded into these. */
export const ALPHABET = ' abcdefghijklmnopqrstuvwxyz';
const N = ALPHABET.length;

/** Lower case, apostrophes dropped, and every other run of signs a single space. */
export const foldText = (text: string): string => text.toLowerCase().replace(/['’‘]/g, '').replace(/[^a-z]+/g, ' ');

/** How often each letter (column) follows each letter (row). */
export function countPairs(text: string): number[][] {
  const c = blank();
  for (let i = 1; i < text.length; i++) c[ALPHABET.indexOf(text[i - 1]!)]![ALPHABET.indexOf(text[i]!)]! += 1;
  return c;
}

/** A model that knows nothing: every score 0, so every letter is as likely. */
export const blank = (): number[][] => Array.from({ length: N }, () => Array<number>(N).fill(0));

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
export const total = (c: Table): number => sum(c.map(sum));

/** Each row's scores as probabilities. */
export function probabilities(w: Table): number[][] {
  return w.map((row) => {
    const top = Math.max(...row);
    const e = row.map((x) => Math.exp(x - top));
    const z = sum(e);
    return e.map((x) => x / z);
  });
}

/** The mean cross-entropy, in nats, over the pairs a text's counts hold. */
export function pairLoss(w: Table, c: Table): number {
  const p = probabilities(w);
  let t = 0;
  c.forEach((row, i) => row.forEach((n, j) => n && (t -= n * Math.log(p[i]![j]!))));
  return t / total(c);
}

/** The gradient of `pairLoss`: for each row, how often it occurs × (predicted − seen). */
export function pairGradient(w: Table, c: Table): number[][] {
  const p = probabilities(w);
  const n = total(c);
  return c.map((row, i) => {
    const seen = sum(row);
    return row.map((x, j) => (seen * p[i]![j]! - x) / n);
  });
}

/** Full-batch gradient descent from `w`, which is left as it was. */
export function descend(w: Table, c: Table, steps: number, rate: number): number[][] {
  let out = w.map((r) => [...r]);
  for (let k = 0; k < steps; k++) {
    const g = pairGradient(out, c);
    out = out.map((r, i) => r.map((x, j) => x - rate * g[i]![j]!));
  }
  return out;
}

/** Two texts read together, `share` of every step from the old one, whatever their lengths. */
export function mixCounts(old: Table, fresh: Table, share: number): number[][] {
  const [a, b] = [total(old), total(fresh)];
  return old.map((r, i) => r.map((x, j) => (share * x) / a + ((1 - share) * fresh[i]![j]!) / b));
}

/** A loss as a perplexity: between how many letters, as if evenly, the model hesitates. */
export const perplexity = (loss: number): number => Math.exp(loss);

export interface NextLetter {
  readonly after: string;
  /** Candidates to guess from, in the alphabet's order. */
  readonly options: readonly string[];
  /** The likeliest letters, most likely first. */
  readonly top: readonly { readonly letter: string; readonly p: number }[];
}
/** Validation losses after some steps: on the new text and on the old one. */
export interface PourPoint {
  readonly step: number;
  readonly fresh: number;
  readonly old: number;
}
export interface Cup {
  /** Letters of the new text it holds. */
  readonly letters: number;
  readonly tuned: readonly PourPoint[];
  readonly scratch: readonly PourPoint[];
}
export interface WellData {
  readonly uniform: number;
  readonly rate: number;
  readonly base: { readonly letters: number; readonly steps: number; readonly old: number; readonly fresh: number };
  readonly next: readonly NextLetter[];
  readonly depth: { readonly steps: number; readonly rows: readonly { readonly letters: number; readonly train: number; readonly held: number }[] };
  readonly cups: readonly Cup[];
  /** The largest cup poured with a share of old text in every step. */
  readonly mixed: { readonly steps: number; readonly rows: readonly { readonly share: number; readonly fresh: number; readonly old: number }[] };
}
