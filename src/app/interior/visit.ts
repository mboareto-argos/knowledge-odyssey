import type { Band } from '../../domain/sampling';
import type { Way } from '../../domain/toll';
import type { Answer, Net, Os, Ruling, SetupPath, Verdict } from '../../content/studyKits';
import type { Outcome } from '../../domain/duels';
import type { Mark } from '../../domain/ledger';
import type { Bend } from '../../domain/activations';
import type { Gate as BlameGate, Optimiser } from '../../domain/backprop';
import type { Gate } from '../../domain/perceptron';

/**
 * What a learner does during one visit to an interior: points opened, kit
 * checkboxes, the loop's w and log, sorter answers, word-card drafts, the
 * warm-up, the Observatory's two widgets, the Cottage's two, the Yard's two, the Stones' two, the Guardian's two, the Grove's three and the Shrine's two.
 * It lives in the room while it is open, so switching panels loses nothing,
 * and it is dropped on leaving. It is never saved and never reaches the
 * journal: XP still comes only from recorded evidence.
 */
export interface LoopEntry {
  readonly by: 'you' | 'optimizer';
  readonly w: number;
  readonly loss: number;
  /** For the optimiser: whether the try was kept, and the step after it. */
  readonly kept?: boolean;
  readonly step?: number;
}

