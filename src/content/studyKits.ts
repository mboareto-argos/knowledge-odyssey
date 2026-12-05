import { z } from 'zod';

import { ACTIVITY_XP, type ActivityKind } from './balance';
import { FLAWS } from '../domain/ledger';
import { PROBLEM_KINDS } from '../domain/reckoning';
import { CURVE_DATA } from './curveBench.data';
import { GUARDIAN_DATA } from './guardianData.data';
import { STONES_DATA } from './stonesData.data';
import { ResourceSchema } from './schema';
import { SKILL_LEVELS } from './skills';

/**
 * The study material laid out inside a place's interior: a setup kit, the
 * Learning Loop's data, sorting cards and vocabulary cards. Pedagogical text
 * lives here, never in interiors.ts (the stage). Nothing here is progress:
 * what a learner does with it lasts only for the visit, and XP still comes
 * only from evidence in the journal. See ADR 0014 and
 * docs/proposals/w1-camp-interior.md.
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
  blocks: z.array(z.object({ id: slug, title: z.string().min(1), oneLine: z.string().min(1), covers: z.array(z.string().min(1)).min(1) })).min(1),
});
export type Oral = z.infer<typeof Oral>;

/**
 * The Reckoning Tablets (ADR 0022): fixed lists of problems drawn once by
 * scripts/guardian-data.ts, one of each kind, with the answer, the decimals
 * asked for and the classic slips; and, per kind, where it was taught.
 */
const Tablets = z.object({
  lists: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        hard: z.boolean(),
        problems: z.array(z.object({ id: slugLike(), kind: z.enum(PROBLEM_KINDS), text: z.string().min(1), answer: z.number(), decimals: z.number().int().min(0).max(6), slips: z.array(z.object({ value: z.number(), note: z.string().min(1) })).readonly() })).min(1).readonly(),
      }),
    )
    .min(1)
    .readonly(),
  kinds: z.array(z.object({ kind: z.enum(PROBLEM_KINDS), label: z.string().min(1), taught: z.string().min(1) })).length(PROBLEM_KINDS.length),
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
    tablets: Tablets.optional(),
    ledger: Ledger.optional(),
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
      const kinds = new Set(k.tablets.kinds.map((x) => x.kind));
      if (kinds.size !== PROBLEM_KINDS.length) ctx.addIssue({ code: 'custom', message: 'tablets: a kind is missing where it was taught' });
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
    const terms = k.vocabulary?.terms.map((t) => t.term.toLowerCase()) ?? [];
    if (new Set(terms).size !== terms.length) ctx.addIssue({ code: 'custom', message: 'vocabulary: a term appears twice' });
  });
export type StudyKit = z.infer<typeof StudyKitSchema>;

const VALIDATION_CELL = `import sys
import numpy as np
import matplotlib

print("Python     ", sys.version.split()[0])
print("Interpreter", sys.executable)
print("NumPy      ", np.__version__)
print("Matplotlib ", matplotlib.__version__)

assert sys.version_info >= (3, 11), "Python 3.11 or newer is needed"
X = np.array([[1, 2], [3, 4]])
w = np.array([0.5, -1.0])
print(X @ w)  # expected: [-1.5 -2.5]`;

const VENV = { title: 'Python — Virtual Environments and Packages', url: 'https://docs.python.org/3/tutorial/venv.html', kind: 'docs', note: 'What a virtual environment is, and how to create and activate one.' } as const;
const NUMPY = { title: 'NumPy — Installing NumPy', url: 'https://numpy.org/install/', kind: 'docs', note: 'The official install guide, with pip and other options.' } as const;
const JUPYTER = { title: 'Project Jupyter — Installing Jupyter', url: 'https://jupyter.org/install', kind: 'docs', note: 'How to install and start JupyterLab.' } as const;

const ACTIVATE = { unix: 'source .venv/bin/activate', powershell: '.venv\\Scripts\\Activate.ps1', cmd: '.venv\\Scripts\\activate.bat' };
const POLICY_NOTE = { os: 'powershell', text: 'If activation is blocked by the execution policy, run Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass — it only affects this terminal window — or use CMD.' } as const;

/** The camp's six measurements: the Learning Loop's data, and the Observatory's again (shared, never copied). */
const CAMP_DATA = { x: [10, 20, 30, 40, 50, 60], y: [36, 49, 66, 79, 96, 109], b: 20 };

const CAMP: StudyKit = {
  setup: {
    intro: 'Every expedition starts with a working kit. If you already have one, just check it.',
    fresh: [
      { title: 'Check Python 3.11+', detail: 'Any version from 3.11 up works. On Windows, py is the Python launcher.', commands: { unix: 'python3 --version', powershell: 'py --version', cmd: 'py --version' } },
      { title: 'Create the project’s virtual environment', detail: 'Run it in your study folder. It creates a .venv folder that keeps this journey’s packages apart.', commands: { unix: 'python3 -m venv .venv', powershell: 'py -m venv .venv', cmd: 'py -m venv .venv' }, link: VENV },
      { title: 'Activate it', detail: 'The prompt shows (.venv) while it is active. From here on, python is the environment’s own interpreter.', commands: ACTIVATE, note: POLICY_NOTE },
      { title: 'Install the tools into this environment', detail: 'python -m pip installs into the interpreter that is running, so the packages land in this environment.', commands: { all: 'python -m pip install numpy jupyterlab matplotlib' }, link: NUMPY },
      { title: 'Start JupyterLab', detail: 'python -m jupyter makes JupyterLab use the same environment.', commands: { all: 'python -m jupyter lab' }, link: JUPYTER },
      { title: 'Run the validation cell', detail: 'Create a new notebook, 00-trailhead.ipynb, and run the cell below in it.', commands: {} },
    ],
    existing: [
      { title: 'Activate the environment you already use', detail: 'Use its own activation command. For an environment named .venv:', commands: ACTIVATE, note: POLICY_NOTE },
      { title: 'See what is installed in it', detail: 'A package that is missing is listed under “Package(s) not found”.', commands: { all: 'python -m pip show numpy jupyterlab matplotlib' } },
      { title: 'Install only what is missing', detail: 'Replace the placeholder with the missing names, for example: python -m pip install jupyterlab', commands: { all: 'python -m pip install <missing packages>' } },
      { title: 'Run the validation cell in your notebook', detail: 'No need to recreate anything: if the cell passes, your kit is ready.', commands: {} },
    ],
    check: {
      code: VALIDATION_CELL,
      expected: 'The Python, NumPy and Matplotlib versions, the interpreter’s path and [-1.5 -2.5].',
      why: 'Interpreter shows which Python the notebook really uses — the usual cause of “I installed it, but the notebook cannot find NumPy”.',
      then: 'Copy the output into your “Frame the problems” evidence.',
    },
    links: [VENV, NUMPY, JUPYTER],
  },

  loop: {
    data: CAMP_DATA,
    wStart: 0.5,
    wRange: [0, 3],
    wStep: 0.01,
    units: { x: 'KB', y: 'ms', xName: 'payload size', yName: 'response time' },
    stations: [
      { id: 'data', label: 'Data', text: 'Examples of the world: here, payload sizes and the response times we measured.' },
      { id: 'model', label: 'Model', text: 'A rule with a knob: time = w × size + 20 ms. Training means finding a good w.' },
      { id: 'prediction', label: 'Prediction', text: 'What the model says for each example, with the current w.' },
      { id: 'loss', label: 'Loss', text: 'One number for how wrong the predictions are. We use the mean squared error (MSE).' },
      { id: 'optimizer', label: 'Optimizer', text: 'The procedure that changes w to make the loss smaller.' },
    ],
    simplified: 'This is a simplified optimiser: it tries small changes and keeps the one that lowers the loss. Real training uses the slope of the loss to know which way to go — that is Gradient Descent, which you will study at the Observatory.',
    closing: 'Explain this loop in your own words at the Field Journal.',
  },

  sorter: {
    rule: 'Look at the data you would train on. If every example comes with the answer you want to predict (a label), it is supervised. If there is no answer to learn from and you are looking for structure, it is unsupervised.',
    cards: [
      { scenario: 'Users have marked 50,000 past emails as spam or not spam. Flag spam in new emails.', answer: 'supervised', inputs: 'Email text, sender', labels: 'spam / not spam', task: 'Classification', why: 'Every training email carries the answer — the user’s mark. The model learns to reproduce that answer for emails nobody has marked yet.' },
      { scenario: 'Your CI logs every past build with its changed files and the duration it actually took. Estimate how long a new build will take.', answer: 'supervised', inputs: 'Changed files, size of the change', labels: 'duration in minutes', task: 'Regression', why: 'The duration of each past build is a known, recorded answer. Predicting a number learned from labelled examples is regression.' },
      { scenario: 'Each past month of your cloud account is recorded with its usage and the amount actually billed. Predict the bill from next month’s planned usage.', answer: 'supervised', inputs: 'Planned usage (instances, storage, traffic)', labels: 'amount billed', task: 'Regression', why: 'Past months pair inputs with the bill that was really charged. That known amount is the label.' },
      { scenario: 'Every past pull request is recorded as reverted or not reverted. Estimate the risk that a new pull request will be reverted.', answer: 'supervised', inputs: 'Size, files touched, tests changed', labels: 'reverted yes / no', task: 'Classification', why: 'The outcome of each past pull request is known and recorded, so the model learns from answered examples.' },
      { scenario: 'Card transactions are later confirmed by the bank as fraud or legitimate. Flag fraud in new transactions.', answer: 'supervised', inputs: 'Amount, merchant, time, location', labels: 'fraud / legitimate', task: 'Classification (anomaly detection with labels)', why: 'Fraud is rare and unusual, but here each past case has a confirmed answer. With labels, finding anomalies becomes a classification problem.' },
      { scenario: 'Thousands of support tickets, with no category assigned and no categories defined yet. Discover the main themes customers write about.', answer: 'unsupervised', inputs: 'Ticket text', labels: 'none', task: 'Clustering', why: 'No ticket says which theme it belongs to, and the themes do not exist yet. The model can only group tickets that look alike.' },
      { scenario: 'Product usage data for every customer, with no segments defined. Group customers with similar behaviour to design new plans.', answer: 'unsupervised', inputs: 'Features used, frequency, spend', labels: 'none', task: 'Clustering', why: 'There is no “right segment” recorded for any customer. Segments are discovered from similarity, not learned from answers.' },
      { scenario: 'Login records from your system, where no login was ever labelled as an attack. Flag logins that look unlike normal behaviour.', answer: 'unsupervised', inputs: 'Time, location, device, failed attempts', labels: 'none', task: 'Anomaly detection', why: 'Nothing tells the model which logins were attacks. It learns what normal looks like and flags what is far from it — anomaly detection without labels.' },
      { scenario: 'Each machine sends 300 sensor readings per minute, with no labels. Compress them into a few signals that keep most of the variation, to plot and explore.', answer: 'unsupervised', inputs: '300 readings', labels: 'none', task: 'Dimensionality reduction', why: 'There is no target to predict. The goal is a simpler description of the data itself, found from the data alone.' },
      { scenario: 'Shop receipts list the items bought together, with no labels. Find products that are often bought together.', answer: 'unsupervised', inputs: 'Items per receipt', labels: 'none', task: 'Association rules', why: 'No receipt is marked with a “right answer”. The patterns are found in how items co-occur.' },
    ],
    closing: 'Anomaly detection appeared in both crates (cards 5 and 8). The goal does not decide the category — the data does. With confirmed labels it is supervised; without them it is unsupervised.',
    next: 'Now frame five problems from your own work — that is your Field Journal task.',
  },

  vocabulary: {
    reference: { title: 'Google — Machine Learning Glossary', url: 'https://developers.google.com/machine-learning/glossary', kind: 'docs', note: 'The reference to check your own definitions against.' },
    terms: [
      { term: 'machine learning', definition: 'Building programs that learn a behaviour from examples (data) instead of following rules written by hand.', example: 'We used machine learning to rank search results from past clicks instead of hand-tuned weights.' },
      { term: 'dataset', definition: 'A collection of examples used to train or evaluate a model.', example: 'The dataset has 50,000 support tickets exported from last year.' },
      { term: 'feature', definition: 'One measurable input of an example that the model uses to make a prediction.', example: 'Payload size is the only feature in this model.' },
      { term: 'label', definition: 'The known answer for an example: what the model should learn to predict.', example: 'Each email’s label is “spam” or “not spam”, marked by users.' },
      { term: 'model', definition: 'A function with adjustable parameters that maps inputs to predictions.', example: 'Our model is a straight line: time = w × size + 20.' },
      { term: 'parameter', definition: 'A value inside the model that is learned from data during training.', example: 'Training changed the parameter w from 0.5 to about 1.5.' },
      { term: 'prediction', definition: 'The output the model gives for one example.', example: 'For a 40 KB payload, the prediction is 80 ms.' },
      { term: 'inference', definition: 'Using a trained model to make predictions on new data.', example: 'Inference runs in the API, while training runs once a night.' },
      { term: 'loss function', definition: 'A function that turns the model’s errors into one number to minimise.', example: 'We use the mean squared error as the loss function.' },
      { term: 'optimizer', definition: 'The procedure that adjusts a model’s parameters to lower the loss.', example: 'The optimizer kept every change to w that made the loss smaller.' },
      { term: 'training', definition: 'The process of finding parameter values that make the loss small on the training data.', example: 'Training took ten minutes on the full dataset.' },
      { term: 'training set', definition: 'The part of the data the model learns from.', example: 'We kept 80% of the tickets for the training set.' },
      { term: 'test set', definition: 'Data held back from training and used only to estimate how the model does on unseen examples.', example: 'The model scored well on the training set but poorly on the test set.' },
      { term: 'supervised learning', definition: 'Learning from examples that come with labels, to predict the label for new inputs.', example: 'Predicting build duration from past builds is supervised learning.' },
      { term: 'unsupervised learning', definition: 'Finding structure in data that has no labels.', example: 'We used unsupervised learning to group customers with similar usage.' },
      { term: 'classification', definition: 'Predicting which category an example belongs to.', example: 'Flagging a pull request as likely to be reverted is a classification task.' },
      { term: 'regression', definition: 'Predicting a number on a continuous scale.', example: 'Estimating next month’s cloud bill is a regression problem.' },
      { term: 'clustering', definition: 'Grouping examples by similarity, without labels.', example: 'Clustering the tickets revealed five main themes.' },
      { term: 'overfitting', definition: 'When a model fits the training data so closely, noise included, that it does worse on new data.', example: 'The deep tree memorised the training set — a clear case of overfitting.' },
      { term: 'generalization', definition: 'How well a model performs on new data it did not see during training.', example: 'Good generalization is the real goal; a low training loss alone proves little.' },
    ],
  },
};

