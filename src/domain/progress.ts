import { ACTIVITY_XP } from '../content/balance';
import type { Item, Journey, QuestNode, World } from '../content/schema';
import type { SkillLevel } from '../content/skills';
import { missingItems } from './items';

/**
 * Progress rules. Pure functions over content + a progress snapshot: no DOM,
 * no storage. The UI and the map only ever read what these return.
 *
 * Progress here is a snapshot of node statuses, folded from the journal
 * (journal.ts), which holds what was actually done and the evidence for it.
 */
export type NodeStatus = 'inProgress' | 'completed' | 'mastered';
export type NodeState = 'locked' | 'available' | NodeStatus;

export interface Progress {
  readonly nodes: Readonly<Record<string, NodeStatus>>;
  /** Mastery level per skill (only skills with one); gear depends on it. */
  readonly skills?: Readonly<Record<string, SkillLevel>>;
}

export const EMPTY_PROGRESS: Progress = { nodes: {} };

const done = (s: NodeStatus | undefined) => s === 'completed' || s === 'mastered';

export function nodeById(j: Journey, id: string): QuestNode {
  const n = j.nodes.find((x) => x.id === id);
  if (!n) throw new Error(`Unknown node ${id}`);
  return n;
}

/** Prerequisites not yet completed. */
export function missingPrerequisites(j: Journey, p: Progress, id: string): QuestNode[] {
  return nodeById(j, id).requires.filter((r) => !done(p.nodes[r])).map((r) => nodeById(j, r));
}

/** Items an optional place needs that are not held yet (see items.ts). */
export function missingGear(j: Journey, p: Progress, id: string): Item[] {
  return missingItems(j, p, id);
}

export function nodeState(j: Journey, p: Progress, id: string): NodeState {
  const s = p.nodes[id];
  if (s) return s;
  return missingPrerequisites(j, p, id).length || missingGear(j, p, id).length ? 'locked' : 'available';
}

export function nodeStates(j: Journey, p: Progress): Record<string, NodeState> {
  return Object.fromEntries(j.nodes.map((n) => [n.id, nodeState(j, p, n.id)]));
}

/** A world opens when its entry checkpoint can be started. */
export function worldUnlocked(j: Journey, p: Progress, worldId: string): boolean {
  const entry = j.nodes.find((n) => n.world === worldId && n.kind === 'checkpoint');
  return !!entry && nodeState(j, p, entry.id) !== 'locked';
}

/**
 * Whether the explorer may walk to a stop: a world on the overworld once it is
 * unlocked, or a place that is not locked. Walking only moves the explorer; it
 * never changes progress.
 */
export function canVisit(j: Journey, p: Progress, id: string): boolean {
  if (j.worlds.some((w) => w.id === id)) return worldUnlocked(j, p, id);
  const n = j.nodes.find((x) => x.id === id);
  return !!n && worldUnlocked(j, p, n.world) && nodeState(j, p, id) !== 'locked';
}

export function worldCleared(p: Progress, w: World): boolean {
  return done(p.nodes[w.boss.node]);
}

/**
 * Where the explorer stands: on the quest in progress, else on the next place
 * that is open, else on the last place completed. Journey order breaks ties.
 */
export function heroLocation(j: Journey, p: Progress): QuestNode {
  const states = nodeStates(j, p);
  const inProgress = j.nodes.find((n) => states[n.id] === 'inProgress');
  if (inProgress) return inProgress;
  // Prefer the main line: checkpoint, mains, boss; then the optional places.
  const order: QuestNode['kind'][] = ['checkpoint', 'main', 'boss', 'challenge', 'side', 'discovery'];
  for (const w of j.worlds) {
    const open = j.nodes.filter((n) => n.world === w.id && states[n.id] === 'available');
    open.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
    if (open[0]) return open[0];
  }
  const completed = j.nodes.filter((n) => done(p.nodes[n.id]));
  return completed[completed.length - 1] ?? j.nodes[0]!;
}

/** All XP a place can give: required plus mastery activities. */
export function xpAvailable(n: QuestNode): number {
  return [...n.activities.required, ...n.activities.mastery].reduce((s, a) => s + ACTIVITY_XP[a], 0);
}

export interface JourneySummary {
  readonly completed: number;
  readonly total: number;
  readonly worldsCleared: number;
  readonly currentWorld: World;
  readonly current: QuestNode;
  readonly nextBoss: { world: World; node: QuestNode; done: number; needed: number } | null;
}

export function summarize(j: Journey, p: Progress): JourneySummary {
  const current = heroLocation(j, p);
  const currentWorld = j.worlds.find((w) => w.id === current.world)!;
  const bossWorld = j.worlds.find((w) => !worldCleared(p, w)) ?? null;
  let nextBoss: JourneySummary['nextBoss'] = null;
  if (bossWorld) {
    const node = nodeById(j, bossWorld.boss.node);
    nextBoss = { world: bossWorld, node, needed: node.requires.length, done: node.requires.filter((r) => done(p.nodes[r])).length };
  }
  return {
    completed: j.nodes.filter((n) => done(p.nodes[n.id])).length,
    total: j.nodes.length,
    worldsCleared: j.worlds.filter((w) => worldCleared(p, w)).length,
    currentWorld,
    current,
    nextBoss,
  };
}
