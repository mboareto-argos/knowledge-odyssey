import { describe, expect, it } from 'vitest';

import { type ActivityKind, type RubricLevel } from '../content/balance';
import { JOURNEY } from '../content/journey';
import { MASTERY, SKILL_LEVELS, type SkillLevel } from '../content/skills';
import { STUDY_KITS, StudyKitSchema } from '../content/studyKits';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal } from './journal';
import { currentStep, lessonPrompt } from './prompts';
import { lessonContext, route, signOf, unknownSources, WARMUP_SIGN, type Advice } from './readiness';
import { ASSISTANTS } from '../content/assistants';

/** The library's route from what the camp says (docs/proposals/w1-library-adaptive.md §4–§6). */
const J = JOURNEY;
const KIT = STUDY_KITS['w1-library']!;
const EVIDENCE = 'Wrote it out without notes and checked it against the course notes.';
let clock = Date.UTC(2026, 11, 3);

function ledger(...cmds: Command[]) {
  let j: Journal = EMPTY_JOURNAL;
  for (const c of cmds) {
    const r = apply(J, j, c, new Date((clock += 60_000)));
    if (!r.ok) throw new Error(`${c.type}: ${r.error}`);
    j = r.journal;
  }
  return fold(J, j);
}
const rec = (activity: ActivityKind, node = 'w1-camp'): Command => ({ type: 'record', node, activity, evidence: EVIDENCE });
const mark = (check: string, level: RubricLevel): Command => ({ type: 'markCheck', node: 'w1-camp', check, level });
const skill = (id: string, upTo: SkillLevel): Command[] =>
  SKILL_LEVELS.slice(0, SKILL_LEVELS.indexOf(upTo) + 1).map((level) => ({ type: 'assessSkill', skill: id, level, evidence: Object.fromEntries(MASTERY[level].criteria.map((c) => [c.id, EVIDENCE])) }));
const CAMP = [rec('activeReview'), rec('explainWithoutNotes'), rec('englishPractice')];

/** Advice per unit id, in route order. */
const advice = (l: ReturnType<typeof ledger>) => Object.fromEntries(route(J, l, KIT).map((s) => [s.unit.id, s.advice])) as Record<string, Advice>;
const ALL_CORE = { 'vectors-as-data': 'core', 'combining-vectors': 'core', 'dot-product': 'core', 'matrices-as-tables': 'core', transformations: 'core', composition: 'core', 'linear-models': 'core', 'reading-maths': 'core' };

describe('library kit content', () => {
  it('builds on four prerequisites and runs eight units: seven from the vector to linear models, then reading the maths in English', () => {
    expect(KIT.prerequisites!.map((p) => p.id)).toEqual(['ml-basics', 'loop', 'python', 'english']);
    expect(KIT.units!.map((u) => u.id)).toEqual(Object.keys(ALL_CORE));
    expect(unknownSources(J, KIT)).toEqual([]);
    // The Python reinforcement reuses the camp's setup help.
    expect(KIT.units!.find((u) => u.id === 'matrices-as-tables')!.setupHelp).toBe('w1-camp');
    expect(STUDY_KITS['w1-camp']!.setup!.check.code).toContain('import numpy');
    const lib = J.nodes.find((n) => n.id === 'w1-library')!;
    for (const u of KIT.units!) expect(lib.steps.some((s) => s.activity === u.step), u.id).toBe(true);
  });

  it('refuses a unit that needs an unknown prerequisite, and finds sources pointing at nothing', () => {
    const bad = { ...KIT, units: [{ ...KIT.units![0]!, needs: ['nope'] }] };
    expect(StudyKitSchema.safeParse(bad).error?.issues[0]?.message).toContain('unknown prerequisite nope');
    const lost = { prerequisites: [{ id: 'x', label: 'X', sources: [{ kind: 'check' as const, node: 'w1-camp', check: 'nope' }, { kind: 'skill' as const, skill: 'alchemy', level: 'bronze' as const }] }] };
    expect(unknownSources(J, lost)).toEqual(['check w1-camp/nope', 'skill alchemy']);
  });
});

