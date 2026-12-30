import { describe, expect, it } from 'vitest';

import { ACTIVITY_XP, type ActivityKind, type RubricLevel } from '../content/balance';
import { ASSISTANTS } from '../content/assistants';
import { JOURNEY } from '../content/journey';
import { LEARNER } from '../content/learner';
import { STUDY_KITS } from '../content/studyKits';
import { joinParts } from './evidence';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal } from './journal';
import { currentStep, emberReviewPrompt, firstLanternPrompt, lessonPrompt, partReviewPrompt, twinLanternsPrompt } from './prompts';
import { route } from './readiness';
import { reviewOrder } from './review';
import { interiorOf } from '../content/interiors';

/** The Lantern Grove's content (ADR 0027, stage 2): the first neuron in three parts, its checks and its kit. */
const J = JOURNEY;
const grove = J.nodes.find((n) => n.id === 'w2-camp')!;
const kit = STUDY_KITS['w2-camp']!;
const PARTS = ['Part 1 — World 1 from memory', 'Part 2 — The perceptron rule', 'Part 3 — XOR, and why'];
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
/** World 01's required places done and the Guardian defeated: the grove is open. */
const opened = () => {
  const boss = J.nodes.find((n) => n.id === 'w1-guardian')!;
  const scores = Object.fromEntries(boss.rubric!.map((c) => [c.id, 'meets' as const]));
  const notes = Object.fromEntries(boss.rubric!.map((c) => [c.id, LONG]));
  return run(EMPTY_JOURNAL, ...['w1-camp', 'w1-library', 'w1-observatory', 'w1-cottage', 'w1-yard'].flatMap(all), { type: 'fightBoss', node: 'w1-guardian', scores, notes });
};
const record = (evidence: string, activity: ActivityKind = 'activeReview'): Command => ({ type: 'record', node: 'w2-camp', activity, evidence });
const mark = (check: string, level: RubricLevel = 'meets'): Command => ({ type: 'markCheck', node: 'w2-camp', check, level });
const parted = (skip: string[] = []) => joinParts(PARTS.filter((p) => !skip.includes(p)), Object.fromEntries(PARTS.map((p) => [p, LONG])));
const advice = (j: Journal, opts?: { warmup?: boolean }) => Object.fromEntries(route(J, fold(J, j), kit, opts).map((s) => [s.unit.id, s]));

describe('the grove’s node', () => {
  it('keeps its kind, activities and XP: a checkpoint worth 50, opened by the Guardian', () => {
    expect(grove.kind).toBe('checkpoint');
    expect(grove.requires).toEqual(['w1-guardian']);
    expect(grove.steps.reduce((s, x) => s + ACTIVITY_XP[x.activity], 0)).toBe(50);
  });

  it('has the five checks of the proposal: three parts for the first neuron, none for the rest', () => {
    expect(grove.checks!.map((c) => [c.id, c.part ?? null])).toEqual([
      ['recall-w1', PARTS[0]],
      ['perceptron', PARTS[1]],
      ['xor', PARTS[2]],
      ['limit', null],
      ['review-talk', null],
    ]);
  });

  it('asks for the first neuron in three labelled parts, NumPy only, with the geometric reason', () => {
    const task = grove.steps.find((s) => s.activity === 'activeReview')!.task;
    expect(task).toMatch(/^With NumPy only, record three labelled parts\./);
    for (const k of ['(1) World 1 from memory', '(2) The perceptron rule', '(3) XOR, and why', 'four inequalities']) expect(task).toContain(k);
  });
});

describe('a grove check with a part, in the journal', () => {
  it('is marked when its part is there, and refused when it is missing', () => {
    const j = run(opened(), record(parted([PARTS[2]!])));
    expect(apply(J, j, mark('perceptron'), now()).ok).toBe(true);
    expect(apply(J, j, mark('xor'), now())).toMatchObject({ ok: false, error: expect.stringContaining('Part 3 — XOR, and why') });
  });

  it('marks earn nothing: the grove still pays 50 XP', () => {
    let j = run(opened(), record(parted()), record(LONG, 'explainWithoutNotes'), record(LONG, 'englishPractice'));
    const before = fold(J, j);
    j = run(j, ...['recall-w1', 'perceptron', 'xor', 'limit', 'review-talk'].map((c) => mark(c, 'strong')));
    const after = fold(J, j);
    expect(after.xp).toBe(before.xp);
    expect(after.records['w2-camp']!.xp).toBe(50);
    expect(Object.keys(after.records['w2-camp']!.checks)).toHaveLength(5);
  });
});

