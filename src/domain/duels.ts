/**
 * The Duelling Heads (ADR 0036, docs/proposals/w2-hydra-adaptive.md §8.2):
 * what scripts/titan_duels.py recorded, summarised for the room by
 * scripts/titan-data.ts, and the one rule that decides a duel.
 */
export interface DuelRun {
  readonly variant: string;
  readonly seed: number;
  readonly params: number;
  /** Validation loss at step 0 and then every `every` steps. */
  readonly loss: readonly number[];
  readonly seconds: number;
}
export interface DuelAbout {
  readonly torch: string;
  readonly device: string;
  readonly steps: number;
  readonly every: number;
  readonly batch: number;
  readonly context: number;
}
export interface DuelVariant {
  readonly params: number;
  /** Training time, the seeds' median. */
  readonly seconds: number;
  /** The seeds' mean curve. */
  readonly mean: readonly number[];
  /** Each seed's final loss, in the seeds' order. */
  readonly finals: readonly number[];
}
export interface DuelData {
  readonly about: DuelAbout & { readonly seeds: readonly number[] };
  readonly variants: Readonly<Record<string, DuelVariant>>;
}

const mean = (xs: readonly number[]): number => xs.reduce((s, x) => s + x, 0) / xs.length;

export function summarise(about: DuelAbout, runs: readonly DuelRun[]): DuelData {
  const seeds = [...new Set(runs.map((r) => r.seed))].sort((a, b) => a - b);
  const variants: Record<string, DuelVariant> = {};
  for (const name of new Set(runs.map((r) => r.variant))) {
    const own = seeds.map((s) => {
      const r = runs.find((x) => x.variant === name && x.seed === s);
      if (!r) throw new Error(`${name} has no run with seed ${s}`);
      return r;
    });
    variants[name] = {
      params: own[0]!.params,
      seconds: Math.round(own.map((r) => r.seconds).sort((a, b) => a - b)[Math.floor(own.length / 2)]!),
      mean: own[0]!.loss.map((_, i) => Number(mean(own.map((r) => r.loss[i]!)).toFixed(4))),
      finals: own.map((r) => r.loss.at(-1)!),
    };
  }
  return { about: { ...about, seeds }, variants };
}

export type Outcome = 'a' | 'b' | 'tie';

/** A duel is won only when every seed of one side ends below every seed of the other; ranges that touch are a tie. */
export function outcomeOf(a: DuelVariant, b: DuelVariant): Outcome {
  if (Math.max(...a.finals) < Math.min(...b.finals)) return 'a';
  if (Math.max(...b.finals) < Math.min(...a.finals)) return 'b';
  return 'tie';
}
