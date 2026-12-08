import { afterEach, describe, expect, it } from 'vitest';

import { NAME_AFTER, PROLOGUE, written } from '../../content/opening';
import { PLAYER_DEFAULTS } from '../../content/player';
import { EMPTY_JOURNAL } from '../../domain/journal';
import { useApp } from '../store';
import { ago, hasProgress, openingNext, TITLE, type Opening, type OpeningAction } from './flow';

const initial = useApp.getState();
afterEach(() => useApp.setState(initial, true));

const EVIDENCE = 'Recalled the plan for all six worlds and set up a notebook with numpy.';

describe('progress, for the title', () => {
  it('is an event in the journal or a name of ones own', () => {
    expect(hasProgress({ journal: EMPTY_JOURNAL, name: PLAYER_DEFAULTS.name })).toBe(false);
    expect(hasProgress({ journal: EMPTY_JOURNAL, name: 'Ana' })).toBe(true);
    useApp.getState().recordActivity('w1-camp', 'activeReview', EVIDENCE);
    expect(hasProgress(useApp.getState())).toBe(true);
  });
});

describe('the opening’s steps', () => {
  const walk = (progress: boolean, ...actions: OpeningAction[]) =>
    actions.reduce<Opening | null>((o, a) => (o ? openingNext(o, a, progress) : null), TITLE);

  it('a first visit: New journey, the prologue, the name, the last panel, the map', () => {
    expect(walk(false, 'newJourney')).toEqual({ step: 'prologue', replay: false });
    expect(walk(false, 'newJourney', 'prologueDone')).toEqual({ step: 'name' });
    expect(walk(false, 'newJourney', 'prologueDone', 'named')).toEqual({ step: 'written' });
    expect(walk(false, 'newJourney', 'prologueDone', 'named', 'begin')).toBeNull();
  });

  it('Continue only with progress', () => {
    expect(walk(true, 'continue')).toBeNull();
    expect(walk(false, 'continue')).toEqual(TITLE);
  });

  it('New journey over progress asks first; Cancel goes back to the title', () => {
    expect(walk(true, 'newJourney')).toEqual({ step: 'confirm' });
    expect(walk(true, 'newJourney', 'back')).toEqual(TITLE);
    expect(walk(true, 'newJourney', 'confirmReset')).toEqual({ step: 'prologue', replay: false });
  });

  it('Replay and the guide come back to the title', () => {
    expect(walk(true, 'replay')).toEqual({ step: 'prologue', replay: true });
    expect(walk(true, 'replay', 'prologueDone')).toEqual(TITLE);
    expect(walk(false, 'guide', 'back')).toEqual(TITLE);
  });

  it('actions that do not apply leave the step as it is', () => {
    expect(walk(false, 'begin')).toEqual(TITLE);
    expect(walk(false, 'newJourney', 'prologueDone', 'begin')).toEqual({ step: 'name' });
    expect(walk(false, 'guide', 'continue')).toEqual({ step: 'guide' });
  });
});

describe('the opening in the store', () => {
  const go = (...actions: OpeningAction[]) => actions.forEach((a) => useApp.getState().openingDo(a));

  it('opens on the title', () => {
    expect(useApp.getState().opening).toEqual(TITLE);
  });

  it('a new journey names the explorer without a journal entry or XP', () => {
    go('newJourney', 'prologueDone');
    expect(useApp.getState().prologueSeen).toBe(true);
    useApp.getState().rename('  Ana   Lima ');
    go('named');
    const s = useApp.getState();
    expect(s.name).toBe('Ana Lima');
    expect(s.journal.events).toEqual([]);
    expect(s.ledger.xp).toBe(0);
    expect(written(s.name, s.ledger.level.title, s.ledger.level.level)).toBe('Then it is written: Ana Lima, Curious Mind, level 1.');
    go('begin');
    expect(useApp.getState().opening).toBeNull();
  });

  it('an empty name stays Explorer', () => {
    go('newJourney', 'prologueDone');
    useApp.getState().rename('   ');
    go('named');
    expect(useApp.getState().name).toBe(PLAYER_DEFAULTS.name);
  });

  it('New journey over progress erases it only once confirmed, and forgets the prologue', () => {
    useApp.getState().recordActivity('w1-camp', 'activeReview', EVIDENCE);
    useApp.getState().rename('Ana');
    useApp.getState().setPrologueSeen(true);
    go('newJourney');
    expect(useApp.getState().journal.events).toHaveLength(1);
    go('back', 'newJourney', 'confirmReset');
    const s = useApp.getState();
    expect(s.journal.events).toEqual([]);
    expect(s.name).toBe(PLAYER_DEFAULTS.name);
    expect(s.prologueSeen).toBe(false);
    expect(s.opening).toEqual({ step: 'prologue', replay: false });
  });

  it('Continue leaves progress as it was', () => {
    useApp.getState().rename('Ana');
    go('continue');
    expect(useApp.getState()).toMatchObject({ opening: null, name: 'Ana' });
  });

  it('a demo skips the title', () => {
    useApp.getState().loadDemo('midJourney');
    expect(useApp.getState().opening).toBeNull();
    useApp.setState(initial, true);
    useApp.getState().demoComplete();
    expect(useApp.getState().opening).toBeNull();
  });
});

describe('the prologue', () => {
  it('has six panels, the name coming before the last', () => {
    expect(PROLOGUE).toHaveLength(6);
    expect(NAME_AFTER).toBe(5);
    expect(PROLOGUE.at(-1)!.text).toMatch(/Your Odyssey begins\.$/);
  });
});

describe('ago', () => {
  const now = new Date('2026-12-07T12:00:00Z');
  it.each([
    ['2026-12-07T11:59:30Z', 'just now'],
    ['2026-12-07T11:59:00Z', '1 minute ago'],
    ['2026-12-07T10:00:00Z', '2 hours ago'],
    ['2026-12-06T12:00:00Z', '1 day ago'],
    ['2026-10-01T12:00:00Z', '2 months ago'],
    ['2025-12-01T12:00:00Z', '1 year ago'],
    ['2026-12-07T12:05:00Z', 'just now'],
  ])('%s → %s', (iso, text) => expect(ago(iso, now)).toBe(text));
});
