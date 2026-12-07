import { describe, expect, it } from 'vitest';

import { ACTIVITY_XP, type ActivityKind, type RubricLevel } from '../content/balance';
import { ASSISTANTS } from '../content/assistants';
import { JOURNEY } from '../content/journey';
import { LEARNER } from '../content/learner';
import { commandFor, STUDY_KITS } from '../content/studyKits';
import { joinParts } from './evidence';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal } from './journal';
import { currentStep, lessonPrompt, partReviewPrompt, rootsOfBlamePrompt, setupHelpPrompt, threeWindsPrompt } from './prompts';
import { route } from './readiness';

/** The Great Neuron Tree's content (ADR 0029, stage 2): both required steps in parts, its checks, its kit and the PyTorch setup. */
const J = JOURNEY;
const tree = J.nodes.find((n) => n.id === 'w2-tree')!;
const kit = STUDY_KITS['w2-tree']!;
const GUIDED = ['Part 1 — Blame by hand', 'Part 2 — Your own autograd'];
const INDEPENDENT = ['Part 1 — The training loop', 'Part 2 — Three optimisers', 'Part 3 — Initialisation and normalisation'];
const GROVE_PARTS = ['Part 1 — World 1 from memory', 'Part 2 — The perceptron rule', 'Part 3 — XOR, and why'];
const SHRINE_PARTS = ['Part 1 — The forward pass', 'Part 2 — Four activations', 'Part 3 — Saturation and dead units'];
const LONG = 'Thirty characters at the very least, with numbers: 0.42.';

let clock = Date.UTC(2026, 11, 7);
const now = () => new Date((clock += 60_000));
function run(journal: Journal, ...cmds: Command[]): Journal {
  for (const c of cmds) {
    const r = apply(J, journal, c, now());
    if (!r.ok) throw new Error(`${c.type}: ${r.error}`);
    journal = r.journal;
  }
  return journal;
}
const all = (id: string): Command[] => {
  const n = J.nodes.find((x) => x.id === id)!;
  return [...n.activities.required, ...n.activities.mastery].map((activity) => ({ type: 'record', node: id, activity, evidence: LONG }));
};
const parts = (names: string[]) => joinParts(names, Object.fromEntries(names.map((p) => [p, LONG])));

/** World 01 done, the Guardian defeated, the grove and the shrine recorded: the tree is open. */
const opened = () => {
  const boss = J.nodes.find((n) => n.id === 'w1-guardian')!;
  const scores = Object.fromEntries(boss.rubric!.map((c) => [c.id, 'meets' as const]));
  const notes = Object.fromEntries(boss.rubric!.map((c) => [c.id, LONG]));
  return run(
    EMPTY_JOURNAL,
    ...['w1-camp', 'w1-library', 'w1-observatory', 'w1-cottage', 'w1-yard'].flatMap(all),
    { type: 'fightBoss', node: 'w1-guardian', scores, notes },
    { type: 'record', node: 'w2-camp', activity: 'activeReview', evidence: parts(GROVE_PARTS) },
    { type: 'record', node: 'w2-shrine', activity: 'guidedExercise', evidence: LONG },
    { type: 'record', node: 'w2-shrine', activity: 'independentExercise', evidence: parts(SHRINE_PARTS) },
  );
};
const record = (activity: ActivityKind, evidence: string): Command => ({ type: 'record', node: 'w2-tree', activity, evidence });
const mark = (check: string, level: RubricLevel = 'meets'): Command => ({ type: 'markCheck', node: 'w2-tree', check, level });
const advice = (j: Journal, opts?: { warmup?: boolean }) => Object.fromEntries(route(J, fold(J, j), kit, opts).map((s) => [s.unit.id, s]));

