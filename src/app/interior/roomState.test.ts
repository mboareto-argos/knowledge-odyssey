import { describe, expect, it } from 'vitest';

import { JOURNEY } from '../../content/journey';
import type { BossAttempt, Ledger } from '../../domain/journal';
import { roomStateOf } from './roomState';

const attempt = (scores: BossAttempt['scores'], passed: boolean): BossAttempt => ({ at: '2026-12-05T10:00:00Z', scores, notes: {}, passed, mastered: false, hp: passed ? 0 : 0.4, xp: passed ? 100 : 0, demo: true });
const ledger = (attempts: BossAttempt[], completed = false): Ledger => ({ records: { 'w1-guardian': { activities: {}, checks: {}, attempts, xp: 0, ...(completed ? { completedAt: '2026-12-05T10:00:00Z' } : {}) } } }) as unknown as Ledger;

describe('the room’s state (ADR 0022)', () => {
  it('is dark and not done before any fight, and empty for a place without a rubric', () => {
    expect(roomStateOf(JOURNEY, ledger([]), 'w1-guardian')).toEqual({ done: false, glow: [0, 0, 0, 0, 0] });
    expect(roomStateOf(JOURNEY, ledger([]), 'w1-library')).toEqual({ done: false, glow: [] });
  });

  it('lights each axis by the last fight only, in the rubric’s order, and is done once the Guardian is defeated', () => {
    const first = attempt({ explain: 'strong', solve: 'meets', implement: 'notYet', analyse: 'notYet', justify: 'meets' }, false);
    const second = attempt({ explain: 'meets', solve: 'meets', implement: 'meets', analyse: 'strong', justify: 'meets' }, true);
    expect(roomStateOf(JOURNEY, ledger([first]), 'w1-guardian')).toEqual({ done: false, glow: [2, 1, 0, 0, 1] });
    expect(roomStateOf(JOURNEY, ledger([first, second], true), 'w1-guardian')).toEqual({ done: true, glow: [1, 1, 1, 2, 1] });
    expect(JOURNEY.nodes.find((n) => n.id === 'w1-guardian')!.rubric!.map((c) => c.id)).toEqual(['explain', 'solve', 'implement', 'analyse', 'justify']);
  });
});
