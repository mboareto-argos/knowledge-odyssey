import { ACTIVITY_LABEL, ACTIVITY_XP } from '../content/balance';
import type { Journey, NodeKind } from '../content/schema';
import {
  heroLocation,
  missingPrerequisites,
  nodeById,
  nodeState,
  summarize,
  worldCleared,
  worldUnlocked,
  xpAvailable,
  type NodeState,
  type Progress,
} from '../domain/progress';

/**
 * View models: what the HUD, the panels and the map show, derived from the
 * domain. Pure, so the shell's wording and rules are testable without React.
 */
export const KIND_LABEL: Record<NodeKind, string> = {
  checkpoint: 'Checkpoint',
  main: 'Main quest',
  side: 'Side quest',
  challenge: 'Challenge',
  discovery: 'Discovery',
  boss: 'Boss',
};

export const STATE_LABEL: Record<NodeState, string> = {
  locked: 'Locked',
  available: 'Available',
  inProgress: 'In progress',
  completed: 'Completed',
  mastered: 'Mastered',
};

export interface Hud {
  readonly name: string;
  /** Levels and XP are earned from evidence in Etapa 4; until then both stay at their honest start. */
  readonly level: number;
  readonly xp: number;
  readonly completed: number;
  readonly total: number;
  readonly worldsCleared: number;
  readonly worldTitle: string;
  readonly next: string;
}

export function hud(j: Journey, p: Progress, name: string): Hud {
  const s = summarize(j, p);
  return {
    name,
    level: 1,
    xp: 0,
    completed: s.completed,
    total: s.total,
    worldsCleared: s.worldsCleared,
    worldTitle: `World ${String(s.currentWorld.n).padStart(2, '0')} — ${s.currentWorld.name}`,
    next: s.current.title,
  };
}

/** Where the explorer stands on a map: a world id on the overworld, a node id in a region. */
export function heroStop(j: Journey, p: Progress, view: string): string {
  const at = heroLocation(j, p);
  if (view === 'overworld') return at.world;
  if (at.world === view) return at.id;
  return j.nodes.find((n) => n.world === view && n.kind === 'checkpoint')!.id;
}

export interface NodePanel {
  readonly kind: 'node';
  readonly id: string;
  readonly title: string;
  readonly kindLabel: string;
  readonly state: NodeState;
  readonly stateLabel: string;
  readonly world: string;
  readonly summary: string;
  readonly objectives: readonly string[];
  readonly topics: readonly string[];
  readonly prerequisites: readonly { title: string; done: boolean }[];
  readonly xp: number;
  readonly activities: readonly { label: string; xp: number }[];
  readonly completion: string;
  readonly bossName: string | null;
  readonly attempts: readonly never[];
}

export function nodePanel(j: Journey, p: Progress, id: string): NodePanel {
  const n = nodeById(j, id);
  const w = j.worlds.find((x) => x.id === n.world)!;
  const missing = new Set(missingPrerequisites(j, p, id).map((m) => m.id));
  const state = nodeState(j, p, id);
  return {
    kind: 'node',
    id,
    title: n.title,
    kindLabel: KIND_LABEL[n.kind],
    state,
    stateLabel: STATE_LABEL[state],
    world: `World ${String(w.n).padStart(2, '0')} — ${w.name}`,
    summary: n.summary,
    objectives: n.objectives,
    topics: n.topics,
    prerequisites: n.requires.map((r) => ({ title: nodeById(j, r).title, done: !missing.has(r) })),
    xp: xpAvailable(n),
    activities: n.activities.map((a) => ({ label: ACTIVITY_LABEL[a], xp: ACTIVITY_XP[a] })),
    completion: n.completion,
    bossName: n.kind === 'boss' ? w.boss.name : null,
    attempts: [],
  };
}

export interface WorldPanel {
  readonly kind: 'world';
  readonly id: string;
  readonly title: string;
  readonly theme: string;
  readonly bossName: string;
  readonly unlocked: boolean;
  readonly cleared: boolean;
  readonly done: number;
  readonly total: number;
  readonly unlockHint: string | null;
}

export function worldPanel(j: Journey, p: Progress, id: string): WorldPanel {
  const w = j.worlds.find((x) => x.id === id)!;
  const nodes = j.nodes.filter((n) => n.world === id);
  const unlocked = worldUnlocked(j, p, id);
  const prev = j.worlds.find((x) => x.n === w.n - 1);
  return {
    kind: 'world',
    id,
    title: `World ${String(w.n).padStart(2, '0')} — ${w.name}`,
    theme: w.theme,
    bossName: w.boss.name,
    unlocked,
    cleared: worldCleared(p, w),
    done: nodes.filter((n) => ['completed', 'mastered'].includes(p.nodes[n.id] ?? '')).length,
    total: nodes.length,
    unlockHint: unlocked || !prev ? null : `Defeat ${prev.boss.name} in World ${String(prev.n).padStart(2, '0')} to open this world.`,
  };
}

export function panelFor(j: Journey, p: Progress, id: string | null): NodePanel | WorldPanel | null {
  if (!id) return null;
  if (j.worlds.some((w) => w.id === id)) return worldPanel(j, p, id);
  if (j.nodes.some((n) => n.id === id)) return nodePanel(j, p, id);
  return null;
}
