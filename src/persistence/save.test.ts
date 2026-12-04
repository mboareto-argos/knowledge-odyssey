import { describe, expect, it } from 'vitest';

import { JOURNEY } from '../content/journey';
import { EMPTY_JOURNAL, fold, type Journal } from '../domain/journal';
import { MemoryStore } from './memoryStore';
import { APP_ID, clearSave, exportFileName, KEYS, loadSave, mergeJournals, parseSave, SAVE_VERSION, serialize, writeSave } from './save';

const EVIDENCE = 'Recalled the plan for all six worlds and set up a notebook with numpy.';
const T0 = new Date('2026-12-02T10:00:00Z');
const later = (min: number) => new Date(T0.getTime() + min * 60_000);
const journal = (...nodes: [string, string][]): Journal => ({
  events: nodes.map(([node, at]) => ({ type: 'activity', node, activity: 'activeReview', evidence: EVIDENCE, at }) as const),
});
const ONE = journal(['w1-camp', '2026-12-01T09:00:00.000Z']);

describe('save format', () => {
  it('round-trips the journal and name with version and date', () => {
    const raw = serialize({ name: 'Ana', journal: ONE }, T0);
    expect(JSON.parse(raw)).toMatchObject({ app: APP_ID, version: SAVE_VERSION, savedAt: T0.toISOString(), name: 'Ana' });
    const r = parseSave(raw);
    expect(r.ok && r.save).toEqual({ name: 'Ana', journal: ONE, equipped: {}, savedAt: T0.toISOString() });
  });

  it('round-trips the gear chosen and rejects unknown slots', () => {
    const r = parseSave(serialize({ name: 'Ana', journal: ONE, equipped: { body: 'tide-suit', head: null } }, T0));
    expect(r.ok && r.save.equipped).toEqual({ body: 'tide-suit', head: null });
    const bad = JSON.parse(serialize({ name: 'Ana', journal: ONE }, T0));
    bad.equipped = { cape: 'red' };
    expect(parseSave(JSON.stringify(bad))).toMatchObject({ ok: false, error: expect.stringContaining('damaged') });
  });

  it('rejects files that are not saves, are damaged or come from the future', () => {
    expect(parseSave('{not json')).toMatchObject({ ok: false, error: expect.stringContaining('JSON') });
    expect(parseSave('{"app":"other"}')).toMatchObject({ ok: false, error: expect.stringContaining('not a Knowledge Odyssey') });
    const bad = JSON.parse(serialize({ name: 'Ana', journal: ONE }, T0));
    bad.journal.events[0].activity = 'watchedVideo';
    expect(parseSave(JSON.stringify(bad))).toMatchObject({ ok: false, error: expect.stringContaining('damaged') });
    expect(parseSave(JSON.stringify({ ...bad, version: SAVE_VERSION + 1 }))).toMatchObject({ ok: false, error: expect.stringContaining('newer') });
  });

  it('upgrades older formats through the migration chain', () => {
    // An app at format 2 reading a format-1 save that stored the name as `hero`.
    const v1 = { app: APP_ID, version: 1, savedAt: T0.toISOString(), hero: 'Ana', journal: ONE };
    const migrations = { 1: ({ hero, ...rest }: Record<string, unknown>) => ({ ...rest, name: hero }) };
    const r = parseSave(JSON.stringify(v1), migrations, 2);
    expect(r.ok && r.save).toMatchObject({ name: 'Ana', journal: ONE });
    expect(parseSave(JSON.stringify({ ...v1, version: 0 }))).toMatchObject({ ok: false, error: expect.stringContaining('version') });
  });

  it('upgrades a version-2 save: boss attempts gain the analyse criterion from justify, so a defeated boss stays defeated', () => {
    const at = T0.toISOString();
    const scores = { explain: 'meets', solve: 'strong', implement: 'meets', justify: 'strong' };
    const notes = { explain: 'e', solve: 's', implement: 'i', justify: 'j' };
    const v2 = { app: APP_ID, version: 2, savedAt: at, name: 'Ana', journal: { events: [...ONE.events, { type: 'bossAttempt', node: 'w1-guardian', scores, notes, at }] }, equipped: { tool: 'vector-lens' } };
    const r = parseSave(JSON.stringify(v2));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const boss = r.save.journal.events.at(-1) as { scores: Record<string, string>; notes: Record<string, string> };
    expect(boss.scores).toEqual({ ...scores, analyse: 'strong' });
    expect(boss.notes.analyse).toBe('j');
    expect(r.save.journal.events.slice(0, -1)).toEqual(ONE.events);
    expect(r.save.equipped).toEqual({ tool: 'vector-lens' });
  });

  it('loads a version-1 save (before skill mastery) unchanged', () => {
    const v1 = { app: APP_ID, version: 1, savedAt: T0.toISOString(), name: 'Ana', journal: ONE };
    const r = parseSave(JSON.stringify(v1));
    expect(r.ok && r.save).toEqual({ name: 'Ana', journal: ONE, equipped: {}, savedAt: T0.toISOString() });
  });

  it('round-trips skill mastery events and rejects unknown levels', () => {
    const withSkill: Journal = { events: [...ONE.events, { type: 'skillAssessment', skill: 'linear-algebra', level: 'bronze', evidence: { explain: EVIDENCE }, at: '2026-12-01T10:00:00.000Z' }] };
    const r = parseSave(serialize({ name: 'Ana', journal: withSkill }, T0));
    expect(r.ok && r.save.journal).toEqual(withSkill);
    const bad = JSON.parse(serialize({ name: 'Ana', journal: withSkill }, T0));
    bad.journal.events[1].level = 'platinum';
    expect(parseSave(JSON.stringify(bad))).toMatchObject({ ok: false, error: expect.stringContaining('damaged') });
  });

  it('round-trips check events, loads a version-3 save unchanged and rejects unknown check levels', () => {
    const withCheck: Journal = { events: [...ONE.events, { type: 'check', node: 'w1-camp', check: 'env', level: 'meets', at: '2026-12-01T10:00:00.000Z' }] };
    const r = parseSave(serialize({ name: 'Ana', journal: withCheck }, T0));
    expect(r.ok && r.save.journal).toEqual(withCheck);
    const v3 = { app: APP_ID, version: 3, savedAt: T0.toISOString(), name: 'Ana', journal: ONE };
    expect(parseSave(JSON.stringify(v3))).toMatchObject({ ok: true, save: { journal: ONE } });
    const bad = JSON.parse(serialize({ name: 'Ana', journal: withCheck }, T0));
    bad.journal.events[1].level = 'excellent';
    expect(parseSave(JSON.stringify(bad))).toMatchObject({ ok: false, error: expect.stringContaining('damaged') });
  });

  it('refuses to upgrade when a migration step is missing', () => {
    const raw = serialize({ name: 'Ana', journal: ONE }, T0);
    expect(parseSave(raw, {}, SAVE_VERSION + 1)).toMatchObject({ ok: false, error: expect.stringContaining(`no upgrade from save format ${SAVE_VERSION}`) });
  });
});