const camp = (activity: ActivityKind): Source => ({ kind: 'evidence', node: 'w1-camp', activity });
const campCheck = (check: string): Source => ({ kind: 'check', node: 'w1-camp', check });
const LA_BRONZE = { skill: 'linear-algebra', level: 'bronze' } as const;

/**
 * The Great Library: what it builds on from the camp, and seven units from
 * the vector to linear models in matrix form. See
 * docs/proposals/w1-library-adaptive.md (§4, §5).
 */
const LIBRARY: StudyKit = {
  prerequisites: [
    { id: 'ml-basics', label: 'Machine Learning basics', sources: [campCheck('framing'), camp('activeReview')] },
    { id: 'loop', label: 'The learning loop', sources: [campCheck('loop'), camp('explainWithoutNotes')] },
    { id: 'python', label: 'Python, NumPy and Jupyter', sources: [campCheck('env'), camp('activeReview')] },
    { id: 'english', label: 'Technical reading in English', sources: [{ kind: 'skill', skill: 'technical-reading', level: 'silver' }, campCheck('glossary'), camp('englishPractice')] },
  ],
  units: [
    {
      id: 'vectors-as-data',
      title: 'Vectors as data',
      text: 'One example is a vector of features: a house is [size, rooms, age]. Add and scale vectors, measure a vector’s length (its norm) and the distance between two examples. The Learning Loop’s single input, size, becomes one entry of a vector with many features.',
      step: 'guidedExercise',
      intro: true,
      needs: ['ml-basics'],
      skimWith: LA_BRONZE,
      reinforce: 'Before the operations, take two of your camp problems: list their features and target, and write one example of each as a vector.',
    },
    {
      id: 'combining-vectors',
      title: 'Combining vectors',
      text: 'Linear combinations, span and basis: every vector of the plane is a mix of two basis vectors. This is what lets you read a matrix by where it sends the basis.',
      step: 'guidedExercise',
      intro: true,
      needs: [],
      skimWith: LA_BRONZE,
    },
    {
      id: 'dot-product',
      title: 'The dot product',
      text: 'Algebraically, a sum of products; geometrically, how much two vectors point the same way. It gives similarity and projection — and a prediction: the camp’s time = w × size + b becomes ŷ = w·x + b.',
      step: 'guidedExercise',
      needs: ['loop'],
      skimWith: LA_BRONZE,
      reinforce: 'Rebuild the camp’s loss with vectors: for its six examples, write the errors e = ŷ − y as one vector and compute MSE = e·e / n by hand.',
      stretch: 'Project one vector onto another by hand, and explain why the projection is the closest point on that line.',
    },
    {
      id: 'matrices-as-tables',
      title: 'Matrices as tables',
      text: 'A dataset is a matrix X with one row per example and one column per feature, and Xw gives every prediction at once. Write it with loops first, then as one NumPy expression.',
      step: 'independentExercise',
      needs: ['python'],
      setupHelp: 'w1-camp',
      reinforce: 'First get the camp’s validation cell running again; then multiply a 3×2 matrix by a vector in plain Python before you reach for NumPy.',
      stretch: 'Time the loop and the NumPy versions on a 10,000 × 50 matrix, and explain the difference.',
    },
    {
      id: 'transformations',
      title: 'Matrices as transformations',
      text: 'The columns of a matrix are where the basis vectors land. Plot a 2D grid under a rotation, a shear and a projection — and predict each picture before you plot it.',
      step: 'independentExercise',
      needs: [],
    },
    {
      id: 'composition',
      title: 'Composition, inverse and determinant',
      text: 'A product of matrices is one transformation after another, so order matters. The transpose swaps rows and columns, the inverse undoes a transformation, and the determinant is how much it scales area — zero when it squashes the plane flat.',
      step: 'guidedExercise',
      needs: [],
    },
    {
      id: 'linear-models',
      title: 'Linear models in matrix form',
      text: 'Write the camp’s model for all six examples at once: ŷ = Xw + b and MSE = ‖Xw + b − y‖² / n, and check that NumPy gives the loop’s numbers. This is the form the observatory differentiates next.',
      step: 'independentExercise',
      needs: ['loop', 'ml-basics'],
      reinforce: 'Start from one example: write its prediction and squared error, then stack the six rows into X and watch the same numbers appear.',
      stretch: 'With b fixed at 20, solve the camp data in closed form, w = xᵀ(y − b) / xᵀx, and compare it with the optimiser’s 11 tries.',
    },
    {
      id: 'reading-maths',
      title: 'Reading the maths in English',
      text: 'MML section 2.7 is written in mathematical English: definitions, notation and short proofs. Read it slowly, add the new terms to your glossary, and summarise it in your own words.',
      step: 'englishPractice',
      needs: ['english'],
      reinforce: 'Add ten linear-algebra terms to your glossary first — vector, scalar, span, basis, linear map, transpose, inverse, determinant, projection, orthogonal — each with your own definition and an example sentence.',
      stretch: 'After the 150-word summary, explain one paragraph of section 2.7 to a non-specialist in 80 words.',
    },
  ],
  warmup: {
    intro: 'Five quick questions, on paper, before you open a book. Check each answer honestly. If all five are right, the first units are yours to skim today.',
    questions: [
      { q: 'What is the dot product of (2, 3) and (4, −1)?', a: '2·4 + 3·(−1) = 5.' },
      { q: 'What is A·x for A = [[1, 2], [0, 1]] and x = (3, 1)?', a: '(1·3 + 2·1, 0·3 + 1·1) = (5, 1).' },
      { q: 'What is the transpose of [[1, 2, 3], [4, 5, 6]]?', a: '[[1, 4], [2, 5], [3, 6]] — rows become columns.' },
      { q: 'What is the determinant of [[3, 1], [2, 4]]?', a: '3·4 − 1·2 = 10: the matrix scales areas by 10.' },
      { q: 'What does [[0, −1], [1, 0]] do to the plane?', a: 'It rotates it a quarter turn (90°) anticlockwise: (1, 0) goes to (0, 1), and (0, 1) to (−1, 0).' },
    ],
  },
};

const library = (activity: ActivityKind): Source => ({ kind: 'evidence', node: 'w1-library', activity });
const libraryCheck = (check: string): Source => ({ kind: 'check', node: 'w1-library', check });
const CALC_BRONZE = { skill: 'calculus', level: 'bronze' } as const;

/**
 * The Observatory: what it builds on from the camp and the library, and nine
 * units from the slope of a curve to gradient descent in NumPy. See
 * docs/proposals/w1-observatory-adaptive.md (§2–§4). One notation throughout
 * (§3.4): "the gradient" of a loss is the mean over the dataset.
 */
