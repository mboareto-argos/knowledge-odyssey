import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { SOUND_DEFAULT } from '../audio/sound';
import { EMPTY_JOURNAL } from '../domain/journal';
import { KEYS, parseSave, serialize } from '../persistence/save';
import { MemoryStore } from '../persistence/memoryStore';
import { connectPersistence } from './persist';
import { useApp } from './store';

const EVIDENCE = 'Recalled the plan for all six worlds and set up a notebook with numpy.';
const initial = useApp.getState();
const saved = (s: MemoryStore) => {
  const r = parseSave(s.getItem(KEYS.save)!);
  if (!r.ok) throw new Error(r.error);
  return r.save;
};

/** A stand-in for window, to fire storage events from "another tab". */
class Events {
  private handlers: ((e: StorageEvent) => void)[] = [];
  addEventListener(_: string, h: EventListener) {
    this.handlers.push(h as (e: StorageEvent) => void);
  }
  removeEventListener() {
    this.handlers = [];
  }
  fire(key: string, newValue: string) {
    for (const h of this.handlers) h({ key, newValue } as StorageEvent);
  }
}

let disconnect = () => {};
beforeEach(() => useApp.setState(initial, true));
afterEach(() => disconnect());

describe('persistence', () => {
  it('starts empty and saves each real change with the name', () => {
    const s = new MemoryStore();
    disconnect = connectPersistence(s);
    expect(useApp.getState().journal).toEqual(EMPTY_JOURNAL);
    useApp.getState().recordActivity('w1-camp', 'activeReview', EVIDENCE);
    useApp.getState().rename('Ana');
    expect(saved(s)).toMatchObject({ name: 'Ana', journal: { events: [{ node: 'w1-camp', activity: 'activeReview' }] } });
    expect(useApp.getState().save).toMatchObject({ status: 'saved', savedAt: expect.any(String) });
  });

  it('saves the gear chosen and restores it on the next visit', () => {
    const s = new MemoryStore();
    disconnect = connectPersistence(s);
    useApp.getState().equip('tool', null);
    expect(saved(s).equipped).toEqual({ tool: null });
    disconnect();
    useApp.setState(initial, true);
    disconnect = connectPersistence(s);
    expect(useApp.getState().equipped).toEqual({ tool: null });
  });

  it('keeps the map-only view as a preference apart from the save, and ignores damaged preferences', () => {
    const s = new MemoryStore();
    disconnect = connectPersistence(s);
    useApp.getState().setMapOnly(true);
    expect(JSON.parse(s.getItem(KEYS.prefs)!)).toEqual({ mapOnly: true, prologueSeen: false, tourMap: false, tourRoom: false, sound: SOUND_DEFAULT });
    expect(s.getItem(KEYS.save)).toBeNull();
    disconnect();
    useApp.setState(initial, true);
    disconnect = connectPersistence(s);
    expect(useApp.getState().mapOnly).toBe(true);
    disconnect();
    useApp.setState(initial, true);
    s.setItem(KEYS.prefs, '{not json');
    disconnect = connectPersistence(s);
    expect(useApp.getState().mapOnly).toBe(false);
  });

  it('keeps the prologue seen as a preference: not progress, so the save stays as it was', () => {
    const s = new MemoryStore();
    disconnect = connectPersistence(s);
    useApp.getState().openingDo('replay');
    useApp.getState().openingDo('prologueDone');
    expect(JSON.parse(s.getItem(KEYS.prefs)!)).toEqual({ mapOnly: false, prologueSeen: true, tourMap: false, tourRoom: false, sound: SOUND_DEFAULT });
    expect(s.getItem(KEYS.save)).toBeNull();
    disconnect();
    useApp.setState(initial, true);
    disconnect = connectPersistence(s);
    expect(useApp.getState().prologueSeen).toBe(true);
    useApp.getState().setToursSeen({ map: true, room: false });
    expect(JSON.parse(s.getItem(KEYS.prefs)!)).toMatchObject({ tourMap: true, tourRoom: false });
    disconnect();
    useApp.setState(initial, true);
    disconnect = connectPersistence(s);
    expect(useApp.getState().toursSeen).toEqual({ map: true, room: false });
    // The sound setting is a preference too; a value it does not know is left at the default.
    useApp.getState().setSound({ effects: false, volume: 0.6 });
    useApp.getState().toggleMute();
    const kept = { ...SOUND_DEFAULT, effects: false, volume: 0.6, muted: true };
    expect(JSON.parse(s.getItem(KEYS.prefs)!)).toMatchObject({ sound: kept });
    expect(s.getItem(KEYS.save)).toBeNull();
    disconnect();
    useApp.setState(initial, true);
    disconnect = connectPersistence(s);
    expect(useApp.getState().sound).toEqual(kept);
    disconnect();
    useApp.setState(initial, true);
    s.setItem(KEYS.prefs, JSON.stringify({ sound: 'loud' }));
    disconnect = connectPersistence(s);
    expect(useApp.getState().sound).toEqual(SOUND_DEFAULT);
    // The opening's old setting is migrated: Voice only (the narrator without music) turns the music off.
    disconnect();
    useApp.setState(initial, true);
    s.setItem(KEYS.prefs, JSON.stringify({ sound: 'voice' }));
    disconnect = connectPersistence(s);
    expect(useApp.getState().sound).toEqual({ ...SOUND_DEFAULT, music: false });
    // A preference saved with the narrator's switch loads without it.
    disconnect();
    useApp.setState(initial, true);
    s.setItem(KEYS.prefs, JSON.stringify({ sound: { music: true, effects: false, voice: true, volume: 0.5, muted: false } }));
    disconnect = connectPersistence(s);
    expect(useApp.getState().sound).toEqual({ music: true, effects: false, volume: 0.5, muted: false });
    // Every launch opens on the title, whatever was seen before.
    expect(useApp.getState().opening).toEqual({ step: 'title' });
  });

  it('restores the saved journey on the next visit', () => {
    const s = new MemoryStore();
    disconnect = connectPersistence(s);
    useApp.getState().recordActivity('w1-camp', 'activeReview', EVIDENCE);
    disconnect();
    useApp.setState(initial, true);
    disconnect = connectPersistence(s);
    expect(useApp.getState().ledger.xp).toBe(10);
  });

  it('never saves demo progress, and restores the real progress after a demo', () => {
    const s = new MemoryStore();
    disconnect = connectPersistence(s);
    useApp.getState().recordActivity('w1-camp', 'activeReview', EVIDENCE);
    const before = s.getItem(KEYS.save);
    useApp.getState().loadDemo('midJourney');
    useApp.getState().demoComplete();
    useApp.getState().rename('Demo name');
    expect(useApp.getState().save.status).toBe('demo');
    expect(s.getItem(KEYS.save)).toBe(before);
    useApp.getState().loadDemo('real');
    expect(useApp.getState()).toMatchObject({ demo: null, name: initial.name });
    expect(useApp.getState().ledger.xp).toBe(10);
    expect(useApp.getState().ledger.hasDemo).toBe(false);
  });

  it('copies real progress into the demo instead of writing demo events into it', () => {
    const s = new MemoryStore();
    disconnect = connectPersistence(s);
    useApp.getState().demoComplete();
    expect(useApp.getState().demo).toBe('edited');
    expect(s.getItem(KEYS.save)).toBeNull();
  });

  it('saves an import made during a demo', () => {
    const s = new MemoryStore();
    disconnect = connectPersistence(s);
    useApp.getState().loadDemo('midJourney');
    useApp.getState().replaceProgress({ name: 'Imported', journal: EMPTY_JOURNAL });
    expect(saved(s).name).toBe('Imported');
  });

  it('keeps working and warns when storage is unavailable', () => {
    disconnect = connectPersistence(null);
    expect(useApp.getState().save).toMatchObject({ status: 'off', notice: expect.stringContaining('not be saved') });
    expect(useApp.getState().recordActivity('w1-camp', 'activeReview', EVIDENCE)).toBeNull();
  });

  it('warns when a write fails', () => {
    const s = new MemoryStore();
    disconnect = connectPersistence(s);
    s.full = true;
    useApp.getState().recordActivity('w1-camp', 'activeReview', EVIDENCE);
    expect(useApp.getState().save).toMatchObject({ status: 'error', notice: expect.stringContaining('full') });
  });

  it('merges what another tab saved without losing events', () => {
    const s = new MemoryStore();
    const events = new Events();
    disconnect = connectPersistence(s, { events });
    useApp.getState().recordActivity('w1-camp', 'activeReview', EVIDENCE);
    const mine = useApp.getState().journal;
    const theirs = { events: [...mine.events, { type: 'activity' as const, node: 'w1-camp', activity: 'explainWithoutNotes' as const, evidence: EVIDENCE, at: '2030-01-01T00:00:00.000Z' }] };
    events.fire(KEYS.save, serialize({ name: 'Other tab', journal: theirs }, new Date()));
    expect(useApp.getState().ledger.xp).toBe(30);
    expect(useApp.getState().name).toBe('Other tab');
    expect(saved(s).journal.events).toHaveLength(2);
  });
});

describe('import summary', () => {
  it('reports XP, completions, demo data and the events that break the rules', async () => {
    const { summarizeImport } = await import('./SaveMenu');
    const { demoJournal } = await import('./demo');
    const { JOURNEY } = await import('../content/journey');
    const forged = { type: 'activity' as const, node: 'w6-singularity', activity: 'activeReview' as const, evidence: EVIDENCE, at: '2026-01-01T00:00:00.000Z' };
    const journal = { events: [...demoJournal(JOURNEY, 'midJourney').events, forged] };
    const r = parseSave(serialize({ name: 'Ana', journal }, new Date('2026-12-02T10:00:00Z')));
    if (!r.ok) throw new Error(r.error);
    const sum = summarizeImport(r.save);
    expect(sum).toMatchObject({ name: 'Ana', ignored: 1, demo: true, events: journal.events.length });
    expect(sum.completed).toBeGreaterThan(7);
    expect(sum.xp).toBeGreaterThan(0);
  });
});
