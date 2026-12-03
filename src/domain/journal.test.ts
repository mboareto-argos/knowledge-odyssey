import { describe, expect, it } from 'vitest';

import { ACTIVITY_XP, EVIDENCE_MIN_CHARS, LEVEL_XP, type ActivityKind, type RubricLevel } from '../content/balance';
import { JOURNEY } from '../content/journey';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal } from './journal';
import { levelOf } from './levels';
import { nodeState, xpAvailable } from './progress';

const J = JOURNEY;
const EVIDENCE = 'Solved exercises 1–8 by hand; checked answers against the key, missed #6.';
let clock = Date.UTC(2026, 11, 1);
const now = () => new Date((clock += 60_000));

function run(journal: Journal, ...cmds: Command[]): Journal {
  for (const c of cmds) {
    const r = apply(J, journal, c, now());
    if (!r.ok) throw new Error(`${c.type} ${"node" in c ? c.node : c.skill}: ${r.error}`);
    journal = r.journal;
  }
  return journal;
}
const rec = (node: string, activity: ActivityKind): Command => ({ type: 'record', node, activity, evidence: EVIDENCE });
const scores = (level: RubricLevel) => Object.fromEntries(J.nodes.find((n) => n.id === 'w1-guardian')!.rubric!.map((c) => [c.id, level]));
const notes = () => Object.fromEntries(Object.keys(scores('meets')).map((k) => [k, EVIDENCE]));

/** Complete World 1's prerequisites for the boss. */
function readyForBoss(): Journal {
  return run(
    EMPTY_JOURNAL,
    rec('w1-camp', 'activeReview'),
    rec('w1-library', 'guidedExercise'),
    rec('w1-library', 'independentExercise'),
    rec('w1-observatory', 'guidedExercise'),
    rec('w1-observatory', 'independentExercise'),
    rec('w1-cottage', 'guidedExercise'),
    rec('w1-yard', 'practicalChallenge'),
  );
}

