import { z } from 'zod';
import { FLAWS } from '../../domain/ledger';
import type { ShrineData } from '../../domain/activations';
import type { TreeData } from '../../domain/backprop';
import type { TrialData } from '../../domain/attention';
import type { WellData } from '../../domain/bigram';
import type { HutData } from '../../domain/tokens';
import { GATES, type GroveData } from '../../domain/perceptron';
import type { DuelData } from '../../domain/duels';
import type { StencilData } from '../../domain/prompting';
import type { DiceData } from '../../domain/sampling';
import { ACTIVITY_XP, type ActivityKind } from '../balance';
import { ResourceSchema } from '../schema';
import { SKILL_LEVELS } from '../skills';

/**
 * The schema of the study material laid out inside a place's interior: a
 * setup kit, the widgets' data, units, sorting cards and vocabulary cards.
 * Each place's kit is in its own file in this folder, gathered by
 * ../studyKits.ts. Pedagogical text lives in these files, never in
 * interiors.ts (the stage). Nothing here is progress: what a learner does
 * with it lasts only for the visit, and XP still comes only from evidence in
 * the journal. See ADR 0014 and docs/proposals/w1-camp-interior.md.
 */

export const OPERATING_SYSTEMS = ['unix', 'powershell', 'cmd'] as const;
export type Os = (typeof OPERATING_SYSTEMS)[number];
export const OS_LABEL: Record<Os, string> = { unix: 'macOS / Linux', powershell: 'Windows (PowerShell)', cmd: 'Windows (CMD)' };

export const SETUP_PATHS = ['fresh', 'existing'] as const;
export type SetupPath = (typeof SETUP_PATHS)[number];
export const SETUP_PATH_LABEL: Record<SetupPath, string> = { fresh: 'New setup', existing: 'I already have Python' };

const https = z.string().url().startsWith('https://');
const Link = ResourceSchema.extend({ url: https });

const SetupStep = z.object({
  title: z.string().min(1),
  detail: z.string().min(1).optional(),
  /** One command per system, or `all` when it is the same everywhere. */
  commands: z.object({ unix: z.string(), powershell: z.string(), cmd: z.string(), all: z.string() }).partial(),
  /** A note shown only on one system (or on all, when `os` is left out). */
  note: z.object({ os: z.enum(OPERATING_SYSTEMS).optional(), text: z.string().min(1) }).optional(),
  link: Link.optional(),
});
export type SetupStep = z.infer<typeof SetupStep>;

/** The command a step shows on one system, if any. */
export const commandFor = (s: SetupStep, os: Os): string | undefined => s.commands.all ?? s.commands[os];

const SetupKit = z.object({
  intro: z.string().min(1),
  /** What the environment should hold, for the setup-help prompt (the camp's NumPy kit when left out). */
  goal: z.string().min(1).optional(),
  /** What the two paths are called here (New setup / I already have Python when left out). */
  paths: z.object({ fresh: z.string().min(1), existing: z.string().min(1) }).optional(),
  fresh: z.array(SetupStep).min(1),
  existing: z.array(SetupStep).min(1),
  /** The cell that proves the kit works, and what it should print. */
  check: z.object({ code: z.string().min(1), expected: z.string().min(1), why: z.string().min(1), then: z.string().min(1) }),
  links: z.array(Link).min(1),
});

export const ANSWERS = ['supervised', 'unsupervised'] as const;
export type Answer = (typeof ANSWERS)[number];

const SorterCard = z.object({
  scenario: z.string().min(1),
  answer: z.enum(ANSWERS),
  inputs: z.string().min(1),
  /** The labels in the data, or "none". */
  labels: z.string().min(1),
  task: z.string().min(1),
  why: z.string().min(1),
});
export type SorterCard = z.infer<typeof SorterCard>;

const Sorter = z.object({ rule: z.string().min(1), cards: z.array(SorterCard).min(1), closing: z.string().min(1), next: z.string().min(1) });

const LoopDataSchema = z.object({ x: z.array(z.number()).min(2), y: z.array(z.number()).min(2), b: z.number() });
const Station = z.object({ id: z.string(), label: z.string(), text: z.string() });
const range = z.tuple([z.number(), z.number()]).refine(([a, b]) => a < b, 'a range runs low to high');

const Loop = z.object({
  data: LoopDataSchema,
  wStart: z.number(),
  wRange: z.tuple([z.number(), z.number()]),
  wStep: z.number().positive(),
  units: z.object({ x: z.string(), y: z.string(), xName: z.string(), yName: z.string() }),
  stations: z.array(Station).min(1),
  /** The honest note on what this optimiser is and is not. */
  simplified: z.string().min(1),
  closing: z.string().min(1),
});

/**
 * The Great Telescope (ADR 0017): the camp's loss curve with b fixed, its
 * slope, and gradient descent on w. The numbers come from domain/descent.ts.
 */
const Scope = z.object({
  data: LoopDataSchema,
  wStart: z.number(),
  wRange: range,
  wStep: z.number().positive(),
  /** The secant widths to choose from, largest first. */
  hs: z.array(z.number().positive()).min(1),
  /** The learning rates to choose from, smallest first. */
  rates: z.array(z.number().positive()).min(1),
  stations: z.array(Station).min(1),
  /** The one-line conclusion of the comparison with the camp's optimiser. */
  compare: z.string().min(1),
  /** Why the rate is so small here. */
  note: z.string().min(1),
  reference: Link,
});

/**
 * The Contour Table (ADR 0017): L(w, b) with both knobs, in the centred and
 * scaled size s = (x − centre) / unit, or in raw kilobytes.
 */
