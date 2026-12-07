import { describe, expect, it } from 'vitest';

import { ACTIVITY_XP, type ActivityKind, type RubricLevel } from '../content/balance';
import { ASSISTANTS } from '../content/assistants';
import { JOURNEY } from '../content/journey';
import { LEARNER } from '../content/learner';
import { STUDY_KITS } from '../content/studyKits';
import { joinParts } from './evidence';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal } from './journal';
import { currentStep, foldingGlassPrompt, fourFlamesPrompt, lessonPrompt, partReviewPrompt } from './prompts';
import { route } from './readiness';

/** The Perceptron Shrine's content (ADR 0028, stage 2): the forward pass in three parts, its checks and its kit. */
const J = JOURNEY;
const shrine = J.nodes.find((n) => n.id === 'w2-shrine')!;
const kit = STUDY_KITS['w2-shrine']!;
const PARTS = ['Part 1 — The forward pass', 'Part 2 — Four activations', 'Part 3 — Saturation and dead units'];
const GROVE_PARTS = ['Part 1 — World 1 from memory', 'Part 2 — The perceptron rule', 'Part 3 — XOR, and why'];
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

/** World 01 done, the Guardian defeated and the grove's first neuron recorded: the shrine is open. */
const opened = () => {
  const boss = J.nodes.find((n) => n.id === 'w1-guardian')!;
  const scores = Object.fromEntries(boss.rubric!.map((c) => [c.id, 'meets' as const]));
  const notes = Object.fromEntries(boss.rubric!.map((c) => [c.id, LONG]));
  return run(
    EMPTY_JOURNAL,
    ...['w1-camp', 'w1-library', 'w1-observatory', 'w1-cottage', 'w1-yard'].flatMap(all),
    { type: 'fightBoss', node: 'w1-guardian', scores, notes },
    { type: 'record', node: 'w2-camp', activity: 'activeReview', evidence: parts(GROVE_PARTS) },
  );
};
const record = (evidence: string, activity: ActivityKind = 'independentExercise'): Command => ({ type: 'record', node: 'w2-shrine', activity, evidence });
const mark = (check: string, level: RubricLevel = 'meets'): Command => ({ type: 'markCheck', node: 'w2-shrine', check, level });
const parted = (skip: string[] = []) => parts(PARTS.filter((p) => !skip.includes(p)));
const advice = (j: Journal, opts?: { warmup?: boolean }) => Object.fromEntries(route(J, fold(J, j), kit, opts).map((s) => [s.unit.id, s]));

describe('the shrine’s node', () => {
  it('keeps its kind, requirement, activities, weeks and XP: a main place worth 80, opened by the grove', () => {
    expect(shrine.kind).toBe('main');
    expect(shrine.requires).toEqual(['w2-camp']);
    expect(shrine.weeks).toBe(1.5);
    expect(shrine.steps.map((s) => [s.activity, ACTIVITY_XP[s.activity]])).toEqual([
      ['guidedExercise', 20],
      ['independentExercise', 20],
      ['explainWithoutNotes', 20],
      ['englishPractice', 20],
    ]);
    expect(shrine.steps.map((s) => s.title)).toEqual(['Follow the signal', 'Build the forward pass', 'Explain the layers', 'Read the chapter in English']);
  });

  it('has the six checks of the proposal: three parts for the forward pass, none for the rest', () => {
    expect(shrine.checks!.map((c) => [c.id, c.activity, c.part ?? null])).toEqual([
      ['by-hand', 'guidedExercise', null],
      ['forward', 'independentExercise', PARTS[0]],
      ['activations', 'independentExercise', PARTS[1]],
      ['saturation', 'independentExercise', PARTS[2]],
      ['no-bend', 'explainWithoutNotes', null],
      ['glossary', 'englishPractice', null],
    ]);
  });

  it('cites Dive into Deep Learning by section title, never by the old chapter number', () => {
    const text = JSON.stringify(shrine);
    expect(text).not.toMatch(/chapter 5|D2L 5\.1/);
    for (const k of ["'Hidden Layers' (4.1.2)", "'Computational Graphs' (4.3.1)", "'Multilayer Perceptrons' (4.1)"]) expect(text).toContain(k);
  });

  it('asks for the forward pass in three labelled parts, and the hand calculation on the shrine’s network', () => {
    const steps = Object.fromEntries(shrine.steps.map((s) => [s.activity, s.task]));
    expect(steps.independentExercise).toMatch(/^With NumPy and Matplotlib, record three labelled parts\./);
    for (const k of ['(1) The forward pass', '(2) Four activations', '(3) Saturation and dead units', '1/√d']) expect(steps.independentExercise).toContain(k);
    for (const k of ['x = (1, 2)', 'W₁ = [[1, −1], [2, 1]]', 'b₁ = (0, −3)', 'W₂ = [[1, 1], [−1, 2]]', 'b₂ = (1, 0)']) expect(steps.guidedExercise).toContain(k);
  });

  it('has the three approved resources, and the whole-book and whole-series links stay with the tree', () => {
    expect(shrine.resources.map((r) => r.url)).toEqual([
      'https://d2l.ai/chapter_multilayer-perceptrons/mlp.html',
      'https://cs231n.github.io/neural-networks-1/',
      'https://colah.github.io/posts/2014-03-NN-Manifolds-Topology/',
    ]);
    expect(shrine.resources[0]!.note).toContain('4.1.4 Activation Functions');
    // The grove keeps its own note on the same page.
    expect(J.nodes.find((n) => n.id === 'w2-camp')!.resources[1]!.note).toContain('Solving XOR with Two ReLU Units');
  });
});

