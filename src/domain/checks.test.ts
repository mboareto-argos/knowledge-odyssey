import { describe, expect, it } from 'vitest';

import { RUBRIC_LEVELS, type ActivityKind, type RubricLevel } from '../content/balance';
import { JOURNEY } from '../content/journey';
import { JourneySchema } from '../content/schema';
import { demoJournal } from '../app/demo';
import { STUDY_KITS } from '../content/studyKits';
import { route } from './readiness';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal } from './journal';
import { nodeStates } from './progress';

/** Checks: per-concept marks after evidence, with no effect on progress (ADR 0016). */
const J = JOURNEY;
const EVIDENCE = 'Ran the validation cell; framed five problems from the billing service.';
let clock = Date.UTC(2026, 11, 3);
const now = () => new Date((clock += 60_000));

function run(journal: Journal, ...cmds: Command[]): Journal {
  for (const c of cmds) {
    const r = apply(J, journal, c, now());
    if (!r.ok) throw new Error(`${c.type}: ${r.error}`);
    journal = r.journal;
  }
  return journal;
}
const rec = (node: string, activity: ActivityKind): Command => ({ type: 'record', node, activity, evidence: EVIDENCE });
const mark = (node: string, check: string, level: RubricLevel): Command => ({ type: 'markCheck', node, check, level });
const node = (id: string) => J.nodes.find((n) => n.id === id)!;

describe('check content', () => {
  it('declares the camp, library and observatory checks of the proposals, each on an activity of its place', () => {
    expect(node('w1-camp').checks!.map((c) => [c.id, c.activity])).toEqual([
      ['env', 'activeReview'],
      ['framing', 'activeReview'],
      ['loop', 'explainWithoutNotes'],
      ['glossary', 'englishPractice'],
    ]);
    expect(node('w1-library').checks!.map((c) => [c.id, c.activity])).toEqual([
      ['by-hand', 'guidedExercise'],
      ['numpy', 'independentExercise'],
      ['similarity', 'explainWithoutNotes'],
      ['transform', 'explainWithoutNotes'],
      ['math-reading', 'englishPractice'],
    ]);
    expect(node('w1-observatory').checks!.map((c) => [c.id, c.activity])).toEqual([
      ['derivatives', 'guidedExercise'],
      ['loss-gradients', 'guidedExercise'],
      ['gradient', 'explainWithoutNotes'],
      ['descent', 'independentExercise'],
      ['speaking', 'englishPractice'],
    ]);
    // Other places have none yet: they work as before.
    expect(J.nodes.filter((n) => n.checks?.length).map((n) => n.id)).toEqual(['w1-camp', 'w1-library', 'w1-observatory']);
  });

  it('refuses a check on an activity the place does not have, or the same id twice', () => {
    const withChecks = (checks: unknown) => JourneySchema.safeParse({ ...J, nodes: J.nodes.map((n) => (n.id === 'w1-camp' ? { ...n, checks } : n)) });
    const c = { id: 'x', activity: 'activeReview', label: 'X', meets: 'm', strong: 's' };
    expect(withChecks([c]).success).toBe(true);
    expect(withChecks([{ ...c, activity: 'guidedExercise' }]).error?.issues[0]?.message).toContain('activity this place does not have');
    expect(withChecks([c, c]).error?.issues[0]?.message).toContain('check x twice');
  });
});