const OBSERVATORY: StudyKit = {
  prerequisites: [
    { id: 'loop', label: 'The learning loop', sources: [campCheck('loop'), camp('explainWithoutNotes')] },
    { id: 'ml-basics', label: 'Machine Learning basics', sources: [campCheck('framing'), camp('activeReview')] },
    { id: 'dot-product', label: 'Dot product and distance', sources: [libraryCheck('similarity'), library('explainWithoutNotes')] },
    { id: 'matrix-form', label: 'NumPy and the matrix form', sources: [libraryCheck('numpy'), library('independentExercise')] },
    { id: 'english', label: 'Technical English', sources: [libraryCheck('math-reading'), campCheck('glossary'), library('englishPractice'), camp('englishPractice')] },
  ],
  units: [
    {
      id: 'slopes',
      title: 'Slopes and rates of change',
      text: 'The camp’s loss curve has a slope at every w. Estimate it with two nearby points — (L(w + h) − L(w)) / h — and watch the estimate settle as h shrinks: that limit is the derivative. At w = 0.5 the slope is about −3,023: steep, and pointing downhill to the right.',
      step: 'guidedExercise',
      intro: true,
      needs: ['loop'],
      skimWith: CALC_BRONZE,
      reinforce: 'First recompute the camp’s MSE at w = 0.5 and w = 0.6 by hand. The change in loss divided by 0.1 is your first slope.',
    },
    {
      id: 'rules',
      title: 'The derivatives you will use',
      text: 'The few rules ML needs: power, sum and constant multiple; exp and log; and the chain rule, which differentiates a function inside a function. Finish with the sigmoid: σ′(z) = σ(z)(1 − σ(z)).',
      step: 'guidedExercise',
      needs: [],
      skimWith: CALC_BRONZE,
    },
    {
      id: 'gradient',
      title: 'Many knobs: partial derivatives and the gradient',
      text: 'With two knobs, L(w, b) is a landscape. A partial derivative is the slope along one knob with the other held still. Together they make the gradient ∇L — a vector that points uphill, steepest, at right angles to the contour lines; its length says how steep.',
      step: 'guidedExercise',
      needs: ['dot-product'],
      reinforce: 'At one point of f(w, b) = w² + 4b², compute ∇f·u for the four directions (1, 0), (0, 1), (−1, 0) and (0, −1), and find which climbs fastest.',
      stretch: 'Show with the dot product why ∇f is the steepest direction: ∇f·u = ‖∇f‖ cos θ is largest when θ = 0.',
    },
    {
      id: 'loss-gradients',
      title: 'The gradient of a loss',
      text: 'For one example, the squared error (ŷᵢ − yᵢ)² has the gradient 2(ŷᵢ − yᵢ)·xᵢ for w and 2(ŷᵢ − yᵢ) for b. The loss of the dataset is their mean, so its gradient is the mean too: ∂L/∂w = (2/n) Σ (ŷᵢ − yᵢ)·xᵢ and ∂L/∂b = (2/n) Σ (ŷᵢ − yᵢ). Then stack it, as at the library: with ŷ = Xw + b, ∇_w L = (2/n) Xᵀ(ŷ − y). Check one value: at w = 0.5 with b = 20, ∂L/∂w ≈ −3,023.',
      step: 'guidedExercise',
      needs: ['loop', 'matrix-form'],
      skimWith: { skill: 'calculus', level: 'silver' },
      reinforce: 'Derive it for one example first, then for six with a sum, and only then stack the six rows into X.',
      stretch: 'Set the gradient to zero to get the normal equations, XᵀXw = Xᵀy. With b fixed at 20 they reduce to the library’s closed form, w = xᵀ(y − b) / xᵀx ≈ 1.4967; with b free, solve for both and get w ≈ 1.483, b ≈ 20.6.',
    },
    {
      id: 'cross-entropy',
      title: 'A loss for yes or no: cross-entropy',
      text: 'For a yes/no label, the model outputs a probability pᵢ = σ(w·xᵢ + b), and each example’s loss is binary cross-entropy, ℓᵢ = −[yᵢ log pᵢ + (1 − yᵢ) log(1 − pᵢ)]. For one example the gradient is (pᵢ − yᵢ)·xᵢ for w and (pᵢ − yᵢ) for b. For the dataset, whose loss is the mean, it is (1/n) Σ (pᵢ − yᵢ)·xᵢ and (1/n) Σ (pᵢ − yᵢ) — in matrix form (1/n) Xᵀ(p − y). That is MSE’s shape, prediction minus target times input, without MSE’s factor 2. Where this loss comes from (likelihood) is the cottage’s question.',
      step: 'guidedExercise',
      needs: ['ml-basics'],
      reinforce: 'Before deriving, take one of your camp classification problems and write what the model outputs (a probability) and what the label is (0 or 1).',
      stretch: 'Show that MSE on a sigmoid adds a factor σ′(z) to the gradient, and explain why it learns slowly when it is confidently wrong.',
    },
    {
      id: 'descent',
      title: 'Stepping downhill: the learning rate',
      text: 'Gradient descent repeats one rule: w ← w − η · ∂L/∂w. On the camp’s data, from w = 0.5, try these rates: η = 0.0001 takes 15 steps to the minimum; η = 0.0003 takes 3 (the camp’s optimiser needed 11 tries); η = 0.0006 takes 27, jumping from side to side; η = 0.0007 diverges. Stop when the gradient (or the change in loss) is small enough.',
      step: 'independentExercise',
      needs: ['loop'],
      reinforce: 'Before the code, take three steps by hand with η = 0.0003 from w = 0.5, using the gradient of the loss, and write down w and the loss after each one.',
      stretch: 'Find the η that lands in one step (η = 1/a, with a = 2Σx²/n ≈ 3,033), and explain why that only works on a perfect bowl.',
    },
    {
      id: 'descent-numpy',
      title: 'Gradient descent in NumPy',
      text: 'Implement batch gradient descent for w and b with one vectorised gradient, a stopping rule and a loss history, and plot the loss per step for three rates. Check your gradient against a finite-difference estimate before you trust it. Then compare the result with the closed form: w ≈ 1.483, b ≈ 20.6.',
      step: 'independentExercise',
      needs: ['matrix-form'],
      reinforce: 'Write the loop version for the six camp examples first, check it against the gradient of the loss by hand, then replace the sum with (2/n) Xᵀ(ŷ − y).',
      stretch: 'Run it on the raw kilobytes and on sizes centred and scaled. Count the steps to the same tolerance — the Contour Table shows 20,633 against 10 — and explain the difference.',
    },
    {
      id: 'what-loss-decides',
      title: 'What the loss decides',
      text: 'The loss is what the model is told to care about. Squared error punishes large errors heavily, so one outlier pulls the line; absolute error does not. Cross-entropy punishes confident mistakes. Explain, without notes, why the same data gives different models under different losses.',
      step: 'explainWithoutNotes',
      needs: ['loop', 'ml-basics'],
      reinforce: 'First explain the camp loop aloud again (data, model, loss, optimiser), then add one sentence: the optimiser now follows the loss’s slope.',
      stretch: 'Add an outlier to the camp data (70 KB, 300 ms), fit it with squared and with absolute error, and explain the difference.',
    },
    {
      id: 'think-aloud',
      title: 'Thinking aloud in English',
      text: 'Explaining maths aloud needs its own words: slope, steep, derivative, partial derivative, gradient, learning rate, step, overshoot, converge, diverge, minimum. Say each in a sentence, record your two minutes, and listen for where you hesitated.',
      step: 'englishPractice',
      needs: ['english'],
      reinforce: 'Add these eleven terms to your glossary first, each with your own definition and an example sentence, and say each one aloud.',
      stretch: 'After the two-minute recording, record a one-minute version for a non-technical manager, without the words “derivative” or “gradient”.',
    },
  ],
  warmup: {
    intro: 'Five quick questions, on paper, before you open a book. Check each answer honestly. If all five are right, the first units are yours to skim today.',
    questions: [
      { q: 'What is the derivative of f(x) = 3x² + 2x at x = 1?', a: 'f′(x) = 6x + 2, so f′(1) = 8.' },
      { q: 'What is the slope of the line through (1, 1) and (1.1, 1.21) on y = x²?', a: '(1.21 − 1) / 0.1 = 2.1 — close to the tangent’s slope, 2.' },
      { q: 'What is the derivative of (2x + 1)²?', a: 'Chain rule: 2(2x + 1) · 2 = 4(2x + 1).' },
      { q: 'What is the gradient of f(w, b) = w² + 3wb at (1, 2)?', a: '∂f/∂w = 2w + 3b = 8 and ∂f/∂b = 3w = 3, so ∇f = (8, 3).' },
      { q: 'At w = 1 the slope of the loss is −4. With η = 0.1, where does one gradient-descent step take w?', a: 'w ← 1 − 0.1 · (−4) = 1.4: it moves right, downhill.' },
    ],
  },
  scope: {
    data: CAMP_DATA,
    wStart: 0.5,
    wRange: [0, 3],
    wStep: 0.01,
    hs: [1, 0.1, 0.01],
    rates: [0.0001, 0.0003, 0.0006, 0.0007],
    stations: [
      { id: 'slope', label: 'Slope', text: 'The camp’s loss curve, with b fixed at 20 ms. Pick a w and a width h: the secant through two nearby points leans like the curve, and as h shrinks it becomes the tangent. Its slope is the derivative.' },
      { id: 'descend', label: 'Descend', text: 'Gradient descent repeats one rule: w ← w − η · slope. Pick a learning rate η and take steps, or run them all. A run ends when w is within 0.005 of the best w, or after 60 steps.' },
      { id: 'compare', label: 'Compare', text: 'The camp’s optimiser and gradient descent, from the same w = 0.5, on the same data.' },
    ],
    compare: 'The camp’s optimiser compared neighbours; gradient descent reads the slope.',
    note: 'Why is η so small? The size goes up to 60 KB, so the curve is very steep: its second derivative is about 3,033. The Contour Table shows what to do about it.',
    reference: { title: 'Google for Developers — Hyperparameters', url: 'https://developers.google.com/machine-learning/crash-course/linear-regression/hyperparameters', kind: 'course', note: 'Learning rate, batch size and epochs, and what happens when the rate is too small or too large.' },
  },
  contour: {
    data: CAMP_DATA,
    scale: { centre: 35, unit: 10 },
    start: { w: 0, b: 40 },
    rates: [0.05, 0.25, 0.33, 0.36],
    rawRate: 0.0006,
    window: { w: [-10, 40], b: [30, 80] },
    rawWindow: { w: [-0.2, 2.2], b: [15, 45] },
    text: {
      intro: 'Now both knobs turn: the loss L(w, b) is a landscape, drawn as contour lines. The size is measured from its mean, 35 KB, in steps of 10 KB: s = (x − 35) / 10, and the model is time = w_s · s + b_s. Tap the map to see the gradient there.',
      convert: 'Same model, another ruler: w_x = w_s / 10, b_x = b_s − 3.5 · w_s.',
      why: 'Measured in KB, w multiplies numbers up to 60, so the loss reacts to w about 1,500 times more than to b, and the two are tangled. Centring untangles them; scaling evens them out.',
      bridge: 'At the training yard you will standardise every feature for this reason.',
    },
    reference: { title: 'Dive into Deep Learning — Gradient Descent', url: 'https://d2l.ai/chapter_optimization/gd.html', kind: 'book', note: 'Gradient descent in one and many dimensions, the learning rate, and why badly scaled problems are slow.' },
  },
};

const observatory = (activity: ActivityKind): Source => ({ kind: 'evidence', node: 'w1-observatory', activity });
const observatoryCheck = (check: string): Source => ({ kind: 'check', node: 'w1-observatory', check });
const PROB_BRONZE = { skill: 'probability', level: 'bronze' } as const;
/**
 * The Cartographer's Cottage (ADR 0018, docs/proposals/w1-cottage-adaptive.md
 * §3, §6.1 and §7.2). It opens after the library alone, so it may come before
 * or after the observatory: without a sign from there, U6 and U7 stay core,
 * and their text carries the little calculus they need.
 */
