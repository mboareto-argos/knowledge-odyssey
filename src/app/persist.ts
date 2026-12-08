import { readSound } from '../audio/sound';
import { KEYS, loadSave, mergeJournals, parseSave, writeSave, type KeyValue, type SaveData } from '../persistence/save';
import { useApp } from './store';

/**
 * Connects the store to browser storage:
 * - loads the save at start (recovering from the backup if it is damaged);
 * - saves on every change to the real journal or the name — never while a
 *   demo runs, so demo data cannot reach the save;
 * - merges what another tab saved, so two open tabs never lose events.
 * Returns a function that disconnects.
 */
export function connectPersistence(store: KeyValue | null, opts: { now?: () => Date; events?: Pick<Window, 'addEventListener' | 'removeEventListener'> } = {}): () => void {
  const now = opts.now ?? (() => new Date());
  const app = useApp.getState;
  if (!store) {
    app().setSaveStatus({ status: 'off', notice: 'This browser is blocking storage, so your progress will not be saved. Use Export to keep a copy.' });
    return () => {};
  }

  // View preferences (map only, the prologue and the tours seen, the sound): not progress, so they live apart from the save and are kept during demos too.
  try {
    const prefs: unknown = JSON.parse(store.getItem(KEYS.prefs) ?? '{}');
    if (prefs && typeof prefs === 'object') {
      const p = prefs as { mapOnly?: unknown; prologueSeen?: unknown; tourMap?: unknown; tourRoom?: unknown; sound?: unknown };
      if (p.mapOnly === true) app().setMapOnly(true);
      if (p.prologueSeen === true) app().setPrologueSeen(true);
      app().setToursSeen({ map: p.tourMap === true, room: p.tourRoom === true });
      // The opening's three-state setting is migrated (on → everything, voice → the voice alone, off → muted).
      if (p.sound !== undefined) app().setSound(readSound(p.sound));
    }
  } catch {
    // Damaged preferences are ignored.
  }
  const unsubscribePrefs = useApp.subscribe((s, prev) => {
    if (s.mapOnly === prev.mapOnly && s.prologueSeen === prev.prologueSeen && s.toursSeen === prev.toursSeen && s.sound === prev.sound) return;
    try {
      store.setItem(KEYS.prefs, JSON.stringify({ mapOnly: s.mapOnly, prologueSeen: s.prologueSeen, tourMap: s.toursSeen.map, tourRoom: s.toursSeen.room, sound: s.sound }));
    } catch {
      // A preference that cannot be saved is not worth a notice.
    }
  });

  const loaded = loadSave(store, now());
  if (loaded.save) app().replaceProgress(loaded.save);
  app().setSaveStatus({ status: 'saved', savedAt: loaded.save?.savedAt ?? null, notice: loaded.notice });
  // A save recovered from the backup goes straight back into the main slot.
  if (loaded.from === 'backup') write({ name: app().name, journal: app().journal, equipped: app().equipped });

  function write(data: SaveData) {
    const r = writeSave(store!, data, now());
    if (r.ok) app().setSaveStatus({ status: 'saved', savedAt: r.savedAt });
    else app().setSaveStatus({ status: 'error', notice: `${r.error} Your latest progress is not saved — use Export to keep a copy.` });
  }

  const unsubscribe = useApp.subscribe((s, prev) => {
    if (s.demo) {
      if (!prev.demo) app().setSaveStatus({ status: 'demo' });
      return;
    }
    // Leaving a demo for the set-aside progress restores what is already saved.
    if (prev.demo && s.journal === prev.real?.journal && s.name === prev.real.name && s.equipped === prev.real.equipped) {
      app().setSaveStatus({ status: 'saved' });
      return;
    }
    if (s.journal !== prev.journal || s.name !== prev.name || s.equipped !== prev.equipped) write({ name: s.name, journal: s.journal, equipped: s.equipped });
  });

  const same = (a: SaveData['journal'], b: SaveData['journal']) =>
    a.events.length === b.events.length && a.events.every((e, i) => JSON.stringify(e) === JSON.stringify(b.events[i]));

  /** Another tab saved: merge its events into ours (or into the set-aside real progress during a demo). */
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEYS.save || e.newValue === null) return;
    const theirs = parseSave(e.newValue);
    if (!theirs.ok) return;
    const s = app();
    const mine = s.demo ? s.real : { name: s.name, journal: s.journal, equipped: s.equipped };
    if (!mine) return;
    const merged = mergeJournals(mine.journal, theirs.save.journal);
    if (same(merged, mine.journal) && mine.name === theirs.save.name && JSON.stringify(mine.equipped ?? {}) === JSON.stringify(theirs.save.equipped ?? {})) return;
    const next = { name: theirs.save.name, journal: merged, equipped: theirs.save.equipped ?? mine.equipped };
    if (s.demo) useApp.setState({ real: next });
    else s.syncProgress(next);
  };
  const target = opts.events ?? (typeof window === 'undefined' ? null : window);
  target?.addEventListener('storage', onStorage as EventListener);

  return () => {
    unsubscribe();
    unsubscribePrefs();
    target?.removeEventListener('storage', onStorage as EventListener);
  };
}