const Contour = z.object({
  data: LoopDataSchema,
  scale: z.object({ centre: z.number(), unit: z.number().positive() }),
  /** The start of every run, the same point in both spaces (w = 0). */
  start: z.object({ w: z.number(), b: z.number() }),
  rates: z.array(z.number().positive()).min(1),
  rawRate: z.number().positive(),
  /** What the maps show: w and b ranges, centred (equal scales, so the gradient is drawn at right angles) and raw. */
  window: z.object({ w: range, b: range }),
  rawWindow: z.object({ w: range, b: range }),
  text: z.object({ intro: z.string().min(1), convert: z.string().min(1), why: z.string().min(1), bridge: z.string().min(1) }),
  reference: Link,
});

const share = z.number().gt(0).lt(1);

/**
 * The Tally Board (ADR 0018): the Cartographer's readings, samples of means
 * from Normal(μ, σ) — σ the standard deviation — and the Gaussian likelihood.
 * The numbers come from domain/stats.ts.
 */
const Tally = z.object({
  readings: z.array(z.number()).min(3),
  misread: z.number(),
  population: z.object({ mu: z.number(), sigma: z.number().positive() }),
  ns: z.array(z.number().int().positive()).min(1),
  /** Samples per Draw; Draw k (from 1) uses seed + k − 1. */
  samples: z.number().int().positive(),
  seed: z.number().int().nonnegative(),
  /** Two models on the same test examples: where both are right, only A, only B, neither. */
  paired: z.object({ both: z.number().int().nonnegative(), onlyA: z.number().int().nonnegative(), onlyB: z.number().int().nonnegative(), neither: z.number().int().nonnegative(), scale: z.number().int().positive() }),
  stations: z.array(Station).min(1),
  text: z.object({ readings: z.string().min(1), samples: z.string().min(1), metric: z.string().min(1), likelihood: z.string().min(1), bridge: z.string().min(1) }),
  reference: Link,
});

/**
 * The Parcel Map (ADR 0018): a thousand parcels, a clue that flags some of
 * them, and a second clue. The numbers come from domain/stats.ts.
 */
const Parcels = z.object({
  total: z.number().int().positive(),
  cols: z.number().int().positive(),
  /** The defaults, then the choices for each control. */
  base: share,
  recall: share,
  fpr: share,
  bases: z.array(share).min(1),
  recalls: z.array(share).min(1),
  fprs: z.array(share).min(1),
  /** The guesses offered before the reveal. */
  guesses: z.array(share).min(2),
  /** The base rates listed beside the curve. */
  curve: z.array(share).min(1),
  stations: z.array(Station).min(1),
  text: z.object({ reveal: z.string().min(1), assumption: z.string().min(1), motto: z.string().min(1) }),
  reference: Link,
});

const nums = (min = 0) => z.array(z.number()).min(min).readonly();
const Sample = z.object({ x: nums(2), y: nums(2) }).refine((s) => s.x.length === s.y.length, 'x and y differ in length');
const FitSchema = z.object({ w: nums(), b: z.number() });

/**
 * The Curve Bench (ADR 0020): four sets and the training set's fits of every
 * degree and λ, generated once by scripts/curve-bench.ts. The room only
 * evaluates them.
 */
const Bench = z.object({
  data: z.object({
    seed: z.number().int(),
    noise: z.number().positive(),
    train: Sample,
    validation: Sample,
    chestA: Sample,
    chestB: Sample,
    degrees: z.array(z.number().int().positive()).min(2).readonly(),
    lambdas: z.array(z.number().nonnegative()).min(2).readonly(),
    basis: z.object({ mx: z.number(), sx: z.number().positive(), means: nums(), sds: z.array(z.number().positive()).readonly() }),
    fits: z.array(z.array(FitSchema).readonly()).readonly(),
  }),
  /** Where the error-by-degree plot is cut; higher errors show as “off the chart”. */
  errorCap: z.number().positive(),
  stations: z.array(Station).min(1),
  text: z.object({ fit: z.string().min(1), choose: z.string().min(1), seal: z.string().min(1), fresh: z.string().min(1), tuned: z.string().min(1), visit: z.string().min(1) }),
  reference: Link,
});

const prob = z.number().min(0).max(1);
/**
 * The Threshold Gate (ADR 0020): a model's probabilities for 20 positives and
 * 20 negatives, and an imbalanced set of 2 and 38; the cost profiles to pick.
 */
const Gate = z.object({
  balanced: z.object({ positives: z.array(prob).min(1), negatives: z.array(prob).min(1) }),
  imbalanced: z.object({ positives: z.array(prob).min(1), negatives: z.array(prob).min(1) }),
  costs: z.array(z.object({ id: slugLike(), label: z.string().min(1), fp: z.number().positive(), fn: z.number().positive() })).min(1),
  /** The thresholds the slider stops at, low to high. */
  thresholds: z.array(prob).min(2),
  stations: z.array(Station).min(1),
  text: z.object({ balanced: z.string().min(1), imbalanced: z.string().min(1), cost: z.string().min(1), bridge: z.string().min(1) }),
  reference: Link,
});
const vec2 = z.array(z.number()).length(2);
const centres = z.array(vec2).min(1);

/**
 * The Sorting Ring (ADR 0021): sixty pebbles, an outlier, four starts and
 * the paths Lloyd took from each, generated once by scripts/stones-data.ts.
 * The room only assigns and sums the inertia.
 */