const COTTAGE: StudyKit = {
  prerequisites: [
    { id: 'loop', label: 'The learning loop', sources: [campCheck('loop'), camp('explainWithoutNotes')] },
    { id: 'framing', label: 'Framing a problem', sources: [campCheck('framing'), camp('activeReview')] },
    { id: 'numpy', label: 'NumPy and vectorised code', sources: [libraryCheck('numpy'), library('independentExercise')] },
    { id: 'derivatives', label: 'Derivatives', sources: [{ kind: 'skill', ...CALC_BRONZE }, observatoryCheck('derivatives'), observatory('guidedExercise')] },
    { id: 'loss-gradients', label: 'Gradients of MSE and cross-entropy', sources: [observatoryCheck('loss-gradients'), observatory('guidedExercise')] },
    {
      id: 'english',
      label: 'Technical English',
      sources: [observatoryCheck('speaking'), libraryCheck('math-reading'), campCheck('glossary'), observatory('englishPractice'), library('englishPractice'), camp('englishPractice')],
    },
  ],
  units: [
    {
      id: 'describing',
      title: 'Describing a scatter of readings',
      text: 'The Cartographer chained the span of the river bridge twelve times: 41.8, 42.1, 41.9, 42.3, 42.0, 41.7, 42.2, 42.0, 41.9, 42.1, 42.0 and 48.0 metres. One reading was copied wrong. The mean is 42.5, but the median is 42.0. The sample standard deviation is 1.74, and without the misread it is 0.17. Compute each by hand and say which summary you would put on the map, and why.',
      step: 'guidedExercise',
      intro: true,
      needs: [],
      skimWith: PROB_BRONZE,
      stretch: 'Find a dataset from your own work with a long tail (response times, order values) and report the mean, the median and the 95th percentile. Say which one a dashboard should show.',
    },
    {
      id: 'chance',
      title: 'Chance: events and the rules',
      text: 'An event is a set of outcomes. The rules you will use: P(not A) = 1 − P(A); P(A or B) = P(A) + P(B) − P(A and B); P(A and B) = P(A) · P(B | A). A and B are independent when P(B | A) = P(B). Two fair coins: the chance of at least one head is 1 − 1/4 = 3/4.',
      step: 'guidedExercise',
      intro: true,
      needs: [],
      skimWith: PROB_BRONZE,
    },
    {
      id: 'bayes',
      title: 'A clue changes the odds: Bayes',
      text: 'A model flags fraudulent transactions. 2% are fraud. It flags 90% of fraud and 5% of honest ones. A transaction is flagged: how likely is fraud? Count it out of 1,000: 18 fraud flagged, 49 honest flagged, so 18 / 67 ≈ 26.9%. Bayes’ rule says the same: P(fraud | flag) = P(flag | fraud) · P(fraud) / P(flag). P(flag | fraud) is the model’s recall; P(fraud | flag) is its precision. They are not the same number.',
      step: 'guidedExercise',
      needs: ['framing'],
      reinforce: 'First frame the fraud model as at the camp: the input, the label, and what a flag means. Then fill the four counts (flagged or not, fraud or not) out of 1,000.',
      stretch: 'Find the base rate at which a flag means fraud more often than not (with 90% and 5% it is about 5.3%), and explain why rare classes make precision hard.',
    },
    {
      id: 'random-variables',
      title: 'Random variables: expectation and variance',
      text: 'A random variable gives a number to each outcome. A yes/no label is a Bernoulli variable: 1 with probability p, so its mean is p and its variance is p(1 − p). A measurement error is often a Gaussian: centred on μ, with about 68% within one σ, 95% within two and 99.7% within three. Expectation is linear, E[aX + b] = a E[X] + b, and Var[X] = E[X²] − E[X]². The camp’s MSE is an expectation too: the mean squared error over the examples.',
      step: 'guidedExercise',
      needs: ['loop'],
      reinforce: 'First redo the camp loop in one line each (data, model, loss, optimiser). Then, with b = 20, compute the six camp errors at w = 1.5 — they are −1, 1, −1, 1, −1, 1 — and their mean (0) and variance (1).',
      stretch: 'Show that Var[X] = E[X²] − E[X]² from the definition. Then use it on an estimator θ̂ of a fixed number θ (like the true span): its mean squared error is E[(θ̂ − θ)²] = (E[θ̂] − θ)² + Var[θ̂], bias squared plus variance, exactly. For a model predicting a noisy target y = f(x) + ε, a third term appears: the noise variance σ², which no model can remove.',
    },
    {
      id: 'samples',
      title: 'Samples and the standard error',
      text: 'The bridge has one true span, the population’s mean. Model one reading as X ~ Normal(μ = 42, σ = 0.2): a standard deviation of 0.2 m, a variance of σ² = 0.04. Each set of readings is a sample, and its mean is itself a random variable. The mean of n readings spreads with σ / √n: 0.2 for one, 0.1 for four, 0.05 for sixteen, 0.025 for sixty-four. Simulate it in NumPy — rng.normal(loc=42, scale=0.2, size=(2000, n)), where scale is σ, not σ² — take each row’s mean, and compare their spread with σ / √n. Three different things go by “error” or “bias” here. Random variability: the spread of an estimate from sample to sample, the standard error, which more readings shrink. An estimator’s bias: a rule that is off on average however many samples you take — the variance that divides by n comes out too small by a factor (n − 1)/n. Sampling bias: readings that do not represent the population — a chain measured only on dry days. More readings fix only the first.',
      step: 'guidedExercise',
      needs: ['numpy'],
      reinforce: 'Write the loop version first (one sample at a time, with random.gauss), check one sample mean by hand, then replace it with rng.normal(loc=42, scale=0.2, size=(2000, n)).mean(axis=1).',
      stretch: 'Repeat with a skewed population (an exponential): the sample means still become Gaussian as n grows. Plot it, and name the theorem.',
    },
    {
      id: 'likelihood',
      title: 'The most likely value: maximum likelihood',
      text: 'Assume each reading is the true span plus Gaussian error. For a guess μ, the likelihood is how probable the readings are under it, and its log turns the product into a sum: ℓ(μ) = −(n/2) log(2πσ²) − Σ(xᵢ − μ)² / (2σ²). Set dℓ/dμ = 0 and μ comes out as the mean: 42.0 for the eleven good readings. The most likely σ² divides by n (0.027), not by n − 1 (0.030). Probability fixes the model and asks about data; likelihood fixes the data and compares models. (New to derivatives? You only need d/dμ (x − μ)² = −2(x − μ).)',
      step: 'guidedExercise',
      needs: ['derivatives'],
      reinforce: 'First plot ℓ(μ) for the eleven readings at μ = 41.8, 41.9, …, 42.2 with σ = 0.2 held fixed, and find the peak by eye.',
      stretch: 'Derive the MLE of σ² too (Σ(xᵢ − x̄)² / n), and show that it is a biased estimator: on average it is (n − 1)/n · σ², which is why the sample variance divides by n − 1.',
    },
    {
      id: 'losses',
      title: 'Where losses come from',
      text: 'Put the model inside the likelihood. With Gaussian noise, yᵢ = w·xᵢ + b + error, the negative log-likelihood is (n/2) log(2πσ²) + Σ(yᵢ − ŷᵢ)² / (2σ²): for a fixed σ, maximising the likelihood is minimising squared error. On the camp’s data the most likely line is w ≈ 1.483 ms/KB, b ≈ 20.6 ms, the same line the observatory reached by descent, with σ² = MSE ≈ 0.914. With yes/no labels, P(yᵢ) = pᵢ^yᵢ (1 − pᵢ)^(1 − yᵢ), and the negative log-likelihood, averaged, is binary cross-entropy. Each loss is a belief about the noise.',
      step: 'guidedExercise',
      needs: ['loop', 'loss-gradients'],
      reinforce: 'First write P(y) for y = 1 and for y = 0 with p = 0.8, check that pʸ(1 − p)^(1 − y) gives both, then take −log.',
      stretch: 'Add a Gaussian prior on w and show that maximising the posterior (MAP) adds an L2 penalty to the loss: the regularisation you will use at the training yard.',
    },
    {
      id: 'how-sure',
      title: 'How sure can we be?',
      text: 'An accuracy is a mean of yes/no results, so on its own it has a standard error of √(p(1 − p)/n): model A’s 85% on 200 test examples is give or take 2.5 points. Now compare A with model B, 88%, on the same 200 examples. Because the examples are shared, the two scores are not independent — the examples both get right, or both get wrong, say nothing about which is better. Only the disagreements do: A alone is right on 8, B alone on 14. If the two models were equally good, each of those 22 would be a coin flip: about 11 ± 2.3 for B. Fourteen is about 1.3 of those spreads above 11 — easily chance. So this test gives no good evidence that B is better; it does not show they are equal either. With ten times as many examples and the same rates (140 against 80), the gap would be about 4 spreads: convincing. Two more traps: a correlation (the camp’s size and time correlate at 0.999) does not say which causes which, and a sample collected from one kind of user does not speak for the others.',
      step: 'guidedExercise',
      needs: ['framing'],
      reinforce: 'First compute the standard error of a coin’s heads rate after 100 tosses (p = 0.5): 5 points. Then count the disagreements of two models in a 2×2 table: both right, only A, only B, both wrong.',
      stretch: 'Find a published claim that one model beats another (a paper, a model card or a blog) and judge it: the test size, whether the comparison is paired, the spread across runs, and what is left unsaid. (The disagreement count above is the idea behind McNemar’s test, if you want the name.)',
    },
    {
      id: 'listen-tell',
      title: 'Listen, then tell it back',
      text: 'Listening comes before speaking. Watch one lecture in English on probability or likelihood (without subtitles if you can) and note the terms that were new. Then, without a script, explain for two minutes to a colleague the difference between probability and likelihood, using: probability distribution, conditional probability, expected value, variance, sample, population, likelihood, prior, posterior, standard error. Record it and note where you hesitated.',
      step: 'englishPractice',
      needs: ['english'],
      reinforce: 'Add the ten terms to your glossary first, each with your own definition and an example sentence, and say each one aloud.',
      stretch: 'Record a one-minute version for a product manager: what a 26.9% chance of fraud after a flag means, and how sure we are, without the words “posterior” or “likelihood”.',
    },
  ],
  warmup: {
    intro: 'Five quick questions, on paper, before you open a book. Check each answer honestly. If all five are right, the first two units are yours to skim today.',
    questions: [
      { q: 'Readings 2, 3, 3, 4 and 13: what are the mean and the median?', a: 'Mean 5, median 3 — the 13 pulls the mean, not the median.' },
      { q: 'Two fair coins: what is the chance of at least one head?', a: '1 − P(no heads) = 1 − 1/4 = 3/4.' },
      { q: '30% of emails are spam. A filter flags 80% of spam and 10% of the rest. Of 100 emails, how many are flagged, and how many of those are spam?', a: '24 spam + 7 others = 31 flagged; 24 / 31 ≈ 77% are spam.' },
      { q: 'What is the expected value of a fair die?', a: '(1 + 2 + … + 6) / 6 = 3.5.' },
      { q: 'A label is 1 with probability 0.2. What are its mean and its variance?', a: 'Mean 0.2, variance 0.2 · 0.8 = 0.16.' },
    ],
    level: 'bronze',
  },
  tally: {
    readings: [41.8, 42.1, 41.9, 42.3, 42.0, 41.7, 42.2, 42.0, 41.9, 42.1, 42.0],
    misread: 48.0,
    population: { mu: 42, sigma: 0.2 },
    ns: [1, 4, 16, 64],
    samples: 200,
    seed: 22,
    paired: { both: 162, onlyA: 8, onlyB: 14, neither: 16, scale: 10 },
    stations: [
      { id: 'readings', label: 'Readings', text: 'Twelve chainings of the river bridge, one pin each. One reading was copied wrong: switch it on and off, and watch the mean, the median and the spread.' },
      { id: 'samples', label: 'Samples', text: 'Model one reading as X ~ Normal(μ = 42, σ = 0.2): σ is the standard deviation, 0.2 m, so the variance is σ² = 0.04. Pick how many readings go into each sample, n, and draw 200 samples: the board stacks their means.' },
      { id: 'likelihood', label: 'Likelihood', text: 'Fix the readings and compare guesses: for each μ and σ, how probable are these readings under Normal(μ, σ)? The log of that is the log-likelihood ℓ, drawn below with σ held still.' },
    ],
    text: {
      readings: 'One misread moved the mean by half a metre and multiplied the spread by ten. The median did not move.',
      samples: 'Close to σ / √n, not equal: with 200 samples the spread itself wobbles by about 5%.',
      metric: 'This test gives no good evidence that B is better — and no evidence that they are equal.',
      likelihood: 'The Gaussian likelihood is squared error in disguise, so one outlier pulls it — the observatory’s lesson, from the other side.',
      bridge: 'The camp’s line works the same way: its most likely w and b under Gaussian noise are w ≈ 1.483, b ≈ 20.6 — the observatory’s minimum — with σ² = MSE ≈ 0.914.',
    },
    reference: { title: 'Dive into Deep Learning — Probability and Statistics', url: 'https://d2l.ai/chapter_preliminaries/probability.html', kind: 'book', note: 'Sampling, random variables, expectation and variance, with code you can run.' },
  },
  parcels: {
    total: 1000,
    cols: 40,
    base: 0.02,
    recall: 0.9,
    fpr: 0.05,
    bases: [0.001, 0.01, 0.02, 0.05, 0.2, 0.5],
    recalls: [0.7, 0.8, 0.9, 0.99],
    fprs: [0.01, 0.05, 0.1, 0.2],
    guesses: [0.1, 0.25, 0.5, 0.75, 0.9],
    curve: [0.001, 0.02, 0.2, 0.5],
    stations: [
      { id: 'count', label: 'Count', text: 'Each parcel is a transaction: 2% are fraud. A model flags 90% of the fraud and 5% of the honest ones. I mark each parcel; the clue marks some of them. A parcel is flagged: how likely is fraud? Guess first.' },
      { id: 'update', label: 'Update', text: 'How the answer moves with the base rate, and what a second clue adds when the first one’s answer becomes the new prior.' },
    ],
    text: {
      reveal: 'P(fraud | flag) is the model’s precision. P(flag | fraud) is its recall. They are not the same number.',
      assumption: 'If both clues come from the same signal — the same model run twice — they are not independent, and this update overstates the evidence.',
      motto: 'Yesterday’s posterior is today’s prior.',
    },
    reference: { title: 'Google for Developers — Classification: accuracy, recall, precision', url: 'https://developers.google.com/machine-learning/crash-course/classification/accuracy-precision-recall', kind: 'course', note: 'The official crash-course page on the metrics of a yes/no model, and why accuracy misleads on rare classes.' },
  },
};

const cottage = (activity: ActivityKind): Source => ({ kind: 'evidence', node: 'w1-cottage', activity });
const cottageCheck = (check: string): Source => ({ kind: 'check', node: 'w1-cottage', check });
const LA_SILVER = { skill: 'linear-algebra', level: 'silver' } as const;
const CALC_SILVER = { skill: 'calculus', level: 'silver' } as const;
const PROB_SILVER = { skill: 'probability', level: 'silver' } as const;
const CC_BY = 'CC BY 4.0';
/** A check the Guardian's list reads, by its room's short name. */
const at = (room: 'library' | 'observatory' | 'cottage' | 'yard', check: string) => ({ node: `w1-${room}`, check });

/**
 * “Ready for the Guardian?” for World 01 (ADR 0020, ADR 0022): which checks
 * speak to each of the Guardian's criteria, and the point in the Guardian's
 * hall that prepares it. One source, read by the Yard Master and by the
 * Guardian.
 */
const W1_GUARDIAN: GuardianMap = {
  boss: 'w1-guardian',
  intro: 'What your checks across World 01 say about each of the Guardian’s criteria.',
  note: 'This list adds no requirement and no XP; the Guardian is scored by its own rubric.',
  criteria: [
    { id: 'explain', checks: [at('library', 'transform'), at('observatory', 'gradient'), at('observatory', 'descent'), at('cottage', 'likelihood'), at('yard', 'complexity'), at('observatory', 'speaking')], at: 'speakers-dais' },
    { id: 'solve', checks: [at('library', 'by-hand'), at('observatory', 'derivatives'), at('observatory', 'loss-gradients'), at('cottage', 'bayes'), at('cottage', 'distributions')], at: 'reckoning-tablets' },
    { id: 'implement', checks: [at('yard', 'linear'), at('yard', 'logistic'), at('yard', 'evaluation')], at: 'unseen-chest' },
    { id: 'analyse', checks: [at('yard', 'evaluation'), at('cottage', 'bayes')], at: 'flawed-ledger' },
    { id: 'justify', checks: [at('yard', 'report'), at('yard', 'complexity'), at('yard', 'presentation')], at: 'examiners-table' },
  ],
};

/**
 * The Practice Pavilion (ADR 0020, docs/proposals/w1-yard-adaptive.md §3, §4,
 * §9 and §13). Nothing new to learn: the units rebuild what the camp, the
 * library, the observatory and the cottage taught, as one project. The
 * prerequisites read a check first, because all three earlier rooms are
 * built and their evidence (which counts as “meets”) almost always exists.
 */
