import { ACTIVITY_LABEL, ACTIVITY_PROMPT, ACTIVITY_XP, RUBRIC_LABEL, type ActivityKind } from '../content/balance';
import { interiorOf } from '../content/interiors';
import type { Resource } from '../content/schema';
import { GEAR_SLOTS, SLOT_LABEL, type GearSlot } from '../content/items';
import type { Item, Journey, NodeKind } from '../content/schema';
import { MASTERY, SKILL_LEVELS, type SkillLevel } from '../content/skills';
import type { Ledger, NodeRecord, Outcome, SkillAssessment } from '../domain/journal';
import { hasItem, itemSourceText, wornGear, type Equipped } from '../domain/items';
import { nextLevel, skillGate } from '../domain/skills';
import {
  heroLocation,
  missingPrerequisites,
  nodeById,
  nodeState,
  nodeStates,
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
  /** The place's own step for this activity: what to do, in this place's terms. */
  readonly step: { readonly title: string; readonly task: string } | null;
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
  /** Gear this optional place needs: held or not, and how to earn it. */
  readonly gear: readonly { readonly id: string; readonly name: string; readonly look: string; readonly held: boolean; readonly how: string }[];
  readonly id: string;
  readonly nodeKind: NodeKind;
  readonly title: string;
  readonly kindLabel: string;
  readonly state: NodeState;
  readonly stateLabel: string;
  readonly world: string;
  readonly summary: string;
  /** What the learner can do after this place. */
  readonly objective: string;
  /** Planned weeks at about 1h30–2h a day. */
  readonly weeks: number;
  readonly objectives: readonly string[];
  readonly topics: readonly string[];
  readonly prerequisites: readonly { title: string; done: boolean }[];
  readonly xp: number;
  readonly xpEarned: number;
  readonly activities: readonly ActivityRow[];
  readonly completion: string;
  /** What mastery of this place looks like. */
  readonly mastery: string;
  readonly resources: readonly Resource[];
  readonly bossName: string | null;
  /** The place's interior, when it has one. */
  readonly interior: { readonly name: string } | null;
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
    const st = n.steps.find((x) => x.activity === kind);
    return { kind, label: ACTIVITY_LABEL[kind], prompt: ACTIVITY_PROMPT[kind], step: st ? { title: st.title, task: st.task } : null, xp: ACTIVITY_XP[kind], required, done: a ? { at: a.at, evidence: a.evidence, demo: a.demo } : null };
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
    gear: j.items.filter((i) => i.opens.includes(id)).map((i) => ({ id: i.id, name: i.name, look: i.look, held: hasItem(j, p, i), how: itemSourceText(j, i) })),
    id,
    nodeKind: n.kind,
    title: n.title,
    kindLabel: KIND_LABEL[n.kind],
    state,
    stateLabel: STATE_LABEL[state],
    world: `World ${pad(w.n)} — ${w.name}`,
    summary: n.summary,
    objective: n.objective,
    weeks: n.weeks,
    objectives: n.objectives,
    topics: n.topics,
    prerequisites: n.requires.map((q) => ({ title: nodeById(j, q).title, done: !missing.has(q) })),
    xp: xpAvailable(n),
    xpEarned: r?.xp ?? 0,
    activities: [...n.activities.required.map((k) => row(k, true)), ...n.activities.mastery.map((k) => row(k, false))],
    completion: n.completion,
    mastery: n.mastery,
    resources: n.resources,
    bossName: boss ? w.boss.name : null,
    interior: interiorOf(id) ? { name: interiorOf(id)!.name } : null,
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
export type FeedbackKind = 'xp' | 'level' | 'done' | 'unlock' | 'world' | 'boss' | 'skill' | 'item';
export function feedbackLines(j: Journey, o: Outcome): { kind: FeedbackKind; text: string }[] {
  const title = (id: string) => nodeById(j, id).title;
  const out: { kind: FeedbackKind; text: string }[] = [];
  if (o.skill) out.push({ kind: 'skill', text: `${MASTERY[o.skill.level].name} mastery — ${j.skills.find((s) => s.id === o.skill!.id)?.name ?? o.skill.id}` });
  if (o.boss) out.push({ kind: 'boss', text: o.boss.passed ? (o.boss.mastered ? 'Boss mastered!' : 'Boss defeated!') : 'Not yet — the boss holds. Review and try again.' });
  if (o.xp) out.push({ kind: 'xp', text: `+${o.xp} XP` });
  if (o.levelUp) out.push({ kind: 'level', text: `Level ${o.levelUp.level} — ${o.levelUp.title}` });
  for (const id of o.mastered) out.push({ kind: 'done', text: `Mastered: ${title(id)}` });
  for (const id of o.completed.filter((c) => !o.mastered.includes(c))) out.push({ kind: 'done', text: `Completed: ${title(id)}` });
  for (const w of o.worldsOpened) {
    const world = j.worlds.find((x) => x.id === w)!;
    out.push({ kind: 'world', text: `World ${pad(world.n)} opened — ${world.name}` });
  }
  for (const id of o.items) out.push({ kind: 'item', text: `New item: ${j.items.find((i) => i.id === id)?.name ?? id}` });
  for (const id of o.unlocked) out.push({ kind: 'unlock', text: `Unlocked: ${title(id)}` });
  return out;
}

// ── Skill tree ──

export interface SkillPlaceView {
  readonly id: string;
  readonly title: string;
  readonly world: string;
  readonly state: NodeState;
}

export interface SkillView {
  readonly id: string;
  readonly name: string;
  readonly summary: string;
  readonly group: string;
  /** What Bronze, Silver and Gold mean for this skill. */
  readonly levels: Readonly<Record<SkillLevel, string>>;
  readonly level: SkillLevel | null;
  /** The level to record next, or null at Gold. */
  readonly next: SkillLevel | null;
  /** Why the next level cannot be recorded yet, or null when it can. */
  readonly gate: string | null;
  readonly places: readonly SkillPlaceView[];
  readonly builds: readonly { readonly id: string; readonly name: string; readonly level: SkillLevel | null }[];
  readonly assessments: readonly SkillAssessment[];
}

export interface SkillGroupView {
  readonly id: string;
  readonly name: string;
  readonly summary: string;
  readonly skills: readonly SkillView[];
}

export interface SkillTreeView {
  readonly groups: readonly SkillGroupView[];
  readonly total: number;
  /** Skills at or above each level. */
  readonly reached: Readonly<Record<SkillLevel, number>>;
}

/** The skill tree as the screen shows it: groups, each skill's medal, and what its next level needs. */
export function skillTree(j: Journey, ledger: Ledger): SkillTreeView {
  const states = nodeStates(j, ledger.progress);
  const levels = Object.fromEntries(Object.entries(ledger.skills).map(([id, r]) => [id, r.level]));
  const view = (id: string): SkillView => {
    const s = j.skills.find((x) => x.id === id)!;
    const level = ledger.skills[id]?.level ?? null;
    const next = nextLevel(level);
    return {
      id,
      name: s.name,
      summary: s.summary,
      group: s.group,
      levels: s.levels,
      level,
      next,
      gate: next ? skillGate(j, ledger.progress, levels, id) : null,
      places: s.places.map((p) => {
        const n = nodeById(j, p);
        return { id: p, title: n.title, world: n.world, state: states[p]! };
      }),
      builds: s.builds.map((b) => ({ id: b, name: j.skills.find((x) => x.id === b)!.name, level: ledger.skills[b]?.level ?? null })),
      assessments: ledger.skills[id]?.assessments ?? [],
    };
  };
  const all = j.skills.map((s) => view(s.id));
  const reached = Object.fromEntries(SKILL_LEVELS.map((l, i) => [l, all.filter((v) => v.level && SKILL_LEVELS.indexOf(v.level) >= i).length])) as Record<SkillLevel, number>;
  return {
    groups: j.groups.map((g) => ({ id: g.id, name: g.name, summary: g.summary, skills: all.filter((v) => v.group === g.id) })),
    total: all.length,
    reached,
  };
}

/** One line on where a skill stands, for the tree. */
export function skillStatusLine(s: SkillView): string {
  if (!s.next) return 'Gold — fully mastered';
  if (s.gate) return s.level ? `${MASTERY[s.level].name} · next needs prerequisites` : 'Not open yet';
  return s.level ? `${MASTERY[s.level].name} · ${MASTERY[s.next].name} can be recorded` : `${MASTERY[s.next].name} can be recorded`;
}

// ── Inventory and character ──

export interface ItemView {
  readonly id: string;
  readonly name: string;
  readonly kind: Item['kind'];
  readonly slot: GearSlot | null;
  readonly slotLabel: string | null;
  readonly summary: string;
  readonly purpose: string;
  readonly look: string;
  readonly held: boolean;
  /** How it is earned. */
  readonly how: string;
  /** Earned with demo data. */
  readonly demo: boolean;
  readonly worn: boolean;
  /** Optional places it opens (gear), or the world it opens (relics). */
  readonly opens: readonly SkillPlaceView[];
  readonly opensWorld: string | null;
}

export interface SlotView {
  readonly slot: GearSlot;
  readonly label: string;
  readonly worn: ItemView | null;
  /** Gear held for this slot. */
  readonly choices: readonly ItemView[];
  /** Gear for this slot not found yet. */
  readonly missing: readonly ItemView[];
}

export interface InventoryView {
  readonly relics: readonly ItemView[];
  readonly gear: readonly ItemView[];
  readonly slots: readonly SlotView[];
  readonly held: number;
  readonly total: number;
  /** Art keys of the gear worn, for the explorer's look. */
  readonly looks: readonly string[];
}

/** Everything the explorer can carry: what is held, worn, and how the rest is earned. */
export function inventory(j: Journey, ledger: Ledger, equipped: Equipped): InventoryView {
  const p = ledger.progress;
  const states = nodeStates(j, p);
  const worn = wornGear(j, p, equipped);
  const wornIds = new Set(Object.values(worn).map((i) => i.id));
  const demoOf = (i: Item): boolean => {
    const s = i.source;
    if (s.type === 'boss') {
      const w = j.worlds.find((x) => x.id === s.world)!;
      return !!ledger.records[w.boss.node]?.activities.bossPassed?.demo;
    }
    return !!ledger.skills[s.skill]?.assessments.find((a) => a.level === s.level)?.demo;
  };
  const view = (i: Item): ItemView => {
    const held = hasItem(j, p, i);
    const src = i.source;
    const next = src.type === 'boss' ? j.worlds.find((w) => w.n === (j.worlds.find((x) => x.id === src.world)?.n ?? 0) + 1) : undefined;
    return {
      id: i.id,
      name: i.name,
      kind: i.kind,
      slot: i.slot ?? null,
      slotLabel: i.slot ? SLOT_LABEL[i.slot] : null,
      summary: i.summary,
      purpose: i.purpose,
      look: i.look,
      held,
      how: itemSourceText(j, i),
      demo: held && demoOf(i),
      worn: wornIds.has(i.id),
      opens: i.opens.map((id) => {
        const n = nodeById(j, id);
        return { id, title: n.title, world: n.world, state: states[id]! };
      }),
      opensWorld: next ? `World ${pad(next.n)} — ${next.name}` : null,
    };
  };
  const all = j.items.map(view);
  const gear = all.filter((i) => i.kind === 'gear');
  return {
    relics: all.filter((i) => i.kind === 'relic'),
    gear,
    slots: GEAR_SLOTS.map((slot) => ({
      slot,
      label: SLOT_LABEL[slot],
      worn: gear.find((g) => g.slot === slot && g.worn) ?? null,
      choices: gear.filter((g) => g.slot === slot && g.held),
      missing: gear.filter((g) => g.slot === slot && !g.held),
    })),
    held: all.filter((i) => i.held).length,
    total: all.length,
    looks: Object.values(worn).map((i) => i.look),
  };
}

/** An item can be used once the map it plays on is open (a relic always plays on the overworld). */
export function itemUsable(j: Journey, item: Pick<ItemView, 'kind' | 'opens'>, p: Progress): boolean {
  return item.kind === 'relic' || item.opens.some((o) => worldUnlocked(j, p, o.world));
}

export interface QuickItem {
  readonly id: string;
  readonly name: string;
  readonly look: string;
  readonly usable: boolean;
  /** Keyboard shortcut (1–9), for the first nine. */
  readonly key: string | null;
}

/** The map HUD's hotbar: the items held, relics first, each with a number key. */
export function quickItems(j: Journey, inv: InventoryView, p: Progress): QuickItem[] {
  return [...inv.relics, ...inv.gear]
    .filter((i) => i.held)
    .map((i, n) => ({ id: i.id, name: i.name, look: i.look, usable: itemUsable(j, i, p), key: n < 9 ? String(n + 1) : null }));
}

/** The skills a place teaches, with the learner's level and what the next level asks of that skill. */
export function placeSkills(j: Journey, ledger: Ledger, place: string): { id: string; name: string; level: SkillLevel | null; next: SkillLevel | null; goal: string | null }[] {
  return j.skills
    .filter((s) => s.places.includes(place))
    .map((s) => {
      const level = ledger.skills[s.id]?.level ?? null;
      const next = nextLevel(level);
      return { id: s.id, name: s.name, level, next, goal: next ? s.levels[next] : null };
    });
}
