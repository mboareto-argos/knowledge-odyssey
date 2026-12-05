import { describe, expect, it } from 'vitest';

import { ACTIVITY_XP, type RubricLevel } from '../content/balance';
import { interiorOf } from '../content/interiors';
import { JOURNEY } from '../content/journey';
import { MASTERY } from '../content/skills';
import { STUDY_KITS } from '../content/studyKits';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal } from './journal';
import { examinerPrompt, ledgerPrompt, mockOralPrompt } from './prompts';
import { guardianReadiness, route, unknownSources, weakestCriterion } from './readiness';

/** The Guardian's hall, stage 2 (ADR 0022): the node unchanged but for its task and resources, the kit, the shared map and the prompts. */
const J = JOURNEY;
const boss = J.nodes.find((n) => n.id === 'w1-guardian')!;
const kit = STUDY_KITS['w1-guardian']!;
const hall = interiorOf('w1-guardian')!;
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
/** Every place the Guardian needs, recorded without a single check marked. */
const world = () => run(EMPTY_JOURNAL, ...['w1-camp', 'w1-library', 'w1-observatory', 'w1-cottage', 'w1-yard'].flatMap(all));
const mark = (node: string, check: string, level: RubricLevel): Command => ({
  type: 'markCheck',
  node,
  check,
  level,
});

/** Which unit reviews which criterion. */
const UNIT_OF: Record<string, string> = {
  explain: 'say-it',
  solve: 'solve-it',
  implement: 'model-it',
  analyse: 'find-the-flaw',
  justify: 'defend-it',
};

describe('the Guardian’s node', () => {
  it('keeps its kind, its one step, its rubric and its 100 XP, and has no checks: the rubric is its checks', () => {
    expect(boss.kind).toBe('boss');
    expect(boss.activities).toEqual({ required: ['bossPassed'], mastery: [] });
    expect(ACTIVITY_XP.bossPassed).toBe(100);
    expect(boss.rubric!.map((c) => c.id)).toEqual(['explain', 'solve', 'implement', 'analyse', 'justify']);
    expect(boss.checks).toBeUndefined();
  });

  it('names, in its task, the point of the hall that prepares each criterion', () => {
    const task = boss.steps[0]!.task;
    for (const c of kit.guardian!.criteria) {
      const q = hall.points.find((p) => p.id === c.at)!;
      expect(task, c.id).toContain(`(the ${q.label})`);
    }
  });

  it('has four resources with a note each, and none behind a university login', () => {
    expect(boss.resources.map((r) => r.url)).toEqual([
      'https://mml-book.github.io/',
      'https://developers.google.com/machine-learning/crash-course/overfitting',
      'https://developers.google.com/machine-learning/crash-course/classification/thresholding',
      'https://scikit-learn.org/stable/common_pitfalls.html',
    ]);
    for (const r of boss.resources) expect(r.note, r.title).toBeTruthy();
  });
});