export interface Visit {
  readonly visited: ReadonlySet<string>;
  readonly kit: { readonly path: SetupPath; readonly os: Os; readonly checked: Readonly<Record<string, boolean>> };
  readonly loop: { readonly w: number | null; readonly station: string; readonly log: readonly LoopEntry[] };
  /** Answers given, in card order, and how many cards have been read past their feedback. */
  readonly sorter: { readonly answers: readonly Answer[]; readonly seen: number };
  readonly cards: { readonly at: number; readonly drafts: Readonly<Record<string, string>>; readonly revealed: Readonly<Record<string, boolean>> };
  /** The mentor's warm-up: answers revealed and self-checked, by question index. */
  readonly warmup: { readonly revealed: Readonly<Record<number, boolean>>; readonly right: Readonly<Record<number, boolean>> };
  /** The Great Telescope: station, w and h for the slope, the rate picked and how many of its steps are shown (null: the kit's defaults). */
  readonly scope: { readonly station: string; readonly w: number | null; readonly h: number | null; readonly eta: number | null; readonly shown: number };
  /** The Contour Table: raw kilobytes or centred, the point probed for its gradient, the rate picked and the steps shown. */
  readonly contour: { readonly raw: boolean; readonly probe: { readonly w: number; readonly b: number } | null; readonly eta: number | null; readonly shown: number };
  /** The Tally Board: station, the misread on or off, n and how many Draws so far, and the likelihood's μ and σ (null: the kit's defaults). */
  readonly tally: { readonly station: string; readonly misread: boolean; readonly n: number | null; readonly draws: number; readonly mu: number | null; readonly sigma: number | null };
  /** The Parcel Map: station, the first clue's rates, the second clue's, the guess made before the reveal, and whether it is revealed (null: the kit's defaults). */
  readonly parcels: {
    readonly station: string;
    readonly base: number | null;
    readonly recall: number | null;
    readonly fpr: number | null;
    readonly recall2: number | null;
    readonly fpr2: number | null;
    readonly guess: number | null;
    readonly revealed: boolean;
  };
  /**
   * The Curve Bench: station, degree and λ shown (null: the defaults), the
   * committed choice, and the chests opened — each tied to the choice it was
   * opened for, never recomputed (ADR 0020).
   */
  readonly bench: {
    readonly station: string;
    readonly degree: number | null;
    readonly lambda: number | null;
    readonly committed: Choice | null;
    readonly chestA: Opened | null;
    readonly chestB: Opened | null;
  };
  /** The Threshold Gate: station, threshold (null: the kit's default; Infinity: always say no) and cost profile. */
  readonly gate: { readonly station: string; readonly t: number | null; readonly cost: string | null };
  /** The Sorting Ring: station, the start shown (null: the kit's first), the half-step reached, and the outlier on or off (ADR 0021). */
  readonly ring: { readonly station: string; readonly start: string | null; readonly h: number; readonly outlier: boolean };
  /** The Lens Stone: station, raw or standardised, K (null: the default) and the rings' labels revealed. */
  readonly lens: { readonly station: string; readonly standard: boolean; readonly k: number | null; readonly revealed: boolean };
  /**
   * The Reckoning Tablets: the list picked (null: the kit's first), when its
   * clock started (null: not started), the answers typed by problem id, and
   * the time taken when the list was checked (null: not yet) (ADR 0022).
   */
  readonly tablets: { readonly list: string | null; readonly started: number | null; readonly answers: Readonly<Record<string, string>>; readonly checkedAfter: number | null };
  /** The Flawed Ledger: the report shown (null: the first), each report's marks by line, and which reports are revealed. */
  readonly ledger: { readonly report: string | null; readonly marks: Readonly<Record<string, Readonly<Record<number, Mark>>>>; readonly revealed: Readonly<Record<string, boolean>> };
  /**
   * The First Lantern: station, gate, how many steps of its run are shown,
   * the predictions made and how many were right, and whether the last one was.
   */
  readonly lantern: { readonly station: string; readonly gate: Gate; readonly at: number; readonly asked: number; readonly right: number; readonly last: boolean | null };
  /** The Twin Lanterns: station and the sigmoid's steepness (null: the kit's first). */
  readonly twins: { readonly station: string; readonly steep: number | null };
  /** The Embers: the card reached, whether it is turned over, and each card answered: got it (true) or missed (false). */
  readonly embers: { readonly at: number; readonly turned: boolean; readonly got: Readonly<Record<string, boolean>> };
  /** The Folding Glass: station, the guess at which hidden unit stays dark (null: not yet), the bend shown and how many tents are stacked. */
  readonly glass: { readonly station: string; readonly guess: 'h1' | 'h2' | 'none' | null; readonly bend: Bend; readonly m: number };
  /** The Four Flames: station, the z read, the weight scale and bias shift shown (by index in the data), and whether the ReLU leaks. */
  readonly flames: { readonly station: string; readonly z: number; readonly scale: number; readonly shift: number; readonly leaky: boolean };
  /**
   * The Roots of Blame: station, how many of the graph's nodes have had their
   * gradient revealed, the gate shown, the guess at which row of W₁ gets no
   * blame (null: not yet) and the h read in the check (by index in the data).
   */
  readonly roots: { readonly station: string; readonly shown: number; readonly gate: BlameGate; readonly guess: 'row1' | 'row2' | 'neither' | null; readonly h: number };
  /**
   * The Three Winds: station, the guess at which optimiser reaches the floor
   * first (null: not yet), how many steps are drawn, and the rate and β shown
   * (by index in the data).
   */
  readonly winds: { readonly station: string; readonly guess: Optimiser | null; readonly step: number; readonly rate: number; readonly beta: number };
  /**
   * The Merge Loom: station, how many strings have had their bytes revealed,
   * how many merges are made, how many new words are encoded, and whether the
   * sentence is trained as running text or within a split.
   */
  readonly loom: { readonly station: string; readonly revealed: number; readonly merged: number; readonly encoded: number; readonly split: 'raw' | 'pieces' };
  /**
   * The Spore Field: station, the id looked up, the word whose neighbours are
   * ranked and by which measure, whether the ranking is shown, the analogy
   * shown (by index in the data) and whether its own words are left out.
   */
  readonly spores: { readonly station: string; readonly id: number; readonly word: number; readonly by: 'cosine' | 'dot'; readonly shown: boolean; readonly analogy: number; readonly leaveOut: boolean };
  /**
   * The Gazing Circle: station, the token that asks, the guess at the stone it
   * looks at (null: not yet, and its scores stay hidden), and whether the
   * causal mask is on.
   */
  readonly circle: { readonly station: string; readonly token: number; readonly guess: number | null; readonly mask: boolean };
  /**
   * The Four Totems: station, the token compared across the heads, the guess at
   * whether a new order changes the output (null: not yet), whether positions
   * are added, the configuration shown (by index in the data) and how many of
   * its shapes are revealed.
   */
  readonly totems: { readonly station: string; readonly token: number; readonly guess: 'same' | 'different' | null; readonly positions: boolean; readonly config: number; readonly shapes: number };
  /**
   * The Moon Pool: station, the letter that comes before (by index in the
   * data), the guess at the one after it, and the guess at the well with the
   * lowest training loss (null: not yet, and the answers stay hidden).
   */
  readonly pool: { readonly station: string; readonly letter: number; readonly guess: string | null; readonly well: number | null };
  /**
   * The Silver Cup: station, how many points of the pour are shown, the cup
   * compared (by index in the data), the guess at the loss that rises (null:
   * not yet), and the share of old text mixed in (by index).
   */
  readonly cup: { readonly station: string; readonly poured: number; readonly size: number; readonly guess: 'fresh' | 'old' | 'neither' | null; readonly share: number };
  /** The Duelling Heads: the duel shown (null: the first), and per duel the guess (absent: its results stay hidden), the round shown and the claims judged. */
  readonly duels: { readonly duel: string | null; readonly guess: Readonly<Record<string, Outcome>>; readonly round: Readonly<Record<string, number>>; readonly judged: Readonly<Record<string, Readonly<Record<number, Verdict>>>> };
  /** The Dice Rug: station, the sentence (by index in the data), the guess per station and sentence (absent: its answer stays hidden), the temperature and the top-p. */
  readonly dice: { readonly station: string; readonly sentence: number; readonly guess: Readonly<Record<string, Band>>; readonly temperature: number; readonly topP: number };
  /** The Toll Scale: station, the three guesses (null: not yet, and the sums stay hidden), and what is left behind when the window is full. */
  readonly toll: { readonly station: string; readonly sent: number | null; readonly last: number | null; readonly way: Way | null; readonly proof: string | null };
  /** The Proof Desk: station, and the option chosen for each question (absent: its numbers stay hidden). */
  readonly drafts: { readonly station: string; readonly chose: Readonly<Record<string, string>> };
  /** The Stencil Press: station, the option chosen per station, and the net chosen for each answer. */
  readonly stencil: { readonly station: string; readonly chose: Readonly<Record<string, string>>; readonly nets: Readonly<Record<string, Net>> };
  /** The Courier's Window: station, the option chosen per question, and the ruling on each errand. */
  readonly courier: { readonly station: string; readonly chose: Readonly<Record<string, string>>; readonly rulings: Readonly<Record<string, Ruling>> };
}

