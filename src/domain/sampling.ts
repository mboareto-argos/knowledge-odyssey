/**
 * How the next token is drawn (ADR 0037, docs/proposals/w3-camp-adaptive.md
 * §7.2): scores to chances under a temperature, the smallest group that
 * reaches p, and a draw from it. Pure functions, used by the Dice Rug, by its
 * generator and by the tests, so the three count alike.
 */

/** Softmax of the scores divided by a temperature above 0; the largest score is taken out first, so nothing overflows. */
export function softmax(scores: readonly number[], temperature: number): number[] {
  if (!(temperature > 0)) throw new Error('A temperature must be above 0: at 0 the draw is an argmax');
  const max = scores.reduce((m, v) => Math.max(m, v), -Infinity);
  const e = scores.map((v) => Math.exp((v - max) / temperature));
  const total = e.reduce((s, v) => s + v, 0);
  return e.map((v) => v / total);
}

/** How many of the likeliest tokens it takes to reach p. The chances come sorted, the largest first. */
export function nucleusSize(sorted: readonly number[], p: number): number {
  if (p >= 1) return sorted.length;
  let sum = 0;
  for (let i = 0; i < sorted.length; i++) {
    sum += sorted[i]!;
    if (sum >= p) return i + 1;
  }
  return sorted.length;
}

/** The place in the sorted chances that a draw u in [0, 1) lands on, once the group that reaches p has shared the chances again. */
export function drawAt(sorted: readonly number[], p: number, u: number): number {
  const size = nucleusSize(sorted, p);
  let total = 0;
  for (let i = 0; i < size; i++) total += sorted[i]!;
  let left = u * total;
  for (let i = 0; i < size; i++) {
    left -= sorted[i]!;
    if (left < 0) return i;
  }
  return size - 1;
}

// ─── The Dice Rug's data ───────────────────────────────────────────────────

/** What scripts/dice-logits.ts records from the model. */
export interface DiceRecord {
  readonly about: { readonly model: string; readonly revision: string; readonly vocabulary: number; readonly seed: number };
  readonly prompts: readonly {
    readonly id: string;
    readonly text: string;
    /** The largest scores, in order. */
    readonly top: readonly { readonly token: string; readonly score: number }[];
    /** Per temperature: the chance of every token outside `top` together, and each cup counted and rolled over the whole vocabulary. */
    readonly settings: readonly { readonly temperature: number; readonly rest: number; readonly cups: readonly DiceCup[] }[];
  }[];
}
export interface DiceCup {
  readonly topP: number;
  /** How many tokens the cup keeps, out of the whole vocabulary. */
  readonly size: number;
  readonly rolls: readonly string[];
}
export interface DiceSentence {
  readonly id: string;
  readonly text: string;
  readonly tokens: readonly string[];
  /** `chances` follows `tokens`; `rest` is every other token together. */
  readonly settings: readonly { readonly temperature: number; readonly chances: readonly number[]; readonly rest: number; readonly cups: readonly DiceCup[] }[];
}
export interface DiceData {
  readonly model: string;
  readonly vocabulary: number;
  readonly sentences: readonly DiceSentence[];
}

/** The record as the rug shows it: the first tokens with their chances, and the rest as one. */
export function summariseDice(record: DiceRecord, shown: number): DiceData {
  const round = (v: number) => Number(v.toFixed(5));
  return {
    model: record.about.model,
    vocabulary: record.about.vocabulary,
    sentences: record.prompts.map((p) => ({
      id: p.id,
      text: p.text,
      tokens: p.top.slice(0, shown).map((t) => t.token),
      settings: p.settings.map(({ temperature, rest, cups }) => {
        // Softmax over the kept scores, then scaled to the chance they hold together.
        const all = softmax(p.top.map((t) => t.score), temperature).map((v) => v * (1 - rest));
        const chances = all.slice(0, shown).map(round);
        return { temperature, chances, rest: round(1 - all.slice(0, shown).reduce((s, v) => s + v, 0)), cups };
      }),
    })),
  };
}

/** The three answers offered before each reveal, and the one that is right. */
export type Band = 'low' | 'middle' | 'high';
const band = (v: number, middle: number, high: number): Band => (v >= high ? 'high' : v >= middle ? 'middle' : 'low');
/** The favourite's chance: under 10%, up to half, or more. */
export const favouriteBand = (chance: number): Band => band(chance, 0.1, 0.5);
/** The cup: under 5 tokens, up to 100, or more. */
export const cupBand = (size: number): Band => band(size, 5, 101);
/** Ten rolls: all the same, 2 to 5 different, or 6 and more. */
export const varietyBand = (different: number): Band => band(different, 2, 6);
