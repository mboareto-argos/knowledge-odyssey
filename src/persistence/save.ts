import { z } from 'zod';

import { ACTIVITY_XP, RUBRIC_LEVELS, type ActivityKind } from '../content/balance';
import { GEAR_SLOTS } from '../content/items';
import { PLAYER_DEFAULTS } from '../content/player';
import { SKILL_LEVELS } from '../content/skills';
import type { Equipped } from '../domain/items';
import type { Journal, JournalEvent } from '../domain/journal';

/**
 * The save file. Only the journal (the learner's events), the character's
 * name and the gear they chose to wear are stored — everything else is folded from the journal, and folding
 * re-checks every rule, so a hand-edited save or backup cannot award what the
 * app would refuse. The same format is used for local saves and JSON exports.
 */
export const APP_ID = 'knowledge-odyssey';
export const SAVE_VERSION = 4;

export const KEYS = {
  save: `${APP_ID}:save`,
  backup: `${APP_ID}:save:backup`,
  /** View preferences (map only, the prologue and tours seen, the sound), apart from the save. */
  prefs: `${APP_ID}:prefs`,
  corrupt: `${APP_ID}:corrupt:`,
} as const;

const iso = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'not a date');
const demo = z.literal(true).optional();
const activity = z.enum(Object.keys(ACTIVITY_XP) as [ActivityKind, ...ActivityKind[]]);

const EventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('started'), node: z.string(), at: iso, demo }),
  z.object({ type: z.literal('activity'), node: z.string(), activity, evidence: z.string(), at: iso, demo }),
  z.object({
    type: z.literal('bossAttempt'),
    node: z.string(),
    scores: z.record(z.string(), z.enum(RUBRIC_LEVELS)),
    notes: z.record(z.string(), z.string()),
    at: iso,
    demo,
  }),
  z.object({ type: z.literal('check'), node: z.string(), check: z.string(), level: z.enum(RUBRIC_LEVELS), at: iso, demo }),
  z.object({
    type: z.literal('skillAssessment'),
    skill: z.string(),
    level: z.enum(SKILL_LEVELS),
    evidence: z.record(z.string(), z.string()),
    at: iso,
    demo,
  }),
]);

const SaveSchema = z.object({
  app: z.literal(APP_ID),
  version: z.number().int(),
  savedAt: iso,
  name: z.string().max(PLAYER_DEFAULTS.maxNameLength),
  journal: z.object({ events: z.array(EventSchema) }),
  /** Gear chosen per slot (null: nothing). Optional: older saves have none. Items held come from the journal. */
  equipped: z.partialRecord(z.enum(GEAR_SLOTS), z.string().nullable()).optional(),
});

export interface SaveData {
  readonly name: string;
  readonly journal: Journal;
  readonly equipped?: Equipped;
}

export interface ParsedSave extends SaveData {
  readonly savedAt: string;
}

export type Migration = (old: Record<string, unknown>) => Record<string, unknown>;

/**
 * Upgrades from older save versions, keyed by the version they upgrade *from*.
 * When the format changes, bump SAVE_VERSION and add `n: (vn) => vn+1`.
 * - 1 → 2: skill mastery events (`skillAssessment`) were added. A version-1
 *   journal has none, so it carries over unchanged; the bump makes an older
 *   app refuse a newer save as "newer" instead of calling it damaged.
 * - 2 → 3: the real curriculum gave every boss a fifth rubric criterion,
 *   "analyse" (critical analysis). Older boss attempts were judged without
 *   it, so the migration carries the "justify" score and note over to it: a
 *   boss defeated before stays defeated, and nothing is claimed that the
 *   learner did not already show. Node, activity, skill and item ids did not
 *   change, so everything else carries over unchanged.
 * - 3 → 4: per-place check events (`check`, ADR 0016) were added. A version-3
 *   journal has none, so it carries over unchanged; as in 1 → 2, the bump
 *   makes an older app refuse a newer save instead of calling it damaged.
 */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {
  1: (v1) => v1,
  2: (v2) => {
    const journal = v2.journal as { events?: unknown } | undefined;
    if (!journal || !Array.isArray(journal.events)) return v2;
    const events = journal.events.map((e: unknown) => {
      const ev = e as { type?: unknown; scores?: Record<string, unknown>; notes?: Record<string, unknown> };
      if (ev?.type !== 'bossAttempt' || !ev.scores || 'analyse' in ev.scores || !('justify' in ev.scores)) return e;
      return {
        ...ev,
        scores: { ...ev.scores, analyse: ev.scores.justify },
        notes: ev.notes && 'justify' in ev.notes && !('analyse' in ev.notes) ? { ...ev.notes, analyse: ev.notes.justify } : ev.notes,
      };
    });
    return { ...v2, journal: { ...journal, events } };
  },
  3: (v3) => v3,
};

export function serialize(data: SaveData, now: Date): string {
  return JSON.stringify({ app: APP_ID, version: SAVE_VERSION, savedAt: now.toISOString(), name: data.name, journal: data.journal, equipped: data.equipped ?? {} }, null, 2);
}