const YARD: StudyKit = {
  prerequisites: [
    { id: 'matrix-form', label: 'The matrix form in NumPy', sources: [libraryCheck('numpy'), { kind: 'skill', ...LA_SILVER }, library('independentExercise')] },
    { id: 'loss-gradients', label: 'Gradients of MSE and cross-entropy', sources: [observatoryCheck('loss-gradients'), observatory('guidedExercise')] },
    { id: 'descent', label: 'Gradient descent and the learning rate', sources: [observatoryCheck('descent'), { kind: 'skill', ...CALC_SILVER }, observatory('independentExercise')] },
    { id: 'likelihood', label: 'Maximum likelihood and losses', sources: [cottageCheck('likelihood'), { kind: 'skill', ...PROB_SILVER }, cottage('guidedExercise')] },
    { id: 'describe', label: 'Describing data', sources: [cottageCheck('describe'), cottage('guidedExercise')] },
    { id: 'bayes', label: 'Conditional probability and Bayes', sources: [cottageCheck('bayes'), cottage('guidedExercise')] },
    { id: 'framing', label: 'Framing a problem', sources: [campCheck('framing'), camp('activeReview')] },
    {
      id: 'english',
      label: 'Technical English',
      sources: [observatoryCheck('speaking'), cottageCheck('listen-explain'), libraryCheck('math-reading'), observatory('englishPractice'), cottage('englishPractice'), library('englishPractice')],
    },
  ],
  units: [
    {
      id: 'forward',
      title: 'The model and its forward pass',
      text: 'A linear model on n examples and d features is ŷ = Xw + b: X is n × d, w holds d weights, and b is one number added to every row. Standardise each feature first, with the training set’s mean and standard deviation only: z = (x − μ) / σ. On the Concrete data (1,030 mixes, 8 features, strength in MPa), write predict(X, w, b) as one line of NumPy, check that its shape is (n,), and check one row by hand.',
      step: 'practicalChallenge',
      intro: true,
      needs: ['matrix-form'],
      skimWith: LA_SILVER,
      reinforce: 'First go back to the library’s matrix form: put the camp’s six examples in a 6 × 1 matrix and compute every prediction with one NumPy expression. Then add a second feature column.',
      stretch: 'Fold the bias in as a column of ones, so Xw + b = X̃w̃, and say why you will still leave that weight out of the L2 penalty in Part 4.',
    },
    {
      id: 'mse-by-hand',
      title: 'MSE and its gradient, checked by hand',
      text: 'J = (1/n)·Σ(ŷᵢ − yᵢ)², with ∇w J = (2/n)·Xᵀ(ŷ − y) and ∂J/∂b = (2/n)·Σ(ŷᵢ − yᵢ). Check it by hand on two examples, x = (1, 2) and y = (1, 3), at w = 0 and b = 0: ∂J/∂w = −7 and ∂J/∂b = −4. Then check your NumPy gradient with central differences, (J(w + εeⱼ) − J(w − εeⱼ)) / 2ε with ε = 1e-5: the relative error should be under 1e-4.',
      step: 'practicalChallenge',
      needs: ['loss-gradients'],
      skimWith: CALC_SILVER,
      reinforce: 'First redo the observatory’s gradient for one example, 2(ŷ − y)·x, then average it over the two examples above, then write the average as Xᵀ(ŷ − y).',
      stretch: 'Make the check a function you can reuse for any loss, and use it again on the cross-entropy in Part 2.',
    },
    {
      id: 'own-descent',
      title: 'Your own descent loop: scaling, rate, stopping',
      text: 'The loop is w ← w − α·∇w J and b ← b − α·∂J/∂b. Three choices are yours. The scale: standardised features, from the training set only. The rate α: try 0.001, 0.01, 0.1 and 1, and plot the loss per step. When to stop: a step limit and a tolerance on the change in loss, both settled on the training set. Then compare the weights you reach with np.linalg.lstsq on the same standardised data.',
      step: 'practicalChallenge',
      needs: ['descent'],
      reinforce: 'First run the observatory’s descent again on the camp’s six examples with one parameter, and name each line of the loop. Then add the second parameter.',
      stretch: 'Run it on the raw, unscaled features with the largest rate that does not diverge, count the steps to the same loss, and explain the difference with the observatory’s Contour Table.',
    },
    {
      id: 'reading-weights',
      title: 'Reading the parameters',
      text: 'With standardised features, a weight is the change in the prediction for one standard deviation more of that feature, the others held still. Rank Concrete’s eight weights, then refit without the largest one and see which feature takes its place. Two features that move together share their weight unpredictably, and a large weight is not a cause.',
      step: 'practicalChallenge',
      needs: ['matrix-form'],
      reinforce: 'First compute by hand the prediction of a two-feature model for one row, and say what doubling one weight does to it.',
      stretch: 'Refit on five bootstrap resamples of the training set and report the spread of each weight: which ones can you trust?',
    },
    {
      id: 'sigmoid-decision',
      title: 'Scores to probabilities: sigmoid and the decision',
      text: 'Logistic regression scores z = Xw + b and turns the score into a probability, p = σ(z) = 1 / (1 + e⁻ᶻ). Compute it stably: 1 / (1 + e⁻ᶻ) when z ≥ 0, and eᶻ / (1 + eᶻ) when z < 0. The model gives probabilities; a decision needs a threshold t: say yes when p ≥ t. At t = 0.5 the boundary is where z = 0.',
      step: 'practicalChallenge',
      needs: ['likelihood'],
      reinforce: 'First recall the cottage’s Bernoulli, P(y) = pʸ(1 − p)^(1 − y). Then compute σ(0), σ(2) and σ(−2) by hand: 0.5, 0.881 and 0.119.',
      stretch: 'Plot σ(z) and its derivative σ(z)(1 − σ(z)), and show why the naive 1 / (1 + np.exp(-z)) overflows at z = −1000.',
    },
    {
      id: 'bce-from-scratch',
      title: 'Cross-entropy from the likelihood, and its gradient',
      text: 'Binary cross-entropy is the Bernoulli negative log-likelihood, averaged: J = −(1/n)·Σ[yᵢ log pᵢ + (1 − yᵢ) log(1 − pᵢ)]. Written with the score it is stable: J = (1/n)·Σ[log(1 + e^zᵢ) − yᵢzᵢ], in NumPy np.mean(np.logaddexp(0, z) - y * z). Its gradient is (1/n)·Xᵀ(p − y) for w and (1/n)·Σ(pᵢ − yᵢ) for b: prediction minus target again, without the 2. Check it with finite differences.',
      step: 'practicalChallenge',
      needs: ['likelihood', 'loss-gradients'],
      reinforce: 'First write −log P(y) for one example with p = 0.8, for y = 1 and for y = 0. Then differentiate it with respect to z, using σ′ = σ(1 − σ).',
      stretch: 'Show that log(1 + eᶻ) − yz equals the usual cross-entropy for y = 0 and y = 1, and why it never takes the log of zero.',
    },
    {
      id: 'sealed-chest',
      title: 'Train, validation, test: the sealed chest',
      text: 'Split once, first, with a recorded seed: for example 60% train, 20% validation and 20% test. Everything learnt from data — the means and spreads for scaling, the degree, λ, the threshold, when to stop — comes from the training set and is chosen on validation. The test set is the sealed chest: open it once, at the end, and write down the date. A number you tuned on is no longer an estimate of how the model generalises.',
      step: 'practicalChallenge',
      needs: ['framing'],
      reinforce: 'First frame the project as at the camp: the inputs, the target, and how you would know the model is good. Then say in one line what each of the three sets is for.',
      stretch: 'Find one way leakage could enter your project (scaling on all the data, a duplicate row in two sets, a column known only after the outcome) and show its effect by doing it wrong on purpose — on validation, never on the test set.',
    },
    {
      id: 'honest-metrics',
      title: 'Metrics that tell the truth',
      text: 'A number without a baseline is a rumour. For regression, compare the MSE with predicting the training mean, and report R² = 1 − SS_res / SS_tot. For classification, start from the confusion matrix: accuracy = (TP + TN) / N, precision = TP / (TP + FP), recall = TP / (TP + FN). With 2 positives in 40, always saying no scores 95% accuracy and 0% recall. Choose the threshold on validation from what each error costs: cost = c_FP·FP + c_FN·FN.',
      step: 'practicalChallenge',
      needs: ['describe', 'bayes'],
      reinforce: 'First go back to the cottage’s Parcel Map: precision is P(fraud | flag) and recall is P(flag | fraud). Then fill the confusion matrix for 2 positives in 40 when the model always says no.',
      stretch: 'With calibrated probabilities the cheapest threshold is t* = c_FP / (c_FP + c_FN): with a false negative five times as costly, about 0.17. Check whether your probabilities are calibrated before you use it.',
    },
    {
      id: 'complexity',
      title: 'Complexity against generalisation, and an L2 brake',
      text: 'Fit polynomials of rising degree to one feature (Concrete’s age against strength): build the powers from the standardised x, standardise each column again with training statistics, and plot the train and validation MSE by degree. The training error keeps falling; the validation error falls, then rises: that is overfitting. Then add an L2 brake, J = (1/n)·‖Xw + b − y‖² + λ‖w‖², with gradient (2/n)·Xᵀ(ŷ − y) + 2λw and b not penalised. Search λ in {0, 1e-4, 1e-3, 1e-2, 1e-1, 1} together with the degree: the lowest validation MSE wins, and a tie goes to the larger λ. Google’s crash-course page on L2 regularisation (developers.google.com/machine-learning/crash-course/overfitting/regularization) shows the same brake.',
      step: 'practicalChallenge',
      needs: ['descent'],
      reinforce: 'First take the observatory’s descent and add 2λw to the gradient of one weight. Run it with λ = 0 and λ = 1 and compare where w ends.',
      stretch: 'Replace the single validation set with 5-fold cross-validation on the training data, and compare the degree it picks and its spread across the folds.',
    },
    {
      id: 'defend-it',
      title: 'Defend your model in English',
      text: 'Five minutes in English: the problem, the model, how you validated it, and why you chose it. Use baseline, validation set, held-out test set, overfitting, regularisation, threshold, precision, recall and trade-off. End with one limitation. Then ask the panel prompt at the Speaker’s Stand for two hard questions, and answer them without notes.',
      step: 'englishPresentation',
      needs: ['english'],
      reinforce: 'First record one minute on your baseline and how far your model beats it, and note where you hesitated.',
      stretch: 'Give a two-minute version for a product manager: what the model decides, how often it is wrong and what that costs, without the words “loss” or “gradient”.',
    },
  ],
  warmup: {
    intro: 'Five quick questions, on paper, before you build. Check each answer honestly. If all five are right, the first two units are yours to skim today.',
    questions: [
      { q: 'X is 100 × 3, w has 3 entries and b is a number. What is the shape of Xw + b, and what happens to b?', a: '(100,): b is broadcast, added to every row.' },
      { q: 'Predictions (3, 5) against targets (2, 7): what is the MSE?', a: 'The errors are 1 and −2, so (1 + 4) / 2 = 2.5.' },
      { q: 'Write the gradient of the MSE with respect to w in matrix form.', a: '(2/n) Xᵀ(ŷ − y).' },
      { q: 'One feature, x = (1, 2), y = (1, 3), at w = 0 and b = 0: what are ∂J/∂w and ∂J/∂b for the MSE?', a: 'ŷ − y = (−1, −3), so ∂J/∂w = (2/2)(−1 − 6) = −7 and ∂J/∂b = (2/2)(−4) = −4.' },
      { q: 'Why standardise the features before gradient descent, and with which statistics?', a: 'Features on different scales stretch the loss into a narrow valley, where no single rate suits every direction; standardising rounds it. With the training set’s mean and spread only.' },
    ],
    level: 'silver',
  },
  datasets: {
    intro: 'Bring your own dataset if it meets the checklist, or take the default pair: Concrete for Parts 1 and 4, Breast Cancer Wisconsin for Part 2.',
    criteria: [
      'An open licence stated at the source (CC BY 4.0 or CC0), cited with its DOI.',
      'Between 300 and 20,000 rows, and 4 to 30 numeric features.',
      'A documented target: continuous for Part 1, yes/no for Part 2.',
      'No missing values, or their handling documented and fitted on the training set only.',
      'A baseline you can compute: the mean, or the majority class.',
      'No obvious leakage: no IDs, no columns known only after the outcome, no duplicates across the splits; with dates, split by time or say why not.',
      'Your NumPy gradient descent converges in seconds on standardised features.',
    ],
    items: [
      { name: 'Concrete Compressive Strength', role: 'Default for Parts 1 and 4', rows: 1030, features: 8, target: 'compressive strength (MPa)', licence: CC_BY, doi: '10.24432/C5PK67', url: 'https://archive.ics.uci.edu/dataset/165/concrete+compressive+strength', citation: 'Yeh, I. (1998). UCI Machine Learning Repository.', note: 'For Part 4, plot age against strength first: the curve is what makes a polynomial worth trying.' },
      { name: 'Breast Cancer Wisconsin (Diagnostic)', role: 'Default for Part 2', rows: 569, features: 30, target: 'diagnosis: malignant or benign', licence: CC_BY, doi: '10.24432/C5DW2B', url: 'https://archive.ics.uci.edu/dataset/17/breast+cancer+wisconsin+diagnostic', citation: 'Wolberg, W., Mangasarian, O., Street, N. and Street, W. (1993). UCI Machine Learning Repository.', note: 'Drop the ID column. A missed malignancy costs more than a false alarm, which is why the threshold matters. A teaching exercise, not a clinical tool.' },
      { name: 'Real Estate Valuation', role: 'Alternative for regression', rows: 414, features: 6, target: 'house price per unit area', licence: CC_BY, doi: '10.24432/C5J30W', url: 'https://archive.ics.uci.edu/dataset/477/real+estate+valuation+data+set', citation: 'Yeh, I. (2018). UCI Machine Learning Repository.', note: 'It has a transaction date: split by time, or say why a random split is fair.' },
      { name: 'Banknote Authentication', role: 'Alternative for classification', rows: 1372, features: 4, target: 'genuine or forged', licence: CC_BY, doi: '10.24432/C55P57', url: 'https://archive.ics.uci.edu/dataset/267/banknote+authentication', citation: 'Lohweg, V. (2012). UCI Machine Learning Repository.' },
      { name: 'Wine Quality', role: 'Alternative for both', rows: 4898, features: 11, target: 'quality score, 0 to 10', licence: CC_BY, doi: '10.24432/C56S3T', url: 'https://archive.ics.uci.edu/dataset/186/wine+quality', citation: 'Cortez, P., Cerdeira, A., Almeida, F., Matos, T. and Reis, J. (2009). UCI Machine Learning Repository.', note: 'A yes/no target comes from a cut on the score: justify where you cut. The row count is the one the page gives.' },
    ],
    checked: 'Licences, sizes and “no missing values” as stated on each UCI page, checked on 2026-12-04. Class balances are not on the pages: measure them when you load the data.',
  },
  guardian: W1_GUARDIAN,
  bench: {
    data: CURVE_DATA,
    errorCap: 0.6,
    stations: [
      { id: 'fit', label: 'Fit', text: 'The training ground: twelve measurements and a polynomial of the degree you pick, fitted to them alone. Watch the training error as the degree climbs.' },
      { id: 'choose', label: 'Choose', text: 'The ring: twelve more measurements the fit never saw. Pick the degree, and an L2 brake λ, by the validation error — then commit to one choice.' },
      { id: 'test', label: 'Open the chest', text: 'The sealed chest: twelve measurements kept apart. Break the seal once, for the choice you committed, and read the score you will report.' },
    ],
    text: {
      fit: 'Training error only falls as the degree climbs. It can only tell you how well the curve memorised these twelve points.',
      choose: 'Validation error falls, then climbs: past a point, more degree means more memorising. The brake λ holds ‖w‖ down and pulls a high degree back.',
      seal: 'This number is spent: it belongs to the choice above and is never recomputed. Explore all you like now — it is no longer a test.',
      fresh: 'In a real project you rarely get fresh data. Here, once, you may ask for a second chest for your current choice.',
      tuned: 'Had you chosen on the chest itself, it would have flattered that choice: a chest it never saw tells the truth.',
      visit: 'Each visit is a new study: the chest is sealed again when you come back. In your project, the test set is opened once — and your report says when.',
    },
    reference: { title: 'Google for Developers — Overfitting: L2 regularization', url: 'https://developers.google.com/machine-learning/crash-course/overfitting/regularization', kind: 'course', note: 'How an L2 penalty on the weights trades training fit for generalisation, and how the regularisation rate changes the model.' },
  },
  gate: {
    balanced: {
      positives: [0.95, 0.92, 0.88, 0.85, 0.81, 0.78, 0.74, 0.71, 0.68, 0.64, 0.61, 0.58, 0.55, 0.52, 0.47, 0.43, 0.38, 0.33, 0.27, 0.18],
      negatives: [0.82, 0.73, 0.66, 0.59, 0.54, 0.49, 0.45, 0.42, 0.39, 0.35, 0.31, 0.28, 0.25, 0.22, 0.19, 0.16, 0.13, 0.1, 0.07, 0.04],
    },
    imbalanced: {
      positives: [0.81, 0.44],
      negatives: [0.82, 0.73, 0.66, 0.59, 0.54, 0.49, 0.45, 0.42, 0.39, 0.35, 0.31, 0.28, 0.25, 0.22, 0.19, 0.16, 0.13, 0.1, 0.07, 0.04, 0.3, 0.26, 0.24, 0.21, 0.17, 0.15, 0.12, 0.11, 0.09, 0.08, 0.06, 0.05, 0.04, 0.03, 0.03, 0.02, 0.02, 0.01],
    },
    costs: [
      { id: 'equal', label: 'Equal costs', fp: 1, fn: 1 },
      { id: 'miss', label: 'A miss costs 5×', fp: 1, fn: 5 },
    ],
    thresholds: [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95],
    stations: [
      { id: 'balanced', label: 'Twenty and twenty', text: 'A model gave each of forty examples a probability of being positive: twenty really are, twenty are not. The gate says yes when p ≥ t. Move t and count what gets through.' },
      { id: 'imbalanced', label: 'Two in forty', text: 'The same model on a rarer problem: two positives among forty. Before you move anything, read the first row.' },
    ],
    text: {
      balanced: 'Lower the gate and you catch more positives, and let more negatives through. No threshold is right on its own: the costs decide.',
      imbalanced: 'Always saying no is 95% accurate and finds nothing. On a rare class, accuracy hides the misses: read recall and precision.',
      cost: 'With a miss five times as costly, the cheapest gate sits much lower: you accept false alarms to stop the misses.',
      bridge: 'At the cottage, the Parcel Map held recall and the false-positive rate still and moved the base rate. Here the threshold moves them both, and the cost of each mistake decides where to stop.',
    },
    reference: { title: 'Google for Developers — Thresholds and the confusion matrix', url: 'https://developers.google.com/machine-learning/crash-course/classification/thresholding', kind: 'course', note: 'How a threshold turns probabilities into decisions, and the four cells of the confusion matrix.' },
  },
  tutor: [
    'Lead me through each derivation instead of giving it to me, and never hand me finished code: review the code I write.',
    'Never suggest scikit-learn or another ML library for the model itself: NumPy only. np.linalg.lstsq and finite differences are allowed, as checks.',
    'Ask me to check every gradient numerically before I trust it.',
    'Keep asking me: “What is your baseline?” and “When did you open the test set?”',
  ],
};

