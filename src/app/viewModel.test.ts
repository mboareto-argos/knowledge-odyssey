import { beforeEach, describe, expect, it } from 'vitest';

import { JOURNEY } from '../content/journey';
import { PLAYER_DEFAULTS } from '../content/player';
import { EMPTY_JOURNAL, fold } from '../domain/journal';
import { demoCompleteCurrent, demoJournal } from './demo';
import { useApp } from './store';
import { feedbackLines, heroStop, hud, nodePanel, worldPanel } from './viewModel';

const EMPTY = fold(JOURNEY, EMPTY_JOURNAL);
const EVIDENCE = 'Recalled the definitions of span and rank; mixed up column and row space once.';
const initial = useApp.getState();
beforeEach(() => useApp.setState(initial, true));

describe('HUD', () => {
  it('starts honest: level 1, no XP, nothing completed, first boss far away', () => {
    expect(hud(JOURNEY, EMPTY, 'Ana')).toMatchObject({ name: 'Ana', level: 1, title: 'Curious Mind', xp: 0, completed: 0, total: 42, worldsCleared: 0, demo: false });
    expect(hud(JOURNEY, EMPTY, 'Ana').boss).toMatchObject({ done: 0, needed: 3, open: false });
  });

  it('starts the app on an empty journal with the default name', () => {
    const s = useApp.getState();
    expect(s.journal).toEqual(EMPTY_JOURNAL);
    expect(s.demo).toBeNull();
    expect(s.name).toBe(PLAYER_DEFAULTS.name);
  });

  it('keeps names tidy and bounded', () => {
    useApp.getState().rename('   A   very   long   explorer name indeed  ');
    expect(useApp.getState().name.length).toBeLessThanOrEqual(PLAYER_DEFAULTS.maxNameLength);
    useApp.getState().rename('   ');
    expect(useApp.getState().name).toBe(PLAYER_DEFAULTS.name);
  });

  it('refuses to open a locked world', () => {
    useApp.getState().openWorld('w3');
    expect(useApp.getState().view).toBe('overworld');
    useApp.getState().openWorld('w1');
    expect(useApp.getState().view).toBe('w1');
  });

  it('marks demo XP as demo data', () => {
    expect(hud(JOURNEY, fold(JOURNEY, demoJournal(JOURNEY, 'midJourney')), 'Ana').demo).toBe(true);
  });
});

describe('missions in the store', () => {
  it('records evidence, earns XP once and queues feedback', () => {
    const app = useApp.getState();
    expect(app.startMission('w1-camp')).toBeNull();
    expect(useApp.getState().ledger.xp).toBe(0);
    expect(app.recordActivity('w1-camp', 'activeReview', 'watched it')).toMatch(/characters/);
    expect(app.recordActivity('w1-camp', 'activeReview', EVIDENCE)).toBeNull();
    const s = useApp.getState();
    expect(s.ledger.xp).toBe(10);
    expect(s.progress.nodes['w1-camp']).toBe('completed');
    expect(feedbackLines(JOURNEY, s.feedback.at(-1)!.outcome).map((l) => l.text)).toEqual(['+10 XP', 'Completed: Trailhead: Setting Out', 'Unlocked: Vectors and Matrices']);
  });
});

describe('explorer position', () => {
  it('stands at the first camp on a fresh start', () => {
    expect(heroStop(JOURNEY, EMPTY.progress, 'overworld')).toBe('w1');
    expect(heroStop(JOURNEY, EMPTY.progress, 'w1')).toBe('w1-camp');
  });

  it("waits at a world's camp when the current place is elsewhere", () => {
    const mid = fold(JOURNEY, demoJournal(JOURNEY, 'midJourney')).progress;
    expect(heroStop(JOURNEY, mid, 'w1')).toBe('w1-camp');
    expect(heroStop(JOURNEY, mid, 'overworld')).toBe('w2');
  });

  it('moves on when the current place is completed (demo)', () => {
    const p = fold(JOURNEY, demoCompleteCurrent(JOURNEY, EMPTY_JOURNAL)).progress;
    expect(p.nodes['w1-camp']).toBe('completed');
    expect(heroStop(JOURNEY, p, 'w1')).not.toBe('w1-camp');
  });
});

describe('panels', () => {
  it('shows a locked boss with missing prerequisites and its reward', () => {
    const boss = nodePanel(JOURNEY, EMPTY, 'w1-guardian');
    expect(boss.state).toBe('locked');
    expect(boss.bossName?.toUpperCase()).toBe('THE MATHEMATICAL GUARDIAN');
    expect(boss.prerequisites.every((r) => !r.done)).toBe(true);
    expect(boss.xp).toBe(100);
    expect(boss.action).toMatchObject({ kind: 'none', enabled: false });
  });

  it('splits activities into required and mastery, with the XP each pays', () => {
    const p = nodePanel(JOURNEY, EMPTY, 'w1-camp');
    expect(p.action.kind).toBe('start');
    expect(p.activities.map((a) => [a.kind, a.required, a.xp])).toEqual([
      ['activeReview', true, 10],
      ['explainWithoutNotes', false, 20],
    ]);
    expect(p.attempts).toEqual([]);
  });

  it('says how to open a locked world', () => {
    expect(worldPanel(JOURNEY, EMPTY, 'w2').unlockHint?.toUpperCase()).toContain('THE MATHEMATICAL GUARDIAN');
    expect(worldPanel(JOURNEY, EMPTY, 'w1').unlockHint).toBeNull();
  });
});