export type ParseResult = { readonly ok: true; readonly save: ParsedSave } | { readonly ok: false; readonly error: string };

/** Parse, migrate and validate a save or export. Never throws. */
export function parseSave(raw: string, migrations: Readonly<Record<number, Migration>> = MIGRATIONS, current = SAVE_VERSION): ParseResult {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'the data is not valid JSON' };
  }
  if (!value || typeof value !== 'object' || (value as { app?: unknown }).app !== APP_ID) return { ok: false, error: 'this is not a Knowledge Odyssey save' };
  let doc = value as Record<string, unknown>;
  let version = typeof doc.version === 'number' ? doc.version : NaN;
  if (!Number.isInteger(version) || version < 1) return { ok: false, error: 'the save has no valid version' };
  if (version > current) return { ok: false, error: `this save comes from a newer version of the app (format ${version})` };
  while (version < current) {
    const up = migrations[version];
    if (!up) return { ok: false, error: `no upgrade from save format ${version}` };
    doc = { ...up(doc), version: version + 1 };
    version++;
  }
  const r = SaveSchema.safeParse(doc);
  if (!r.success) {
    const issue = r.error.issues[0];
    return { ok: false, error: `the save is damaged (${issue ? `${issue.path.join('.') || 'file'}: ${issue.message}` : 'invalid'})` };
  }
  return { ok: true, save: { name: r.data.name || PLAYER_DEFAULTS.name, journal: { events: r.data.journal.events as JournalEvent[] }, equipped: r.data.equipped ?? {}, savedAt: r.data.savedAt } };
}

/** The part of the Web Storage API we use; tests pass an in-memory one. */
export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface LoadResult {
  readonly save: ParsedSave | null;
  readonly from: 'save' | 'backup' | 'empty';
  /** Something the learner should know (recovered from backup, damaged save set aside). */
  readonly notice: string | null;
}

/**
 * Load the save. A damaged save is never deleted: it is copied aside under a
 * `corrupt:` key, and the previous good copy (the backup) is tried instead.
 */
export function loadSave(store: KeyValue, now: Date): LoadResult {
  const raw = store.getItem(KEYS.save);
  if (raw === null) return { save: null, from: 'empty', notice: null };
  const main = parseSave(raw);
  if (main.ok) return { save: main.save, from: 'save', notice: null };

  const aside = `${KEYS.corrupt}${now.toISOString()}`;
  try {
    store.setItem(aside, raw);
  } catch {
    /* keep going: the damaged save is still under its own key */
  }
  const backupRaw = store.getItem(KEYS.backup);
  const backup = backupRaw === null ? null : parseSave(backupRaw);
  if (backup?.ok) {
    return {
      save: backup.save,
      from: 'backup',
      notice: `Your save was damaged (${main.error}) and was restored from the copy made on ${new Date(backup.save.savedAt).toLocaleString('en-GB')}. The damaged save was kept under "${aside}".`,
    };
  }
  return {
    save: null,
    from: 'empty',
    notice: `Your save was damaged (${main.error}) and no good copy was found, so the journey starts empty. Nothing was deleted: the damaged save was kept under "${aside}".`,
  };
}

export type WriteResult = { readonly ok: true; readonly savedAt: string } | { readonly ok: false; readonly error: string };

/** Write the save, first moving the current good save to the backup slot. */
export function writeSave(store: KeyValue, data: SaveData, now: Date): WriteResult {
  try {
    const current = store.getItem(KEYS.save);
    if (current !== null && parseSave(current).ok) store.setItem(KEYS.backup, current);
    store.setItem(KEYS.save, serialize(data, now));
    return { ok: true, savedAt: now.toISOString() };
  } catch (e) {
    const quota = e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22);
    return { ok: false, error: quota ? 'Browser storage is full.' : 'Browser storage is not available.' };
  }
}

/** Remove the save and its backup (damaged copies set aside are kept). */
export function clearSave(store: KeyValue): void {
  store.removeItem(KEYS.save);
  store.removeItem(KEYS.backup);
}

/** The browser's localStorage, or null where it is blocked (private modes, policies). */
export function browserStorage(): KeyValue | null {
  try {
    const s = globalThis.localStorage;
    const probe = `${APP_ID}:probe`;
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

const eventKey = (e: JournalEvent) => JSON.stringify(e);

/**
 * Merge two journals without losing events (another tab wrote while this one
 * was open): the union of both, in time order. Folding re-validates the result,
 * so a duplicate activity from two tabs pays once.
 */
export function mergeJournals(a: Journal, b: Journal): Journal {
  const seen = new Set<string>();
  const out: JournalEvent[] = [];
  for (const e of [...a.events, ...b.events]) {
    const k = eventKey(e);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(e);
  }
  // Stable sort keeps same-instant events in their original order.
  return { events: out.map((e, i) => ({ e, i })).sort((x, y) => x.e.at.localeCompare(y.e.at) || x.i - y.i).map((x) => x.e) };
}

/** The file name for an export made on a given (local) day. */
export function exportFileName(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${APP_ID}-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}