const ML_BRONZE = { skill: 'machine-learning', level: 'bronze' } as const;
const LA_GOLD = { skill: 'linear-algebra', level: 'gold' } as const;

/**
 * The Standing Stones (ADR 0021, docs/proposals/w1-stones-adaptive.md): k-means
 * from scratch on unlabelled data, and reading its groups without inventing
 * meaning. Nothing here depends on the yard.
 */
const STONES: StudyKit = {
  prerequisites: [
    { id: 'framing', label: 'Framing a problem', sources: [campCheck('framing'), { kind: 'skill', ...ML_BRONZE }, camp('activeReview')] },
    { id: 'vectors', label: 'Vectors, distances and similarity', sources: [libraryCheck('similarity'), { kind: 'skill', ...LA_SILVER }] },
    { id: 'describe', label: 'Describing data', sources: [cottageCheck('describe'), { kind: 'skill', ...PROB_BRONZE }, cottage('guidedExercise')] },
    { id: 'descent', label: 'Gradient descent', sources: [observatoryCheck('descent'), { kind: 'skill', ...CALC_SILVER }] },
    { id: 'english', label: 'Technical English', sources: [libraryCheck('math-reading'), campCheck('glossary'), library('englishPractice'), camp('englishPractice')] },
  ],
  units: [
    {
      id: 'no-answers',
      title: 'No answers to learn from',
      text: 'At the camp you sorted cards into supervised and unsupervised. Here there is no label at all: only the inputs. Clustering proposes groups of examples that lie close together, and a proposal is a hypothesis about the data, not an answer. Nobody can tell you the groups are right; you can only show they are useful, stable, and honest about what they miss.',
      step: 'activeReview',
      intro: true,
      needs: ['framing'],
      stretch: 'Name a problem from your own work where you have no labels, and say what a useful group would let you do that you cannot do now.',
    },
    {
      id: 'pebbles-as-vectors',
      title: 'Pebbles as vectors',
      text: 'Each example is a vector of features, and how alike two examples are is the distance between their vectors. Two customers spend (12, 3) and (4, 9) thousand on fresh food and milk: the Euclidean distance is √((12 − 4)² + (3 − 9)²) = √(64 + 36) = 10. In NumPy, the distances from every point to every centre come from one broadcast: np.linalg.norm(X[:, None, :] − C[None, :, :], axis=2) has shape (n, k).',
      step: 'activeReview',
      needs: ['vectors'],
      skimWith: LA_GOLD,
      reinforce: 'First compute by hand the distance between (1, 2) and (4, 6), then write it as np.linalg.norm(a − b) and check you get 5.',
      stretch: 'Write the squared distances without the (n, k, d) array, from ‖x‖² − 2x·c + ‖c‖², and compare the memory both use on 100,000 points.',
    },
    {
      id: 'scale',
      title: 'Scale decides the distance',
      text: 'A distance adds the features’ differences, so the feature with the largest numbers decides it. Spending in euros (0 to 100,000) swamps a count of visits (0 to 10). Standardise each feature first, z = (x − μ) / σ, so each counts in standard deviations. With whose statistics? The data you cluster, computed once and kept: a new point is scaled with the same μ and σ before it is assigned. A strongly skewed feature (most customers spend little, a few spend a lot) is often logged first, log(1 + x), then standardised.',
      step: 'activeReview',
      needs: ['describe'],
      skimWith: PROB_BRONZE,
      reinforce: 'Standardise four values by hand: 2, 4, 4 and 6. The mean is 4 and the standard deviation (dividing by n, as np.std does) is √2 ≈ 1.41, so the z-scores are −1.41, 0, 0 and 1.41.',
    },
    {
      id: 'assign-move',
      title: 'Assign, then move',
      text: 'K-means (Lloyd’s algorithm) repeats two steps. Assign: each point goes to its nearest centre. Move: each centre goes to the mean of its points. Six pebbles on a line, 1, 2, 3, 8, 9 and 10, with centres starting at 1 and 4. Assign: {1, 2} and {3, 8, 9, 10}. Move: 1.5 and 7.5. Assign: {1, 2, 3} and {8, 9, 10}. Move: 2 and 9. Assign again: nothing changes, so it has converged. Before each step, predict which points will change side.',
      step: 'activeReview',
      needs: ['vectors'],
      reinforce: 'First find the mean of (1, 2), (3, 4) and (5, 0) by hand, (3, 2), and say why the mean is the point that minimises the summed squared distance to them.',
      stretch: 'Run the same six pebbles from centres 1 and 2, and from 9 and 10: do they reach the same groups?',
    },
    {
      id: 'inertia-restarts',
      title: 'Inertia and restarts',
      text: 'The inertia is the summed squared distance from each point to its centre, Σ‖xᵢ − c(i)‖². On the six pebbles, measured after every assign and every move, it goes 79, 29.5, 11.5 and 4. It can never rise: assigning to the nearest centre can only shorten each distance, and moving a centre to the mean is the best place for it. So k-means always stops, but where it stops depends on the start: a local minimum, not the best one. Run it from several starts and keep the lowest inertia. Spreading the first centres apart (k-means++) helps; it is still a heuristic.',
      step: 'activeReview',
      needs: ['vectors'],
      reinforce: 'First compute the inertia of the six pebbles with centres 1.5 and 7.5 and the groups {1, 2} and {3, 8, 9, 10}: 0.25 + 0.25 + 20.25 + 0.25 + 2.25 + 6.25 = 29.5.',
      stretch: 'Show that k-means is coordinate descent on the inertia: the assignment minimises it over the groups with the centres fixed, the move minimises it over the centres with the groups fixed. Why can this not get stuck in a cycle?',
    },
    {
      id: 'choosing-k',
      title: 'Choosing K',
      text: 'K is yours to choose, and the inertia cannot choose it: it always falls as K rises, and reaches 0 when every point is its own group. Plot it against K and look for an elbow, where adding a group stops paying. The silhouette of a point is s = (b − a) / max(a, b), where a is its mean distance to its own group and b to the nearest other group: with a = 2 and b = 6, s ≈ 0.67. The mean silhouette runs from −1 to 1. Neither number decides alone; your argument does, and a K that moves when you change the seed is a warning.',
      step: 'activeReview',
      needs: ['describe'],
      reinforce: 'First compute the silhouette by hand for a point with a = 3 and b = 4 (0.25), and one with a = 4 and b = 3 (−0.25): what does the sign say?',
      stretch: 'Compute the silhouette of every point in NumPy from the distance matrix, and match sklearn.metrics.silhouette_score.',
    },
    {
      id: 'reading',
      title: 'Reading the groups',
      text: 'Read a group by its feature means, in the original units, before you give it a name; and keep the name as a hypothesis. K-means draws straight boundaries halfway between centres, so it fails on rings and moons, on groups of very different sizes or spreads, and outliers pull the centres. A group is not a category: when a hidden label exists, compare them and explain the difference without forcing a match. Then say what your groups cannot tell you.',
      step: 'explainWithoutNotes',
      needs: ['framing'],
      reinforce: 'First take the camp’s framing again: the inputs, and what nobody labelled. Then read two made-up group means and say what you would want to check before naming them.',
      stretch: 'Run DBSCAN (from scikit-learn) on the two rings where k-means failed, and explain in a paragraph why a density-based method sees them.',
    },
  ],
  warmup: {
    intro: 'Four quick questions, on paper, before the stones. Check each answer honestly. If all four are right, the unit on scale is yours to skim today.',
    questions: [
      { q: 'What is the Euclidean distance between (1, 2) and (4, 6)?', a: '√(3² + 4²) = 5.' },
      { q: 'Heights have a mean of 170 cm and a standard deviation of 10 cm. What is the z-score of 185 cm?', a: '(185 − 170) / 10 = 1.5.' },
      { q: 'Two features, unscaled: yearly income in euros (0 to 100,000) and age in years (18 to 90). Which one decides the Euclidean distance between two people?', a: 'The income: its differences are thousands of times larger, so the age barely counts until both are scaled.' },
      { q: 'What is the mean of the points (1, 2), (3, 4) and (5, 0)?', a: '(3, 2).' },
    ],
    level: 'bronze',
  },
  datasets: {
    intro: 'Bring your own dataset if it meets the checklist, or take the default: Wholesale customers, for Parts 2 to 4. Part 1 and the failure case use 2D points you generate yourself.',
    criteria: [
      'An open licence stated at the source (CC BY 4.0 or CC0), cited with its DOI.',
      'Between 100 and 20,000 rows, and 3 to 20 numeric features.',
      'A label you can hide: kept out of the clustering, and used only in Part 4.',
      'No missing values, or their handling documented.',
      'No IDs or columns that only repeat another one.',
      'Your NumPy k-means runs in seconds with several restarts.',
    ],
    items: [
      { name: 'Wholesale customers', role: 'Default for Parts 2 to 4', rows: 440, features: 6, target: 'Channel and Region, hidden until Part 4', licence: CC_BY, doi: '10.24432/C5030X', url: 'https://archive.ics.uci.edu/dataset/292/wholesale+customers', citation: 'Cardoso, M. (2013). UCI Machine Learning Repository.', note: 'The page lists Channel among the features and Region as the target: leave both out and cluster on the six spending columns. Spending is skewed: try log(1 + x) before standardising.' },
      { name: 'Seeds', role: 'Alternative', rows: 210, features: 7, target: 'variety of wheat (three kinds), hidden', licence: CC_BY, doi: '10.24432/C5H30K', url: 'https://archive.ics.uci.edu/dataset/236/seeds', citation: 'Charytanowicz, M., Niewczas, J., Kulczycki, P., Kowalski, P. and Lukasik, S. (2010). UCI Machine Learning Repository.', note: 'Seven measurements of each kernel. Three known varieties make a fair test of “a group is not a category”.' },
      { name: 'Wine', role: 'Alternative', rows: 178, features: 13, target: 'cultivar (three kinds), hidden', licence: CC_BY, doi: '10.24432/C5PC7J', url: 'https://archive.ics.uci.edu/dataset/109/wine', citation: 'Aeberhard, S. and Forina, M. (1992). UCI Machine Learning Repository.', note: 'Thirteen features on very different scales (proline in the hundreds, hue near 1): without standardising, one feature decides everything.' },
    ],
    checked: 'Licences, sizes and DOIs as stated on each UCI page, checked on 2026-12-04. The Seeds page gives no feature count in its table; its description lists the seven measurements.',
  },
  ring: {
    data: STONES_DATA.ring,
    stations: [
      { id: 'step', label: 'Step', text: 'Three markers on sixty pebbles. Assign: each pebble takes the colour of its nearest marker. Move: each marker goes to the mean of its colour. Then again, until nothing changes.' },
      { id: 'starts', label: 'Starts', text: 'Four ways to place the same three markers. Each runs to the end on its own; compare where they stop.' },
      { id: 'outlier', label: 'Outlier', text: 'One pebble lies far from the rest. Put it on the ring and run the first start again.' },
    ],
    text: {
      predict: 'Before you assign: which pebbles will change colour?',
      never: 'The inertia never rose: an assignment can only shorten each distance, and a move puts each marker at the best place for its pebbles.',
      converged: 'Nothing changed colour: k-means has converged. It cannot go lower from here — which is not the same as the best grouping.',
      starts: 'Every start stops, but not in the same place: k-means finds a local minimum. So run it from several starts and keep the lowest inertia. Spreading the first markers apart (k-means++) helps, without a guarantee.',
      outlier: 'The mean listens to every pebble, so a single far one pulls its marker away from its group. Look for outliers before you cluster, and say what you did with them.',
    },
    reference: { title: 'Google for Developers — Clustering', url: 'https://developers.google.com/machine-learning/clustering', kind: 'course', note: 'The official short course: what clustering is for, preparing and scaling features, k-means and its limits.' },
  },
  lens: {
    scale: STONES_DATA.scale,
    chooseK: { points: STONES_DATA.ring.points, centres: STONES_DATA.chooseK.centres },
    rings: STONES_DATA.rings,
    stations: [
      { id: 'scale', label: 'Scale', text: 'Fifty stones, measured in height (cm) and weathering (0 to 1). Ask for two groups, in raw units and standardised.' },
      { id: 'k', label: 'Choose K', text: 'The Sorting Ring’s sixty pebbles, grouped with K from 1 to 8. Read the inertia and the silhouette, then argue for a K.' },
      { id: 'shapes', label: 'Shapes and names', text: 'Two rings, one inside the other. Ask k-means for two groups, then reveal what nobody told it.' },
    ],
    text: {
      raw: 'In raw units a difference of 100 cm swamps any difference in weathering: height decides the groups alone.',
      standard: 'Standardised, each feature counts in standard deviations, and the worn and the fresh stones appear. Whose mean and spread? Those of the stones you group, kept to scale any new one.',
      k: 'The inertia only falls as K rises, so it cannot choose K alone: look for where adding a group stops paying. The silhouette is highest where groups are tight and apart. Neither knows what a group means: that argument is yours.',
      shapes: 'K-means draws a straight boundary halfway between two markers, so it cuts both rings in half. By its own measure it did well; its groups are just not the rings.',
      reveal: 'These are the rings. Methods based on density, such as DBSCAN, follow shapes like these; k-means cannot. A group is a hypothesis: read its means before you name it.',
    },
    reference: { title: 'scikit-learn User Guide — Clustering', url: 'https://scikit-learn.org/stable/modules/clustering.html', kind: 'docs', note: 'Its first figure runs ten algorithms on the same shapes, rings included: see where k-means fails and density-based methods do not.' },
  },
  tutor: [
    'Lead me through each step instead of giving it to me, and never hand me finished code: review the code I write.',
    'Before every run, ask me to predict what will happen: “Which points will move?”',
    'Never suggest scikit-learn for k-means itself: NumPy only. scikit-learn is allowed only to check my results.',
    'Ask me for an argument for every choice of feature and of K.',
    'Never let me name a group before I have read its feature means.',
    'With every conclusion, ask me for one limitation.',
  ],
};