const Ring = z.object({
  data: z.object({
    points: z.array(vec2).min(3),
    outlier: vec2,
    starts: z.array(z.object({ id: slugLike(), label: z.string().min(1), path: z.array(centres).min(2), pathOutlier: z.array(centres).min(2) })).min(2),
  }),
  stations: z.array(Station).min(1),
  text: z.object({ predict: z.string().min(1), never: z.string().min(1), converged: z.string().min(1), starts: z.string().min(1), outlier: z.string().min(1) }),
  reference: Link,
});

/**
 * The Lens Stone (ADR 0021): stones in two units, the best centres for each
 * K on the ring's pebbles, and two rings with their hidden labels.
 */
const Lens = z.object({
  scale: z.object({
    points: z.array(vec2).min(3),
    scaling: z.object({ mean: vec2, sd: z.array(z.number().positive()).length(2) }),
    raw: centres,
    standard: centres,
  }),
  chooseK: z.object({ points: z.array(vec2).min(3), centres: z.array(centres).min(2) }),
  rings: z.object({ points: z.array(vec2).min(3), labels: z.array(z.number().int().nonnegative()), centres }),
  stations: z.array(Station).min(1),
  text: z.object({ raw: z.string().min(1), standard: z.string().min(1), k: z.string().min(1), shapes: z.string().min(1), reveal: z.string().min(1) }),
  reference: Link,
});
function slugLike() {
  return z.string().regex(/^[a-z][a-z0-9-]*$/);
}

const Vocabulary = z.object({
  reference: Link,
  terms: z.array(z.object({ term: z.string().min(1), definition: z.string().min(1), example: z.string().min(1) })).min(1),
});
export type Term = z.infer<typeof Vocabulary>['terms'][number];

const activity = z.enum(Object.keys(ACTIVITY_XP) as [ActivityKind, ...ActivityKind[]]);
const slug = z.string().regex(/^[a-z][a-z0-9-]*$/);

/**
 * Where a sign about the learner comes from (ADR 0016): a skill held at a
 * level, a check marked at a place, or evidence recorded there.
 */
const Source = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('skill'), skill: slug, level: z.enum(SKILL_LEVELS) }),
  z.object({ kind: z.literal('check'), node: z.string(), check: slug }),
  z.object({ kind: z.literal('evidence'), node: z.string(), activity }),
]);
export type Source = z.infer<typeof Source>;

/** Something a place builds on, with its sources in order: the first that exists is the sign. */
const Prerequisite = z.object({ id: slug, label: z.string().min(1), sources: z.array(Source).min(1) });
export type Prerequisite = z.infer<typeof Prerequisite>;

/**
 * A unit of the place's progression: content to study within one of its
 * steps, never a new activity. `needs` names the prerequisites it rests on;
 * `skimWith` a skill level that makes its introduction optional.
 */
const Unit = z.object({
  id: slug,
  title: z.string().min(1),
  text: z.string().min(1),
  /** The step (activity) it is studied and recorded in. */
  step: activity,
  /** An introduction: a strong sign suggests skimming it rather than going further. */
  intro: z.boolean().optional(),
  needs: z.array(slug),
  skimWith: z.object({ skill: slug, level: z.enum(SKILL_LEVELS) }).optional(),
  /** A short exercise from a new angle, when a need is weak. */
  reinforce: z.string().min(1).optional(),
  /** An optional challenge, when every need is strong. */
  stretch: z.string().min(1).optional(),
  /** When reinforced: offer the setup-help prompt of this place's kit (reused, not copied). */
  setupHelp: z.string().optional(),
});
export type Unit = z.infer<typeof Unit>;

/**
 * Open datasets for a project (ADR 0020): the checklist a free choice must
 * meet, and a default pair with alternatives, each with its licence and DOI.
 */
const Dataset = z.object({
  name: z.string().min(1),
  /** What it is offered for: the default for a part, or an alternative. */
  role: z.string().min(1),
  rows: z.number().int().positive(),
  features: z.number().int().positive(),
  target: z.string().min(1),
  licence: z.string().min(1),
  doi: z.string().regex(/^10\.\d{4,}\/\S+$/),
  url: https,
  citation: z.string().min(1),
  /** What to watch for: a column to drop, a date to split on, a cut to justify. */
  note: z.string().min(1).optional(),
});
export type Dataset = z.infer<typeof Dataset>;
const Datasets = z.object({
  intro: z.string().min(1),
  criteria: z.array(z.string().min(1)).min(1),
  items: z.array(Dataset).min(1),
  checked: z.string().min(1),
  /** The order of work on a dataset not seen before, shown with the task (ADR 0022). */
  protocol: z.array(z.string().min(1)).min(1).optional(),
});

/**
 * “Ready for the Guardian?” (ADR 0020): which checks, across the world, speak
 * to each criterion of a boss's rubric. Read only: it adds no requirement.
 */
const Guardian = z.object({
  boss: z.string(),
  /** The list's heading, after the boss: “Ready for the Guardian?”, “Ready for the Titan?”. */
  title: z.string().min(1),
  intro: z.string().min(1),
  /** The fixed line: the list adds no requirement and no XP. */
  note: z.string().min(1),
  criteria: z
    .array(
      z.object({
        id: slug,
        checks: z.array(z.object({ node: z.string(), check: slug })).min(1),
        /** The point in the boss's own room that prepares this criterion (ADR 0022); shown only in that room. */
        at: slug.optional(),
      }),
    )
    .min(1),
});
export type GuardianMap = z.infer<typeof Guardian>;

/**
 * The boss's oral (ADR 0022): the explanation said without notes, in blocks,
 * each with the sentence to say first and what it must cover. Prepared at
 * the boss room's English point; nothing is recorded there.
 */
