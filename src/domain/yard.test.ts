import { describe, expect, it } from 'vitest';

import { ACTIVITY_XP, type ActivityKind, type RubricLevel } from '../content/balance';
import { JOURNEY } from '../content/journey';
import { JourneySchema } from '../content/schema';
import { STUDY_KITS, StudyKitSchema } from '../content/studyKits';
import { ASSISTANTS } from '../content/assistants';
import { demoJournal } from '../app/demo';
import { evidenceParts, joinParts, partHeader, partsOf, partsTemplate } from './evidence';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal } from './journal';
import { currentStep, curveBenchPrompt, lessonPrompt, panelPrompt, partReviewPrompt, thresholdPrompt } from './prompts';
import { CURVE_DATA } from '../content/curveBench.data';
import { LEARNER } from '../content/learner';
import { GUARDIAN_STATES, guardianReadiness, route, unknownSources } from './readiness';

/** The Practice Pavilion, stage 2: evidence in parts, the kit and “Ready for the Guardian?” (ADR 0020). */
const J = JOURNEY;
const yard = J.nodes.find((n) => n.id === 'w1-yard')!;
const kit = STUDY_KITS['w1-yard']!;
const PARTS = ['Part 1 — Linear regression', 'Part 2 — Logistic regression', 'Part 3 — Evaluation protocol', 'Part 4 — Complexity and regularisation', 'Part 5 — Report'];
const LONG = 'Thirty characters at the very least, with numbers: 0.42.';

let clock = Date.UTC(2026, 11, 4);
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
/** The four rooms before the yard, done, so the yard is open. */
const opened = () => run(EMPTY_JOURNAL, ...all('w1-camp'), ...all('w1-library'), ...all('w1-observatory'), ...all('w1-cottage'));
const record = (evidence: string, activity: ActivityKind = 'practicalChallenge'): Command => ({ type: 'record', node: 'w1-yard', activity, evidence });
const mark = (check: string, level: RubricLevel = 'meets'): Command => ({ type: 'markCheck', node: 'w1-yard', check, level });

