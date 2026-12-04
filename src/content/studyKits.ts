import { z } from 'zod';

import { ACTIVITY_XP, type ActivityKind } from './balance';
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

export const StudyKitSchema = z
  .object({
    setup: SetupKit.optional(),
    loop: Loop.optional(),
    sorter: Sorter.optional(),
    vocabulary: Vocabulary.optional(),
    scope: Scope.optional(),
    contour: Contour.optional(),
    prerequisites: z.array(Prerequisite).optional(),
    units: z.array(Unit).optional(),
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

/** Study material by place id. Only places with an interior that uses it have entries. */
export const STUDY_KITS: Readonly<Record<string, StudyKit>> = Object.fromEntries(
  Object.entries({ 'w1-camp': CAMP, 'w1-library': LIBRARY, 'w1-observatory': OBSERVATORY }).map(([id, k]) => [id, StudyKitSchema.parse(k)]),
);

export const studyKit = (place: string): StudyKit | undefined => STUDY_KITS[place];