const Oral = z.object({
  intro: z.string().min(1),
  minutes: z.number().int().positive(),
  /** What the whole talk explains, for the examiner's connecting question (“how a model learns” when left out). */
  whole: z.string().min(1).optional(),
  blocks: z.array(z.object({ id: slug, title: z.string().min(1), oneLine: z.string().min(1), covers: z.array(z.string().min(1)).min(1) })).min(1),
});
export type Oral = z.infer<typeof Oral>;

/**
 * What a boss's lesson point asks for beyond the shared examiner (ADR 0036):
 * how the learner opens the defence, and the exercise for the analyse
 * criterion. Left out, both are the Guardian's: a project on a dataset, and a
 * flawed evaluation.
 */
const Examiner = z.object({
  /** The defence, in the learner's words: what is defended and how it is questioned. */
  defend: z.string().min(1),
  /** The line under “Face the examiner”. */
  hint: z.string().min(1),
  critique: z.enum(['evaluation', 'comparison']),
});

/**
 * A block written from memory and the proof that it works (ADR 0036): the
 * contract its tests expect, the tests' code, and what broken blocks do to
 * each test, measured. The block itself is never shown.
 */
const Proof = z.object({
  title: z.string().min(1),
  intro: z.string().min(1),
  contract: z.array(z.string().min(1)).min(1),
  file: z.string().min(1),
  code: z.string().min(1),
  expected: z.string().min(1),
  tests: z.array(z.object({ name: z.string().min(1), text: z.string().min(1) })).min(1),
  broken: z.array(z.object({ defect: z.string().min(1), /** The outputs before a changed token stay the same. */ blind: z.boolean(), /** The largest difference from the reference. */ gap: z.number().positive(), /** The training loss at step 300. */ loss: z.number().positive() })).min(1),
  lesson: z.string().min(1),
  checked: z.string().min(1),
});
export type Proof = z.infer<typeof Proof>;

/**
 * The Reckoning Tablets (ADR 0022): fixed lists of problems drawn once by a
 * script, one of each kind, with the answer, the decimals asked for and the
 * classic slips; and, per kind, where it was taught. The Titan's hollow has
 * its own, the Shed Scales (ADR 0036).
 */
const Tablets = z.object({
  /** The panel's title and the evidence line's name (none: Reckoning Tablets). */
  title: z.string().min(1).optional(),
  /** What the tutor's fresh problems are about (none: the mathematics behind machine learning). */
  subject: z.string().min(1).optional(),
  lists: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        hard: z.boolean(),
        problems: z.array(z.object({ id: slugLike(), kind: z.string().min(1), text: z.string().min(1), answer: z.number(), decimals: z.number().int().min(0).max(6), slips: z.array(z.object({ value: z.number(), note: z.string().min(1) })).readonly() })).min(1).readonly(),
      }),
    )
    .min(1)
    .readonly(),
  kinds: z.array(z.object({ kind: z.string().min(1), label: z.string().min(1), taught: z.string().min(1) })).min(1),
  /** The suggested time for a list; the clock never stops anything. */
  minutes: z.number().int().positive(),
  text: z.object({ intro: z.string().min(1), paper: z.string().min(1), done: z.string().min(1), evidence: z.string().min(1) }),
  reference: Link,
});
export type Tablets = z.infer<typeof Tablets>;

/**
 * The Flawed Ledger (ADR 0022): short evaluation reports with flaws planted
 * in some lines, and each report's score as reported and honestly, computed
 * by scripts/guardian-data.ts on synthetic data.
 */
const Ledger = z.object({
  flaws: z.array(z.object({ id: z.enum(FLAWS), label: z.string().min(1), why: z.string().min(1) })).length(FLAWS.length),
  reports: z
    .array(
      z.object({
        id: slugLike(),
        title: z.string().min(1),
        setting: z.string().min(1),
        lines: z.array(z.object({ text: z.string().min(1), flaw: z.enum(FLAWS).optional() })).length(6),
        numbers: z.array(z.object({ label: z.string().min(1), reported: z.number(), honest: z.number(), better: z.enum(['higher', 'lower']) })).min(1),
        verdict: z.string().min(1),
      }),
    )
    .min(1),
  text: z.object({ intro: z.string().min(1), synthetic: z.string().min(1) }),
  reference: Link,
});
export type Ledger = z.infer<typeof Ledger>;

/**
 * The First Lantern (ADR 0027): the perceptron rule's runs on AND, OR and
 * XOR, and an epoch beside logistic regression, made by
 * scripts/grove-data.ts. The room only steps through them.
 */
const Lantern = z.object({
  data: z.custom<GroveData>(
    (v) => {
      const d = v as GroveData;
      return Array.isArray(d?.runs) && Array.isArray(d.side) && GATES.every((g) => d.runs.some((r) => r.gate === g && r.steps.length === 4 * r.epochs.length));
    },
    { message: 'lantern: a run per gate, four steps an epoch' },
  ),
  stations: z.array(Station).min(1),
  text: z.object({ predict: z.string().min(1), converged: z.string().min(1), loop: z.string().min(1), side: z.string().min(1) }),
  reference: Link,
});

const pair = z.tuple([z.number(), z.number()]);

/**
 * The Twin Lanterns (ADR 0027): a fixed 2-2-1 network the room evaluates
 * with a step, without a bend, or with a sigmoid of the given steepnesses.
 */
