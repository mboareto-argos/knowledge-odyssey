import { create } from 'zustand';

import type { ActivityKind, RubricLevel } from '../content/balance';
import { JOURNEY } from '../content/journey';
import { PLAYER_DEFAULTS } from '../content/player';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal, type Ledger, type Outcome } from '../domain/journal';
import { worldUnlocked, type Progress } from '../domain/progress';
import { demoCompleteCurrent, demoJournal, type DemoScenario, type DemoState } from './demo';

/**
 * UI state. The journal is the only progress data; the ledger (progress, XP,
 * level, records) is folded from it by the domain. Not persisted yet — local
 * persistence arrives in Etapa 5.
 */
export type ViewId = 'overworld' | string;

/** One piece of feedback to show (XP gained, level up, unlocks, boss result). */
export interface Feedback {
  readonly id: number;
  readonly outcome: Outcome;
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
  readonly name: string;
  readonly demo: DemoState | null;
  readonly feedback: readonly Feedback[];
  select(id: string | null): void;
  openWorld(id: string): void;
  backToOverworld(): void;
  rename(name: string): void;
  startMission(node: string): string | null;
  recordActivity(node: string, activity: ActivityKind, evidence: string): string | null;
  fightBoss(node: string, scores: Record<string, RubricLevel>, notes: Record<string, string>): { error: string } | { outcome: Outcome };
  openBossFight(node: string | null): void;
  dismissFeedback(id: number): void;
  loadDemo(s: DemoScenario): void;
  demoComplete(): void;
}

let feedbackId = 0;
const withJournal = (journal: Journal) => {
  const ledger = fold(JOURNEY, journal);
  return { journal, ledger, progress: ledger.progress };
};

export const useApp = create<AppState>((set, get) => {
  /** Run a command; on success store the journal and queue its feedback. */
  const exec = (cmd: Command): ReturnType<typeof apply> => {
    const r = apply(JOURNEY, get().journal, cmd, new Date());
    if (r.ok) {
      const show = r.outcome.xp || r.outcome.completed.length || r.outcome.unlocked.length || r.outcome.boss;
      set({
        journal: r.journal,
        ledger: r.ledger,
        progress: r.ledger.progress,
        feedback: show ? [...get().feedback, { id: ++feedbackId, outcome: r.outcome }] : get().feedback,
      });
    }
    return r;
  };

  return {
    ...withJournal(EMPTY_JOURNAL),
    view: 'overworld',
    selected: null,
    bossFight: null,
    name: PLAYER_DEFAULTS.name,
    demo: null,
    feedback: [],
    select: (id) => set({ selected: id }),
    openWorld: (id) => {
      if (!worldUnlocked(JOURNEY, get().progress, id)) return;
      set({ view: id, selected: null });
    },
    backToOverworld: () => {
      const from = get().view;
      set({ view: 'overworld', selected: from === 'overworld' ? null : from, bossFight: null });
    },
    rename: (name) => {
      const clean = name.replace(/\s+/g, ' ').trim().slice(0, PLAYER_DEFAULTS.maxNameLength);
      set({ name: clean || PLAYER_DEFAULTS.name });
    },
    startMission: (node) => {
      const r = exec({ type: 'start', node });
      return r.ok ? null : r.error;
    },
    recordActivity: (node, activity, evidence) => {
      const r = exec({ type: 'record', node, activity, evidence });
      return r.ok ? null : r.error;
    },
    fightBoss: (node, scores, notes) => {
      const r = exec({ type: 'fightBoss', node, scores, notes });
      return r.ok ? { outcome: r.outcome } : { error: r.error };
    },
    openBossFight: (node) => set({ bossFight: node }),
    dismissFeedback: (id) => set({ feedback: get().feedback.filter((f) => f.id !== id) }),
    loadDemo: (s) => set({ ...withJournal(demoJournal(JOURNEY, s)), demo: s === 'fresh' ? null : s, selected: null, bossFight: null, feedback: [] }),
    demoComplete: () => set({ ...withJournal(demoCompleteCurrent(JOURNEY, get().journal)), demo: 'edited' }),
  };
});
