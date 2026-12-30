/**
 * What a conversation with a model costs, what its window holds, and what a
 * count of right answers proves (ADR 0037, docs/proposals/w3-camp-adaptive.md
 * §7.3). Pure functions, used by the Toll Scale and by the tests.
 */

/** A conversation whose every question and answer has the same length, in tokens. Prices are per million. */
export interface Talk {
  readonly instructions: number;
  readonly question: number;
  readonly answer: number;
  readonly priceIn: number;
  readonly priceOut: number;
  /** A cached prefix: what reading it costs, and writing it, as a share of the input price. */
  readonly cacheRead: number;
  readonly cacheWrite: number;
}

/** What turn i (from 1) sends: the instructions, every turn before it, and the new question. */
export const turnParts = (t: Talk, i: number) => ({ instructions: t.instructions, history: (i - 1) * (t.question + t.answer), question: t.question });
export const turnInput = (t: Talk, i: number): number => {
  const p = turnParts(t, i);
  return p.instructions + p.history + p.question;
};

export interface Bill {
  readonly turns: number;
  /** Input tokens billed over the whole conversation. */
  readonly sent: number;
  /** The three bills, in coins: every text counted once, as it is sent, and with every prefix found in the cache. */
  readonly once: number;
  readonly real: number;
  readonly cached: number;
}

export function bill(t: Talk, turns: number): Bill {
  const coins = (input: number, output: number) => (input * t.priceIn + output * t.priceOut) / 1e6;
  const written = turns * t.answer;
  let [sent, inCache] = [0, 0];
  for (let i = 1; i <= turns; i++) {
    const input = turnInput(t, i);
    const before = i > 1 ? turnInput(t, i - 1) : 0;
    sent += input;
    inCache += before * t.cacheRead + (input - before) * t.cacheWrite;
  }
  return { turns, sent, once: coins(t.instructions + turns * (t.question + t.answer), written), real: coins(sent, written), cached: coins(inCache, written) };
}

/** The last turn whose input and answer both fit in the window. */
export const lastTurn = (t: Talk, window: number): number => Math.floor((window - t.instructions) / (t.question + t.answer));

export type Way = 'cut' | 'summary' | 'restart';
export interface Load {
  readonly way: Way;
  /** What the first turn that did not fit sends now. */
  readonly sent: number;
  /** Turns that fit from there, that one included, before a choice is needed again. */
  readonly turns: number;
}

/** Three ways to go on once the window is full: drop the oldest turns, one summary for all but the last few, or a new conversation. */
export function lighten(t: Talk, window: number, summary: number, keep: number): readonly Load[] {
  const next = lastTurn(t, window) + 1;
  const turn = t.question + t.answer;
  const from = (way: Way, sent: number): Load => ({ way, sent, turns: Math.floor((window - sent - t.answer) / turn) + 1 });
  const over = Math.ceil((turnInput(t, next) + t.answer - window) / turn);
  return [from('cut', turnInput(t, next) - over * turn), from('summary', t.instructions + summary + keep * turn + t.question), from('restart', turnInput(t, 1))];
}

/** The chance of at most k hits in n independent tries that each succeed with chance p. */
export function atMost(k: number, n: number, p: number): number {
  let choose = 1;
  let sum = 0;
  for (let i = 0; i <= k; i++) {
    sum += choose * p ** i * (1 - p) ** (n - i);
    choose = (choose * (n - i)) / (i + 1);
  }
  return Math.min(1, sum);
}

/** The Clopper–Pearson interval: the true rates that k hits in n independent tries leave standing. */
export function interval(k: number, n: number, confidence = 0.95): readonly [number, number] {
  const tail = (1 - confidence) / 2;
  /** The rate where a chance that rises with it crosses the tail. */
  const cross = (rises: (p: number) => number) => {
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (rises(mid) < tail) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  return [k === 0 ? 0 : cross((p) => 1 - atMost(k - 1, n, p)), k === n ? 1 : 1 - cross((q) => atMost(k, n, 1 - q))];
}
