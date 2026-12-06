import { describe, expect, it } from 'vitest';

import { JOURNEY } from '../content/journey';
import { STUDY_KITS } from '../content/studyKits';
import { fold } from '../domain/journal';
import { nodeState } from '../domain/progress';
import { GUARDIAN_STATES, guardianReadiness, weakestCriterion } from '../domain/readiness';
import { DEMO_LABEL, demoJournal } from './demo';

describe('the "Before the Guardian" demo', () => {
  const journal = demoJournal(JOURNEY, 'preBoss');
  const ledger = fold(JOURNEY, journal);
  const state = (id: string) => nodeState(JOURNEY, ledger.progress, id);

  it('sits between the empty journey and mid-journey in the demo bar', () => {
    expect(Object.keys(DEMO_LABEL)).toEqual(['fresh', 'preBoss', 'midJourney']);
    expect(DEMO_LABEL.preBoss).toBe('Before the Guardian (demo)');
  });

  it('replays cleanly, and every event is demo data', () => {
    expect(ledger.ignored).toBe(0);
    expect(journal.events.length).toBeGreaterThan(0);
    expect(journal.events.every((e) => e.demo === true)).toBe(true);
  });

  it('completes every World 01 place the Guardian asks for, and leaves the Guardian and the standing stones open', () => {
    for (const id of ['w1-camp', 'w1-library', 'w1-observatory', 'w1-cottage', 'w1-yard']) expect(['completed', 'mastered'], id).toContain(state(id));
    expect(state('w1-guardian')).toBe('available');
    expect(state('w1-stones')).toBe('available');
    expect(ledger.records['w1-guardian']).toBeUndefined();
  });

  it('records nothing beyond World 01', () => {
    const w1 = new Set(JOURNEY.nodes.filter((n) => n.world === 'w1').map((n) => n.id));
    expect(Object.keys(ledger.records).filter((id) => !w1.has(id))).toEqual([]);
  });

  it('shows every readiness state, and names analyse — the Flawed Ledger — as the criterion to prepare first', () => {
    const map = STUDY_KITS['w1-guardian']!.guardian!;
    const list = guardianReadiness(JOURNEY, ledger, map);
    const seen = new Set(list.flatMap((c) => c.lines.map((l) => l.state)));
    expect([...seen].sort()).toEqual([...GUARDIAN_STATES].sort());
    expect(weakestCriterion(list)).toBe('analyse');
    expect(map.criteria.find((c) => c.id === 'analyse')!.at).toBe('flawed-ledger');
  });
});
