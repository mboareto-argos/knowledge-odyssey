import { ACTIVITY_LABEL, ACTIVITY_PROMPT, ACTIVITY_XP, RUBRIC_LABEL, type ActivityKind } from '../content/balance';
import type { Journey, NodeKind } from '../content/schema';
import type { Ledger, NodeRecord, Outcome } from '../domain/journal';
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
 * View models: what the HUD, the panels and the boss screen show, derived
 * from the domain. Pure, so wording and rules are testable without React.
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

const pad = (n: number) => String(n).padStart(2, '0');
const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const formatDay = (iso: string) => DAY.format(new Date(iso));

export interface Hud {
  readonly name: string;
  readonly level: number;
  readonly title: string;
  readonly xp: number;
  /** Total XP for the next level, or null at the top. */
  readonly xpNext: number | null;
  /** 0–1 through the current level. */
  readonly levelProgress: number;
  readonly completed: number;
  readonly total: number;
  readonly worldsCleared: number;
  readonly worldTitle: string;
  readonly mission: string;
  readonly boss: { readonly name: string; readonly done: number; readonly needed: number; readonly open: boolean; readonly id: string } | null;
  readonly demo: boolean;
}

export function hud(j: Journey, l: Ledger, name: string): Hud {
  const s = summarize(j, l.progress);
  const nb = s.nextBoss;
  return {
    name,
    level: l.level.level,
    title: l.level.title,
    xp: l.xp,
    xpNext: l.level.next,
    levelProgress: l.level.progress,
    completed: s.completed,
    total: s.total,
    worldsCleared: s.worldsCleared,
    worldTitle: `World ${pad(s.currentWorld.n)} — ${s.currentWorld.name}`,
    mission: s.current.title,
    boss: nb ? { name: nb.world.boss.name, done: nb.done, needed: nb.needed, open: nb.done === nb.needed, id: nb.node.id } : null,
    demo: l.hasDemo,
  };
}

/** Where the explorer stands on a map: a world id on the overworld, a node id in a region. */
export function heroStop(j: Journey, p: Progress, view: string): string {
  const at = heroLocation(j, p);
  if (view === 'overworld') return at.world;
  if (at.world === view) return at.id;
  return j.nodes.find((n) => n.world === view && n.kind === 'checkpoint')!.id;
}

export interface ActivityRow {
  readonly kind: ActivityKind;
  readonly label: string;
  readonly prompt: string;
  readonly xp: number;
  readonly required: boolean;
  readonly done: { readonly at: string; readonly evidence: string; readonly demo: boolean } | null;
}

export interface AttemptRow {
  readonly at: string;
  readonly text: string;
  readonly xp: number;
  readonly demo: boolean;
}

export interface NodePanel {
  readonly kind: 'node';
  readonly id: string;
  readonly nodeKind: NodeKind;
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
  readonly xpEarned: number;
  readonly activities: readonly ActivityRow[];
  readonly completion: string;
  readonly bossName: string | null;
  readonly attempts: readonly AttemptRow[];
  /** What the main button does. */
  readonly action: { readonly label: string; readonly kind: 'start' | 'continue' | 'boss' | 'review' | 'none'; readonly enabled: boolean };
}

function attemptRows(n: ReturnType<typeof nodeById>, r: NodeRecord | undefined): AttemptRow[] {
  if (!r) return [];
  const rows: AttemptRow[] = [];
  if (r.startedAt) rows.push({ at: r.startedAt, text: 'Mission started', xp: 0, demo: false });
  for (const [k, a] of Object.entries(r.activities)) {
    if (k === 'bossPassed' || !a) continue;
    rows.push({ at: a.at, text: ACTIVITY_LABEL[k as ActivityKind], xp: a.xp, demo: a.demo });
  }
  r.attempts.forEach((a, i) => {
    const crit = (n.rubric ?? []).map((c) => `${c.label}: ${RUBRIC_LABEL[a.scores[c.id] ?? 'notYet']}`).join(' · ');
    rows.push({ at: a.at, text: `Attempt ${i + 1} — ${a.passed ? (a.mastered ? 'mastered' : 'defeated') : 'not yet'} (${crit})`, xp: a.xp, demo: a.demo });
  });
  return rows.sort((a, b) => a.at.localeCompare(b.at));
}