const ML_SILVER = { skill: 'machine-learning', level: 'silver' } as const;
const yardCheck = (check: string): Source => ({ kind: 'check', node: 'w1-yard', check });
const yard = (activity: ActivityKind): Source => ({ kind: 'evidence', node: 'w1-yard', activity });

/**
 * The Guardian's Gate (ADR 0022, docs/proposals/w1-guardian-adaptive.md §3,
 * §4, §9, §11 and §12). Nothing new is taught: each unit reviews one of the
 * rubric's criteria, resting on the checks of the rooms that taught it, and
 * a weak check sends the learner back to that room. Every source is a check
 * first, then a skill, then the evidence the check reads.
 */
const LG = GUARDIAN_DATA.ledger;
const f2 = (v: number) => v.toFixed(2);
const f3 = (v: number) => v.toFixed(3);

/** The Reckoning Tablets: the generated lists, and where each kind of problem was taught. */
const GUARDIAN_TABLETS: Tablets = {
  lists: GUARDIAN_DATA.tablets,
  kinds: [
    { kind: 'matmul', label: 'a matrix product', taught: 'the Great Library' },
    { kind: 'det', label: 'a determinant', taught: 'the Great Library' },
    { kind: 'chain', label: 'the chain rule', taught: 'the Observatory’s Great Telescope' },
    { kind: 'gradient', label: 'a gradient', taught: 'the Observatory’s Contour Table' },
    { kind: 'descent', label: 'a descent step', taught: 'the Observatory’s Contour Table' },
    { kind: 'bayes', label: 'Bayes with a base rate', taught: 'the Cottage’s Parcel Map' },
    { kind: 'expectation', label: 'an expectation', taught: 'the Cottage’s Tally Board' },
    { kind: 'variance', label: 'a variance', taught: 'the Cottage’s Tally Board' },
    { kind: 'likelihood', label: 'a likelihood', taught: 'the Cottage’s Tally Board' },
    { kind: 'norm', label: 'a norm', taught: 'the Great Library' },
  ],
  minutes: 20,
  text: {
    intro: 'Ten problems, one of each kind the Guardian asks you to solve. Work on paper, type each answer, then check the whole list. No formula is shown until the end.',
    paper: 'Fractions such as 3/4 and decimals with a point or a comma are accepted. Give the decimals asked for.',
    done: 'For every miss, go back to where it was taught and redo it on paper; only then copy the line.',
    evidence: 'Paste it into the fight’s evidence for the solve criterion.',
  },
  reference: { title: 'Mathematics for Machine Learning (Deisenroth, Faisal, Ong)', url: 'https://mml-book.github.io/', kind: 'book', note: 'Free, with exercises at the end of each chapter: linear algebra, vector calculus and probability, for more problems of every kind.' },
};

/** The Flawed Ledger: three reports, their planted flaws, and the numbers the generator computed. */
const GUARDIAN_LEDGER: Ledger = {
  flaws: [
    { id: 'target-leak', label: 'The target leaks in', why: 'A feature known only after the outcome: the model reads the answer.' },
    { id: 'scaler-before-split', label: 'Preprocessing fitted before the split', why: 'The scaler saw the test rows: fit it on the training rows only, and apply it to the rest.' },
    { id: 'chosen-on-test', label: 'A choice made on the test set', why: 'What chose the model can no longer judge it: choose on validation and open the test once.' },
    { id: 'accuracy-imbalanced', label: 'Accuracy where a class is rare', why: 'Compare it with always saying the majority class, and report recall and precision.' },
    { id: 'random-split-time', label: 'A random split of data in time', why: 'The future leaks into training: train on the past and test on what follows.' },
    { id: 'duplicates', label: 'The same rows in training and test', why: 'A copied row tests memory, not generalisation.' },
  ],
  reports: [
    {
      id: 'leaky-clinic',
      title: 'The leaky clinic',
      setting: 'A clinic wants to flag a condition at the first visit.',
      lines: [
        { text: `Data: ${LG.clinic.n} patient records, ${LG.clinic.positives} of them with the condition.` },
        { text: 'Features: age, a blood marker, and treatment_started — whether treatment has begun.', flaw: 'target-leak' },
        { text: `All ${LG.clinic.n} rows were standardised to mean 0 and standard deviation 1, then split at random: ${LG.clinic.train} for training, ${LG.clinic.test} for testing.`, flaw: 'scaler-before-split' },
        { text: 'Model: logistic regression, trained by gradient descent for 300 steps.' },
        { text: 'The threshold was left at 0.5, and the test set was opened once, at the end.' },
        { text: `Reported: accuracy ${f2(LG.clinic.reported)} on the ${LG.clinic.test} test patients.` },
      ],
      numbers: [{ label: 'Test accuracy', reported: LG.clinic.reported, honest: LG.clinic.honest, better: 'higher' }],
      verdict: `treatment_started is recorded after the diagnosis, so the model reads the answer: without it, the same model scores ${f2(LG.clinic.honest)}. Fitting the scaler on the training rows alone took the score from ${f2(LG.clinic.reported)} to ${f2(LG.clinic.scalerFixed)} — a small leak at this size, and still a look at the test set. Always saying “healthy” scores ${f2(LG.clinic.majority)}.`,
    },
    {
      id: 'tuned-chest',
      title: 'The tuned chest',
      setting: 'The Practice Pavilion’s curve, fitted again and reported by someone in a hurry.',
      lines: [
        { text: `Data: the Curve Bench’s measurements — ${CURVE_DATA.train.x.length} for training, ${CURVE_DATA.validation.x.length} for validation and a chest of ${LG.chest.chestSize}.` },
        { text: `Polynomials of degree 1 to ${CURVE_DATA.degrees.length} were fitted on the training points, each with λ in {${CURVE_DATA.lambdas.join(', ')}}.` },
        { text: `Each of the ${CURVE_DATA.degrees.length * CURVE_DATA.lambdas.length} models was scored on the chest, and the lowest kept: degree ${LG.chest.tuned.degree}, λ = ${LG.chest.tuned.lambda}.`, flaw: 'chosen-on-test' },
        { text: `To make the chest larger, ${LG.chest.duplicates} training points were added to it: ${LG.chest.chestSize + LG.chest.duplicates} in all.`, flaw: 'duplicates' },
        { text: 'Error: the mean squared error, the same measure as in training.' },
        { text: `Reported: chest MSE ${f3(LG.chest.reported)}.` },
      ],
      numbers: [{ label: 'Chest MSE', reported: LG.chest.reported, honest: LG.chest.honest, better: 'lower' }],
      verdict: `The chest chose the model, so it no longer tests it: validation would have chosen degree ${LG.chest.honestChoice.degree}, λ = ${LG.chest.honestChoice.lambda}, which scores ${f3(LG.chest.honest)} on the clean chest. The copied training points flattered the tuned choice further (${f3(LG.chest.tunedClean)} without them). On a second chest nothing had seen, the tuned choice scores ${f3(LG.chest.tunedFresh)}.`,
    },
    {
      id: 'quiet-fraud',
      title: 'The quiet fraud',
      setting: 'A bank wants to catch card fraud from the merchant alone.',
      lines: [
        { text: `Data: ${LG.fraud.n} card payments over 12 months; ${LG.fraud.positives} of them (${((100 * LG.fraud.positives) / LG.fraud.n).toFixed(1)}%) are fraud.` },
        { text: 'The rows were shuffled and split at random: 75% for training, 25% for testing.', flaw: 'random-split-time' },
        { text: 'Model: flag a payment when its merchant had at least 3 frauds and a fraud rate of 10% or more in training.' },
        { text: 'Payments with no merchant recorded were to be dropped; there were none.' },
        { text: 'The test set was opened once, after the rule was fixed.' },
        { text: `Reported: accuracy ${f3(LG.fraud.randomAccuracy)}.`, flaw: 'accuracy-imbalanced' },
      ],
      numbers: [
        { label: 'Recall on fraud', reported: LG.fraud.randomRecall, honest: LG.fraud.timeRecall, better: 'higher' },
        { label: 'Accuracy', reported: LG.fraud.randomAccuracy, honest: LG.fraud.timeAccuracy, better: 'higher' },
      ],
      verdict: `With fraud this rare, always saying “not fraud” scores ${f3(LG.fraud.alwaysNo)}: the accuracy says almost nothing, and the report never says how many frauds were caught. The shuffle let the rule learn each ring’s merchants from the same months it was tested on. Trained on months 1–${LG.fraud.trainMonths} and tested on the months after, when the ring has moved to new merchants, it catches ${Math.round(100 * LG.fraud.timeRecall)}% of the frauds.`,
    },
  ],
  text: {
    intro: 'Three short evaluation reports. Flag each line you distrust and name its flaw; leave the sound lines alone. Then reveal.',
    synthetic: 'The numbers come from synthetic data made for these reports (the tuned chest reuses the Curve Bench’s): they show the size of each mistake here, not in every case.',
  },
  reference: { title: 'scikit-learn User Guide — Common pitfalls and recommended practices', url: 'https://scikit-learn.org/stable/common_pitfalls.html', kind: 'docs', note: 'Data leakage with real examples: preprocessing fitted before the split, and choices made with the test data.' },
};