const Twins = z.object({
  net: z.object({ W1: z.tuple([pair, pair]), b1: pair, W2: pair, b2: z.number() }),
  steepness: z.array(z.number().positive()).min(2),
  stations: z.array(Station).min(1),
  text: z.object({ input: z.string().min(1), hidden: z.string().min(1), flat: z.string().min(1), soft: z.string().min(1) }),
  reference: Link,
});

const row = z.array(z.number()).min(1);
const LayerDef = z.object({ W: z.array(row).min(1), b: row }).refine((l) => l.W.length === l.b.length && l.W.every((r) => r.length === l.W[0]!.length), 'a layer: one bias per row of W, every row the same width');

/**
 * The Folding Glass (ADR 0028): the shrine's network, given and never
 * trained, and the input the room follows through it. The room evaluates it
 * with each activation, and without one.
 */
const Glass = z
  .object({
    net: z.array(LayerDef).min(2),
    x: row,
    stations: z.array(Station).min(1),
    text: z.object({ trace: z.string().min(1), bend: z.string().min(1), stack: z.string().min(1), flat: z.string().min(1) }),
    reference: Link,
  })
  .refine((g) => g.net[0]!.W[0]!.length === g.x.length && g.net.every((l, i) => i === 0 || l.W[0]!.length === g.net[i - 1]!.W.length), 'glass: each layer takes what the one before gives');

/**
 * The Roots of Blame (ADR 0029): a small graph sent back node by node, the
 * three gates, backpropagation through the shrine's network (given, never
 * trained), and the gradient check scripts/tree-data.ts makes.
 */
const Roots = z
  .object({
    chain: z.object({ a: z.number(), b: z.number(), c: z.number() }),
    gate: z.object({ x: z.number(), y: z.number(), g: z.number() }),
    net: z.array(LayerDef).length(2),
    x: row,
    target: z.number().int().min(0),
    check: z.custom<TreeData['check']>((v) => Array.isArray((v as TreeData['check'])?.rows) && (v as TreeData['check']).rows.length > 2, { message: 'roots: three rows of the check or more' }),
    stations: z.array(Station).min(1),
    text: z.object({ chain: z.string().min(1), gates: z.string().min(1), blame: z.string().min(1), check: z.string().min(1), kink: z.string().min(1) }),
    reference: Link,
  })
  .refine((r) => r.net[0]!.W[0]!.length === r.x.length && r.target < r.net[1]!.W.length, 'roots: the input fits the first layer, the target the last');

/**
 * The Three Winds (ADR 0029): three optimisers on one quadratic valley, the
 * runs scripts/tree-data.ts makes.
 */
const Winds = z.object({
  data: z.custom<TreeData>((v) => {
    const d = v as TreeData;
    return Array.isArray(d?.winds) && d.winds.length === 3 && Array.isArray(d.rates) && d.rates.length > 1 && Array.isArray(d.memory) && d.memory.length > 1 && Array.isArray(d.correction) && d.correction.length === 2;
  }, { message: 'winds: three winds, two rates or more, two βs or more, and both corrections' }),
  stations: z.array(Station).min(1),
  text: z.object({ valley: z.string().min(1), fast: z.string().min(1), memory: z.string().min(1), correction: z.string().min(1) }),
  reference: Link,
});

/**
 * The Merge Loom (ADR 0033): bytes, byte-pair merges on a small corpus, new
 * words encoded with them, and a sentence trained with and without a split,
 * all made by scripts/hut-data.ts.
 */
const Loom = z.object({
  data: z.custom<HutData['loom']>((v) => {
    const d = v as HutData['loom'];
    return Array.isArray(d?.bytes) && d.bytes.length > 0 && Array.isArray(d.merges) && d.merges.length > 1 && Array.isArray(d.encodings) && d.encodings.length > 0 && Array.isArray(d.sentence?.raw) && d.sentence.raw.length > 1;
  }, { message: 'loom: bytes, two merges or more, an encoding and a sentence' }),
  stations: z.array(Station).min(1),
  text: z.object({ bytes: z.string().min(1), merges: z.string().min(1), encode: z.string().min(1), split: z.string().min(1) }),
  reference: Link,
});

/**
 * The Spore Field (ADR 0033): a toy table of words in named dimensions, their
 * neighbours by cosine and by dot product, and analogies, made by
 * scripts/hut-data.ts.
 */
const Spores = z.object({
  data: z.custom<HutData['field']>((v) => {
    const d = v as HutData['field'];
    return Array.isArray(d?.words) && d.words.length > 2 && Array.isArray(d.table) && d.table.length === d.words.length && d.table.every((r) => r.length === d.dims.length) && Array.isArray(d.analogies) && d.analogies.length > 0;
  }, { message: 'spores: a row per word, a value per dimension, and an analogy' }),
  stations: z.array(Station).min(1),
  text: z.object({ lookup: z.string().min(1), near: z.string().min(1), analogy: z.string().min(1), fragile: z.string().min(1), names: z.string().min(1) }),
  reference: Link,
});

/** What both of the Trial's widgets need of their data: a key, a value and a query for every token. */
const isTrialData = (v: unknown): v is TrialData => {
  const d = v as TrialData;
  const n = d?.tokens?.length;
  return n > 1 && d.k?.length === n && d.v?.length === n && Array.isArray(d.heads) && d.heads.length > 0 && d.heads.every((h) => h.q.length === n) && Array.isArray(d.scale?.rows) && Array.isArray(d.order?.cases) && Array.isArray(d.configs);
};

/**
 * The Gazing Circle (ADR 0034): one head over four tokens — scores, the scale,
 * the causal mask and the mix, all made by scripts/trial-data.ts.
 */