export function nodePanel(j: Journey, l: Ledger, id: string): NodePanel {
  const n = nodeById(j, id);
  const p = l.progress;
  const w = j.worlds.find((x) => x.id === n.world)!;
  const missing = new Set(missingPrerequisites(j, p, id).map((m) => m.id));
  const state = nodeState(j, p, id);
  const r = l.records[id];
  const row = (kind: ActivityKind, required: boolean): ActivityRow => {
    const a = r?.activities[kind];
    return { kind, label: ACTIVITY_LABEL[kind], prompt: ACTIVITY_PROMPT[kind], xp: ACTIVITY_XP[kind], required, done: a ? { at: a.at, evidence: a.evidence, demo: a.demo } : null };
  };
  const boss = n.kind === 'boss';
  const action: NodePanel['action'] =
    state === 'locked'
      ? { label: 'Locked', kind: 'none', enabled: false }
      : boss
        ? state === 'mastered'
          ? { label: 'Boss mastered', kind: 'review', enabled: true }
          : { label: state === 'completed' ? 'Fight again for mastery' : r?.attempts.length ? 'Fight again' : 'Enter the boss fight', kind: 'boss', enabled: true }
        : state === 'available'
          ? { label: 'Start mission', kind: 'start', enabled: true }
          : state === 'inProgress'
            ? { label: 'Continue mission', kind: 'continue', enabled: true }
            : { label: state === 'mastered' ? 'Mastered' : 'Completed', kind: 'review', enabled: false };
  return {
    kind: 'node',
    id,
    nodeKind: n.kind,
    title: n.title,
    kindLabel: KIND_LABEL[n.kind],
    state,
    stateLabel: STATE_LABEL[state],
    world: `World ${pad(w.n)} — ${w.name}`,
    summary: n.summary,
    objectives: n.objectives,
    topics: n.topics,
    prerequisites: n.requires.map((q) => ({ title: nodeById(j, q).title, done: !missing.has(q) })),
    xp: xpAvailable(n),
    xpEarned: r?.xp ?? 0,
    activities: [...n.activities.required.map((k) => row(k, true)), ...n.activities.mastery.map((k) => row(k, false))],
    completion: n.completion,
    bossName: boss ? w.boss.name : null,
    attempts: attemptRows(n, r),
    action,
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

export function worldPanel(j: Journey, l: Ledger, id: string): WorldPanel {
  const p = l.progress;
  const w = j.worlds.find((x) => x.id === id)!;
  const nodes = j.nodes.filter((n) => n.world === id);
  const unlocked = worldUnlocked(j, p, id);
  const prev = j.worlds.find((x) => x.n === w.n - 1);
  return {
    kind: 'world',
    id,
    title: `World ${pad(w.n)} — ${w.name}`,
    theme: w.theme,
    bossName: w.boss.name,
    unlocked,
    cleared: worldCleared(p, w),
    done: nodes.filter((n) => ['completed', 'mastered'].includes(p.nodes[n.id] ?? '')).length,
    total: nodes.length,
    unlockHint: unlocked || !prev ? null : `Defeat ${prev.boss.name} in World ${pad(prev.n)} to open this world.`,
  };
}

export function panelFor(j: Journey, l: Ledger, id: string | null): NodePanel | WorldPanel | null {
  if (!id) return null;
  if (j.worlds.some((w) => w.id === id)) return worldPanel(j, l, id);
  if (j.nodes.some((n) => n.id === id)) return nodePanel(j, l, id);
  return null;
}

/** Feedback lines for an outcome, in the order they should appear. */
export function feedbackLines(j: Journey, o: Outcome): { kind: 'xp' | 'level' | 'done' | 'unlock' | 'world' | 'boss'; text: string }[] {
  const title = (id: string) => nodeById(j, id).title;
  const out: { kind: 'xp' | 'level' | 'done' | 'unlock' | 'world' | 'boss'; text: string }[] = [];
  if (o.boss) out.push({ kind: 'boss', text: o.boss.passed ? (o.boss.mastered ? 'Boss mastered!' : 'Boss defeated!') : 'Not yet — the boss holds. Review and try again.' });
  if (o.xp) out.push({ kind: 'xp', text: `+${o.xp} XP` });
  if (o.levelUp) out.push({ kind: 'level', text: `Level ${o.levelUp.level} — ${o.levelUp.title}` });
  for (const id of o.mastered) out.push({ kind: 'done', text: `Mastered: ${title(id)}` });
  for (const id of o.completed.filter((c) => !o.mastered.includes(c))) out.push({ kind: 'done', text: `Completed: ${title(id)}` });
  for (const w of o.worldsOpened) {
    const world = j.worlds.find((x) => x.id === w)!;
    out.push({ kind: 'world', text: `World ${pad(world.n)} opened — ${world.name}` });
  }
  for (const id of o.unlocked) out.push({ kind: 'unlock', text: `Unlocked: ${title(id)}` });
  return out;
}