describe('checks in the journal', () => {
  it('needs the evidence of its activity first', () => {
    const j = run(EMPTY_JOURNAL, rec('w1-camp', 'activeReview'));
    const r = apply(J, j, mark('w1-camp', 'loop', 'meets'), now());
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining('Explain it without notes') });
    expect(apply(J, j, mark('w1-camp', 'env', 'meets'), now()).ok).toBe(true);
  });

  it('refuses unknown places, checks and levels', () => {
    const j = run(EMPTY_JOURNAL, rec('w1-camp', 'activeReview'));
    expect(apply(J, j, mark('w1-nowhere', 'env', 'meets'), now())).toMatchObject({ ok: false, error: 'Unknown place.' });
    expect(apply(J, j, mark('w1-camp', 'nope', 'meets'), now())).toMatchObject({ ok: false, error: expect.stringContaining('not part of this place') });
    expect(apply(J, j, mark('w1-camp', 'env', 'great' as RubricLevel), now())).toMatchObject({ ok: false, error: 'Unknown level.' });
    expect(apply(J, EMPTY_JOURNAL, mark('w1-library', 'by-hand', 'meets'), now())).toMatchObject({ ok: false, error: expect.stringContaining('locked') });
  });

  it('keeps the latest mark, and every mark stays in the journal', () => {
    let j = run(EMPTY_JOURNAL, rec('w1-camp', 'activeReview'));
    for (const level of RUBRIC_LEVELS) j = run(j, mark('w1-camp', 'env', level));
    j = run(j, mark('w1-camp', 'env', 'meets'));
    const l = fold(J, j);
    expect(l.records['w1-camp']!.checks).toEqual({ env: { level: 'meets', at: expect.any(String), demo: false } });
    expect(j.events.filter((e) => e.type === 'check')).toHaveLength(4);
    expect(l.ignored).toBe(0);
  });

  it('changes no XP, level, status, skill, boss or history', () => {
    const base = run(EMPTY_JOURNAL, rec('w1-camp', 'activeReview'), rec('w1-camp', 'explainWithoutNotes'), rec('w1-library', 'guidedExercise'));
    const marked = run(base, mark('w1-camp', 'env', 'notYet'), mark('w1-camp', 'framing', 'strong'), mark('w1-camp', 'loop', 'notYet'), mark('w1-library', 'by-hand', 'strong'));
    const a = fold(J, base);
    const b = fold(J, marked);
    expect(b.xp).toBe(a.xp);
    expect(b.level).toEqual(a.level);
    expect(b.progress).toEqual(a.progress);
    expect(nodeStates(J, b.progress)).toEqual(nodeStates(J, a.progress));
    expect(b.skills).toEqual(a.skills);
    expect(b.history).toEqual(a.history);
    const r = apply(J, base, mark('w1-camp', 'env', 'strong'), now());
    expect(r.ok && r.outcome).toMatchObject({ xp: 0, levelUp: null, completed: [], mastered: [], unlocked: [], boss: null, skill: null, items: [] });
  });

  it('tags demo marks like every other demo event', () => {
    const j = run(EMPTY_JOURNAL, rec('w1-camp', 'activeReview'));
    const r = apply(J, j, mark('w1-camp', 'env', 'meets'), now(), true);
    expect(r.ok && r.ledger.records['w1-camp']!.checks.env!.demo).toBe(true);
    expect(r.ok && r.ledger.hasDemo).toBe(true);
  });

  it('the mid-journey demo carries marks for the camp and the library, none ignored', () => {
    const l = fold(J, demoJournal(J, 'midJourney'));
    expect(l.ignored).toBe(0);
    expect(l.records['w1-camp']!.checks).toMatchObject({ env: { level: 'meets', demo: true }, framing: { level: 'strong', demo: true }, loop: { level: 'notYet', demo: true }, glossary: { level: 'strong', demo: true } });
    expect(Object.fromEntries(Object.entries(l.records['w1-library']!.checks).map(([k, v]) => [k, v.level]))).toEqual({ 'by-hand': 'meets', numpy: 'notYet', similarity: 'strong', transform: 'meets', 'math-reading': 'meets' });
  });

  it('the mid-journey demo shows every kind of advice in the library: skim, reinforce and go further', () => {
    const steps = route(J, fold(J, demoJournal(J, 'midJourney')), STUDY_KITS['w1-library']!);
    const by = Object.fromEntries(steps.map((s) => [s.unit.id, s.advice]));
    expect(by).toMatchObject({ 'vectors-as-data': 'skim', 'combining-vectors': 'skim', 'dot-product': 'reinforce', 'linear-models': 'reinforce', 'reading-maths': 'stretch' });
  });
});

describe('observatory checks', () => {
  const opened = () => {
    const all = (id: string) => [...node(id).activities.required, ...node(id).activities.mastery].map((a) => rec(id, a));
    return run(EMPTY_JOURNAL, ...all('w1-camp'), ...all('w1-library'));
  };

  it('are refused before the place opens, and before the evidence of their activity', () => {
    expect(apply(J, EMPTY_JOURNAL, mark('w1-observatory', 'derivatives', 'meets'), now())).toMatchObject({ ok: false, error: expect.stringContaining('locked') });
    const j = run(opened(), rec('w1-observatory', 'guidedExercise'));
    for (const c of ['gradient', 'descent', 'speaking']) expect(apply(J, j, mark('w1-observatory', c, 'meets'), now()).ok, c).toBe(false);
    for (const c of ['derivatives', 'loss-gradients']) expect(apply(J, j, mark('w1-observatory', c, 'strong'), now()).ok, c).toBe(true);
  });

  it('change no XP, level, status, skill, boss or history', () => {
    const base = run(opened(), rec('w1-observatory', 'guidedExercise'), rec('w1-observatory', 'independentExercise'));
    const marked = run(base, mark('w1-observatory', 'derivatives', 'strong'), mark('w1-observatory', 'loss-gradients', 'notYet'), mark('w1-observatory', 'descent', 'meets'));
    const a = fold(J, base);
    const b = fold(J, marked);
    expect(b.xp).toBe(a.xp);
    expect(b.level).toEqual(a.level);
    expect(b.progress).toEqual(a.progress);
    expect(nodeStates(J, b.progress)).toEqual(nodeStates(J, a.progress));
    expect(b.skills).toEqual(a.skills);
    expect(b.history).toEqual(a.history);
    expect(b.records['w1-observatory']!.checks).toMatchObject({ derivatives: { level: 'strong' }, 'loss-gradients': { level: 'notYet' }, descent: { level: 'meets' } });
  });
});