const Circle = z.object({
  data: z.custom<TrialData>(isTrialData, { message: 'circle: a key, a value and a query per token, and the scale’s table' }),
  stations: z.array(Station).min(1),
  text: z.object({ names: z.string().min(1), scores: z.string().min(1), scale: z.string().min(1), mask: z.string().min(1), mix: z.string().min(1) }),
  reference: Link,
});

/**
 * The Four Totems (ADR 0034): two heads side by side, the same words in two
 * orders, and the shapes and parameters of two small GPTs, made by
 * scripts/trial-data.ts.
 */
const Totems = z.object({
  data: z.custom<TrialData>((v) => isTrialData(v) && v.heads.length > 1 && v.order.cases.length > 1 && v.configs.length > 0, { message: 'totems: two heads, two orders and a configuration' }),
  stations: z.array(Station).min(1),
  text: z.object({ heads: z.string().min(1), order: z.string().min(1), mask: z.string().min(1), shapes: z.string().min(1) }),
  reference: Link,
});

/** What both of the Moonwell's widgets need of their data: depths to compare, and cups poured step by step from both starts. */
const isWellData = (v: unknown): v is WellData => {
  const d = v as WellData;
  return d?.next?.length > 0 && d.next.every((x) => x.options.includes(x.top[0]!.letter)) && d.depth?.rows?.length > 1 && d.cups?.length > 1 && d.cups.every((c) => c.tuned.length > 1 && c.scratch.length === c.tuned.length) && d.mixed?.rows?.length > 1;
};

/**
 * The Moon Pool (ADR 0035): the next letter as the label, and what more text
 * changes, on a letter-pair model made by scripts/well-data.ts.
 */
const Pool = z.object({
  data: z.custom<WellData>(isWellData, { message: 'pool: letters to guess, and at least two depths' }),
  stations: z.array(Station).min(1),
  text: z.object({ toy: z.string().min(1), next: z.string().min(1), depth: z.string().min(1), perplexity: z.string().min(1) }),
  reference: Link,
});

/**
 * The Silver Cup (ADR 0035): the same model poured into from a second text,
 * against a fresh start, from cups of several sizes, and what it forgets.
 */
const Cup = z.object({
  data: z.custom<WellData>(isWellData, { message: 'cup: at least two cups, each poured from both starts, and a table of mixtures' }),
  stations: z.array(Station).min(1),
  text: z.object({ pour: z.string().min(1), size: z.string().min(1), forget: z.string().min(1), mix: z.string().min(1) }),
  reference: Link,
});

/**
 * The Dice Rug (ADR 0037): a real model's next token under a temperature and a
 * top-p, recorded offline by scripts/dice-logits.ts. Each station has an
 * answer for every sentence, shown after the guess, and a closing line.
 */
const Dice = z
  .object({
    data: z.custom<DiceData>((v) => (v as DiceData)?.sentences?.length > 1 && (v as DiceData).sentences.every((x) => x.settings.length > 1 && x.settings.every((y) => y.chances.length === x.tokens.length)), { message: 'dice: at least two sentences, each at several temperatures' }),
    stations: z.array(Station).min(1),
    answers: z.record(z.string(), z.record(z.string(), z.string().min(1))),
    closing: z.record(z.string(), z.string().min(1)),
    text: z.object({ model: z.string().min(1), rolls: z.string().min(1) }),
    reference: Link,
  })
  .superRefine((d, ctx) => {
    for (const st of d.stations) {
      if (!d.closing[st.id]) ctx.addIssue({ code: 'custom', message: `dice: ${st.id} has no closing line` });
      for (const x of d.data.sentences) if (!d.answers[st.id]?.[x.id]) ctx.addIssue({ code: 'custom', message: `dice: ${st.id} has no answer for ${x.id}` });
    }
  });

/** The Toll Scale (ADR 0037): a conversation's receipt, the window it must fit in, and what a count of hits proves. */
const Positive = z.number().positive();
const Leave = z.object({ label: z.string().min(1), lost: z.string().min(1) });
const Toll = z.object({
  talk: z.object({ instructions: Positive, question: Positive, answer: Positive, priceIn: Positive, priceOut: Positive, cacheRead: Positive, cacheWrite: Positive }),
  bills: z.array(z.number().int().min(4)).min(1),
  window: Positive,
  /** The length of the summary, and how many turns are kept whole beside it. */
  summary: Positive,
  keep: z.number().int().positive(),
  ways: z.object({ cut: Leave, summary: Leave, restart: Leave }),
  trials: z.array(z.object({ hits: z.number().int().min(1), tries: z.number().int().positive() })).min(2),
  claim: z.number().gt(0).lt(1),
  stations: z.array(Station).min(1),
  text: z.object({ sent: z.string().min(1), parts: z.string().min(1), bill: z.string().min(1), cache: z.string().min(1), load: z.string().min(1), proof: z.string().min(1), trials: z.string().min(1) }),
  reference: Link,
});

/** A question asked before its numbers show: exactly one option is right. */
const Asked = z
  .object({ q: z.string().min(1), options: z.array(z.object({ id: slugLike(), label: z.string().min(1), right: z.boolean().optional() })).min(2), because: z.string().min(1) })
  .refine((x) => x.options.filter((o) => o.right).length === 1, 'a question has one right option');
export type Asked = z.infer<typeof Asked>;