describe('evidence in parts', () => {
  it('reads each part under its fixed header, in any order, and ignores text before the first one', () => {
    const text = `My repo: example.org/me/project\n\n${partHeader(PARTS[1]!)}\nlogistic text\nsecond line\n\n${partHeader(PARTS[0]!)}\n  linear text  \n`;
    expect(evidenceParts(text, PARTS)).toEqual({ [PARTS[1]!]: 'logistic text\nsecond line', [PARTS[0]!]: 'linear text' });
  });

  it('is null when no header is there: evidence from before the parts', () => {
    expect(evidenceParts('One paragraph about the whole project, recorded before the parts.', PARTS)).toBeNull();
    expect(evidenceParts('## Part 9 — Something else\ntext', PARTS)).toBeNull();
    expect(evidenceParts('', [])).toBeNull();
  });

  it('round-trips what the form joins, and the template has every header', () => {
    const texts = Object.fromEntries(PARTS.map((p, i) => [p, `${LONG} (${i + 1})`]));
    const joined = joinParts(PARTS, texts);
    expect(joined.startsWith(`## ${PARTS[0]}\n\n`)).toBe(true);
    expect(evidenceParts(joined, PARTS)).toEqual(texts);
    expect(partsTemplate(PARTS)).toBe(PARTS.map((p) => `## ${p}`).join('\n\n') + '\n');
    expect(evidenceParts(partsTemplate(PARTS), PARTS)).toEqual(Object.fromEntries(PARTS.map((p) => [p, ''])));
  });

  it('come from the place’s checks: five for the project, none for the presentation or elsewhere (but the stones, ADR 0021, the Lantern Grove, ADR 0027, the Perceptron Shrine, ADR 0028, the Great Neuron Tree, in both required steps, ADR 0029, the Hermit’s Toadstool, in its guided step, ADR 0033, and the Trial of Attention, in its project, ADR 0034)', () => {
    expect(partsOf(yard, 'practicalChallenge')).toEqual(PARTS);
    expect(partsOf(yard, 'englishPresentation')).toEqual([]);
    expect(partsOf(J.nodes.find((x) => x.id === 'w2-camp')!, 'activeReview')).toEqual(['Part 1 — World 1 from memory', 'Part 2 — The perceptron rule', 'Part 3 — XOR, and why']);
    expect(partsOf(J.nodes.find((x) => x.id === 'w2-shrine')!, 'independentExercise')).toEqual(['Part 1 — The forward pass', 'Part 2 — Four activations', 'Part 3 — Saturation and dead units']);
    const tree = J.nodes.find((x) => x.id === 'w2-tree')!;
    expect(partsOf(tree, 'guidedExercise')).toEqual(['Part 1 — Blame by hand', 'Part 2 — Your own autograd']);
    expect(partsOf(tree, 'independentExercise')).toEqual(['Part 1 — The training loop', 'Part 2 — Three optimisers', 'Part 3 — Initialisation and normalisation']);
    expect(partsOf(J.nodes.find((x) => x.id === 'w2-hut')!, 'guidedExercise')).toEqual(['Part 1 — Your own BPE', 'Part 2 — Against a production tokenizer', 'Part 3 — A space of meaning']);
    expect(partsOf(J.nodes.find((x) => x.id === 'w2-trial')!, 'practicalChallenge')).toEqual(['Part 1 — Attention by hand', 'Part 2 — Heads and the mask', 'Part 3 — The block', 'Part 4 — A character-level mini-GPT', 'Part 5 — Reading and breaking it']);
    expect(partsOf(J.nodes.find((x) => x.id === 'w2-well')!, 'activeReview')).toEqual(['Part 1 — The base', 'Part 2 — The second water', 'Part 3 — What was kept, what was lost']);
    expect(partsOf(J.nodes.find((x) => x.id === 'w3-camp')!, 'activeReview')).toEqual(['Part 1 — World 2 from memory', 'Part 2 — The first message', 'Part 3 — The dice', 'Part 4 — The long road']);
    const hall = J.nodes.find((x) => x.id === 'w3-scriptorium')!;
    expect(partsOf(hall, 'guidedExercise')).toEqual(['Part 1 — The test set', 'Part 2 — The prompt log']);
    expect(partsOf(hall, 'independentExercise')).toEqual(['Part 1 — The form', 'Part 2 — The errands']);
    for (const n of J.nodes.filter((x) => !['w1-yard', 'w1-stones', 'w2-camp', 'w2-shrine', 'w2-tree', 'w2-hut', 'w2-trial', 'w2-well', 'w3-camp', 'w3-scriptorium'].includes(x.id))) expect((n.checks ?? []).some((c) => c.part), n.id).toBe(false);
  });

  it('the schema wants a part on every check of an activity or on none, and no part twice', () => {
    const withChecks = (checks: unknown) => JourneySchema.safeParse({ ...J, nodes: J.nodes.map((n) => (n.id === 'w1-camp' ? { ...n, checks } : n)) });
    const c = { id: 'a', activity: 'activeReview', label: 'A', meets: 'm', strong: 's', part: 'Part 1 — A' };
    expect(withChecks([c, { ...c, id: 'b', part: 'Part 2 — B' }]).success).toBe(true);
    expect(withChecks([c, { ...c, id: 'b', part: undefined }]).error?.issues[0]?.message).toContain('some activeReview checks have a part');
    expect(withChecks([c, { ...c, id: 'b' }]).error?.issues[0]?.message).toContain('part is read by two checks');
  });
});

