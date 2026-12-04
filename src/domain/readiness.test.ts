import { describe, expect, it } from 'vitest';

import { type ActivityKind, type RubricLevel } from '../content/balance';
import { JOURNEY } from '../content/journey';
import { MASTERY, SKILL_LEVELS, type SkillLevel } from '../content/skills';
import { STUDY_KITS, StudyKitSchema } from '../content/studyKits';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal } from './journal';
import { currentStep, lessonPrompt } from './prompts';
import { lessonContext, route, signOf, unknownSources, WARMUP_SIGN, type Advice } from './readiness';
import { ASSISTANTS } from '../content/assistants';
import { demoJournal } from '../app/demo';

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

/** The observatory's route from what the camp and the library say (docs/proposals/w1-observatory-adaptive.md §4). */
describe('the observatory route, by profile', () => {
  const OBS = STUDY_KITS['w1-observatory']!;
  const UNITS = ['slopes', 'rules', 'gradient', 'loss-gradients', 'cross-entropy', 'descent', 'descent-numpy', 'what-loss-decides', 'think-aloud'] as const;
  type Row = readonly [Advice, Advice, Advice, Advice, Advice, Advice, Advice, Advice, Advice];
  const row = (l: ReturnType<typeof ledger>, warmup = false) => route(J, l, OBS, { warmup }).map((s) => s.advice);
  const reasons = (l: ReturnType<typeof ledger>, id: string, warmup = false) => route(J, l, OBS, { warmup }).find((s) => s.unit.id === id)!.because;
  const C = 'core', S = 'skim', R = 'reinforce', F = 'stretch';
  const ALL: Row = [C, C, C, C, C, C, C, C, C];

  /** Every activity of the camp and the library recorded, without marks: evidence only. */
  const evidence = (id: string) => {
    const n = J.nodes.find((x) => x.id === id)!;
    return [...n.activities.required, ...n.activities.mastery].map((a) => rec(a, id));
  };
  const BOTH = [...evidence('w1-camp'), ...evidence('w1-library')];
  const at = (node: string, check: string, level: RubricLevel): Command => ({ type: 'markCheck', node, check, level });
  const fresh = () => fold(J, EMPTY_JOURNAL);
  /** A skill is assessed only once a place that teaches it is started: evidence at the camp and the library, then one step here. */
  const calculus = (upTo: SkillLevel) => ledger(...BOTH, rec('guidedExercise', 'w1-observatory'), ...skill('calculus', upTo));

  it('builds on five prerequisites and runs nine units in four movements, each in a step of the place', () => {
    expect(OBS.prerequisites!.map((p) => p.id)).toEqual(['loop', 'ml-basics', 'dot-product', 'matrix-form', 'english']);
    expect(OBS.units!.map((u) => u.id)).toEqual(UNITS);
    expect(unknownSources(J, OBS)).toEqual([]);
    const obs = J.nodes.find((n) => n.id === 'w1-observatory')!;
    for (const u of OBS.units!) expect(obs.steps.some((s) => s.activity === u.step), u.id).toBe(true);
    expect(OBS.warmup!.questions).toHaveLength(5);
    expect(OBS.warmup!.level).toBeUndefined();
  });

  it('A. no signs: every unit is core', () => {
    expect(row(fresh())).toEqual(ALL);
  });

  it('B. the mid-journey demo: reinforce where the loop and NumPy are “not yet”, go further on the dot product and framing', () => {
    const l = fold(J, demoJournal(J, 'midJourney'));
    // The demo holds Bronze in Calculus: the rules are skimmed for it, the slopes reinforced (a weak need wins).
    expect(row(l)).toEqual([R, S, F, R, F, R, R, R, C]);
    expect(reasons(l, 'rules')).toEqual(['You hold Bronze in Calculus and Optimisation.']);
    // The warm-up adds nothing: it never reaches the Silver unit, and never overrides a weak need.
    expect(row(l, true)).toEqual(row(l));
  });

  it('C. everything strong: skim the introduction, go further everywhere else (the rules have no needs)', () => {
    const l = ledger(...BOTH, at('w1-camp', 'loop', 'strong'), at('w1-camp', 'framing', 'strong'), at('w1-camp', 'glossary', 'strong'), at('w1-library', 'similarity', 'strong'), at('w1-library', 'numpy', 'strong'), at('w1-library', 'math-reading', 'strong'));
    expect(row(l)).toEqual([S, C, F, F, F, F, F, F, F]);
  });

  it('D. Bronze in Calculus (and evidence only elsewhere): skim the slopes and the rules, not the gradient of a loss', () => {
    expect(row(calculus('bronze'))).toEqual([S, S, C, C, C, C, C, C, C]);
  });

  it('E. Silver in Calculus: skim the gradient of a loss too', () => {
    const l = calculus('silver');
    expect(row(l)).toEqual([S, S, C, S, C, C, C, C, C]);
    expect(reasons(l, 'loss-gradients')).toEqual(['You hold Silver in Calculus and Optimisation.']);
  });

  it('F. only NumPy “not yet”: reinforce the gradient of a loss and descent in NumPy', () => {
    expect(row(ledger(...BOTH, at('w1-library', 'numpy', 'notYet')))).toEqual([C, C, C, R, C, C, R, C, C]);
  });

  it('G. the maths reading “not yet” and the glossary strong: the library’s check speaks first, so reinforce thinking aloud', () => {
    expect(row(ledger(...BOTH, at('w1-library', 'math-reading', 'notYet'), at('w1-camp', 'glossary', 'strong')))).toEqual([C, C, C, C, C, C, C, C, R]);
  });

  it('H. evidence only, at the camp and the library: every unit is core', () => {
    expect(row(ledger(...BOTH))).toEqual(ALL);
  });

  it('I. the warm-up only: skim the two Bronze units, never the Silver one', () => {
    const l = fresh();
    expect(row(l, true)).toEqual([S, S, C, C, C, C, C, C, C]);
    expect(reasons(l, 'slopes', true)).toEqual([WARMUP_SIGN]);
    expect(reasons(l, 'loss-gradients', true)).toEqual([]);
    // Bronze held as well changes nothing more.
    expect(row(calculus('bronze'), true)).toEqual([S, S, C, C, C, C, C, C, C]);
  });

  it('E + warm-up: the gradient of a loss is skimmed for the skill, and says so', () => {
    const l = calculus('silver');
    expect(row(l, true)).toEqual([S, S, C, S, C, C, C, C, C]);
    expect(reasons(l, 'loss-gradients', true)).toEqual(['You hold Silver in Calculus and Optimisation.']);
  });

  it('the guided lesson after the warm-up alone skims the slopes and the rules, and leaves the gradient of a loss in', () => {
    expect(lessonContext(J, fresh(), OBS, 'guidedExercise', { warmup: true })).toEqual({
      shown: [],
      care: [],
      skim: ['Slopes and rates of change', 'The derivatives you will use'],
      further: [],
    });
    expect(lessonContext(J, fresh(), OBS, 'guidedExercise')).toBeNull();
  });
});