describe('the grove’s adaptive route', () => {
  it('the Gold warm-up skims only one line that decides', () => {
    const j = opened();
    const base = advice(j);
    const warm = advice(j, { warmup: true });
    expect(Object.keys(warm).filter((id) => warm[id]!.advice !== base[id]!.advice)).toEqual(['one-line']);
    expect(warm['one-line']!.advice).toBe('skim');
  });

  it('a weak gradient of the losses reinforces learning from mistakes with a logistic step by hand', () => {
    const j = run(opened(), { type: 'markCheck', node: 'w1-observatory', check: 'loss-gradients', level: 'notYet' });
    const step = advice(j)['from-mistakes']!;
    expect(step.advice).toBe('reinforce');
    expect(step.extra).toContain('x = (2, 0)');
  });

  it('strong logistic regression and gradients take learning from mistakes further, to the convergence theorem', () => {
    const j = run(opened(), { type: 'markCheck', node: 'w1-observatory', check: 'loss-gradients', level: 'strong' }, { type: 'markCheck', node: 'w1-yard', check: 'logistic', level: 'strong' });
    const step = advice(j)['from-mistakes']!;
    expect(step.advice).toBe('stretch');
    expect(step.extra).toContain('(R/γ)²');
  });
});

describe('the grove’s prompts', () => {
  const [chatgpt] = ASSISTANTS;
  it('the lesson carries the tutor rules: predict first, a geometric argument, no backpropagation yet', () => {
    const t = lessonPrompt(grove, 'W2', currentStep(grove, undefined), chatgpt!, null, kit.tutor);
    expect(t).toContain('Rules for this place:');
    expect(t).toContain('Will the weights change?');
    expect(t).toContain('geometric argument');
    expect(t).toContain('Do not teach backpropagation here');
  });

  it('a part review works for each of the three parts', () => {
    for (const c of grove.checks!.filter((x) => x.part)) {
      const t = partReviewPrompt(grove, c, kit.tutor);
      expect(t, c.id).toContain(`"${c.part}"`);
      expect(t.endsWith('Wait for me to paste the part.')).toBe(true);
    }
  });

  it('the widgets’ three prompts carry the learner’s profile, never hand over code or answers, and end on what to do first', () => {
    const [first, twins] = [firstLanternPrompt(), twinLanternsPrompt()];
    for (const t of [first, twins, emberReviewPrompt([], kit.embers!.subject)]) expect(t).toContain(LEARNER.profile);
    expect(first).toContain('whether the weights will change');
    expect(first).toContain('Never give me code to copy');
    expect(first.endsWith('Start with the first problem.')).toBe(true);
    expect(twins).toContain('Do not teach backpropagation');
    expect(twins.endsWith('Start with the first question.')).toBe(true);
  });

  it('the Embers’ prompt asks again only what was missed, and never answers before an attempt', () => {
    const missed = kit.embers!.cards.slice(0, 2).map((c) => c.q);
    const t = emberReviewPrompt(missed, kit.embers!.subject);
    for (const q of missed) expect(t).toContain(`- ${q}`);
    expect(t).toContain('Never give me the answer before I have tried.');
    expect(t.endsWith('Ask me the first question.')).toBe(true);
    expect(emberReviewPrompt([], kit.embers!.subject)).toContain('had them all');
  });
});

describe('the Embers’ order (stage 3)', () => {
  const ids = (j: Journal) => reviewOrder(J, fold(J, j), kit.embers!).map((c) => c.card.id);
  const world = kit.embers!.cards.map((c) => c.id);

  it('with nothing marked, every card stands the same and keeps the world’s order; the optional stones stay out without their evidence', () => {
    expect(ids(opened())).toEqual(world.filter((id) => id !== 'k-means'));
    expect(reviewOrder(J, fold(J, opened()), kit.embers!).every((c) => c.state === 'unmarked')).toBe(true);
  });

  it('starts from the weakest mark and ends with the strongest; a tie keeps the world’s order', () => {
    const j = run(
      opened(),
      { type: 'markCheck', node: 'w1-yard', check: 'logistic', level: 'notYet' },
      { type: 'markCheck', node: 'w1-camp', check: 'loop', level: 'strong' },
      { type: 'markCheck', node: 'w1-observatory', check: 'gradient', level: 'meets' },
    );
    const order = ids(j);
    expect(order[0]).toBe('logistic');
    expect(order.at(-1)).toBe('loop');
    expect(order.at(-2)).toBe('direction');
    expect(order.slice(1, -2)).toEqual(world.filter((id) => !['logistic', 'loop', 'direction', 'k-means'].includes(id)));
  });

  it('brings in the stones’ card once the stones have evidence', () => {
    // The stones need the Vector Lens to enter; here only their record matters.
    const l = fold(J, opened());
    const yard = l.records['w1-yard']!;
    const withStones = { ...l, records: { ...l.records, 'w1-stones': { ...yard, checks: {} } } };
    expect(reviewOrder(J, withStones, kit.embers!).map((c) => c.card.id)).toContain('k-means');
  });

  it('sends every card back to a real point of the room that taught it', () => {
    for (const c of kit.embers!.cards) expect(interiorOf(c.node)?.points.some((p) => p.id === c.point), c.id).toBe(true);
  });
});