describe('signs', () => {
  const pre = (id: string) => KIT.prerequisites!.find((p) => p.id === id)!;

  it('say nothing before the camp, and evidence alone reads as meets', () => {
    expect(signOf(J, fold(J, EMPTY_JOURNAL), pre('loop'))).toEqual({ level: null, because: 'No sign yet from earlier places.' });
    expect(signOf(J, ledger(...CAMP), pre('loop'))).toMatchObject({ level: 'meets', because: expect.stringContaining('“Explain the loop” at The Learning Problem') });
  });

  it('take the first source that exists: a skill before a check before evidence', () => {
    const marked = ledger(...CAMP, mark('glossary', 'notYet'));
    expect(signOf(J, marked, pre('english'))).toMatchObject({ level: 'notYet', because: expect.stringContaining('English glossary') });
    const withSkill = ledger(...CAMP, mark('glossary', 'notYet'), ...skill('technical-reading', 'silver'));
    expect(signOf(J, withSkill, pre('english'))).toEqual({ level: 'strong', because: 'You hold Silver in Technical Reading and Vocabulary.' });
    // Bronze is below the level asked for, so it says nothing and the check speaks.
    expect(signOf(J, ledger(...CAMP, mark('glossary', 'meets'), ...skill('technical-reading', 'bronze')), pre('english')).level).toBe('meets');
  });
});

describe('the library route, by profile', () => {
  it('A. no signs (fresh, or camp evidence without marks): every unit is core', () => {
    expect(advice(fold(J, EMPTY_JOURNAL))).toEqual(ALL_CORE);
    expect(advice(ledger(...CAMP))).toEqual(ALL_CORE);
    expect(route(J, ledger(...CAMP), KIT).every((s) => !s.because.length && !s.extra)).toBe(true);
  });

  it('B. the loop “not yet”: reinforce the dot product and linear models, from a new angle', () => {
    const r = route(J, ledger(...CAMP, mark('loop', 'notYet')), KIT);
    expect(advice(ledger(...CAMP, mark('loop', 'notYet')))).toEqual({ ...ALL_CORE, 'dot-product': 'reinforce', 'linear-models': 'reinforce' });
    const dot = r.find((s) => s.unit.id === 'dot-product')!;
    expect(dot.extra).toContain('e = ŷ − y');
    expect(dot.because).toEqual(['Your check “The learning loop” at The Learning Problem: Not yet.']);
  });

  it('C. the environment “not yet”: reinforce matrices as tables, and nothing else changes', () => {
    expect(advice(ledger(...CAMP, mark('env', 'notYet')))).toEqual({ ...ALL_CORE, 'matrices-as-tables': 'reinforce' });
  });

  it('D. framing and loop strong: skim vectors as data, go further on the dot product and linear models', () => {
    const l = ledger(...CAMP, mark('framing', 'strong'), mark('loop', 'strong'));
    expect(advice(l)).toEqual({ ...ALL_CORE, 'vectors-as-data': 'skim', 'dot-product': 'stretch', 'linear-models': 'stretch' });
    expect(route(J, l, KIT).find((s) => s.unit.id === 'linear-models')!.extra).toContain('w = xᵀ(y − b) / xᵀx');
  });

  it('E. Bronze in Linear Algebra already: skim the first three units', () => {
    const l = ledger(...CAMP, { type: 'start', node: 'w1-library' }, ...skill('linear-algebra', 'bronze'));
    expect(advice(l)).toEqual({ ...ALL_CORE, 'vectors-as-data': 'skim', 'combining-vectors': 'skim', 'dot-product': 'skim' });
    expect(route(J, l, KIT)[0]!.because).toEqual(['You hold Bronze in Linear Algebra.']);
  });

  it('H. mixed (framing strong, loop not yet): each need is read on its own', () => {
    expect(advice(ledger(...CAMP, mark('framing', 'strong'), mark('loop', 'notYet')))).toEqual({ ...ALL_CORE, 'vectors-as-data': 'skim', 'dot-product': 'reinforce', 'linear-models': 'reinforce' });
  });

  it('F. the glossary “not yet”: reinforce the English reading with ten terms first', () => {
    const l = ledger(...CAMP, mark('glossary', 'notYet'));
    expect(advice(l)).toEqual({ ...ALL_CORE, 'reading-maths': 'reinforce' });
    expect(route(J, l, KIT).at(-1)!.extra).toContain('ten linear-algebra terms');
  });

  it('G. Silver in Technical Reading: go further after the summary', () => {
    const l = ledger(...CAMP, ...skill('technical-reading', 'silver'));
    expect(advice(l)).toEqual({ ...ALL_CORE, 'reading-maths': 'stretch' });
    expect(route(J, l, KIT).at(-1)!.extra).toContain('non-specialist in 80 words');
  });

  it('the warm-up, all right, suggests skimming the units with skimWith for the visit, never over a weak need', () => {
    expect(advice(ledger(...CAMP)) ).toEqual(ALL_CORE);
    const r = route(J, ledger(...CAMP), KIT, { warmup: true });
    expect(Object.fromEntries(r.map((x) => [x.unit.id, x.advice]))).toEqual({ ...ALL_CORE, 'vectors-as-data': 'skim', 'combining-vectors': 'skim', 'dot-product': 'skim' });
    expect(r[0]!.because).toEqual([WARMUP_SIGN]);
    expect(route(J, ledger(...CAMP, mark('loop', 'notYet')), KIT, { warmup: true }).find((x) => x.unit.id === 'dot-product')!.advice).toBe('reinforce');
  });

  it('reinforcing comes before skimming: a weak need wins over a skill held', () => {
    const l = ledger(...CAMP, mark('loop', 'notYet'), { type: 'start', node: 'w1-library' }, ...skill('linear-algebra', 'bronze'));
    expect(advice(l)['dot-product']).toBe('reinforce');
  });

  it('only suggests: the library stays open, and its activities and criteria are unchanged', () => {
    const lib = J.nodes.find((n) => n.id === 'w1-library')!;
    expect(lib.activities).toEqual({ required: ['guidedExercise', 'independentExercise'], mastery: ['explainWithoutNotes', 'englishPractice'] });
    expect(lib.completion).toBe('The exercise set and your own implementations are done and checked against NumPy.');
    expect(lib.mastery).toBe('You explain matrices as transformations without notes, and the English summary is written.');
    expect(lib.resources).toHaveLength(4);
    expect(lib.objectives.at(-1)).toContain('MSE in matrix form');
    expect(lib.steps.find((s) => s.activity === 'independentExercise')!.task).toContain('Learning Loop’s six examples in a matrix');
  });
});

