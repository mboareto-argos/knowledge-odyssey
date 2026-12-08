import { create } from 'zustand';

import type { ActivityKind, RubricLevel } from '../content/balance';
import type { GearSlot } from '../content/items';
import type { SkillLevel } from '../content/skills';
import type { Equipped } from '../domain/items';
import { JOURNEY } from '../content/journey';
import { PLAYER_DEFAULTS } from '../content/player';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal, type Ledger, type Outcome } from '../domain/journal';
import { interiorOf } from '../content/interiors';
import { nodeState, worldUnlocked, type Progress } from '../domain/progress';
import type { PanelSide } from '../engine/focus';
import type { SaveData } from '../persistence/save';
import { SOUND_DEFAULT, toggleMute, type SoundPrefs } from '../audio/sound';
import { hasProgress, openingNext, TITLE, type Opening, type OpeningAction, type Tour, type ToursSeen } from './opening/flow';
import { demoCompleteCurrent, demoJournal, type DemoScenario, type DemoState } from './demo';

/**
 * UI state. The journal is the only progress data; the ledger (progress, XP,
 * level, records) is folded from it by the domain. Saving is wired from
 * outside (persist.ts), so this store has no storage code.
 */
export type ViewId = 'overworld' | string;

/** One piece of feedback to show (XP gained, level up, unlocks, boss result). */
export interface Feedback {
  readonly id: number;
  readonly outcome: Outcome;
}

/** A command just run, for the sound (ADR 0032): what it was and what came of it (null: refused). */
export interface Cue {
  readonly id: number;
  readonly command: Command['type'];
  readonly outcome: Outcome | null;
}

/**
 * An item being used on the map (see engine/reveal.ts): the explorer raises it
 * and a trail runs to what it opens. `before` is the progress to show while it
 * plays, so the target still looks locked until the trail reaches it.
 */
export interface Reveal {
  readonly id: number;
  readonly item: string;
  /** The map it plays on: 'overworld' for relics, the place's world for gear. */
  readonly view: string;
  /** A world (relics) or place (gear) on that map. */
  readonly target: string;
  readonly before: Progress;
  /** Go to its map on its own (gear just earned, or the learner pressed Use); a relic waits for the overworld. */
  readonly travel: boolean;
}

/** How saving is going, for the HUD and the save menu. */
export interface SaveStatus {
  /** saved: on disk · off: storage unavailable · demo: paused while a demo runs · error: the last write failed. */
  readonly status: 'saved' | 'off' | 'demo' | 'error';
  readonly savedAt: string | null;
  /** A message the learner should read (recovered from backup, storage full…). */
  readonly notice: string | null;
}