/** The Proof Desk (ADR 0038): two versions on the same examples, the best of many, and which score may be published. */
const Drafts = z
  .object({
    /** One character for each example, 1 when the version got it right. */
    a: z.string().regex(/^[01]+$/),
    b: z.string().regex(/^[01]+$/),
    better: Asked,
    splits: z.array(z.object({ fixed: z.number().int().min(0), broke: z.number().int().min(0) })).min(2),
    rate: z.number().gt(0).lt(1),
    versions: z.array(z.number().int().positive()).min(2),
    examples: z.array(z.number().int().positive()).min(2),
    best: Asked,
    reports: z.array(z.object({ id: slugLike(), name: z.string().min(1), text: z.string().min(1), why: z.string().min(1), publish: z.boolean().optional() })).min(2),
    stations: z.array(Station).min(1),
    text: z.object({ splits: z.string().min(1), best: z.string().min(1), seal: z.string().min(1) }),
    reference: Link,
  })
  .refine((d) => d.a.length === d.b.length, 'drafts: both versions answer the same examples')
  .refine((d) => d.reports.filter((r) => r.publish).length === 1, 'drafts: one report may be published');

/** The Stencil Press (ADR 0038): a schema as a mask over a real model's chances, and what catches each kind of wrong answer. */
export const NETS = ['none', 'parser', 'schema', 'rule', 'test'] as const;
export type Net = (typeof NETS)[number];
const Stencil = z.object({
  data: z.custom<StencilData>((v) => (v as StencilData)?.letters?.length > 1, { message: 'stencil: at least two letters' }),
  /** The model's stations: the letter read, and the options the form allows. */
  forms: z.array(z.object({ station: z.string(), letter: z.string(), allowed: z.array(z.string()).min(2), ask: Asked, closing: z.string().min(1) })).min(1),
  letter: z.string().min(1),
  form: z.string().min(1),
  answers: z.array(z.object({ id: slugLike(), note: z.string().min(1).optional(), json: z.string().min(1), net: z.enum(NETS), why: z.string().min(1) })).min(2),
  stations: z.array(Station).min(1),
  text: z.object({ model: z.string().min(1), nets: z.string().min(1), caught: z.string().min(1) }),
  reference: Link,
});

/** The Courier's Window (ADR 0038): what happens to each call a model proposes, what retries leave, and what a long errand costs. */
export const RULINGS = ['run', 'error', 'ask', 'refuse'] as const;
export type Ruling = (typeof RULINGS)[number];
const Courier = z.object({
  setting: z.string().min(1),
  errands: z.array(z.object({ id: slugLike(), call: z.string().min(1), note: z.string().min(1), ruling: z.enum(RULINGS), why: z.string().min(1) })).min(2),
  failure: z.number().gt(0).lt(1),
  tries: z.array(z.number().int().positive()).min(2),
  left: Asked,
  again: Asked,
  step: z.number().gt(0).lt(1),
  steps: z.array(z.number().int().positive()).min(2),
  whole: Asked,
  stations: z.array(Station).min(1),
  text: z.object({ rulings: z.string().min(1), tries: z.string().min(1), steps: z.string().min(1) }),
  reference: Link,
});

/**
 * The Duelling Heads (ADR 0036): pairs of architectures trained offline by
 * scripts/titan_duels.py. A duel has one round or more (the same pair under
 * another condition), and claims to judge from its results alone.
 */
export const VERDICTS = ['supported', 'not supported', 'contradicted'] as const;
export type Verdict = (typeof VERDICTS)[number];
const Duels = z
  .object({
    data: z.custom<DuelData>((v) => Object.keys((v as DuelData)?.variants ?? {}).length > 1, { message: 'duels: at least two trained variants' }),
    intro: z.string().min(1),
    duels: z
      .array(
        z.object({
          id: slugLike(),
          label: z.string().min(1),
          question: z.string().min(1),
          rounds: z.array(z.object({ id: slugLike(), label: z.string().min(1), a: z.object({ name: z.string().min(1), variant: z.string().min(1) }), b: z.object({ name: z.string().min(1), variant: z.string().min(1) }), note: z.string().min(1) })).min(1),
          claims: z.array(z.object({ text: z.string().min(1), verdict: z.enum(VERDICTS), why: z.string().min(1) })).length(3),
          reference: Link.optional(),
        }),
      )
      .min(1),
    reference: Link,
  })
  .superRefine((d, ctx) => {
    for (const x of d.duels) for (const r of x.rounds) for (const v of [r.a.variant, r.b.variant]) if (!(v in d.data.variants)) ctx.addIssue({ code: 'custom', message: `duels: ${x.id} names ${v}, which was not trained` });
  });
export type Duels = z.infer<typeof Duels>;

/**
 * The Four Flames (ADR 0028): the four activations, and the samples
 * scripts/shrine-data.ts makes for saturation and dead units.
 */
const Flames = z.object({
  data: z.custom<ShrineData>(
    (v) => {
      const d = v as ShrineData;
      return Array.isArray(d?.saturation?.scales) && d.saturation.scales.length > 1 && Array.isArray(d.dead?.shifts) && d.dead.shifts.length > 1;
    },
    { message: 'flames: two scales or more, and two shifts or more' },
  ),
  stations: z.array(Station).min(1),
  text: z.object({ curves: z.string().min(1), saturation: z.string().min(1), dead: z.string().min(1), leaky: z.string().min(1) }),
  reference: Link,
});

/**
 * The Embers (ADR 0027): the checkpoint's spaced review of the world before.
 * Each card asks for one thing from memory and names the check that taught
 * it, so the review can start from the learner's weakest marks and send each
 * miss back to its room. Nothing a learner does with the cards is saved.
 */
