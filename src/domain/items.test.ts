import { describe, expect, it } from 'vitest';

import { JOURNEY } from '../content/journey';
import { JourneySchema } from '../content/schema';
import { MASTERY, type SkillLevel } from '../content/skills';
import { ownedItems, wornGear } from './items';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal, type JournalEvent } from './journal';
import { nodeState } from './progress';
import { nextLevel } from './skills';

const J = JOURNEY;
const EVIDENCE = 'Wrote it up in my notes and checked it against the exercises from the course.';
let clock = Date.UTC(2026, 11, 1);
const now = () => new Date((clock += 60_000));

const assess = (skill: string, level: SkillLevel): Command => ({
  type: 'assessSkill',
  skill,
  level,
  evidence: Object.fromEntries(MASTERY[level].criteria.map((c) => [c.id, EVIDENCE])),
});

/** Every activity of a place (bosses: a strong fight). */
function finish(id: string): Command[] {
  const n = J.nodes.find((x) => x.id === id)!;
  if (n.kind === 'boss') {
    const scores = Object.fromEntries(n.rubric!.map((c) => [c.id, 'strong' as const]));
    const notes = Object.fromEntries(n.rubric!.map((c) => [c.id, EVIDENCE]));
    return [{ type: 'fightBoss', node: id, scores, notes }];
  }
  return [...n.activities.required, ...n.activities.mastery].map((activity) => ({ type: 'record', node: id, activity, evidence: EVIDENCE }));
}

function run(journal: Journal, ...cmds: Command[]): Journal {
  for (const c of cmds) {
    const r = apply(J, journal, c, now());
    if (!r.ok) throw new Error(`${c.type}: ${r.error}`);
    journal = r.journal;
  }
  return journal;
}

/** Do everything that is open, again and again, optionally assessing skills too. */
function playAll(withMastery: boolean): Journal {
  let journal = EMPTY_JOURNAL;
  for (let changed = true; changed; ) {
    changed = false;
    const l = fold(J, journal);
    for (const n of J.nodes)
      if (nodeState(J, l.progress, n.id) === 'available') {
        journal = run(journal, ...finish(n.id));
        changed = true;
      }
    if (!withMastery) continue;
    for (const s of J.skills) {
      const next = nextLevel(fold(J, journal).skills[s.id]?.level);
      if (!next) continue;
      const r = apply(J, journal, assess(s.id, next), now());
      if (r.ok) {
        journal = r.journal;
        changed = true;
      }
    }
  }
  return journal;
}

describe('item content', () => {
  it('has one relic per world and gear that opens only optional places', () => {
    for (const w of J.worlds) expect(J.items.filter((i) => i.source.type === 'boss' && i.source.world === w.id)).toHaveLength(1);
    const gated = J.items.flatMap((i) => i.opens).map((id) => J.nodes.find((n) => n.id === id)!);
    expect(gated.length).toBeGreaterThan(0);
    for (const n of gated) expect(['side', 'discovery']).toContain(n.kind);
  });

  it('rejects gear on the main path, a skill taught only behind an item, and two items for one place', () => {
    const lens = J.items.find((i) => i.id === 'vector-lens')!;
    const withItems = (items: typeof J.items) => JourneySchema.safeParse({ ...J, items }).success;
    const swap = (patch: Partial<typeof lens>) => J.items.map((i) => (i.id === lens.id ? { ...i, ...patch } : i));
    expect(withItems(J.items)).toBe(true);
    expect(withItems(swap({ opens: ['w1-library'] }))).toBe(false); // a main place
    expect(withItems(swap({ opens: ['w1-cottage'] }))).toBe(false); // the only place teaching Probability
    expect(withItems(swap({ opens: ['w2-well'] }))).toBe(false); // already opened by the gauntlets
    expect(withItems(swap({ slot: undefined }))).toBe(false);
    expect(withItems(swap({ source: { type: 'mastery', skill: 'alchemy', level: 'silver' } }))).toBe(false);
    expect(withItems(J.items.filter((i) => i.id !== 'axiom-sigil'))).toBe(false); // World 1 without a relic
  });
});

describe('items', () => {
  it('start empty', () => {
    expect(ownedItems(J, fold(J, EMPTY_JOURNAL).progress)).toEqual([]);
  });

  it('can all be reached, with every place, by a learner who does everything', () => {
    const l = fold(J, playAll(true));
    expect(ownedItems(J, l.progress).map((i) => i.id)).toEqual(J.items.map((i) => i.id));
    for (const n of J.nodes) expect([n.id, l.progress.nodes[n.id]]).toEqual([n.id, 'mastered']);
    expect(l.ignored).toBe(0);
  });

  it('are never needed on the main path: without any mastery, every boss still falls', () => {
    const l = fold(J, playAll(false));
    for (const w of J.worlds) expect(l.progress.nodes[w.boss.node]).toBe('mastered');
    expect(ownedItems(J, l.progress).every((i) => i.kind === 'relic')).toBe(true);
    const gated = J.items.flatMap((i) => i.opens);
    for (const id of gated) expect(nodeState(J, l.progress, id)).toBe('locked');
  });

  it('give a relic for a boss and gear for the mastery it asks for, not for completing places', () => {
    let j = run(EMPTY_JOURNAL, ...finish('w1-camp'), ...finish('w1-library'));
    expect(nodeState(J, fold(J, j).progress, 'w1-stones')).toBe('locked');
    j = run(j, assess('linear-algebra', 'bronze'));
    expect(ownedItems(J, fold(J, j).progress)).toEqual([]);
    const r = apply(J, j, assess('linear-algebra', 'silver'), now());
    expect(r.ok && r.outcome.items).toEqual(['vector-lens']);
    expect(r.ok && r.outcome.unlocked).toEqual(['w1-stones']);
    expect(r.ok && nodeState(J, r.ledger.progress, 'w1-stones')).toBe('available');
  });

  it('lock their place until held: commands are refused and forged events ignored', () => {
    const j = run(EMPTY_JOURNAL, ...finish('w1-camp'), ...finish('w1-library'));
    expect(apply(J, j, { type: 'start', node: 'w1-stones' }, now())).toMatchObject({ ok: false, error: 'You need the Vector Lens to enter.' });
    const forged: JournalEvent = { type: 'activity', node: 'w1-stones', activity: 'activeReview', evidence: EVIDENCE, at: '2026-12-02T00:00:00.000Z' };
    const l = fold(J, { events: [...j.events, forged] });
    expect(l.progress.nodes['w1-stones']).toBeUndefined();
    expect(l.ignored).toBe(1);
  });

  it('are worn automatically, by choice, or not at all', () => {
    const l = fold(J, playAll(true));
    expect(wornGear(J, l.progress, {}).body?.id).toBe('thermal-coat');
    expect(wornGear(J, l.progress, { body: 'tide-suit' }).body?.id).toBe('tide-suit');
    expect(wornGear(J, l.progress, { body: null }).body).toBeUndefined();
    // A chosen piece that is not held falls back to what is.
    const early = fold(J, run(EMPTY_JOURNAL, ...finish('w1-camp'), { type: 'start', node: 'w1-library' }, assess('linear-algebra', 'bronze'), assess('linear-algebra', 'silver')));
    expect(wornGear(J, early.progress, { body: 'tide-suit', tool: 'vector-lens' })).toEqual({ tool: J.items.find((i) => i.id === 'vector-lens') });
  });
});