describe('a check with a part, in the journal', () => {
  const parted = (skip: string[] = []) => joinParts(PARTS.filter((p) => !skip.includes(p)), Object.fromEntries(PARTS.map((p) => [p, LONG])));

  it('is marked when its part is there, and refused when it is missing or short', () => {
    const j = run(opened(), record(parted([PARTS[2]!])));
    expect(apply(J, j, mark('linear'), now()).ok).toBe(true);
    expect(apply(J, j, mark('evaluation'), now())).toMatchObject({ ok: false, error: expect.stringContaining('Part 3 — Evaluation protocol') });
    const short = run(opened(), record(joinParts(PARTS, { ...Object.fromEntries(PARTS.map((p) => [p, LONG])), [PARTS[4]!]: 'too short' })));
    expect(apply(J, short, mark('report'), now())).toMatchObject({ ok: false, error: expect.stringContaining('at least 30 characters') });
  });

  it('evidence without any header (from before the parts) is marked as before', () => {
    const j = run(opened(), record('The whole project in one paragraph: linear, logistic, polynomial and L2.'));
    for (const id of ['linear', 'logistic', 'evaluation', 'complexity', 'report']) expect(apply(J, j, mark(id), now()).ok, id).toBe(true);
  });

  it('the presentation has no part: only its evidence is needed', () => {
    const j = run(opened(), record(parted()), record('Presented to my team on 4 December, recorded.', 'englishPresentation'));
    expect(apply(J, j, mark('presentation', 'strong'), now()).ok).toBe(true);
  });

  it('replays the same: no event ignored, and marks earn nothing; the yard still pays 60 XP', () => {
    let j = run(opened(), record(parted()), record('Presented to my team on 4 December, recorded.', 'englishPresentation'));
    const before = fold(J, j);
    j = run(j, ...['linear', 'logistic', 'evaluation', 'complexity', 'report', 'presentation'].map((c) => mark(c, 'strong')));
    const after = fold(J, j);
    expect(after.ignored).toBe(0);
    expect(after.xp).toBe(before.xp);
    expect(after.records['w1-yard']!.xp).toBe(60);
    expect(ACTIVITY_XP.practicalChallenge + ACTIVITY_XP.englishPresentation).toBe(60);
    expect(Object.keys(after.records['w1-yard']!.checks)).toHaveLength(6);
  });
});

describe('the yard’s node and kit', () => {
  it('has the six checks of the proposal, on its two activities', () => {
    expect(yard.checks!.map((c) => [c.id, c.activity, c.part ?? null])).toEqual([
      ['linear', 'practicalChallenge', PARTS[0]],
      ['logistic', 'practicalChallenge', PARTS[1]],
      ['evaluation', 'practicalChallenge', PARTS[2]],
      ['complexity', 'practicalChallenge', PARTS[3]],
      ['report', 'practicalChallenge', PARTS[4]],
      ['presentation', 'englishPresentation', null],
    ]);
    expect(yard.activities).toEqual({ required: ['practicalChallenge'], mastery: ['englishPresentation'] });
  });

  it('asks for the five labelled parts, NumPy only, and lists four checked resources', () => {
    const task = yard.steps.find((s) => s.activity === 'practicalChallenge')!.task;
    for (let i = 1; i <= 5; i++) expect(task).toContain(`(${i})`);
    expect(task).toContain('only NumPy for the models');
    expect(yard.resources.map((r) => r.url)).toEqual([
      'https://cs229.stanford.edu/',
      'https://mml-book.github.io/',
      'https://developers.google.com/machine-learning/crash-course/overfitting',
      'https://developers.google.com/machine-learning/crash-course/classification/thresholding',
    ]);
  });

  it('is valid: eight prerequisites, ten units, a Silver warm-up of five, every source real', () => {
    expect(StudyKitSchema.safeParse(kit).success).toBe(true);
    expect(unknownSources(J, kit)).toEqual([]);
    expect(kit.prerequisites!.map((p) => p.id)).toEqual(['matrix-form', 'loss-gradients', 'descent', 'likelihood', 'describe', 'bayes', 'framing', 'english']);
    expect(kit.units!.map((u) => u.id)).toEqual(['forward', 'mse-by-hand', 'own-descent', 'reading-weights', 'sigmoid-decision', 'bce-from-scratch', 'sealed-chest', 'honest-metrics', 'complexity', 'defend-it']);
    expect(kit.units!.map((u) => u.step)).toEqual([...Array(9).fill('practicalChallenge'), 'englishPresentation']);
    expect(kit.warmup!.questions).toHaveLength(5);
    expect(kit.warmup!.level).toBe('silver');
    // A check comes first in every prerequisite: the earlier rooms are built, so their evidence almost always exists.
    for (const p of kit.prerequisites!) expect(p.sources[0]!.kind, p.id).toBe('check');
  });

  it('the warm-up skims exactly the first two units, and adds nothing else', () => {
    const l = fold(J, opened());
    const base = Object.fromEntries(route(J, l, kit).map((s) => [s.unit.id, s.advice]));
    const warm = Object.fromEntries(route(J, l, kit, { warmup: true }).map((s) => [s.unit.id, s.advice]));
    expect(Object.entries(warm).filter(([id, a]) => a !== base[id]).map(([id]) => id)).toEqual(['forward', 'mse-by-hand']);
    expect(warm.forward).toBe('skim');
    expect(warm['mse-by-hand']).toBe('skim');
  });

  it('a weak sign reinforces, from the check before the evidence', () => {
    const l = fold(J, run(opened(), { type: 'markCheck', node: 'w1-cottage', check: 'bayes', level: 'notYet' }));
    const by = Object.fromEntries(route(J, l, kit).map((s) => [s.unit.id, s]));
    expect(by['honest-metrics']!.advice).toBe('reinforce');
    expect(by['honest-metrics']!.extra).toContain('Parcel Map');
  });

  it('lists five open datasets, the default pair first, each with its licence and DOI', () => {
    const d = kit.datasets!;
    expect(d.items.map((x) => [x.name, x.doi])).toEqual([
      ['Concrete Compressive Strength', '10.24432/C5PK67'],
      ['Breast Cancer Wisconsin (Diagnostic)', '10.24432/C5DW2B'],
      ['Real Estate Valuation', '10.24432/C5J30W'],
      ['Banknote Authentication', '10.24432/C55P57'],
      ['Wine Quality', '10.24432/C56S3T'],
    ]);
    for (const x of d.items) {
      expect(x.licence).toBe('CC BY 4.0');
      expect(new URL(x.url).hostname).toBe('archive.ics.uci.edu');
    }
    expect(d.criteria).toHaveLength(7);
    expect(d.items[1]!.note).toContain('Drop the ID column');
  });
});