describe('a shrine check with a part, in the journal', () => {
  it('is marked when its part is there, and refused when it is missing', () => {
    const j = run(opened(), record(parted([PARTS[2]!])));
    expect(apply(J, j, mark('forward'), now()).ok).toBe(true);
    expect(apply(J, j, mark('saturation'), now())).toMatchObject({ ok: false, error: expect.stringContaining('Part 3 — Saturation and dead units') });
  });

  it('marks earn nothing: the shrine still pays 80 XP', () => {
    let j = run(opened(), record(LONG, 'guidedExercise'), record(parted()), record(LONG, 'explainWithoutNotes'), record(LONG, 'englishPractice'));
    const before = fold(J, j);
    j = run(j, ...['by-hand', 'forward', 'activations', 'saturation', 'no-bend', 'glossary'].map((c) => mark(c, 'strong')));
    const after = fold(J, j);
    expect(after.xp).toBe(before.xp);
    expect(after.records['w2-shrine']!.xp).toBe(80);
    expect(Object.keys(after.records['w2-shrine']!.checks)).toHaveLength(6);
  });
});

describe('the shrine’s adaptive route', () => {
  it('the Gold warm-up skims only the unit on batches', () => {
    const j = opened();
    const base = advice(j);
    const warm = advice(j, { warmup: true });
    expect(Object.keys(warm).filter((id) => warm[id]!.advice !== base[id]!.advice)).toEqual(['a-batch']);
    expect(warm['a-batch']!.advice).toBe('skim');
  });

  it('a weak derivative reinforces the four flames with the sigmoid’s derivative by hand', () => {
    const j = run(opened(), { type: 'markCheck', node: 'w1-observatory', check: 'derivatives', level: 'notYet' });
    const step = advice(j)['four-flames']!;
    expect(step.advice).toBe('reinforce');
    expect(step.extra).toContain('σ′(z) = σ(z)(1 − σ(z))');
  });

  it('a weak XOR at the grove sends the unit without the bend back to the Twin Lanterns', () => {
    const j = run(opened(), { type: 'record', node: 'w2-camp', activity: 'explainWithoutNotes', evidence: LONG }, { type: 'markCheck', node: 'w2-camp', check: 'limit', level: 'notYet' });
    const step = advice(j)['without-the-bend']!;
    expect(step.advice).toBe('reinforce');
    expect(step.extra).toContain('Remove the bend');
  });

  it('a strong XOR at the grove takes the unit without the bend further, to three layers', () => {
    const j = run(opened(), { type: 'record', node: 'w2-camp', activity: 'explainWithoutNotes', evidence: LONG }, { type: 'markCheck', node: 'w2-camp', check: 'limit', level: 'strong' });
    const step = advice(j)['without-the-bend']!;
    expect(step.advice).toBe('stretch');
    expect(step.extra).toContain('W₃(W₂(W₁x + b₁) + b₂) + b₃');
  });
});

describe('the shrine’s prompts', () => {
  const [chatgpt] = ASSISTANTS;
  it('the lesson carries the tutor rules: shapes first, a derivative for every claim, no backpropagation yet', () => {
    const t = lessonPrompt(shrine, 'W2', currentStep(shrine, undefined), chatgpt!, null, kit.tutor);
    expect(t).toContain('Rules for this place:');
    expect(t).toContain('shape of every matrix');
    expect(t).toContain('value of its derivative');
    expect(t).toContain('Do not teach backpropagation here');
  });

  it('a part review works for each of the three parts', () => {
    for (const c of shrine.checks!.filter((x) => x.part)) {
      const t = partReviewPrompt(shrine, c, kit.tutor);
      expect(t, c.id).toContain(`"${c.part}"`);
      expect(t.endsWith('Wait for me to paste the part.')).toBe(true);
    }
  });

  it('the widgets’ two prompts carry the learner’s profile, never hand over code or answers, and end on what to do first', () => {
    const [glass, flames] = [foldingGlassPrompt(), fourFlamesPrompt()];
    for (const t of [glass, flames]) {
      expect(t).toContain(LEARNER.profile);
      expect(t).toContain('Do not teach backpropagation');
    }
    expect(glass).toContain('ask me the shape of every matrix');
    expect(glass).toContain('W₂W₁ and W₂b₁ + b₂');
    expect(glass).toContain('Never give me code to copy');
    expect(glass.endsWith('Start with the first network.')).toBe(true);
    expect(flames).toContain('which are dark for one input and which are dead');
    expect(flames).toContain('Never give me the answer before I have tried.');
    expect(flames.endsWith('Start with the first question.')).toBe(true);
  });
});