interface AppState {
  readonly journal: Journal;
  readonly ledger: Ledger;
  /** Shortcut to ledger.progress. */
  readonly progress: Progress;
  readonly view: ViewId;
  readonly selected: string | null;
  /** Boss whose fight screen is open. */
  readonly bossFight: string | null;
  /** The place whose interior the explorer is in (the map stays as it was, underneath). */
  readonly interior: string | null;
  /** Walk into a place's interior, if it has one and is not locked. */
  enterInterior(place: string): void;
  leaveInterior(): void;
  readonly name: string;
  /** Gear chosen per slot (what is held comes from the journal). */
  readonly equipped: Equipped;
  readonly demo: DemoState | null;
  /** The real progress, set aside while a demo runs. */
  readonly real: SaveData | null;
  readonly save: SaveStatus;
  readonly feedback: readonly Feedback[];
  /** Dialogs open over the map (the map stops drawing while any is open). */
  readonly overlays: readonly string[];
  /** Item reveals waiting to play on the map, first first. */
  readonly reveals: readonly Reveal[];
  /** Where the learner walked the explorer, per map (view → stop). Not saved: the explorer's spot comes from progress. */
  readonly standing: Readonly<Record<string, string>>;
  /** Counts loads of a whole other progress (demo, import, reset), so the map does not celebrate them. */
  readonly epoch: number;
  /** The place the explorer is walking to for the learner: its panel waits until it arrives. */
  readonly arriving: string | null;
  setArriving(id: string | null): void;
  /** Map-only view: the top bar and world strip are hidden, a HUD sits on the map. Saved as a preference. */
  readonly mapOnly: boolean;
  setMapOnly(on: boolean): void;
  /** Music, effects and voice on or off, the volume, and the mute (ADR 0032). Saved as a preference. */
  readonly sound: SoundPrefs;
  setSound(s: Partial<SoundPrefs>): void;
  /** M and the mute button. */
  toggleMute(): void;
  /** The last command run, for its sound. */
  readonly cue: Cue | null;
  /** The opening over the map (title, prologue, name, guide), or null once the map has taken over. Shown on every launch. */
  readonly opening: Opening | null;
  /** The prologue has been seen on this device: a preference, kept apart from the save. */
  readonly prologueSeen: boolean;
  setPrologueSeen(seen: boolean): void;
  /** Move the opening on; New journey over progress erases it here, after its confirmation. */
  openingDo(a: OpeningAction): void;
  /** The Chronicler's tour over the map or the first room, or null (ADR 0030). */
  readonly tour: Tour | null;
  /** Which tours this device has finished or skipped: preferences, kept apart from the save. */
  readonly toursSeen: ToursSeen;
  setToursSeen(seen: ToursSeen): void;
  startTour(t: Tour): void;
  /** Finish or skip the tour on screen; it is not offered again on its own. */
  endTour(): void;
  /** The side of the screen the detail panel opens on, away from the selected place. */
  readonly panelSide: PanelSide;
  /** The learner walked the explorer to a stop on a map (null: back to where progress puts it). */
  stand(view: string, id: string | null): void;
  setPanelSide(side: PanelSide): void;
  /** Use an item again from the inventory: play its reveal. */
  useItem(item: string): void;
  /** The map finished (or skipped) a reveal. */
  finishReveal(id: number): void;
  select(id: string | null): void;
  setOverlay(id: string, open: boolean): void;
  openWorld(id: string): void;
  backToOverworld(): void;
  rename(name: string): void;
  /** Wear a piece of gear in its slot, or nothing (null). */
  equip(slot: GearSlot, item: string | null): void;
  startMission(node: string): string | null;
  recordActivity(node: string, activity: ActivityKind, evidence: string): string | null;
  /** Mark how a check of a place went (no XP; see ADR 0016). */
  markCheck(node: string, check: string, level: RubricLevel): string | null;
  /** Record a level of skill mastery with evidence per criterion. */
  assessSkill(skill: string, level: SkillLevel, evidence: Record<string, string>): string | null;
  fightBoss(node: string, scores: Record<string, RubricLevel>, notes: Record<string, string>): { error: string } | { outcome: Outcome };
  openBossFight(node: string | null): void;
  dismissFeedback(id: number): void;
  /** Show a demo scenario, or 'real' to return to the learner's own progress. */
  loadDemo(s: DemoScenario | 'real'): void;
  demoComplete(): void;
  /** Replace the progress with a loaded or imported save (leaves any demo). */
  replaceProgress(data: SaveData): void;
  /** Take progress saved by another tab, staying where the learner is. */
  syncProgress(data: SaveData): void;
  /** Start the journey over (the caller confirms first). */
  resetProgress(): void;
  setSaveStatus(s: Partial<SaveStatus>): void;
}

let feedbackId = 0;
let cueId = 0;
let revealId = 0;

/** The reveals an item plays: one per place gear opens, or the next world for a relic (none after the last). */
export function revealsFor(item: string, before: Progress, travel: boolean): Reveal[] {
  const it = JOURNEY.items.find((i) => i.id === item);
  if (!it) return [];
  const src = it.source;
  if (src.type === 'boss') {
    const n = JOURNEY.worlds.find((w) => w.id === src.world)?.n ?? 0;
    const next = JOURNEY.worlds.find((w) => w.n === n + 1);
    return next ? [{ id: ++revealId, item, view: 'overworld', target: next.id, before, travel }] : [];
  }
  return it.opens.map((place) => ({ id: ++revealId, item, view: JOURNEY.nodes.find((x) => x.id === place)!.world, target: place, before, travel }));
}
const withJournal = (journal: Journal) => {
  const ledger = fold(JOURNEY, journal);
  return { journal, ledger, progress: ledger.progress };
};