describe('Ready for the Guardian?', () => {
  const map = kit.guardian!;

  it('maps the five rubric criteria of the Guardian to real checks', () => {
    const boss = J.nodes.find((n) => n.id === map.boss)!;
    expect(map.criteria.map((c) => c.id)).toEqual(boss.rubric!.map((r) => r.id));
    expect(map.criteria.map((c) => c.id)).toEqual(['explain', 'solve', 'implement', 'analyse', 'justify']);
    expect(map.note).toBe('This list adds no requirement and no XP; the Guardian is scored by its own rubric.');
  });

  it('shows the five states: strong, meets, not yet, recorded but not marked, no evidence yet', () => {
    let j = run(opened(), record('The whole project in one paragraph: linear, logistic, polynomial and L2.'));
    j = run(j, mark('linear', 'strong'), mark('logistic', 'meets'), mark('evaluation', 'notYet'));
    const impl = guardianReadiness(J, fold(J, j), map).find((c) => c.id === 'implement')!;
    expect(impl.label).toBe('Implement a solution');
    expect(impl.lines.map((x) => x.state)).toEqual(['strong', 'meets', 'notYet']);
    expect(impl.summary).toBe('1 Strong · 1 Meets · 1 Not yet');
    const justify = guardianReadiness(J, fold(J, j), map).find((c) => c.id === 'justify')!;
    expect(justify.lines.map((x) => [x.check, x.state])).toEqual([
      ['report', 'unmarked'],
      ['complexity', 'unmarked'],
      ['presentation', 'none'],
    ]);
    expect(justify.summary).toBe('2 Recorded, not marked · 1 No evidence yet');
    expect(new Set(guardianReadiness(J, fold(J, j), map).flatMap((c) => c.lines.map((x) => x.state)))).toEqual(new Set(GUARDIAN_STATES));
  });

  it('changes nothing it reads: no XP, no status, no event', () => {
    const j = opened();
    const before = fold(J, j);
    guardianReadiness(J, before, map);
    expect(fold(J, j)).toEqual(before);
  });

  it('reads the mid-journey demo with no event ignored', () => {
    const l = fold(J, demoJournal(J, 'midJourney'));
    expect(l.ignored).toBe(0);
    const solve = guardianReadiness(J, l, map).find((c) => c.id === 'solve')!;
    expect(solve.lines.find((x) => x.check === 'loss-gradients')!.state).toBe('strong');
    expect(solve.lines.find((x) => x.check === 'by-hand')!.state).toBe('meets');
  });
});

