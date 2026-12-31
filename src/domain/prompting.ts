import { atMost } from './toll';

/**
 * What a change to a prompt proves, what a schema does to the next token's
 * chances, and how errands fail (ADR 0038,
 * docs/proposals/w3-scriptorium-adaptive.md §7). Pure functions, used by the
 * Scriptorium's three widgets, by the generator and by the tests.
 */

/** Two versions scored on the same examples, one flag for each example. */
export interface Compared {
  readonly a: number;
  readonly b: number;
  /** Examples that B got right and A did not, and the reverse. */
  readonly fixed: number;
  readonly broke: number;
}
export type Mark = 'both' | 'fixed' | 'broke' | 'neither';
export const markOf = (a: boolean, b: boolean): Mark => (a ? (b ? 'both' : 'broke') : b ? 'fixed' : 'neither');
export function compare(a: readonly boolean[], b: readonly boolean[]): Compared {
  const marks = a.map((v, i) => markOf(v, b[i]!));
  const count = (m: Mark) => marks.filter((x) => x === m).length;
  return { a: count('both') + count('broke'), b: count('both') + count('fixed'), fixed: count('fixed'), broke: count('broke') };
}

/** The two-sided sign test: how often two equally good versions would split at least this unevenly. */
export const luckOf = (fixed: number, broke: number): number => (fixed + broke === 0 ? 1 : Math.min(1, 2 * atMost(Math.min(fixed, broke), fixed + broke, 0.5)));

/** The score to expect from the best of several independent versions that are all right at the same rate. */
export function bestOf(versions: number, examples: number, rate: number): number {
  let sum = 0;
  for (let k = 0; k < examples; k++) sum += 1 - atMost(k, examples, rate) ** versions;
  return sum / examples;
}

/** The chance that every one of n independent tries, or steps, goes the way that each goes with chance p. */
export const allOf = (p: number, n: number): number => p ** n;

// ─── The Stencil Press's data ──────────────────────────────────────────────

export interface Chance {
  readonly token: string;
  readonly chance: number;
}
/** What scripts/stencil-logits.ts records from the model. */
export interface StencilRecord {
  readonly about: { readonly model: string; readonly revision: string; readonly vocabulary: number };
  readonly letters: readonly StencilLetter[];
}
export interface StencilLetter {
  readonly id: string;
  readonly text: string;
  /** The likeliest tokens with no schema, in order. */
  readonly favourites: readonly Chance[];
  /** The options of the form, with the chance each has before any mask. */
  readonly options: readonly Chance[];
}
export interface StencilData {
  readonly model: string;
  readonly vocabulary: number;
  readonly letters: readonly StencilLetter[];
}
export const stencilData = (r: StencilRecord): StencilData => ({ model: r.about.model, vocabulary: r.about.vocabulary, letters: r.letters });

/** A schema's mask: only these options may come next, and they share the whole chance, the largest first. `kept` is what they held before. */
export function mask(options: readonly Chance[], allowed: readonly string[]): { readonly kept: number; readonly shared: readonly Chance[] } {
  const left = options.filter((o) => allowed.includes(o.token));
  const kept = left.reduce((s, o) => s + o.chance, 0);
  return { kept, shared: left.map((o) => ({ token: o.token, chance: o.chance / kept })).sort((x, y) => y.chance - x.chance) };
}