describe('lesson context', () => {
  const lib = J.nodes.find((n) => n.id === 'w1-library')!;
  const step = (a: ActivityKind) => lib.steps.find((s) => s.activity === a)!;
  const [chatgpt] = ASSISTANTS;

  it('is null without signs, so the prompt is exactly the one without context', () => {
    for (const l of [fold(J, EMPTY_JOURNAL), ledger(...CAMP)]) {
      for (const s of lib.steps) expect(lessonContext(J, l, KIT, s.activity)).toBeNull();
      const st = currentStep(lib, undefined);
      expect(lessonPrompt(lib, 'W1', st, chatgpt!, lessonContext(J, l, KIT, st.activity))).toBe(lessonPrompt(lib, 'W1', st, chatgpt!));
    }
  });

  it('tells only what applies to the step: weak and strong needs, units to reinforce, skim or take further', () => {
    const l = ledger(...CAMP, mark('framing', 'strong'), mark('loop', 'notYet'), mark('env', 'meets'));
    expect(lessonContext(J, l, KIT, 'guidedExercise')).toEqual({
      shown: ['Machine Learning basics'],
      care: ['The learning loop', expect.stringMatching(/^The dot product: Rebuild the camp’s loss/)],
      skim: ['Vectors as data'],
      further: [],
    });
    // The independent exercise rests on the loop too (linear models) and on Python, which only meets the bar.
    const ind = lessonContext(J, l, KIT, 'independentExercise')!;
    expect(ind.shown).toEqual(['Machine Learning basics']);
    expect(ind.care[0]).toBe('The learning loop');
    expect(ind.care[1]).toMatch(/^Linear models in matrix form: Start from one example/);
    expect(lessonContext(J, l, KIT, 'englishPractice')).toBeNull();
  });

  it('goes into the prompt in fixed sections, the same every time', () => {
    const l = ledger(...CAMP, mark('framing', 'strong'), mark('loop', 'strong'));
    const ctx = lessonContext(J, l, KIT, 'independentExercise');
    const a = lessonPrompt(lib, 'W1', step('independentExercise'), chatgpt!, ctx);
    expect(a).toBe(lessonPrompt(lib, 'W1', step('independentExercise'), chatgpt!, lessonContext(J, l, KIT, 'independentExercise')));
    expect(a).toContain('What I have already shown:\n- Machine Learning basics\n- The learning loop');
    expect(a).toContain('Go further on:\n- Linear models in matrix form: With b fixed at 20');
    expect(a).not.toContain('Where I need more care:');
    expect(a).toContain('keep the exercises and their criteria the same');
    expect(a.indexOf('Go further on:')).toBeLessThan(a.indexOf('Teaching requirements:'));
  });
});