describe('local storage', () => {
  it('starts empty, then writes and reads back', () => {
    const s = new MemoryStore();
    expect(loadSave(s, T0)).toEqual({ save: null, from: 'empty', notice: null });
    expect(writeSave(s, { name: 'Ana', journal: ONE }, T0)).toEqual({ ok: true, savedAt: T0.toISOString() });
    expect(loadSave(s, later(1)).save?.journal).toEqual(ONE);
  });

  it('keeps the previous good save as a backup', () => {
    const s = new MemoryStore();
    writeSave(s, { name: 'Ana', journal: EMPTY_JOURNAL }, T0);
    writeSave(s, { name: 'Ana', journal: ONE }, later(1));
    const backup = parseSave(s.getItem(KEYS.backup)!);
    expect(backup.ok && backup.save.journal).toEqual(EMPTY_JOURNAL);
  });

  it('recovers a damaged save from the backup and keeps the damaged copy', () => {
    const s = new MemoryStore();
    writeSave(s, { name: 'Ana', journal: ONE }, T0);
    writeSave(s, { name: 'Ana', journal: ONE }, later(1));
    s.data.set(KEYS.save, '{"app":"knowledge-odyssey","version":1,"journ');
    const r = loadSave(s, later(2));
    expect(r.from).toBe('backup');
    expect(r.save?.journal).toEqual(ONE);
    expect(r.notice).toContain('restored');
    expect([...s.data.keys()].some((k) => k.startsWith(KEYS.corrupt))).toBe(true);
  });

  it('starts empty without deleting anything when save and backup are both damaged', () => {
    const s = new MemoryStore();
    s.data.set(KEYS.save, 'garbage');
    s.data.set(KEYS.backup, 'more garbage');
    const r = loadSave(s, T0);
    expect(r).toMatchObject({ save: null, from: 'empty', notice: expect.stringContaining('Nothing was deleted') });
    expect(s.getItem(KEYS.save)).toBe('garbage');
    expect(s.getItem(`${KEYS.corrupt}${T0.toISOString()}`)).toBe('garbage');
  });

  it('never overwrites the backup with a damaged save', () => {
    const s = new MemoryStore();
    writeSave(s, { name: 'Ana', journal: ONE }, T0);
    const first = s.getItem(KEYS.save);
    writeSave(s, { name: 'Ana', journal: ONE }, later(1));
    s.data.set(KEYS.save, 'garbage');
    writeSave(s, { name: 'Ana', journal: ONE }, later(2));
    expect(s.getItem(KEYS.backup)).toBe(first);
  });

  it('reports a full storage instead of throwing', () => {
    const s = new MemoryStore();
    s.full = true;
    expect(writeSave(s, { name: 'Ana', journal: ONE }, T0)).toEqual({ ok: false, error: 'Browser storage is full.' });
  });

  it('clears the save and backup but keeps damaged copies', () => {
    const s = new MemoryStore();
    writeSave(s, { name: 'Ana', journal: ONE }, T0);
    writeSave(s, { name: 'Ana', journal: ONE }, later(1));
    s.data.set(`${KEYS.corrupt}x`, 'old');
    clearSave(s);
    expect([...s.data.keys()]).toEqual([`${KEYS.corrupt}x`]);
  });
});