const Embers = z.object({
  /** What is reviewed, for the tutor's prompt: the world's name, and its topics in a phrase. */
  subject: z.object({ world: z.string().min(1), topics: z.string().min(1) }),
  intro: z.string().min(1),
  cards: z
    .array(
      z.object({
        id: slug,
        node: z.string(),
        check: slug,
        /** The point of that place's room that teaches it, to go back to after a miss. */
        point: slug,
        /** The question, answered on paper before the answer is shown. */
        q: z.string().min(1),
        a: z.string().min(1),
      }),
    )
    .min(1),
  /** What the review ends with: the evidence is the page written for Part 1. */
  done: z.string().min(1),
});
export type Embers = z.infer<typeof Embers>;

export const StudyKitSchema = z
  .object({
    setup: SetupKit.optional(),
    loop: Loop.optional(),
    sorter: Sorter.optional(),
    vocabulary: Vocabulary.optional(),
    scope: Scope.optional(),
    contour: Contour.optional(),
    tally: Tally.optional(),
    parcels: Parcels.optional(),
    prerequisites: z.array(Prerequisite).optional(),
    units: z.array(Unit).optional(),
    bench: Bench.optional(),
    gate: Gate.optional(),
    ring: Ring.optional(),
    lens: Lens.optional(),
    datasets: Datasets.optional(),
    guardian: Guardian.optional(),
    oral: Oral.optional(),
    examiner: Examiner.optional(),
    proof: Proof.optional(),
    tablets: Tablets.optional(),
    ledger: Ledger.optional(),
    lantern: Lantern.optional(),
    twins: Twins.optional(),
    glass: Glass.optional(),
    flames: Flames.optional(),
    roots: Roots.optional(),
    winds: Winds.optional(),
    loom: Loom.optional(),
    spores: Spores.optional(),
    circle: Circle.optional(),
    totems: Totems.optional(),
    pool: Pool.optional(),
    cup: Cup.optional(),
    duels: Duels.optional(),
    dice: Dice.optional(),
    toll: Toll.optional(),
    drafts: Drafts.optional(),
    stencil: Stencil.optional(),
    courier: Courier.optional(),
    embers: Embers.optional(),
    /** Extra rules for this place's lesson prompts (none: the prompts are the shared ones). */
    tutor: z.array(z.string().min(1)).min(1).optional(),
    /**
     * Quick questions the mentor offers, answered on paper and self-checked.
     * All right suggests skimming the units with `skimWith`, for this visit
     * only: it is never saved (see ADR 0016).
     */
    warmup: z
      .object({
        intro: z.string().min(1),
        questions: z.array(z.object({ q: z.string().min(1), a: z.string().min(1) })).min(1),
        /**
         * All right counts as holding the units' `skimWith` skill at this
         * level, for this visit only (bronze when left out): a unit that asks
         * for a higher level is not skimmed by the warm-up (ADR 0017).
         */
        level: z.enum(SKILL_LEVELS).optional(),
      })
      .optional(),
  })
  .superRefine((k, ctx) => {
    const pre = new Set<string>();
    for (const p of k.prerequisites ?? []) {
      if (pre.has(p.id)) ctx.addIssue({ code: 'custom', message: `prerequisite ${p.id} twice` });
      pre.add(p.id);
    }
    const units = new Set<string>();
    for (const u of k.units ?? []) {
      if (units.has(u.id)) ctx.addIssue({ code: 'custom', message: `unit ${u.id} twice` });
      units.add(u.id);
      for (const n of u.needs) if (!pre.has(n)) ctx.addIssue({ code: 'custom', message: `unit ${u.id}: unknown prerequisite ${n}` });
    }
    if (k.lens && k.lens.rings.points.length !== k.lens.rings.labels.length) ctx.addIssue({ code: 'custom', message: 'lens: rings and labels differ in length' });
    if (k.tablets) {
      const kinds = k.tablets.kinds.map((x) => x.kind).sort().join();
      if (k.tablets.lists.some((l) => l.problems.map((p) => p.kind).sort().join() !== kinds)) ctx.addIssue({ code: 'custom', message: 'tablets: each list must ask each kind once, and each kind must say where it was taught' });
    }
    if (k.ledger) {
      for (const r of k.ledger.reports) {
        const n = r.lines.filter((l) => l.flaw).length;
        if (n < 2 || n > 3) ctx.addIssue({ code: 'custom', message: `ledger: ${r.id} has ${n} flaws, not 2 or 3` });
      }
      const planted = new Set(k.ledger.reports.flatMap((r) => r.lines.flatMap((l) => (l.flaw ? [l.flaw] : []))));
      if (planted.size !== FLAWS.length) ctx.addIssue({ code: 'custom', message: 'ledger: not every kind of flaw is planted' });
    }
    if (k.loop && k.loop.data.x.length !== k.loop.data.y.length) ctx.addIssue({ code: 'custom', message: 'loop: x and y differ in length' });
    const cards = k.embers?.cards.map((c) => c.id) ?? [];
    if (new Set(cards).size !== cards.length) ctx.addIssue({ code: 'custom', message: 'embers: a card appears twice' });
    const terms = k.vocabulary?.terms.map((t) => t.term.toLowerCase()) ?? [];
    if (new Set(terms).size !== terms.length) ctx.addIssue({ code: 'custom', message: 'vocabulary: a term appears twice' });
  });
export type StudyKit = z.infer<typeof StudyKitSchema>;

/** A place's kit and the place it belongs to: what each place file in src/content/kits/ exports as PLACE_KIT. */
export interface PlaceKit {
  readonly place: string;
  readonly kit: StudyKit;
}
