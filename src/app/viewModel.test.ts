import { describe, expect, it } from 'vitest';

import { JOURNEY } from '../content/journey';
import { PLAYER_DEFAULTS } from '../content/player';
import { EMPTY_PROGRESS } from '../domain/progress';
import { demoCompleteCurrent, demoProgress } from './demo';
import { useApp } from './store';
import { heroStop, hud, nodePanel, worldPanel } from './viewModel';

describe('HUD', () => {
  it('starts honest: level 1, no XP, nothing completed', () => {
    expect(hud(JOURNEY, EMPTY_PROGRESS, 'Ana')).toMatchObject({ name: 'Ana', level: 1, xp: 0, completed: 0, total: 42, worldsCleared: 0 });
  });

  it('starts the app on the empty progress with the default name', () => {
    const s = useApp.getState();
    expect(s.progress).toEqual(EMPTY_PROGRESS);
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
});

describe('explorer position', () => {
  it('stands at the first camp on a fresh start', () => {
    expect(heroStop(JOURNEY, EMPTY_PROGRESS, 'overworld')).toBe('w1');
    expect(heroStop(JOURNEY, EMPTY_PROGRESS, 'w1')).toBe('w1-camp');
  });

  it("waits at a world's camp when the current place is elsewhere", () => {
    expect(heroStop(JOURNEY, demoProgress(JOURNEY, 'midJourney'), 'w1')).toBe('w1-camp');
    expect(heroStop(JOURNEY, demoProgress(JOURNEY, 'midJourney'), 'overworld')).toBe('w2');
  });

  it('moves on when the current place is completed (demo)', () => {
    const p = demoCompleteCurrent(JOURNEY, EMPTY_PROGRESS);
    expect(p.nodes['w1-camp']).toBe('completed');
    expect(heroStop(JOURNEY, p, 'w1')).not.toBe('w1-camp');
  });
});

describe('panels', () => {
  it('lists missing prerequisites and the XP on offer', () => {
    const boss = nodePanel(JOURNEY, EMPTY_PROGRESS, 'w1-guardian');
    expect(boss.state).toBe('locked');
    expect(boss.bossName?.toUpperCase()).toBe('THE MATHEMATICAL GUARDIAN');
    expect(boss.prerequisites.every((r) => !r.done)).toBe(true);
    expect(boss.xp).toBe(100);
    expect(boss.attempts).toEqual([]);
  });

  it('says how to open a locked world', () => {
    expect(worldPanel(JOURNEY, EMPTY_PROGRESS, 'w2').unlockHint?.toUpperCase()).toContain('THE MATHEMATICAL GUARDIAN');
    expect(worldPanel(JOURNEY, EMPTY_PROGRESS, 'w1').unlockHint).toBeNull();
  });
});
