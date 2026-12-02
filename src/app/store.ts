import { create } from 'zustand';

import { JOURNEY } from '../content/journey';
import { PLAYER_DEFAULTS } from '../content/player';
import { EMPTY_PROGRESS, worldUnlocked, type Progress } from '../domain/progress';
import { demoCompleteCurrent, demoProgress, type DemoScenario, type DemoState } from './demo';

/**
 * UI state only. Every rule (what is locked, where the explorer stands, XP)
 * comes from the domain functions; the store holds the inputs to them.
 * Not persisted yet — local persistence arrives in Etapa 5.
 */
export type ViewId = 'overworld' | string;

interface AppState {
  readonly progress: Progress;
  readonly view: ViewId;
  readonly selected: string | null;
  readonly name: string;
  /** Null on real progress; set whenever demo controls changed it. */
  readonly demo: DemoState | null;
  select(id: string | null): void;
  openWorld(id: string): void;
  backToOverworld(): void;
  rename(name: string): void;
  loadDemo(s: DemoScenario): void;
  demoComplete(): void;
}

export const useApp = create<AppState>((set, get) => ({
  progress: EMPTY_PROGRESS,
  view: 'overworld',
  selected: null,
  name: PLAYER_DEFAULTS.name,
  demo: null,
  select: (id) => set({ selected: id }),
  openWorld: (id) => {
    if (!worldUnlocked(JOURNEY, get().progress, id)) return;
    set({ view: id, selected: null });
  },
  backToOverworld: () => {
    const from = get().view;
    set({ view: 'overworld', selected: from === 'overworld' ? null : from });
  },
  rename: (name) => {
    const clean = name.replace(/\s+/g, ' ').trim().slice(0, PLAYER_DEFAULTS.maxNameLength);
    set({ name: clean || PLAYER_DEFAULTS.name });
  },
  loadDemo: (s) => set({ progress: demoProgress(JOURNEY, s), demo: s === 'fresh' ? null : s, selected: null }),
  demoComplete: () => set({ progress: demoCompleteCurrent(JOURNEY, get().progress), demo: 'edited' }),
}));