export interface Choice {
  readonly degree: number;
  readonly lambda: number;
}
export interface Opened extends Choice {
  readonly error: number;
}

type Slice = Exclude<keyof Visit, 'visited'>;
export type VisitAction = { type: 'visit'; id: string } | { [K in Slice]: { type: K; next: (s: Visit[K]) => Visit[K] } }[Slice];

/** A best guess of the learner's system for the setup kit; they can change it. */
export function guessOs(): Os {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  return /Windows/i.test(ua) ? 'powershell' : 'unix';
}

export const newVisit = (): Visit => ({
  visited: new Set(),
  kit: { path: 'fresh', os: guessOs(), checked: {} },
  loop: { w: null, station: 'data', log: [] },
  sorter: { answers: [], seen: 0 },
  cards: { at: 0, drafts: {}, revealed: {} },
  warmup: { revealed: {}, right: {} },
  scope: { station: 'slope', w: null, h: null, eta: null, shown: 0 },
  contour: { raw: false, probe: null, eta: null, shown: 0 },
  tally: { station: 'readings', misread: true, n: null, draws: 0, mu: null, sigma: null },
  parcels: { station: 'count', base: null, recall: null, fpr: null, recall2: null, fpr2: null, guess: null, revealed: false },
  bench: { station: 'fit', degree: null, lambda: null, committed: null, chestA: null, chestB: null },
  gate: { station: 'balanced', t: null, cost: null },
  ring: { station: 'step', start: null, h: 0, outlier: false },
  lens: { station: 'scale', standard: false, k: null, revealed: false },
  tablets: { list: null, started: null, answers: {}, checkedAfter: null },
  ledger: { report: null, marks: {}, revealed: {} },
  lantern: { station: 'rule', gate: 'and', at: 0, asked: 0, right: 0, last: null },
  twins: { station: 'input', steep: null },
  embers: { at: 0, turned: false, got: {} },
  glass: { station: 'trace', guess: null, bend: 'relu', m: 1 },
  flames: { station: 'curves', z: 0, scale: 0, shift: 0, leaky: false },
  roots: { station: 'chain', shown: 1, gate: 'add', guess: null, h: 2 },
  winds: { station: 'valley', guess: null, step: 0, rate: 1, beta: 2 },
  loom: { station: 'bytes', revealed: 0, merged: 0, encoded: 0, split: 'raw' },
  spores: { station: 'lookup', id: 2, word: 0, by: 'cosine', shown: false, analogy: 0, leaveOut: false },
  circle: { station: 'scores', token: 3, guess: null, mask: true },
  totems: { station: 'heads', token: 3, guess: null, positions: false, config: 0, shapes: 1 },
  pool: { station: 'next', letter: 0, guess: null, well: null },
  cup: { station: 'pour', poured: 1, size: 0, guess: null, share: 0 },
  duels: { duel: null, guess: {}, round: {}, judged: {} },
  dice: { station: 'heat', sentence: 0, guess: {}, temperature: 1, topP: 0.9 },
  toll: { station: 'receipt', sent: null, last: null, way: null, proof: null },
  drafts: { station: 'versions', chose: {} },
  stencil: { station: 'mask', chose: {}, nets: {} },
  courier: { station: 'errands', chose: {}, rulings: {} },
});

export function visitReducer(s: Visit, a: VisitAction): Visit {
  if (a.type === 'visit') return s.visited.has(a.id) ? s : { ...s, visited: new Set(s.visited).add(a.id) };
  // The mapped union does not narrow `next` to the slice, so the slice is updated by key.
  const k: Slice = a.type;
  return { ...s, [k]: (a.next as (x: Visit[Slice]) => Visit[Slice])(s[k]) };
}

/** A setter for one slice, as the panels receive it. */
export type Update<K extends Slice> = (next: (s: Visit[K]) => Visit[K]) => void;