describe('journal', () => {
  it('starts empty: no XP, level 1, nothing done', () => {
    const l = fold(J, EMPTY_JOURNAL);
    expect(l).toMatchObject({ xp: 0, ignored: 0, hasDemo: false });
    expect(l.level).toMatchObject({ level: 1, title: 'Curious Mind' });
    expect(l.progress.nodes).toEqual({});
  });

  it('gives no XP for starting a mission', () => {
    const j = run(EMPTY_JOURNAL, { type: 'start', node: 'w1-camp' });
    expect(fold(J, j).xp).toBe(0);
    expect(nodeState(J, fold(J, j).progress, 'w1-camp')).toBe('inProgress');
  });

  it('refuses evidence that is too short, activities on locked places, and repeats', () => {
    const short = apply(J, EMPTY_JOURNAL, { type: 'record', node: 'w1-camp', activity: 'activeReview', evidence: 'done' }, now());
    expect(short).toMatchObject({ ok: false });
    expect(!short.ok && short.error).toContain(String(EVIDENCE_MIN_CHARS));
    expect(apply(J, EMPTY_JOURNAL, rec('w1-library', 'guidedExercise'), now())).toMatchObject({ ok: false, error: expect.stringContaining('locked') });
    const once = run(EMPTY_JOURNAL, rec('w1-camp', 'activeReview'));
    expect(apply(J, once, rec('w1-camp', 'activeReview'), now())).toMatchObject({ ok: false });
    expect(apply(J, once, rec('w1-camp', 'practicalChallenge'), now())).toMatchObject({ ok: false });
  });

  it('completes a place on its required activities and masters it on the rest', () => {
    const r1 = apply(J, EMPTY_JOURNAL, rec('w1-camp', 'activeReview'), now());
    expect(r1.ok && r1.outcome).toMatchObject({ xp: ACTIVITY_XP.activeReview, completed: ['w1-camp'], unlocked: ['w1-library'] });
    const r2 = r1.ok ? apply(J, r1.journal, rec('w1-camp', 'explainWithoutNotes'), now()) : r1;
    expect(r2.ok && r2.outcome.mastered).toEqual([]);
    const r3 = r2.ok ? apply(J, r2.journal, rec('w1-camp', 'englishPractice'), now()) : r2;
    expect(r3.ok && r3.outcome).toMatchObject({ mastered: ['w1-camp'] });
    expect(r3.ok && r3.ledger.records['w1-camp']!.xp).toBe(xpAvailable(J.nodes[0]!));
  });

  it('never lets a boss be recorded as an activity', () => {
    expect(apply(J, readyForBoss(), rec('w1-guardian', 'bossPassed'), now())).toMatchObject({ ok: false });
  });

  it('keeps the boss locked until its prerequisites are done, whatever the XP', () => {
    const j = run(EMPTY_JOURNAL, rec('w1-camp', 'activeReview'), rec('w1-camp', 'explainWithoutNotes'), rec('w1-library', 'guidedExercise'), rec('w1-library', 'independentExercise'));
    expect(nodeState(J, fold(J, j).progress, 'w1-guardian')).toBe('locked');
    expect(apply(J, j, { type: 'fightBoss', node: 'w1-guardian', scores: scores('strong'), notes: notes() }, now())).toMatchObject({ ok: false });
  });

  it('defeats a boss only when every criterion passes; failed attempts stay recorded', () => {
    const ready = readyForBoss();
    const weak = { ...scores('strong'), implement: 'notYet' as RubricLevel };
    const lost = apply(J, ready, { type: 'fightBoss', node: 'w1-guardian', scores: weak, notes: notes() }, now());
    expect(lost.ok && lost.outcome.boss).toMatchObject({ passed: false, xp: 0 });
    expect(lost.ok && lost.outcome.xp).toBe(0);
    expect(lost.ok && nodeState(J, lost.ledger.progress, 'w1-guardian')).toBe('inProgress');
    expect(lost.ok && lost.outcome.boss!.hp).toBe(0.2);

    const won = lost.ok ? apply(J, lost.journal, { type: 'fightBoss', node: 'w1-guardian', scores: scores('meets'), notes: notes() }, now()) : lost;
    expect(won.ok && won.outcome).toMatchObject({ xp: ACTIVITY_XP.bossPassed, worldsOpened: ['w2'], completed: ['w1-guardian'] });
    expect(won.ok && won.ledger.records['w1-guardian']!.attempts).toHaveLength(2);
    expect(won.ok && won.outcome.boss!.hp).toBe(0);

    const again = won.ok ? apply(J, won.journal, { type: 'fightBoss', node: 'w1-guardian', scores: scores('strong'), notes: notes() }, now()) : won;
    expect(again.ok && again.outcome).toMatchObject({ xp: 0, mastered: ['w1-guardian'] });
  });

  it('asks for evidence for every criterion claimed', () => {
    const r = apply(J, readyForBoss(), { type: 'fightBoss', node: 'w1-guardian', scores: scores('meets'), notes: { explain: EVIDENCE } }, now());
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining('evidence') });
  });

  it('ignores events that break a rule when replayed (an edited backup)', () => {
    const forged: Journal = { events: [{ type: 'activity', node: 'w1-guardian', activity: 'bossPassed', evidence: EVIDENCE, at: '2026-01-01T00:00:00Z' }] };
    expect(fold(J, forged)).toMatchObject({ xp: 0, ignored: 1 });
  });
});

describe('levels', () => {
  it('climbs with XP and unlocks titles', () => {
    expect(levelOf(0)).toMatchObject({ level: 1, title: 'Curious Mind', next: LEVEL_XP[1] });
    expect(levelOf(LEVEL_XP[2]!)).toMatchObject({ level: 3, title: 'Apprentice', progress: 0 });
    expect(levelOf(99_999)).toMatchObject({ level: LEVEL_XP.length, title: 'AI Master', next: null, progress: 1 });
  });

  it('puts the top level within reach of the whole journey, and not before', () => {
    const total = J.nodes.reduce((s, n) => s + xpAvailable(n), 0);
    expect(total).toBeGreaterThanOrEqual(LEVEL_XP.at(-1)!);
    const fiveWorlds = J.nodes.filter((n) => n.world !== 'w6').reduce((s, n) => s + xpAvailable(n), 0);
    expect(fiveWorlds).toBeLessThan(LEVEL_XP.at(-1)!);
  });
});
