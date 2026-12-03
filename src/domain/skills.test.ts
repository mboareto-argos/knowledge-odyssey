import { describe, expect, it } from 'vitest';

import { EVIDENCE_MIN_CHARS } from '../content/balance';
import { JOURNEY } from '../content/journey';
import { JourneySchema } from '../content/schema';
import { MASTERY, type SkillLevel } from '../content/skills';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal, type JournalEvent } from './journal';
import { skillGate } from './skills';

const J = JOURNEY;
const EVIDENCE = 'Explained it to a friend without notes and answered their follow-up questions.';
let clock = Date.UTC(2026, 11, 1);
const now = () => new Date((clock += 60_000));

function run(journal: Journal, ...cmds: Command[]): Journal {
  for (const c of cmds) {
    const r = apply(J, journal, c, now());
    if (!r.ok) throw new Error(`${c.type}: ${r.error}`);
    journal = r.journal;
  }
  return journal;
}
const evidenceFor = (level: SkillLevel, text = EVIDENCE) => Object.fromEntries(MASTERY[level].criteria.map((c) => [c.id, text]));
const assess = (skill: string, level: SkillLevel, text = EVIDENCE): Command => ({ type: 'assessSkill', skill, level, evidence: evidenceFor(level, text) });
const rec = (node: string, activity: 'activeReview' | 'guidedExercise' | 'independentExercise'): Command => ({ type: 'record', node, activity, evidence: EVIDENCE });
/** Camp done, library started: Linear Algebra opens for assessment. */
const libraryStarted = () => run(EMPTY_JOURNAL, rec('w1-camp', 'activeReview'), { type: 'start', node: 'w1-library' });

describe('skill tree content', () => {
  it('has the brief’s groups and a skill for every world', () => {
    expect(J.groups.map((g) => g.name)).toEqual(expect.arrayContaining(['AI Fundamentals', 'Deep Learning', 'LLM Engineering', 'Agentic Systems', 'Production AI', 'Research Frontier', 'Professional English']));
    for (const w of J.worlds) expect(J.skills.some((s) => s.places.some((p) => J.nodes.find((n) => n.id === p)!.world === w.id))).toBe(true);
  });

  it('says what Bronze, Silver and Gold mean for every skill, and practises English at every boss', () => {
    for (const s of J.skills) for (const l of ['bronze', 'silver', 'gold'] as const) expect(s.levels[l].length, `${s.id} ${l}`).toBeGreaterThan(20);
    const english = J.skills.filter((s) => s.group === 'english');
    expect(english.length).toBeGreaterThanOrEqual(6);
    // The English track runs through every world, and every boss practises it.
    for (const w of J.worlds) expect(english.some((s) => s.places.some((p) => J.nodes.find((n) => n.id === p)!.world === w.id)), w.id).toBe(true);
    for (const b of J.nodes.filter((n) => n.kind === 'boss')) expect(english.some((s) => s.places.includes(b.id)), b.id).toBe(true);
  });

  it('rejects unknown places, unknown base skills and cycles', () => {
    const LV = { bronze: 'b', silver: 's', gold: 'g' };
    const base = { ...J, groups: [...J.groups], skills: [...J.skills] };
    const bad = (skills: typeof J.skills) => JourneySchema.safeParse({ ...base, skills }).success;
    expect(bad([...J.skills, { id: 'x', group: 'fundamentals', name: 'X', summary: 'X', places: ['w9-nowhere'], builds: [], levels: LV }])).toBe(false);
    expect(bad([...J.skills, { id: 'x', group: 'fundamentals', name: 'X', summary: 'X', places: ['w1-library'], builds: ['nope'], levels: LV }])).toBe(false);
    expect(bad(J.skills.map((s) => (s.id === 'linear-algebra' ? { ...s, builds: ['machine-learning'] } : s)))).toBe(false);
    expect(bad(J.skills)).toBe(true);
  });
});