describe('the Guardian’s kit', () => {
  it('points only at real places, checks and skills', () => {
    expect(unknownSources(J, kit)).toEqual([]);
  });

  it('reviews each criterion in one unit, resting on the checks the map reads for it, all in the fight’s one step', () => {
    expect(kit.units!.map((u) => u.id)).toEqual(['how-it-judges', 'say-it', 'solve-it', 'model-it', 'find-the-flaw', 'defend-it']);
    expect(kit.units!.every((u) => u.step === 'bossPassed')).toBe(true);
    for (const c of kit.guardian!.criteria) {
      const u = kit.units!.find((x) => x.id === UNIT_OF[c.id])!;
      expect(u.needs, c.id).toEqual(c.checks.map((x) => x.check));
      expect(u.reinforce, c.id).toBeTruthy();
    }
    // Every prerequisite reads its check first.
    for (const p of kit.prerequisites!) expect(p.sources[0]!.kind, p.id).toBe('check');
  });

  it('has one source for “Ready for the Guardian?”: the yard reads the same map, unchanged, and each criterion leads to its point in the hall', () => {
    expect(STUDY_KITS['w1-yard']!.guardian).toEqual(kit.guardian);
    expect(kit.guardian!.criteria.map((c) => [c.id, c.checks.length])).toEqual([
      ['explain', 6],
      ['solve', 5],
      ['implement', 3],
      ['analyse', 2],
      ['justify', 3],
    ]);
    const at = Object.fromEntries(kit.guardian!.criteria.map((c) => [c.id, hall.points.find((p) => p.id === c.at)]));
    expect(at.explain!.kind).toBe('english');
    expect(at.solve!.widget).toBe('reckoningTablets');
    expect(at.implement!.kind).toBe('practice');
    expect(at.analyse!.widget).toBe('flawedLedger');
    expect(at.justify!.kind).toBe('lesson');
  });

  it('offers datasets the yard did not use, and a silver warm-up of one question per criterion', () => {
    const yard = new Set(STUDY_KITS['w1-yard']!.datasets!.items.map((d) => d.doi));
    expect(kit.datasets!.items.map((d) => d.doi)).toEqual(['10.24432/C5VW2C', '10.24432/C5MW4Z', '10.24432/C5002N', '10.24432/C5660T']);
    for (const d of kit.datasets!.items) expect(yard.has(d.doi), d.name).toBe(false);
    expect(kit.warmup!.level).toBe('silver');
    expect(kit.warmup!.questions.map((q) => q.q.split(':')[0])).toEqual(['Explain', 'Solve', 'Implement', 'Analyse', 'Justify']);
  });

  it('adapts: evidence alone is core, a weak check sends the units that rest on it back to its room, and a Silver in ML or the warm-up skims how it judges', () => {
    const base = fold(J, world());
    expect(route(J, base, kit).map((s) => s.advice)).toEqual(['core', 'core', 'core', 'core', 'core', 'core']);
    const weak = fold(J, run(world(), mark('w1-cottage', 'bayes', 'notYet')));
    const r = route(J, weak, kit);
    expect(r.filter((s) => s.advice === 'reinforce').map((s) => s.unit.id)).toEqual(['solve-it', 'find-the-flaw']);
    expect(r.find((s) => s.unit.id === 'find-the-flaw')!.extra).toContain('Parcel Map');
    expect(route(J, base, kit, { warmup: true })[0]!.advice).toBe('skim');
    const assess = (skill: string, level: 'bronze' | 'silver'): Command => ({
      type: 'assessSkill',
      skill,
      level,
      evidence: Object.fromEntries(MASTERY[level].criteria.map((c) => [c.id, LONG])),
    });
    // Machine Learning builds on the three mathematics skills, so they come first.
    const ml = run(world(), assess('linear-algebra', 'bronze'), assess('calculus', 'bronze'), assess('probability', 'bronze'), assess('machine-learning', 'bronze'), assess('machine-learning', 'silver'));
    expect(route(J, fold(J, ml), kit)[0]!.advice).toBe('skim');
  });

  it('puts the weakest criterion first: nothing yet before anything, and a weak check before a recorded one', () => {
    expect(weakestCriterion(guardianReadiness(J, fold(J, EMPTY_JOURNAL), kit.guardian!))).toBe('explain');
    expect(weakestCriterion(guardianReadiness(J, fold(J, run(world(), mark('w1-cottage', 'bayes', 'notYet'))), kit.guardian!))).toBe('analyse');
    const strong = kit.guardian!.criteria.flatMap((c) => c.checks.map((x) => mark(x.node, x.check, 'strong')));
    const unique = strong.filter((c, i) => strong.findIndex((d) => JSON.stringify(d) === JSON.stringify(c)) === i);
    expect(weakestCriterion(guardianReadiness(J, fold(J, run(world(), ...unique)), kit.guardian!))).toBeNull();
  });
});

describe('the Guardian’s prompts', () => {
  it('a mock oral for one block: its title, what it covers, the minutes, and three follow-up questions', () => {
    const b = kit.oral!.blocks[1]!;
    const p = mockOralPrompt(boss, b, kit.oral!.minutes);
    expect(p).toContain(b.title);
    for (const c of b.covers) expect(p).toContain(c);
    expect(p).toContain('20-minute oral explanation');
    expect(p).toContain('three follow-up questions');
    expect(mockOralPrompt(boss, b, 20)).toBe(p);
    expect(kit.oral!.blocks.map((x) => x.id)).toEqual(['transformations', 'descent', 'losses', 'generalisation']);
  });

  it('an examiner for the justify criterion, with the kit’s rules; and a critique that hides flaws and never hints', () => {
    const e = examinerPrompt(boss, kit.tutor);
    expect(e).toContain(boss.rubric!.find((c) => c.id === 'justify')!.description);
    for (const r of kit.tutor!) expect(e).toContain(r);
    const l = ledgerPrompt();
    expect(l).toContain('Hide two or three flaws');
    expect(l).toContain('Do not hint');
  });
});
