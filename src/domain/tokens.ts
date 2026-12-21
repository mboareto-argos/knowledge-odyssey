/**
 * Tokens and embeddings (ADR 0033): the Hermit's Toadstool's arithmetic.
 * Text as UTF-8 bytes, byte-pair encoding trained on a small corpus and used to
 * encode new words, the split before merging, and nearness in a small table of
 * vectors by cosine and by dot product. Pure functions: nothing here is
 * trained on anything larger than a sentence, and the widgets only show what
 * scripts/hut-data.ts makes with them.
 *
 * Ties between pairs follow minbpe: `max(stats, key=stats.get)` keeps the pair
 * the counting met first, so a pair wins a tie when it appears earlier in the
 * text (or in an earlier word of the corpus).
 */

/** The UTF-8 bytes of a string. */
export const utf8 = (s: string): number[] => Array.from(new TextEncoder().encode(s));

export type Pair = readonly [string, string];
/** One merge: the pair, how often it appeared, the pairs that tied with it, and how many tokens are left after it. */
export interface Merge {
  readonly pair: Pair;
  readonly count: number;
  readonly ties: readonly Pair[];
  readonly tokens: number;
}

const key = (a: string, b: string) => `${a}\u0000${b}`;

/** Count neighbouring pairs over weighted sequences, in the order the counting meets them. */
export function countPairs(seqs: readonly (readonly [readonly string[], number])[]): Map<string, { pair: Pair; count: number }> {
  const stats = new Map<string, { pair: Pair; count: number }>();
  for (const [seq, w] of seqs)
    for (let i = 0; i + 1 < seq.length; i++) {
      const k = key(seq[i]!, seq[i + 1]!);
      const e = stats.get(k);
      if (e) e.count += w;
      else stats.set(k, { pair: [seq[i]!, seq[i + 1]!], count: w });
    }
  return stats;
}

/** Replace every occurrence of a pair, left to right, by the merged token. */
export function mergePair(seq: readonly string[], [a, b]: Pair): string[] {
  const out: string[] = [];
  for (let i = 0; i < seq.length; i++) {
    if (i + 1 < seq.length && seq[i] === a && seq[i + 1] === b) {
      out.push(a + b);
      i++;
    } else out.push(seq[i]!);
  }
  return out;
}

const total = (seqs: readonly (readonly [readonly string[], number])[]) => seqs.reduce((t, [s, w]) => t + s.length * w, 0);

/**
 * Train BPE on weighted sequences of symbols, up to `n` merges (fewer if no
 * pair appears twice). Returns every merge with its count and ties, and the
 * sequences after each merge (`steps[0]` is before any).
 */
export function train(seqs0: readonly (readonly [readonly string[], number])[], n: number): { merges: Merge[]; steps: (readonly [string[], number])[][] } {
  type Seq = readonly [string[], number];
  let seqs: Seq[] = seqs0.map(([s, w]) => [[...s], w] as const);
  const steps: Seq[][] = [seqs];
  const merges: Merge[] = [];
  for (let m = 0; m < n; m++) {
    const stats = countPairs(seqs);
    let best: { pair: Pair; count: number } | null = null;
    for (const e of stats.values()) if (!best || e.count > best.count) best = e;
    if (!best || best.count < 2) break;
    const ties = [...stats.values()].filter((e) => e !== best && e.count === best!.count).map((e) => e.pair);
    seqs = seqs.map(([s, w]) => [mergePair(s, best!.pair), w] as const);
    steps.push(seqs);
    merges.push({ pair: best.pair, count: best.count, ties, tokens: total(seqs) });
  }
  return { merges, steps };
}

/** A corpus of words with counts, each word split into its letters. */
export const trainWords = (corpus: readonly (readonly [string, number])[], n: number) => train(corpus.map(([w, c]) => [[...w], c] as const), n);

/** Encode with learned merges, applied in the order they were learned. */
export function encode(word: string, merges: readonly (Merge | Pair)[]): string[] {
  let seq = [...word];
  for (const m of merges) seq = mergePair(seq, 'pair' in m ? m.pair : m);
  return seq;
}

/** Decoding is joining the tokens back together. */
export const decode = (tokens: readonly string[]) => tokens.join('');

/**
 * GPT-2's split before merging, without its English contractions: runs of
 * letters, of digits, or of other symbols, each with the space before it,
 * and runs of spaces.
 */
export const SPLIT = /\s?\p{L}+|\s?\p{N}+|\s?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu;
export const split = (text: string): string[] => text.match(SPLIT) ?? [];

/** Train on running text, as one sequence (`pieces: false`) or within the pieces of the split. */
export const trainText = (text: string, n: number, pieces: boolean) => train((pieces ? split(text) : [text]).map((p) => [[...p], 1] as const), n);

// ─── Vectors ───────────────────────────────────────────────────────────────

export type Vec = readonly number[];
export const dot = (a: Vec, b: Vec) => a.reduce((t, x, i) => t + x * b[i]!, 0);
export const norm = (a: Vec) => Math.sqrt(dot(a, a));
export const cosine = (a: Vec, b: Vec) => dot(a, b) / (norm(a) * norm(b));

/** A row of a table picked by a one-hot vector: the same as indexing it. */
export const oneHotTimes = (id: number, table: readonly Vec[]): number[] => table[0]!.map((_, j) => table.reduce((t, row, i) => t + (i === id ? 1 : 0) * row[j]!, 0));

export interface Ranked {
  readonly word: string;
  readonly score: number;
}

/** Every word ranked by a measure against a vector, highest first, leaving some words out. */
export function rank(v: Vec, words: readonly string[], table: readonly Vec[], by: 'cosine' | 'dot', leaveOut: readonly string[] = []): Ranked[] {
  const f = by === 'cosine' ? cosine : dot;
  return words
    .map((word, i) => ({ word, score: f(v, table[i]!) }))
    .filter((r) => !leaveOut.includes(r.word))
    .sort((p, q) => q.score - p.score);
}

/** b − a + c: "a is to b as c is to …". */
export const analogy = (a: Vec, b: Vec, c: Vec): number[] => a.map((_, i) => b[i]! - a[i]! + c[i]!);

// ─── The hut's data (scripts/hut-data.ts) ──────────────────────────────────

/** A merge as the Merge Loom shows it: with every corpus word's tokens after it. */
export interface LoomMerge extends Merge {
  readonly words: readonly (readonly string[])[];
}
export interface HutData {
  readonly loom: {
    /** Strings whose bytes the first station asks for. */
    readonly bytes: readonly { readonly text: string; readonly bytes: readonly number[] }[];
    readonly corpus: readonly (readonly [string, number])[];
    readonly symbols: number;
    readonly merges: readonly LoomMerge[];
    readonly encodings: readonly { readonly word: string; readonly tokens: readonly string[] }[];
    readonly sentence: {
      readonly text: string;
      readonly bytes: number;
      /** The first merges with no split: one crosses a space. */
      readonly raw: readonly Merge[];
      /** The same number of merges within the split's pieces. */
      readonly pieces: readonly Merge[];
      readonly split: readonly string[];
    };
  };
  readonly field: {
    readonly words: readonly string[];
    readonly dims: readonly string[];
    readonly table: readonly Vec[];
    /** Each word's neighbours, itself left out, by cosine and by dot product. */
    readonly near: readonly { readonly word: string; readonly cosine: readonly Ranked[]; readonly dot: readonly Ranked[] }[];
    readonly analogies: readonly {
      readonly a: string;
      readonly b: string;
      readonly c: string;
      readonly v: Vec;
      readonly all: readonly Ranked[];
      readonly out: readonly Ranked[];
    }[];
  };
}
