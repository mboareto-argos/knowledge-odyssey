import { describe, expect, it } from 'vitest';

import { ACTIVITY_XP, type RubricLevel } from '../content/balance';
import { ASSISTANTS } from '../content/assistants';
import { JOURNEY } from '../content/journey';
import { LEARNER } from '../content/learner';
import { MASTERY } from '../content/skills';
import { commandFor, STUDY_KITS, StudyKitSchema } from '../content/studyKits';
import { joinParts } from './evidence';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal } from './journal';
import { nodeState } from './progress';
import { currentStep, lessonPrompt, moonPoolPrompt, partReviewPrompt, silverCupPrompt } from './prompts';
import { route, unknownSources } from './readiness';

/** The Moonwell's content (ADR 0035): the review in three parts, its checks, its kit and its prompts. */
const J = JOURNEY;
const well = J.nodes.find((n) => n.id === 'w2-well')!;
const kit = STUDY_KITS['w2-well']!;
const PARTS = ['Part 1 — The base', 'Part 2 — The second water', 'Part 3 — What was kept, what was lost'];
const LONG = 'Thirty characters at the very least, with numbers: 0.42.';

let clock = Date.UTC(2026, 11, 22);
const now = () => new Date((clock += 60_000));
function run(journal: Journal, ...cmds: Command[]): Journal {
  for (const c of cmds) {
    const r = apply(J, journal, c, now());
    if (!r.ok) throw new Error(`${c.type}: ${r.error}`);
    journal = r.journal;
  }
  return journal;
}
const parts = (names: string[]) => joinParts(names, Object.fromEntries(names.map((p) => [p, LONG])));
/** Every step of a place recorded, its parts labelled where its checks ask for them. */
const all = (id: string): Command[] => {
  const n = J.nodes.find((x) => x.id === id)!;
  return [...n.activities.required, ...n.activities.mastery].map((activity) => {
    const names = (n.checks ?? []).filter((c) => c.activity === activity && c.part).map((c) => c.part!);
    return { type: 'record', node: id, activity, evidence: names.length ? parts(names) : LONG };
  });
};
const assess = (skill: string, ...levels: ('bronze' | 'silver')[]): Command[] =>
  levels.map((level) => ({ type: 'assessSkill', skill, level, evidence: Object.fromEntries(MASTERY[level].criteria.map((c) => [c.id, LONG])) }));

/** World 01 behind, World 02 up to the tree recorded; the trial not done. */
const beforeGauntlets = () => {
  const boss = J.nodes.find((n) => n.id === 'w1-guardian')!;
  const scores = Object.fromEntries(boss.rubric!.map((c) => [c.id, 'meets' as const]));
  const notes = Object.fromEntries(boss.rubric!.map((c) => [c.id, LONG]));
  return run(
    EMPTY_JOURNAL,
    ...['w1-camp', 'w1-library', 'w1-observatory', 'w1-cottage', 'w1-yard'].flatMap(all),
    { type: 'fightBoss', node: 'w1-guardian', scores, notes },
    ...['w2-camp', 'w2-shrine', 'w2-tree'].flatMap(all),
  );
};
/** Backpropagation Silver earns the Gradient Gauntlets, which open the well. */
const opened = () => run(beforeGauntlets(), ...assess('linear-algebra', 'bronze', 'silver'), ...assess('calculus', 'bronze', 'silver'), ...assess('probability', 'bronze', 'silver'), ...assess('machine-learning', 'bronze', 'silver'), ...assess('neural-networks', 'bronze', 'silver'), ...assess('backpropagation', 'bronze', 'silver'));
const record = (activity: 'activeReview' | 'explainWithoutNotes' | 'englishPractice', evidence: string): Command => ({ type: 'record', node: 'w2-well', activity, evidence });
const mark = (check: string, level: RubricLevel = 'meets', node = 'w2-well'): Command => ({ type: 'markCheck', node, check, level });
const advice = (j: Journal, opts?: { warmup?: boolean }) => Object.fromEntries(route(J, fold(J, j), kit, opts).map((s) => [s.unit.id, s]));