describe('skill mastery', () => {
  it('starts with no mastery at all', () => {
    expect(fold(J, EMPTY_JOURNAL).skills).toEqual({});
  });

  it('opens a skill only once a mission that teaches it has started', () => {
    expect(apply(J, EMPTY_JOURNAL, assess('linear-algebra', 'bronze'), now())).toMatchObject({ ok: false, error: expect.stringContaining('Start a mission') });
    const j = run(libraryStarted(), assess('linear-algebra', 'bronze'));
    expect(fold(J, j).skills['linear-algebra']).toMatchObject({ level: 'bronze' });
  });

  it('needs Bronze in the skills it builds on', () => {
    const j = run(libraryStarted(), rec('w1-library', 'guidedExercise'), rec('w1-library', 'independentExercise'), { type: 'start', node: 'w1-observatory' });
    // Machine Learning (taught from the first camp) builds on Linear Algebra, Calculus and Probability.
    const need = 'Reach Bronze in Linear Algebra, Calculus and Optimisation, Probability and Statistics';
    expect(skillGate(J, fold(J, j).progress, {}, 'machine-learning')).toContain(need);
    const r = apply(J, j, assess('machine-learning', 'bronze'), now());
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining(need) });
  });

  it('goes Bronze → Silver → Gold, one level at a time', () => {
    let j = libraryStarted();
    expect(apply(J, j, assess('linear-algebra', 'silver'), now())).toMatchObject({ ok: false, error: 'Record Bronze first.' });
    j = run(j, assess('linear-algebra', 'bronze'));
    expect(apply(J, j, assess('linear-algebra', 'bronze'), now())).toMatchObject({ ok: false, error: 'Bronze is already recorded.' });
    j = run(j, assess('linear-algebra', 'silver'), assess('linear-algebra', 'gold'));
    expect(fold(J, j).skills['linear-algebra']!.assessments.map((a) => a.level)).toEqual(['bronze', 'silver', 'gold']);
    expect(apply(J, j, assess('linear-algebra', 'gold'), now())).toMatchObject({ ok: false, error: 'This skill is already at Gold.' });
  });

  it('needs written evidence for every criterion of the level', () => {
    const j = libraryStarted();
    const silverMissing = { type: 'assessSkill', skill: 'linear-algebra', level: 'bronze', evidence: { explain: 'too short' } } as const;
    expect(apply(J, j, silverMissing, now())).toMatchObject({ ok: false, error: expect.stringContaining(`${EVIDENCE_MIN_CHARS} characters`) });
    const k = run(j, assess('linear-algebra', 'bronze'));
    const partial = { type: 'assessSkill', skill: 'linear-algebra', level: 'silver', evidence: { solve: EVIDENCE } } as const;
    expect(apply(J, k, partial, now())).toMatchObject({ ok: false, error: expect.stringContaining('Implement a solution') });
  });

  it('is never granted by completing places or beating a boss, and earns no XP', () => {
    const j = run(libraryStarted(), rec('w1-library', 'guidedExercise'), rec('w1-library', 'independentExercise'));
    const l = fold(J, j);
    expect(l.progress.nodes['w1-library']).toBe('completed');
    expect(l.skills).toEqual({});
    const r = apply(J, j, assess('linear-algebra', 'bronze'), now());
    expect(r.ok && r.ledger.xp).toBe(l.xp);
    expect(r.ok && r.outcome).toMatchObject({ xp: 0, skill: { id: 'linear-algebra', level: 'bronze' } });
  });

  it('ignores forged assessments when replaying a journal', () => {
    const forged: JournalEvent = { type: 'skillAssessment', skill: 'transformers', level: 'gold', evidence: evidenceFor('gold'), at: '2026-12-01T00:00:00.000Z' };
    const l = fold(J, { events: [...libraryStarted().events, forged] });
    expect(l.skills).toEqual({});
    expect(l.ignored).toBe(1);
  });

  it('keeps assessments in the history', () => {
    const l = fold(J, run(libraryStarted(), assess('linear-algebra', 'bronze')));
    expect(l.history.at(-1)).toMatchObject({ skill: 'linear-algebra', text: 'Bronze mastery — Linear Algebra', xp: 0 });
  });
});