describe('the tree’s node', () => {
  it('keeps its kind, requirement, activities, weeks and XP: a main place worth 80, opened by the shrine', () => {
    expect(tree.kind).toBe('main');
    expect(tree.requires).toEqual(['w2-shrine']);
    expect(tree.weeks).toBe(2);
    expect(tree.steps.map((s) => [s.activity, ACTIVITY_XP[s.activity]])).toEqual([
      ['guidedExercise', 20],
      ['independentExercise', 20],
      ['explainWithoutNotes', 20],
      ['englishPractice', 20],
    ]);
    expect(tree.steps.map((s) => s.title)).toEqual(['Derive the backward pass', 'Train with optimisers', 'Explain backprop', 'Explain the chain rule']);
  });

  it('has the seven checks of the proposal: two parts for the guided step, three for the independent one, none for the rest', () => {
    expect(tree.checks!.map((c) => [c.id, c.activity, c.part ?? null])).toEqual([
      ['by-hand', 'guidedExercise', GUIDED[0]],
      ['autograd', 'guidedExercise', GUIDED[1]],
      ['training-loop', 'independentExercise', INDEPENDENT[0]],
      ['optimisers', 'independentExercise', INDEPENDENT[1]],
      ['init-norm', 'independentExercise', INDEPENDENT[2]],
      ['explain', 'explainWithoutNotes', null],
      ['talk', 'englishPractice', null],
    ]);
  });

  it('cites Dive into Deep Learning by section title, works on the shrine’s network, and trains on Fashion-MNIST only', () => {
    const steps = Object.fromEntries(tree.steps.map((s) => [s.activity, s.task]));
    for (const k of ["'Backpropagation' (4.3)", "'Computational Graphs' (4.3.1)", "'Backpropagation through an MLP' (4.3.2)", '(1) Blame by hand', '(2) Your own autograd', 'relative error below 1e-6']) expect(steps.guidedExercise).toContain(k);
    for (const k of ['x = (1, 2)', 'W₁ = [[1, −1], [2, 1]]', 'b₁ = (0, −3)', 'W₂ = [[1, 1], [−1, 2]]', 'b₂ = (1, 0)', 'cross-entropy for class 0']) expect(steps.guidedExercise).toContain(k);
    expect(steps.independentExercise).toMatch(/^With PyTorch on Fashion-MNIST, record three labelled parts\./);
    for (const k of ['(1) The training loop', '(2) Three optimisers', '(3) Initialisation and normalisation', 'β = 0.9', 'Xavier or He']) expect(steps.independentExercise).toContain(k);
    expect(JSON.stringify(tree)).not.toMatch(/MNIST or Fashion-MNIST/);
  });

  it('has the three approved resources, micrograd with a note, and the whole book and series gone', () => {
    expect(tree.resources.map((r) => r.url)).toEqual(['https://github.com/karpathy/micrograd', 'https://d2l.ai/chapter_multilayer-perceptrons/backprop.html', 'https://docs.pytorch.org/tutorials/beginner/basics/intro.html']);
    expect(tree.resources[0]!.note).toContain('engine.py');
    expect(tree.resources[1]!.note).toContain('4.3.2 Backpropagation through an MLP');
    expect(tree.resources[2]!.note).toContain('Optimizing Model Parameters');
  });
});

describe('a tree check with a part, in the journal', () => {
  it('is marked when its part is there, and refused when it is missing, in either step', () => {
    const j = run(opened(), record('guidedExercise', parts([GUIDED[0]!])), record('independentExercise', parts(INDEPENDENT.slice(0, 2))));
    expect(apply(J, j, mark('by-hand'), now()).ok).toBe(true);
    expect(apply(J, j, mark('autograd'), now())).toMatchObject({ ok: false, error: expect.stringContaining('Part 2 — Your own autograd') });
    expect(apply(J, j, mark('optimisers'), now()).ok).toBe(true);
    expect(apply(J, j, mark('init-norm'), now())).toMatchObject({ ok: false, error: expect.stringContaining('Part 3 — Initialisation and normalisation') });
  });

  it('marks earn nothing: the tree still pays 80 XP', () => {
    let j = run(opened(), record('guidedExercise', parts(GUIDED)), record('independentExercise', parts(INDEPENDENT)), record('explainWithoutNotes', LONG), record('englishPractice', LONG));
    const before = fold(J, j);
    j = run(j, ...tree.checks!.map((c) => mark(c.id, 'strong')));
    const after = fold(J, j);
    expect(after.xp).toBe(before.xp);
    expect(after.records['w2-tree']!.xp).toBe(80);
    expect(Object.keys(after.records['w2-tree']!.checks)).toHaveLength(7);
  });
});