describe('the warm-up’s level (a generic kit)', () => {
  const unit = (id: string, level: SkillLevel) => ({ id, title: id, text: id, step: 'guidedExercise' as const, needs: [], skimWith: { skill: 'calculus', level } });
  const kit = (level?: SkillLevel) =>
    StudyKitSchema.parse({ units: [unit('b', 'bronze'), unit('s', 'silver')], warmup: { intro: 'i', questions: [{ q: 'q', a: 'a' }], ...(level ? { level } : {}) } });
  const by = (k: ReturnType<typeof kit>) => route(J, fold(J, EMPTY_JOURNAL), k, { warmup: true }).map((s) => s.advice);

  it('without a level counts as Bronze: it skims Bronze units, not Silver ones', () => {
    expect(by(kit())).toEqual(['skim', 'core']);
    expect(by(kit('bronze'))).toEqual(['skim', 'core']);
  });

  it('at Silver skims a Silver unit too', () => {
    expect(by(kit('silver'))).toEqual(['skim', 'skim']);
  });

  it('accepts only skill levels', () => {
    expect(StudyKitSchema.safeParse({ warmup: { intro: 'i', questions: [{ q: 'q', a: 'a' }], level: 'platinum-ish' } }).success).toBe(false);
  });
});

/** The cottage's route, before or after the observatory (docs/proposals/w1-cottage-adaptive.md §7.1, ADR 0018). */
describe('the cottage route, by profile', () => {
  const COT = STUDY_KITS['w1-cottage']!;
  const UNITS = ['describing', 'chance', 'bayes', 'random-variables', 'samples', 'likelihood', 'losses', 'how-sure', 'listen-tell'] as const;
  const row = (l: ReturnType<typeof ledger>, warmup = false) => route(J, l, COT, { warmup }).map((s) => s.advice);
  const reasons = (l: ReturnType<typeof ledger>, id: string) => route(J, l, COT).find((s) => s.unit.id === id)!.because;
  const C = 'core', S = 'skim', R = 'reinforce', F = 'stretch';

  const evidence = (id: string) => {
    const n = J.nodes.find((x) => x.id === id)!;
    return [...n.activities.required, ...n.activities.mastery].map((a) => rec(a, id));
  };
  const BOTH = [...evidence('w1-camp'), ...evidence('w1-library')];
  const at = (node: string, check: string, level: RubricLevel): Command => ({ type: 'markCheck', node, check, level });
  const demo = (...cmds: Command[]) => {
    let j = demoJournal(J, 'midJourney');
    for (const c of cmds) {
      const r = apply(J, j, c, new Date((clock += 60_000)));
      if (!r.ok) throw new Error(`${c.type}: ${r.error}`);
      j = r.journal;
    }
    return fold(J, j);
  };

  it('builds on six prerequisites and runs nine units, each in a step of the place', () => {
    expect(COT.prerequisites!.map((p) => p.id)).toEqual(['loop', 'framing', 'numpy', 'derivatives', 'loss-gradients', 'english']);
    expect(COT.units!.map((u) => u.id)).toEqual(UNITS);
    expect(unknownSources(J, COT)).toEqual([]);
  });

  it('A. newcomer: the library done, evidence only, the observatory not started — every unit is core', () => {
    const l = ledger(...BOTH);
    expect(l.records['w1-observatory']).toBeUndefined();
    expect(row(l)).toEqual([C, C, C, C, C, C, C, C, C]);
  });

  it('B. the mid-journey demo shows all four kinds of advice', () => {
    const l = fold(J, demoJournal(J, 'midJourney'));
    expect(row(l)).toEqual([S, S, F, R, R, F, R, F, C]);
    // The first source of derivatives is Bronze in Calculus, which the demo holds.
    expect(reasons(l, 'likelihood')).toEqual(['You hold Bronze in Calculus and Optimisation.']);
    expect(reasons(l, 'describing')).toEqual(['You hold Bronze in Probability and Statistics.']);
  });

  it('C. before the observatory, framing strong: U6 and U7 stay core with no sign from there', () => {
    const l = ledger(...BOTH, at('w1-camp', 'framing', 'strong'));
    expect(row(l)).toEqual([C, C, F, C, C, C, C, F, C]);
    expect(reasons(l, 'likelihood')).toEqual([]);
  });

  it('D. a strong observatory and a strong loop: go further on U4, U6, U7 and U8; NumPy still reinforces', () => {
    const l = demo(at('w1-camp', 'loop', 'strong'));
    expect(row(l)).toEqual([S, S, F, F, R, F, F, F, C]);
    expect(reasons(l, 'losses')).toEqual(['Your check “The learning loop” at The Learning Problem: Strong — could teach it.', 'Your check “Gradients of MSE and cross-entropy” at Gradients and Descent: Strong — could teach it.']);
  });

  it('E. the warm-up all right: skim only the two Bronze units', () => {
    const l = ledger(...BOTH);
    expect(row(l, true)).toEqual([S, S, C, C, C, C, C, C, C]);
  });

  it('the lesson prompt: unchanged without signs, and in the demo it names what the observatory showed', () => {
    expect(lessonContext(J, ledger(...BOTH), COT, 'guidedExercise')).toBeNull();
    const ctx = lessonContext(J, fold(J, demoJournal(J, 'midJourney')), COT, 'guidedExercise')!;
    expect(ctx.shown).toEqual(['Framing a problem', 'Derivatives', 'Gradients of MSE and cross-entropy']);
    expect(ctx.care.slice(0, 2)).toEqual(['The learning loop', 'NumPy and vectorised code']);
    expect(ctx.skim).toEqual(['Describing a scatter of readings', 'Chance: events and the rules']);
    expect(ctx.further.map((t) => t.split(':')[0])).toEqual(['A clue changes the odds', 'The most likely value', 'How sure can we be?']);
  });
});