describe('export file name', () => {
  it('uses the local date', () => {
    expect(exportFileName(new Date(2026, 11, 2, 23, 30))).toBe(`${APP_ID}-2026-12-02.json`);
  });
});

describe('merging two tabs', () => {
  it('keeps the events of both, in time order, once each', () => {
    const a = journal(['w1-camp', '2026-12-01T09:00:00.000Z']);
    const b: Journal = { events: [...a.events, { type: 'started', node: 'w1-library', at: '2026-12-01T10:00:00.000Z' }] };
    const c: Journal = { events: [...a.events, { type: 'started', node: 'w1-camp', at: '2026-12-01T08:00:00.000Z' }] };
    const m = mergeJournals(b, c);
    expect(m.events.map((e) => e.at)).toEqual(['2026-12-01T08:00:00.000Z', '2026-12-01T09:00:00.000Z', '2026-12-01T10:00:00.000Z']);
  });

  it('pays a duplicated activity once after merging', () => {
    const a = journal(['w1-camp', '2026-12-01T09:00:00.000Z']);
    const b = journal(['w1-camp', '2026-12-01T09:05:00.000Z']);
    const l = fold(JOURNEY, mergeJournals(a, b));
    expect(l.xp).toBe(10);
    expect(l.ignored).toBe(1);
  });
});