describe('the tree’s adaptive route', () => {
  it('has nine units over the four steps, and every prerequisite is read by one', () => {
    expect(kit.units!.map((u) => [u.id, u.step])).toEqual([
      ['chain-on-a-graph', 'guidedExercise'],
      ['gates', 'guidedExercise'],
      ['blame-through-the-shrine', 'guidedExercise'],
      ['build-the-engine', 'guidedExercise'],
      ['check-the-gradient', 'guidedExercise'],
      ['training-loop', 'independentExercise'],
      ['three-winds', 'independentExercise'],
      ['roots-that-vanish', 'independentExercise'],
      ['blame-explained', 'explainWithoutNotes'],
    ]);
    const needs = new Set(kit.units!.flatMap((u) => u.needs ?? []));
    expect(kit.prerequisites!.map((p) => p.id).filter((id) => !needs.has(id))).toEqual([]);
  });

  it('the Gold warm-up skims only the unit on gates', () => {
    const j = opened();
    const base = advice(j);
    const warm = advice(j, { warmup: true });
    expect(Object.keys(warm).filter((id) => warm[id]!.advice !== base[id]!.advice)).toEqual(['gates']);
    expect(warm['gates']!.advice).toBe('skim');
  });

  it('a weak chain rule at the Observatory reinforces the first unit with a composite by hand', () => {
    const j = run(opened(), { type: 'markCheck', node: 'w1-observatory', check: 'derivatives', level: 'notYet' });
    const step = advice(j)['chain-on-a-graph']!;
    expect(step.advice).toBe('reinforce');
    expect(step.extra).toContain('(3x + 1)²');
  });

  it('weak saturation at the shrine sends the unit on vanishing gradients back to the Four Flames', () => {
    const j = run(opened(), { type: 'markCheck', node: 'w2-shrine', check: 'saturation', level: 'notYet' });
    const step = advice(j)['roots-that-vanish']!;
    expect(step.advice).toBe('reinforce');
    expect(step.extra).toContain('Four Flames');
  });

  it('weak gradient descent sends the training loop to the Potting Bench, with the tree’s own setup help', () => {
    const j = run(opened(), { type: 'markCheck', node: 'w1-observatory', check: 'descent', level: 'notYet' });
    const step = advice(j)['training-loop']!;
    expect(step.advice).toBe('reinforce');
    expect(step.extra).toContain('Potting Bench');
    expect(step.unit.setupHelp).toBe('w2-tree');
  });
});

describe('the tree’s PyTorch kit', () => {
  const setup = kit.setup!;

  it('adds torch and torchvision to the journey’s environment, with the CPU-only build on Linux', () => {
    const install = setup.fresh.find((s) => s.title.startsWith('Install PyTorch'))!;
    expect(commandFor(install, 'unix')).toBe('python -m pip install torch torchvision');
    expect(commandFor(install, 'powershell')).toBe('python -m pip install torch torchvision');
    expect(install.note).toMatchObject({ os: 'unix', text: expect.stringContaining('--index-url https://download.pytorch.org/whl/cpu') });
    expect(install.link!.url).toBe('https://pytorch.org/get-started/locally/');
    expect(setup.existing.map((s) => s.commands.all ?? '')).toContain('python -m pip show torch torchvision');
  });

  it('proves the kit with autograd: x³ at 2 has slope 12', () => {
    expect(setup.check.code).toContain('import torch');
    expect(setup.check.code).toContain('y.backward()');
    expect(setup.check.code).toContain('# expected: tensor(12.)');
    expect(setup.check.expected).toContain('tensor(12.)');
  });

  it('its setup help asks for PyTorch, and the camp’s keeps NumPy', () => {
    const t = setupHelpPrompt('unix', 'existing', setup.check.code, setup.goal);
    expect(t).toContain('PyTorch and torchvision');
    expect(t).toContain('x.grad');
    const camp = STUDY_KITS['w1-camp']!.setup!;
    expect(setupHelpPrompt('unix', 'fresh', camp.check.code, camp.goal)).toContain('NumPy, JupyterLab and Matplotlib, installed');
  });
});

describe('the tree’s prompts', () => {
  const [chatgpt] = ASSISTANTS;
  it('the lesson carries the tutor rules: gradients’ shapes first, a numerical check, fair comparisons', () => {
    const t = lessonPrompt(tree, 'W2', currentStep(tree, undefined), chatgpt!, null, kit.tutor);
    expect(t).toContain('Rules for this place:');
    expect(t).toContain('shape of every gradient');
    expect(t).toContain('without a numerical check');
    expect(t).toContain('a learning rate searched for each');
  });

  it('a part review works for each of the five parts', () => {
    for (const c of tree.checks!.filter((x) => x.part)) {
      const t = partReviewPrompt(tree, c, kit.tutor);
      expect(t, c.id).toContain(`"${c.part}"`);
      expect(t.endsWith('Wait for me to paste the part.')).toBe(true);
    }
  });

  it('the widgets’ two prompts carry the learner’s profile, never hand over code or answers, and end on what to do first', () => {
    const [roots, winds] = [rootsOfBlamePrompt(), threeWindsPrompt()];
    for (const t of [roots, winds]) expect(t).toContain(LEARNER.profile);
    expect(roots).toContain('ask me the shape of every gradient');
    expect(roots).toContain('central difference');
    expect(roots).toContain('Never give me code to copy');
    expect(roots.endsWith('Start with the first graph.')).toBe(true);
    expect(winds).toContain('2 divided by the steepest curvature');
    expect(winds).toContain('Never give me the answer before I have tried.');
    expect(winds.endsWith('Start with the first question.')).toBe(true);
  });
});