const GUARDIAN: StudyKit = {
  prerequisites: [
    { id: 'transform', label: 'Matrices as transformations', sources: [libraryCheck('transform'), { kind: 'skill', ...LA_SILVER }, library('explainWithoutNotes')] },
    { id: 'by-hand', label: 'Matrix operations by hand', sources: [libraryCheck('by-hand'), { kind: 'skill', ...LA_SILVER }, library('guidedExercise')] },
    { id: 'gradient', label: 'The gradient as a direction', sources: [observatoryCheck('gradient'), { kind: 'skill', ...CALC_SILVER }, observatory('explainWithoutNotes')] },
    { id: 'derivatives', label: 'Derivatives and the chain rule', sources: [observatoryCheck('derivatives'), { kind: 'skill', ...CALC_SILVER }, observatory('guidedExercise')] },
    { id: 'loss-gradients', label: 'Gradients of MSE and cross-entropy', sources: [observatoryCheck('loss-gradients'), observatory('guidedExercise')] },
    { id: 'descent', label: 'Gradient descent and the learning rate', sources: [observatoryCheck('descent'), { kind: 'skill', ...CALC_SILVER }, observatory('independentExercise')] },
    { id: 'likelihood', label: 'Maximum likelihood and losses', sources: [cottageCheck('likelihood'), { kind: 'skill', ...PROB_SILVER }, cottage('guidedExercise')] },
    { id: 'bayes', label: 'Conditional probability and Bayes', sources: [cottageCheck('bayes'), { kind: 'skill', ...PROB_SILVER }, cottage('guidedExercise')] },
    { id: 'distributions', label: 'Random variables and sampling', sources: [cottageCheck('distributions'), { kind: 'skill', ...PROB_SILVER }, cottage('guidedExercise')] },
    { id: 'linear', label: 'Linear regression from scratch', sources: [yardCheck('linear'), { kind: 'skill', ...ML_SILVER }, yard('practicalChallenge')] },
    { id: 'logistic', label: 'Logistic regression from scratch', sources: [yardCheck('logistic'), { kind: 'skill', ...ML_SILVER }, yard('practicalChallenge')] },
    { id: 'evaluation', label: 'An honest evaluation', sources: [yardCheck('evaluation'), yard('practicalChallenge')] },
    { id: 'complexity', label: 'Complexity and an L2 brake', sources: [yardCheck('complexity'), yard('practicalChallenge')] },
    { id: 'report', label: 'The project report', sources: [yardCheck('report'), yard('practicalChallenge')] },
    { id: 'speaking', label: 'Explaining aloud in English', sources: [observatoryCheck('speaking'), observatory('englishPractice')] },
    { id: 'presentation', label: 'Presenting a project in English', sources: [yardCheck('presentation'), yard('englishPresentation')] },
  ],
  units: [
    {
      id: 'how-it-judges',
      title: 'How the Guardian judges',
      text: 'The Guardian asks five questions — explain, solve, implement, analyse, justify — and rates each one Not yet, Meets the bar, or Strong: could teach it. It falls when all five meet the bar, each backed by evidence of at least a few lines: a link, a number, what you did. All five strong masters it. A fight that fails costs nothing and stays in your history; read what held, prepare it in this hall, and come back. Rate yourself honestly — or ask a colleague to.',
      step: 'bossPassed',
      intro: true,
      needs: [],
      skimWith: ML_SILVER,
    },
    {
      id: 'say-it',
      title: 'Say it without notes (explain)',
      text: 'Twenty minutes in English, no notes, on how a model learns, in four blocks: matrices as transformations of the input; the gradient as the direction of steepest increase, and descent stepping against it; where a loss comes from — the negative log-likelihood, giving MSE and cross-entropy; and why models overfit, and what validation and L2 do about it. Prepare it at the Speaker’s Dais: one sentence per block first, then the whole, recorded once.',
      step: 'bossPassed',
      needs: ['transform', 'gradient', 'descent', 'likelihood', 'complexity', 'speaking'],
      reinforce: 'A check behind this is Not yet: go back to its room first — the Library for matrices, the Observatory’s Slope Scope for the gradient and its Contour Table for descent, the Cottage for likelihood, the Practice Pavilion’s Curve Bench for overfitting — and explain that one block aloud before the whole talk.',
      stretch: 'Give the talk to someone who has not studied it, and answer their questions without notes. Then cut it to five minutes without losing a block.',
    },
    {
      id: 'solve-it',
      title: 'Solve against the clock (solve)',
      text: 'With no reference open: a product of two matrices, a 2 × 2 determinant, a derivative with the chain rule, a gradient at a point and one descent step, Bayes with a base rate, an expectation and a variance, the likelihood of a coin, a norm. Paper first, then check. Twenty minutes for ten problems is the pace; every mistake is redone until it is right, and the redo is part of your evidence.',
      step: 'bossPassed',
      needs: ['by-hand', 'derivatives', 'loss-gradients', 'bayes', 'distributions'],
      reinforce: 'A check behind this is Not yet: redo that room’s exercise first — the Library’s operations by hand, the Observatory’s derivatives and loss gradients, the Cottage’s Parcel Map for Bayes and its Tally Board for distributions — then take the timed set.',
      stretch: 'Take the harder set: derive the gradient of the cross-entropy by hand, and a posterior after two pieces of evidence.',
    },
    {
      id: 'model-it',
      title: 'Model what you have not seen (implement)',
      text: 'Take a dataset you did not use in the Practice Pavilion, from the Unseen Chest or your own that meets its checklist. Split first, with a recorded seed, and seal the test set. Compute a baseline. Fit your own NumPy model — linear or logistic, as the target asks — scaled with training statistics, tuned on validation. Open the test set once, report the right metrics against the baseline, and write down when you opened it.',
      step: 'bossPassed',
      needs: ['linear', 'logistic', 'evaluation'],
      reinforce: 'A check behind this is Not yet: go back to the Practice Pavilion’s Build Bench and redo that part of the project on the same data before you take a new dataset.',
      stretch: 'Give yourself two hours, start to finish, as in the fight: time each stage and see where it goes.',
    },
    {
      id: 'find-the-flaw',
      title: 'Find the flaw (analyse)',
      text: 'An evaluation can be wrong in quiet ways: the target leaking in through a column known only afterwards; scaling or selection fitted before the split; the degree or the threshold chosen on the test set; accuracy reported where one class is rare; a random split of data that has a time order; the same rows in train and test. For each flaw, say what it does to the number reported — always too good — and how to fix it. Practise on the Flawed Ledger.',
      step: 'bossPassed',
      needs: ['evaluation', 'bayes'],
      reinforce: 'A check behind this is Not yet: go back to the Practice Pavilion’s Threshold Gate and the Cottage’s Parcel Map — precision is a conditional probability, and a rare class is a base rate.',
      stretch: 'Take a published evaluation from your own work or a blog post, and find one thing it does not tell you that you would need to trust it.',
    },
    {
      id: 'defend-it',
      title: 'Defend every choice (justify)',
      text: 'For each choice — the model, the features, the learning rate, the regularisation, the threshold, the metric — say what you chose, the number that supports it, and what you would have chosen otherwise. Then answer the hardest question: what would change your mind? A choice without a number is a preference. Practise against the examiner at the Examiner’s Table.',
      step: 'bossPassed',
      needs: ['report', 'complexity', 'presentation'],
      reinforce: 'A check behind this is Not yet: go back to the Practice Pavilion’s report and presentation, and add one number to every choice in it.',
      stretch: 'Argue for the choice you did not make, as well as you can, then say why yours still wins — or does not.',
    },
  ],
  warmup: {
    intro: 'Five quick questions, one per criterion, on paper. Check each answer honestly. If all five are right, how the Guardian judges is yours to skim today.',
    questions: [
      { q: 'Explain: in two sentences, what does a gradient tell you, and why does the learning rate matter?', a: 'It points in the direction in which the loss rises fastest, so descent steps against it. Too large a rate overshoots or diverges; too small crawls.' },
      { q: 'Solve: A = [[1, 2], [3, 4]] and v = (1, 1). What is Av? And the derivative of (3x − 1)² at x = 1?', a: 'Av = (3, 7). The derivative is 2(3x − 1)·3, which is 12 at x = 1.' },
      { q: 'Implement: a new dataset arrives. What do you do before training anything?', a: 'Split off the test set with a recorded seed and seal it, compute a baseline, and look only at the training data: types, missing values, the target’s balance.' },
      { q: 'Analyse: a fraud classifier reports 98% accuracy, and 2% of the cases are fraud. What do you ask first?', a: 'For the confusion matrix, recall and precision: always saying “no fraud” also scores 98%.' },
      { q: 'Justify: validation MSE is 4.1 for degree 3 with λ = 0, and 4.0 for degree 9 with λ = 0.01. Which do you pick, and why?', a: 'Degree 3: a difference of 0.1 on one validation split is probably noise, so the simpler model wins unless cross-validation shows degree 9 ahead every time.' },
    ],
    level: 'silver',
  },
  datasets: {
    intro: 'For the implement criterion: a dataset you did not use in the Practice Pavilion. Take a default — Airfoil Self-Noise for a regression, Rice for a classification — or bring your own that meets the checklist.',
    criteria: [
      'Not one you used in the Practice Pavilion.',
      'An open licence stated at the source (CC BY 4.0 or CC0), cited with its DOI.',
      'Between 300 and 20,000 rows, and 4 to 30 numeric features.',
      'A documented target: continuous for a regression, yes/no for a classification.',
      'No missing values, or their handling documented and fitted on the training set only.',
      'A baseline you can compute: the mean, or the majority class.',
      'No obvious leakage: no IDs, no columns known only after the outcome, no duplicates across the splits.',
    ],
    items: [
      { name: 'Airfoil Self-Noise', role: 'Default for a regression', rows: 1503, features: 5, target: 'scaled sound pressure level (dB)', licence: CC_BY, doi: '10.24432/C5VW2C', url: 'https://archive.ics.uci.edu/dataset/291/airfoil+self+noise', citation: 'Brooks, T., Pope, D. and Marcolini, M. (1989). UCI Machine Learning Repository.', note: 'Wind-tunnel measurements of aerofoil blade sections; the five inputs are on very different scales, so standardise them with training statistics.' },
      { name: 'Rice (Cammeo and Osmancik)', role: 'Default for a classification', rows: 3810, features: 7, target: 'variety: Cammeo or Osmancik', licence: CC_BY, doi: '10.24432/C5MW4Z', url: 'https://archive.ics.uci.edu/dataset/545/rice+cammeo+and+osmancik', citation: 'Cinar, I. and Koklu, M. (2019). UCI Machine Learning Repository.', note: 'Seven shape measurements of each grain, taken from images. Measure the class balance when you load it.' },
      { name: 'Combined Cycle Power Plant', role: 'Alternative for a regression', rows: 9568, features: 4, target: 'net hourly electrical energy output (MW)', licence: CC_BY, doi: '10.24432/C5002N', url: 'https://archive.ics.uci.edu/dataset/294/combined+cycle+power+plant', citation: 'Tüfekci, P. and Kaya, H. (2014). UCI Machine Learning Repository.', note: 'Hourly readings over six years: a random split mixes neighbouring hours, so say why it is fair or split by time.' },
      { name: 'Raisin', role: 'Alternative for a classification', rows: 900, features: 7, target: 'variety: Kecimen or Besni', licence: CC_BY, doi: '10.24432/C5660T', url: 'https://archive.ics.uci.edu/dataset/850/raisin', citation: 'Cinar, I., Koklu, M. and Tasdemir, S. (2020). UCI Machine Learning Repository.' },
    ],
    checked: 'Licences, sizes, DOIs and “no missing values” as stated on each UCI page, checked on 2026-12-04. Class balances are not on the pages: measure them when you load the data.',
    protocol: [
      'Split first, with a recorded seed, before you look at anything: train, validation and a sealed test set.',
      'Compute the baseline on the training set: the mean, or the majority class.',
      'Look at the training data only: types, missing values, the target’s balance.',
      'Fit your own NumPy model, scaled with training statistics; choose everything on validation.',
      'Open the test set once, report the right metrics against the baseline, and write down when you opened it.',
    ],
  },
  guardian: W1_GUARDIAN,
  tablets: GUARDIAN_TABLETS,
  ledger: GUARDIAN_LEDGER,
  oral: {
    intro: 'The explain criterion is twenty minutes in English, without notes, on how a model learns. Say each block’s sentence first; then give the whole, and record it once.',
    minutes: 20,
    blocks: [
      { id: 'transformations', title: 'Matrices as transformations', oneLine: 'A model’s first move is a matrix: it turns each input into a new vector, and Xw is that turn applied to every example at once.', covers: ['A matrix as a function that stretches, rotates and projects', 'Xw + b for n examples in one product, and the shapes', 'The dot product as similarity'] },
      { id: 'descent', title: 'Gradients and descent', oneLine: 'The gradient says which way the loss rises fastest; descent takes small steps the other way, and the learning rate decides how small.', covers: ['A derivative as a slope, and the chain rule', 'The gradient as a direction', 'The descent loop, a rate too large or too small, and scaling the features'] },
      { id: 'losses', title: 'Where losses come from', oneLine: 'A loss is how unlikely the model finds the data: minimising the negative log-likelihood gives MSE for Gaussian noise and cross-entropy for yes/no.', covers: ['Likelihood and why we take the log', 'MSE from Gaussian noise', 'Cross-entropy from the Bernoulli, and the sigmoid'] },
      { id: 'generalisation', title: 'Why models overfit', oneLine: 'A model can fit its training data better than the world it came from; validation catches it, and a brake like L2 holds it back.', covers: ['Training against validation error as complexity grows', 'The sealed test set, opened once', 'L2 regularisation, and choosing λ on validation'] },
    ],
  },
  tutor: [
    'Act as an examiner, not a teacher: ask one question at a time and wait for my answer.',
    'Never give me the answer. When I am wrong, ask a question that shows me where.',
    'For every choice I state, ask for the number that supports it.',
    'End every topic by asking: “What would change your mind?”',
    'Only at the end, rate me on the five criteria — explain, solve, implement, analyse, justify — as Not yet, Meets the bar or Strong, with one reason each.',
  ],
};

/** Study material by place id. Only places with an interior that uses it have entries. */
export const STUDY_KITS: Readonly<Record<string, StudyKit>> = Object.fromEntries(
  Object.entries({ 'w1-camp': CAMP, 'w1-library': LIBRARY, 'w1-observatory': OBSERVATORY, 'w1-cottage': COTTAGE, 'w1-yard': YARD, 'w1-stones': STONES, 'w1-guardian': GUARDIAN }).map(([id, k]) => [id, StudyKitSchema.parse(k)]),
);

export const studyKit = (place: string): StudyKit | undefined => STUDY_KITS[place];