export const useApp = create<AppState>((set, get) => {
  /** Run a command; on success store the journal and queue its feedback. */
  const exec = (cmd: Command): ReturnType<typeof apply> => {
    const r = apply(JOURNEY, get().journal, cmd, new Date());
    if (r.ok) {
      const before = get().progress;
      // Gear travels to its place's world when that world is open; relics wait for the overworld.
      const travels = (id: string) => JOURNEY.items.find((i) => i.id === id)?.kind === 'gear';
      const reveals = r.outcome.items
        .flatMap((id) => revealsFor(id, before, travels(id)))
        .map((v) => (v.view !== 'overworld' && !worldUnlocked(JOURNEY, r.ledger.progress, v.view) ? { ...v, travel: false } : v));
      const show = r.outcome.xp || r.outcome.completed.length || r.outcome.unlocked.length || r.outcome.boss || r.outcome.skill || r.outcome.items.length;
      set({
        journal: r.journal,
        ledger: r.ledger,
        progress: r.ledger.progress,
        feedback: show ? [...get().feedback, { id: ++feedbackId, outcome: r.outcome }] : get().feedback,
        reveals: reveals.length ? [...get().reveals, ...reveals] : get().reveals,
        cue: { id: ++cueId, command: cmd.type, outcome: r.outcome },
      });
    } else set({ cue: { id: ++cueId, command: cmd.type, outcome: null } });
    return r;
  };

  return {
    ...withJournal(EMPTY_JOURNAL),
    view: 'overworld',
    selected: null,
    bossFight: null,
    interior: null,
    name: PLAYER_DEFAULTS.name,
    equipped: {},
    demo: null,
    real: null,
    save: { status: 'saved', savedAt: null, notice: null },
    feedback: [],
    overlays: [],
    reveals: [],
    standing: {},
    epoch: 0,
    panelSide: 'right',
    arriving: null,
    setArriving: (id) => set({ arriving: id }),
    mapOnly: false,
    setMapOnly: (on) => set({ mapOnly: on }),
    sound: SOUND_DEFAULT,
    setSound: (s) => set({ sound: { ...get().sound, ...s } }),
    toggleMute: () => set({ sound: toggleMute(get().sound) }),
    cue: null,
    opening: TITLE,
    prologueSeen: false,
    setPrologueSeen: (seen) => set({ prologueSeen: seen }),
    openingDo: (a) => {
      const s = get();
      if (!s.opening) return;
      const progress = hasProgress(s.demo && s.real ? s.real : s);
      const next = openingNext(s.opening, a, progress);
      if (s.opening.step === 'confirm' && a === 'confirmReset') {
        s.resetProgress();
        set({ name: PLAYER_DEFAULTS.name, prologueSeen: false, toursSeen: { map: false, room: false } });
      }
      if (s.opening.step === 'prologue' && a === 'prologueDone') set({ prologueSeen: true });
      // Coming back with progress: no tour on its own; someone who has recorded evidence knows the rooms too.
      if (s.opening.step === 'title' && a === 'continue' && progress)
        set({ toursSeen: { map: true, room: s.toursSeen.room || s.journal.events.length > 0 } });
      set({ opening: next });
      // A new journey begins at the first camp, in World 01, with the map's tour.
      if (s.opening.step === 'written' && a === 'begin') {
        get().openWorld(JOURNEY.worlds[0]!.id);
        if (!get().toursSeen.map) set({ tour: 'map' });
      }
    },
    tour: null,
    toursSeen: { map: false, room: false },
    setToursSeen: (seen) => set({ toursSeen: seen }),
    startTour: (t) => set({ tour: t }),
    endTour: () => {
      const t = get().tour;
      if (t) set({ tour: null, toursSeen: { ...get().toursSeen, [t]: true } });
    },
    stand: (view, id) => {
      const { [view]: _, ...rest } = get().standing;
      set({ standing: id ? { ...rest, [view]: id } : rest });
    },
    setPanelSide: (side) => get().panelSide !== side && set({ panelSide: side }),
    useItem: (item) => {
      const p = get().progress;
      const open = revealsFor(item, p, true).filter((r) => r.view === 'overworld' || worldUnlocked(JOURNEY, p, r.view));
      set({ reveals: [...get().reveals, ...open] });
    },
    finishReveal: (id) => set({ reveals: get().reveals.filter((r) => r.id !== id) }),
    setOverlay: (id, open) => {
      const rest = get().overlays.filter((o) => o !== id);
      set({ overlays: open ? [...rest, id] : rest });
    },
    select: (id) => set({ selected: id }),
    openWorld: (id) => {
      if (!worldUnlocked(JOURNEY, get().progress, id)) return;
      set({ view: id, selected: null, arriving: null });
    },
    backToOverworld: () => {
      const from = get().view;
      set({ view: 'overworld', selected: from === 'overworld' ? null : from, bossFight: null, arriving: null });
    },
    rename: (name) => {
      const clean = name.replace(/\s+/g, ' ').trim().slice(0, PLAYER_DEFAULTS.maxNameLength);
      set({ name: clean || PLAYER_DEFAULTS.name });
    },
    equip: (slot, item) => set({ equipped: { ...get().equipped, [slot]: item } }),
    startMission: (node) => {
      const r = exec({ type: 'start', node });
      return r.ok ? null : r.error;
    },
    recordActivity: (node, activity, evidence) => {
      const r = exec({ type: 'record', node, activity, evidence });
      return r.ok ? null : r.error;
    },
    markCheck: (node, check, level) => {
      const r = exec({ type: 'markCheck', node, check, level });
      return r.ok ? null : r.error;
    },
    assessSkill: (skill, level, evidence) => {
      const r = exec({ type: 'assessSkill', skill, level, evidence });
      return r.ok ? null : r.error;
    },
    fightBoss: (node, scores, notes) => {
      const r = exec({ type: 'fightBoss', node, scores, notes });
      return r.ok ? { outcome: r.outcome } : { error: r.error };
    },
    openBossFight: (node) => set({ bossFight: node }),
    enterInterior: (place) => {
      const n = JOURNEY.nodes.find((x) => x.id === place);
      if (!n || !interiorOf(place) || nodeState(JOURNEY, get().progress, place) === 'locked') return;
      // The first room entered on this device gets its tour (not during a demo).
      const tour = !get().toursSeen.room && !get().demo ? 'room' : get().tour;
      set({ interior: place, selected: place, arriving: null, tour });
    },
    leaveInterior: () => set({ interior: null, tour: get().tour === 'room' ? null : get().tour }),
    dismissFeedback: (id) => set({ feedback: get().feedback.filter((f) => f.id !== id) }),
    loadDemo: (s) => {
      const { demo, real, journal, name, equipped } = get();
      const reset = { selected: null, bossFight: null, interior: null, feedback: [], reveals: [], standing: {}, arriving: null, epoch: get().epoch + 1 };
      if (s === 'real') {
        if (demo && real) set({ ...withJournal(real.journal), name: real.name, equipped: real.equipped ?? {}, demo: null, real: null, ...reset });
        return;
      }
      set({ ...withJournal(demoJournal(JOURNEY, s)), equipped: {}, demo: s, real: demo ? real : { journal, name, equipped }, ...reset, opening: null, tour: null });
    },
    demoComplete: () => {
      const { demo, real, journal, name, equipped } = get();
      set({ ...withJournal(demoCompleteCurrent(JOURNEY, journal)), demo: 'edited', real: demo ? real : { journal, name, equipped }, opening: null });
    },
    replaceProgress: (data) =>
      set({ ...withJournal(data.journal), name: data.name, equipped: data.equipped ?? {}, demo: null, real: null, selected: null, bossFight: null, interior: null, feedback: [], reveals: [], standing: {}, arriving: null, epoch: get().epoch + 1, view: 'overworld' }),
    syncProgress: (data) => set({ ...withJournal(data.journal), name: data.name, equipped: data.equipped ?? get().equipped }),
    resetProgress: () =>
      set({ ...withJournal(EMPTY_JOURNAL), equipped: {}, demo: null, real: null, selected: null, bossFight: null, interior: null, feedback: [], reveals: [], standing: {}, arriving: null, epoch: get().epoch + 1, view: 'overworld' }),
    setSaveStatus: (s) => set({ save: { ...get().save, ...s } }),
  };
});