describe('the well’s node', () => {
  it('keeps its kind, activities, weeks and XP: an optional discovery the Titan does not ask for', () => {
    expect(well.kind).toBe('discovery');
    expect(well.requires).toEqual(['w2-shrine']);
    expect(J.nodes.find((n) => n.id === 'w2-hydra')!.requires).not.toContain('w2-well');
    expect(well.weeks).toBe(0.5);
    expect(well.steps.map((s) => s.activity)).toEqual(['activeReview', 'explainWithoutNotes', 'englishPractice']);
    expect(well.steps.reduce((t, s) => t + ACTIVITY_XP[s.activity], 0)).toBe(50);
  });

  it('opens with the Gradient Gauntlets, whether or not the trial is done', () => {
    expect(nodeState(J, fold(J, beforeGauntlets()).progress, 'w2-well')).toBe('locked');
    const l = fold(J, opened());
    expect(l.records['w2-trial']).toBeUndefined();
    expect(nodeState(J, l.progress, 'w2-well')).toBe('available');
  });

  it('has the five checks of the proposal: three parts for the review', () => {
    expect(well.checks!.map((c) => [c.id, c.activity, c.part ?? null])).toEqual([
      ['base', 'activeReview', PARTS[0]],
      ['adapt', 'activeReview', PARTS[1]],
      ['kept-lost', 'activeReview', PARTS[2]],
      ['two-phases', 'explainWithoutNotes', null],
      ['paper', 'englishPractice', null],
    ]);
  });

  it('asks for a fresh start to compare with and the old text measured again, offers a base to those without one, and guards private notes', () => {
    const task = well.steps[0]!.task;
    for (const k of ['(1) The base', '(2) The second water', '(3) What was kept, what was lost', 'from scratch', 'same number of steps', 'gpt.py', 'if you have not built one yet', 'validation loss on Shakespeare after fine-tuning', 'keep anything confidential out']) expect(task).toContain(k);
    expect(well.steps[1]!.task).toContain('catastrophic forgetting');
    expect(well.completion).toContain('three parts');
  });

  it('has the four approved resources, each with a kind and a note', () => {
    expect(well.resources.map((r) => r.url)).toEqual([
      'https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf',
      'https://huggingface.co/learn/llm-course/chapter1/4',
      'https://d2l.ai/chapter_computer-vision/fine-tuning.html',
      'https://github.com/karpathy/ng-video-lecture',
    ]);
    expect(well.resources.every((r) => r.note && r.kind)).toBe(true);
  });
});

describe('a well check with a part, in the journal', () => {
  it('is refused when its part is missing, and marks earn nothing', () => {
    const partial = run(opened(), record('activeReview', parts(PARTS.slice(0, 2))));
    expect(apply(J, partial, mark('adapt'), now()).ok).toBe(true);
    expect(apply(J, partial, mark('kept-lost'), now())).toMatchObject({ ok: false, error: expect.stringContaining(PARTS[2]!) });
    let j = run(opened(), ...all('w2-well'));
    const before = fold(J, j).xp;
    j = run(j, ...well.checks!.map((c) => mark(c.id, 'strong')));
    expect(fold(J, j).xp).toBe(before);
    expect(fold(J, j).records['w2-well']!.xp).toBe(50);
  });
});