describe('the yard’s prompts', () => {
  const [chatgpt] = ASSISTANTS;
  it('the lesson carries the place’s tutor rules; without rules the prompt is exactly as before', () => {
    const step = currentStep(yard, undefined);
    const t = lessonPrompt(yard, 'W1', step, chatgpt!, null, kit.tutor);
    expect(t).toContain('Rules for this place:');
    expect(t).toContain('Never suggest scikit-learn');
    expect(t).toContain('What is your baseline?');
    expect(t).toContain('When did you open the test set?');
    const lib = J.nodes.find((n) => n.id === 'w1-library')!;
    const s = currentStep(lib, undefined);
    expect(lessonPrompt(lib, 'W1', s, chatgpt!, null, undefined)).toBe(lessonPrompt(lib, 'W1', s, chatgpt!));
    expect(lessonPrompt(lib, 'W1', s, chatgpt!)).not.toContain('Rules for this place');
    for (const id of ['w1-camp', 'w1-library', 'w1-observatory', 'w1-cottage']) expect(STUDY_KITS[id]!.tutor, id).toBeUndefined();
  });

  it('a part review quotes the part and its bars, and waits for the paste', () => {
    const c = yard.checks!.find((x) => x.id === 'evaluation')!;
    const t = partReviewPrompt(yard, c, kit.tutor);
    expect(t).toContain('"Part 3 — Evaluation protocol"');
    expect(t).toContain(`- Meets the bar: ${c.meets}`);
    expect(t).toContain(`- Strong — could teach it: ${c.strong}`);
    expect(t.endsWith('Wait for me to paste the part.')).toBe(true);
  });

  it('the panel asks two hard questions, answered without notes', () => {
    const t = panelPrompt(yard, 'W1');
    expect(t).toContain('two hard questions');
    expect(t).toContain('without notes');
    expect(t.endsWith('Start by asking me to begin.')).toBe(true);
  });
});

describe('the yard’s widget material (stage 3)', () => {
  it('the Curve Bench reads the generated data as it is, with three stations and a checked reference', () => {
    const b = kit.bench!;
    expect(b.data).toEqual(CURVE_DATA);
    expect(b.stations.map((x) => x.id)).toEqual(['fit', 'choose', 'test']);
    expect(b.data.lambdas).toEqual([0, 0.001, 0.01, 0.1]);
    expect(b.data.degrees).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(b.text.fresh).toContain('In a real project you rarely get fresh data');
    expect(b.text.visit).toContain('Each visit is a new study');
    expect(b.text.visit).toContain('the test set is opened once — and your report says when');
    expect(b.reference.url).toBe('https://developers.google.com/machine-learning/crash-course/overfitting/regularization');
  });

  it('the Threshold Gate carries the proposal’s forty and forty examples, and both cost profiles', () => {
    const g = kit.gate!;
    expect([g.balanced.positives.length, g.balanced.negatives.length]).toEqual([20, 20]);
    expect([g.imbalanced.positives, g.imbalanced.negatives.length]).toEqual([[0.81, 0.44], 38]);
    // The imbalanced negatives start with the balanced ones.
    expect(g.imbalanced.negatives.slice(0, 20)).toEqual(g.balanced.negatives);
    expect(g.costs.map((c) => [c.fp, c.fn])).toEqual([
      [1, 1],
      [1, 5],
    ]);
    expect(g.thresholds[0]).toBe(0.05);
    expect(g.thresholds.at(-1)).toBe(0.95);
    expect(g.reference.url).toBe('https://developers.google.com/machine-learning/crash-course/classification/thresholding');
  });

  it('their prompts carry the learner’s profile and end on what to do first', () => {
    for (const t of [curveBenchPrompt(), thresholdPrompt()]) expect(t).toContain(LEARNER.profile);
    expect(curveBenchPrompt()).toContain('why the intercept is not penalised');
    expect(curveBenchPrompt().endsWith('Start with the first question.')).toBe(true);
    expect(thresholdPrompt()).toContain('accuracy is misleading because the class is rare');
    expect(thresholdPrompt().endsWith('Start with the first problem.')).toBe(true);
  });
});