describe('the well’s adaptive route', () => {
  it('has seven units over the three steps, real sources, and every prerequisite read by one', () => {
    expect(StudyKitSchema.safeParse(kit).success).toBe(true);
    expect(unknownSources(J, kit)).toEqual([]);
    expect(kit.units!.map((u) => [u.id, u.step])).toEqual([
      ['its-own-teacher', 'activeReview'],
      ['a-base-worth-keeping', 'activeReview'],
      ['same-weights-new-water', 'activeReview'],
      ['against-a-fresh-start', 'activeReview'],
      ['what-the-well-forgets', 'activeReview'],
      ['tell-the-two-phases', 'explainWithoutNotes'],
      ['open-a-paper', 'englishPractice'],
    ]);
    const needs = new Set(kit.units!.flatMap((u) => u.needs ?? []));
    expect(kit.prerequisites!.map((p) => p.id).filter((id) => !needs.has(id))).toEqual([]);
  });

  it('skims nothing just because the gauntlets are held; the warm-up skims only where the labels come from', () => {
    const j = opened();
    const base = advice(j);
    expect(Object.values(base).map((s) => s.advice)).not.toContain('skim');
    const warm = advice(j, { warmup: true });
    expect(Object.keys(warm).filter((id) => warm[id]!.advice !== base[id]!.advice)).toEqual(['its-own-teacher']);
    expect(warm['its-own-teacher']!.advice).toBe('skim');
    expect(kit.warmup!.questions).toHaveLength(5);
  });

  it('without the trial the base is a core unit that names the other way; a weak mini-GPT falls back to it', () => {
    const none = advice(opened())['a-base-worth-keeping']!;
    expect(none.advice).toBe('core');
    expect(none.unit.text).toContain('If not, take the lecture’s gpt.py');
    const weak = advice(run(opened(), ...['w2-hut', 'w2-trial'].flatMap(all), mark('mini-gpt', 'notYet', 'w2-trial')))['a-base-worth-keeping']!;
    expect(weak.advice).toBe('reinforce');
    expect(weak.extra).toContain('use the lecture’s gpt.py as the base');
  });

  it('a weak set of optimisers at the tree sends fine-tuning back to the Three Winds', () => {
    const step = advice(run(opened(), mark('optimisers', 'notYet', 'w2-tree')))['same-weights-new-water']!;
    expect(step.advice).toBe('reinforce');
    expect(step.extra).toContain('Three Winds');
  });

  it('the units’ small sums hold', () => {
    const text = (id: string) => kit.units!.find((u) => u.id === id)!.text;
    expect(Math.log(65).toFixed(2)).toBe('4.17');
    expect(Math.exp(1.57).toFixed(1)).toBe('4.8');
    expect([...'the owl'].length - 1).toBe(6);
    expect(text('its-own-teacher')).toContain('six examples');
    // The measured figures (ADR 0035), the same wherever they are told.
    expect(text('a-base-worth-keeping')).toContain('about 1.57 on the first and about 1.99 on the second');
    expect(text('against-a-fresh-start')).toContain('about 1.34, came by step 500');
    expect(text('what-the-well-forgets')).toContain('from about 1.57 to about 2.26 after 1,000 steps');
    expect(text('what-the-well-forgets')).toContain('about 1.35 on Alice and 1.59 on Shakespeare');
  });
});

describe('the well’s kit', () => {
  const setup = kit.setup!;

  it('installs nothing, and a fresh start is sent to the tree', () => {
    const commands = [...setup.fresh, ...setup.existing].flatMap((s) => Object.values(s.commands)).join('\n');
    expect(commands).not.toContain('pip install');
    expect(setup.fresh[0]!.title).toContain('Great Neuron Tree');
    expect(commandFor(setup.existing[1]!, 'unix')).toBe('python -m pip show torch numpy');
  });

  it('fetches both texts, keeps to the base’s characters, and says what to do when Python cannot download', () => {
    const { code, expected } = setup.check;
    expect(code).toContain('# expected: 1115394 65');
    expect(code).toContain('# expected: about 143777 and 65');
    expect(code).toContain('c in vocabulary');
    expect(code).toContain('new.index("CHAPTER I.\\n")');
    expect(code).toContain('in your browser, save the page as');
    // Certificates are always checked.
    expect(code).not.toMatch(/unverified|CERT_NONE|verify=False/);
    expect(expected).toContain('143777');
  });
});

describe('the well’s prompts', () => {
  const [chatgpt] = ASSISTANTS;

  it('the lesson carries the tutor rules: a fresh start to compare with, both texts, a prediction first', () => {
    const t = lessonPrompt(well, 'W2', currentStep(well, undefined), chatgpt!, null, kit.tutor);
    expect(t).toContain('Rules for this place:');
    expect(t).toContain('trained from scratch on the same text');
    expect(t).toContain('ask which text it was measured on');
    expect(t).toContain('Which line will rise, and when?');
    for (const c of well.checks!.filter((x) => x.part)) expect(partReviewPrompt(well, c, kit.tutor), c.id).toContain(`"${c.part}"`);
  });

  it('the widgets’ two prompts carry the learner’s profile, never hand over answers, and end on what to do first', () => {
    for (const t of [moonPoolPrompt(), silverCupPrompt()]) {
      expect(t).toContain(LEARNER.profile);
      expect(t).toContain('Never give me the answer before I have tried');
      expect(t).toContain('never give me code to copy');
      expect(t.endsWith('Start with the first question.')).toBe(true);
    }
    expect(moonPoolPrompt()).toContain('perplexity');
    expect(silverCupPrompt()).toContain('a fresh start');
  });
});
