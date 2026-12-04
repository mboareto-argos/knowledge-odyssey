import {
  ACTIVITY_LABEL,
  ACTIVITY_XP,
  BOSS_MASTERY_LEVEL,
  BOSS_PASS_LEVEL,
  EVIDENCE_MIN_CHARS,
  RUBRIC_LEVELS,
  type ActivityKind,
  type RubricLevel,
} from '../content/balance';
import type { Journey, QuestNode } from '../content/schema';
import { MASTERY, type SkillLevel } from '../content/skills';
import { evidenceParts, partsOf } from './evidence';
import { levelOf, type LevelInfo } from './levels';
import { hasItem } from './items';
import { assessmentProblem, levelRank, skillById } from './skills';
import { missingGear, missingPrerequisites, nodeById, nodeState, nodeStates, worldUnlocked, type NodeState, type NodeStatus, type Progress } from './progress';

/**
 * The journal: everything the learner did, as an append-only list of events.
 * Progress, XP and levels are never stored — they are folded from the journal,
 * so they can always be explained ("+20 XP for this evidence on that day").
 *
 * Rules:
 * - XP comes only from evidence: an activity is recorded with a written
 *   account of what was done, and pays once per place.
 * - A place is completed when its required activities are recorded, and
 *   mastered when its mastery activities are too.
 * - A boss is defeated only by an attempt in which every rubric criterion
 *   reaches the pass level — never by XP. Failed attempts stay in the record
 *   and the boss stays open for another try.
 * - Skill mastery (Bronze, Silver, Gold) is its own assessment with evidence
 *   for each criterion of the level; completing places never grants it, and it
 *   earns no XP (see domain/skills.ts).
 * - A check (a per-concept criterion of a place) is marked notYet / meets /
 *   strong only after its activity has evidence. The latest mark counts. It
 *   earns no XP and changes no status, skill or boss: it only says how it
 *   went, for later places to adapt to (ADR 0016). A check that reads a part
 *   of the evidence needs that part there, unless the evidence predates the
 *   parts (ADR 0020).
 */
export type JournalEvent =
  | { readonly type: 'started'; readonly node: string; readonly at: string; readonly demo?: true }
  | {
      readonly type: 'activity';
      readonly node: string;
      readonly activity: ActivityKind;
      readonly evidence: string;
      readonly at: string;
      readonly demo?: true;
    }
  | {
      readonly type: 'bossAttempt';
      readonly node: string;
      readonly scores: Readonly<Record<string, RubricLevel>>;
      readonly notes: Readonly<Record<string, string>>;
      readonly at: string;
      readonly demo?: true;
    }
  | {
      readonly type: 'check';
      readonly node: string;
      readonly check: string;
      readonly level: RubricLevel;
      readonly at: string;
      readonly demo?: true;
    }
  | {
      readonly type: 'skillAssessment';
      readonly skill: string;
      readonly level: SkillLevel;
      /** Written evidence per criterion of the level. */
      readonly evidence: Readonly<Record<string, string>>;
      readonly at: string;
      readonly demo?: true;
    };

export type NodeEvent = Exclude<JournalEvent, { type: 'skillAssessment' }>;

export interface Journal {
  readonly events: readonly JournalEvent[];
}

export const EMPTY_JOURNAL: Journal = { events: [] };

export interface ActivityRecord {
  readonly at: string;
  readonly evidence: string;
  readonly xp: number;
  readonly demo: boolean;
}

export interface BossAttempt {
  readonly at: string;
  readonly scores: Readonly<Record<string, RubricLevel>>;
  readonly notes: Readonly<Record<string, string>>;
  readonly passed: boolean;
  readonly mastered: boolean;
  /** Boss health left after this attempt, 0–1. */
  readonly hp: number;
  readonly xp: number;
  readonly demo: boolean;
}

export interface CheckRecord {
  readonly level: RubricLevel;
  readonly at: string;
  readonly demo: boolean;
}

export interface NodeRecord {
  readonly startedAt?: string;
  readonly activities: Partial<Record<ActivityKind, ActivityRecord>>;
  /** The latest mark per check id. */
  readonly checks: Readonly<Record<string, CheckRecord>>;
  readonly attempts: readonly BossAttempt[];
  readonly completedAt?: string;
  readonly masteredAt?: string;
  readonly xp: number;
}

export interface SkillAssessment {
  readonly level: SkillLevel;
  readonly at: string;
  readonly evidence: Readonly<Record<string, string>>;
  readonly demo: boolean;
}

export interface SkillRecord {
  /** Highest level reached, or null. */
  readonly level: SkillLevel | null;
  readonly assessments: readonly SkillAssessment[];
}

export interface HistoryEntry {
  readonly at: string;
  /** The place, for place events. */
  readonly node?: string;
  /** The skill, for mastery events. */
  readonly skill?: string;
  readonly text: string;
  readonly xp: number;
  readonly demo: boolean;
}

/** Everything derived from the journal. */
export interface Ledger {
  readonly progress: Progress;
  readonly xp: number;
  readonly level: LevelInfo;
  readonly records: Readonly<Record<string, NodeRecord>>;
  /** Mastery per skill id (only skills with an assessment). */
  readonly skills: Readonly<Record<string, SkillRecord>>;
  readonly history: readonly HistoryEntry[];
  /** Events that broke a rule when replayed (e.g. from an edited backup) and were ignored. */
  readonly ignored: number;
  readonly hasDemo: boolean;
}

const rank = (l: RubricLevel) => RUBRIC_LEVELS.indexOf(l);

/** Boss health left for a set of scores: the share of criteria still below the pass level (0 = defeated). */
export function bossHp(n: QuestNode, scores: Readonly<Record<string, RubricLevel>>): number {
  const crit = n.rubric ?? [];
  if (!crit.length) return 1;
  return crit.filter((c) => rank(scores[c.id] ?? 'notYet') < rank(BOSS_PASS_LEVEL)).length / crit.length;
}

interface MutableRecord {
  startedAt?: string;
  activities: Partial<Record<ActivityKind, ActivityRecord>>;
  checks: Record<string, CheckRecord>;
  attempts: BossAttempt[];
  completedAt?: string;
  masteredAt?: string;
  xp: number;
}

function statusOf(r: MutableRecord | undefined): NodeStatus | undefined {
  if (!r) return undefined;
  if (r.masteredAt) return 'mastered';
  if (r.completedAt) return 'completed';
  return r.startedAt || Object.keys(r.activities).length || r.attempts.length ? 'inProgress' : undefined;
}

/** Fold the journal into progress, XP and records. Events that break a rule are skipped. */
export function fold(j: Journey, journal: Journal): Ledger {
  const records: Record<string, MutableRecord> = {};
  const skills: Record<string, { level: SkillLevel | null; assessments: SkillAssessment[] }> = {};
  const levels = () => Object.fromEntries(Object.entries(skills).map(([id, r]) => [id, r.level]));
  const history: HistoryEntry[] = [];
  let xp = 0;
  let ignored = 0;
  let hasDemo = false;
  const progress = (): Progress => ({
    nodes: Object.fromEntries(
      Object.entries(records)
        .map(([id, r]) => [id, statusOf(r)] as const)
        .filter((e): e is readonly [string, NodeStatus] => !!e[1]),
    ),
    skills: Object.fromEntries(Object.entries(skills).flatMap(([id, r]) => (r.level ? [[id, r.level]] : []))),
  });
  // Keep the snapshot current as events apply (prerequisites depend on it).
  let snapshot: Progress = { nodes: {}, skills: {} };

  for (const e of journal.events) {
    if (e.type === 'skillAssessment') {
      if (assessmentProblem(j, snapshot, levels(), e.skill, e.level, e.evidence)) {
        ignored++;
        continue;
      }
      hasDemo ||= !!e.demo;
      const r = (skills[e.skill] ??= { level: null, assessments: [] });
      r.level = e.level;
      r.assessments.push({ level: e.level, at: e.at, evidence: e.evidence, demo: !!e.demo });
      history.push({ at: e.at, skill: e.skill, text: `${MASTERY[e.level].name} mastery — ${skillById(j, e.skill)!.name}`, xp: 0, demo: !!e.demo });
      // Gear earned by this level opens optional places.
      snapshot = progress();
      continue;
    }
    const problem = check(j, snapshot, records[e.node], e);
    if (problem) {
      ignored++;
      continue;
    }
    hasDemo ||= !!e.demo;
    const n = nodeById(j, e.node);
    const r = (records[e.node] ??= { activities: {}, checks: {}, attempts: [], xp: 0 });
    if (e.type === 'check') {
      // Only how it went: no XP, no status, no history line.
      r.checks[e.check] = { level: e.level, at: e.at, demo: !!e.demo };
      continue;
    }
    if (e.type === 'started') {
      r.startedAt ??= e.at;
      history.push({ at: e.at, node: n.id, text: `Started ${n.title}`, xp: 0, demo: !!e.demo });
    } else if (e.type === 'activity') {
      const gain = ACTIVITY_XP[e.activity];
      r.activities[e.activity] = { at: e.at, evidence: e.evidence, xp: gain, demo: !!e.demo };
      r.startedAt ??= e.at;
      r.xp += gain;
      xp += gain;
      history.push({ at: e.at, node: n.id, text: `${ACTIVITY_LABEL[e.activity]} — ${n.title}`, xp: gain, demo: !!e.demo });
    } else {
      const passed = (n.rubric ?? []).every((c) => rank(e.scores[c.id] ?? 'notYet') >= rank(BOSS_PASS_LEVEL));
      const mastered = passed && (n.rubric ?? []).every((c) => rank(e.scores[c.id] ?? 'notYet') >= rank(BOSS_MASTERY_LEVEL));
      const firstWin = passed && !r.activities.bossPassed;
      const gain = firstWin ? ACTIVITY_XP.bossPassed : 0;
      r.startedAt ??= e.at;
      r.attempts.push({ at: e.at, scores: e.scores, notes: e.notes, passed, mastered, hp: bossHp(n, e.scores), xp: gain, demo: !!e.demo });
      if (firstWin) r.activities.bossPassed = { at: e.at, evidence: 'Boss rubric passed', xp: gain, demo: !!e.demo };
      r.xp += gain;
      xp += gain;
      history.push({ at: e.at, node: n.id, text: `${passed ? 'Defeated' : 'Fought'} ${n.title}${mastered ? ' (mastery)' : ''}`, xp: gain, demo: !!e.demo });
      if (mastered) r.masteredAt ??= e.at;
    }
    const has = (a: ActivityKind) => !!r.activities[a];
    if (!r.completedAt && n.activities.required.every(has)) {
      r.completedAt = e.at;
      history.push({ at: e.at, node: n.id, text: `Completed ${n.title}`, xp: 0, demo: !!e.demo });
    }
    if (r.completedAt && !r.masteredAt && n.kind !== 'boss' && n.activities.mastery.length && n.activities.mastery.every(has)) {
      r.masteredAt = e.at;
      history.push({ at: e.at, node: n.id, text: `Mastered ${n.title}`, xp: 0, demo: !!e.demo });
    }
    snapshot = progress();
  }
  return { progress: snapshot, xp, level: levelOf(xp), records, skills, history, ignored, hasDemo };
}

/** Why an event cannot apply now, or null when it can. */
function check(j: Journey, p: Progress, r: MutableRecord | undefined, e: NodeEvent): string | null {
  const n = j.nodes.find((x) => x.id === e.node);
  if (!n) return 'Unknown place.';
  if (nodeState(j, p, n.id) === 'locked') {
    const gear = missingGear(j, p, n.id);
    return gear.length && !missingPrerequisites(j, p, n.id).length ? `You need the ${gear.map((g) => g.name).join(' and ')} to enter.` : 'This place is still locked.';
  }
  if (e.type === 'started') return r?.startedAt ? 'Already started.' : null;
  if (e.type === 'check') {
    const c = n.checks?.find((x) => x.id === e.check);
    if (!c) return 'That check is not part of this place.';
    if (!RUBRIC_LEVELS.includes(e.level)) return 'Unknown level.';
    const done = r?.activities[c.activity];
    if (!done) return `Record the evidence for “${ACTIVITY_LABEL[c.activity]}” first.`;
    // A check with a part needs that part in the evidence; evidence from
    // before the parts (no header at all) is marked as before (ADR 0020).
    if (c.part) {
      const parts = evidenceParts(done.evidence, partsOf(n, c.activity));
      if (parts && (parts[c.part] ?? '').length < EVIDENCE_MIN_CHARS) return `Your evidence has no “${c.part}” of at least ${EVIDENCE_MIN_CHARS} characters.`;
    }
    return null;
  }
  if (e.type === 'activity') {
    if (e.activity === 'bossPassed') return 'A boss is defeated in the boss fight, not by recording it.';
    if (![...n.activities.required, ...n.activities.mastery].includes(e.activity)) return 'That activity is not part of this place.';
    if (r?.activities[e.activity]) return 'Already recorded here.';
    if (e.evidence.trim().length < EVIDENCE_MIN_CHARS) return `Describe what you did in at least ${EVIDENCE_MIN_CHARS} characters.`;
    return null;
  }
  if (n.kind !== 'boss' || !n.rubric) return 'Only a boss can be fought.';
  if (r?.masteredAt) return 'This boss is already mastered.';
  for (const c of n.rubric) {
    const s = e.scores[c.id];
    if (!s || !RUBRIC_LEVELS.includes(s)) return `Rate "${c.label}".`;
    if (s !== 'notYet' && (e.notes[c.id] ?? '').trim().length < EVIDENCE_MIN_CHARS)
      return `Give evidence for "${c.label}" (at least ${EVIDENCE_MIN_CHARS} characters).`;
  }
  return null;
}

// ── Commands ──

export type Command =
  | { readonly type: 'start'; readonly node: string }
  | { readonly type: 'record'; readonly node: string; readonly activity: ActivityKind; readonly evidence: string }
  | { readonly type: 'markCheck'; readonly node: string; readonly check: string; readonly level: RubricLevel }
  | { readonly type: 'fightBoss'; readonly node: string; readonly scores: Record<string, RubricLevel>; readonly notes: Record<string, string> }
  | { readonly type: 'assessSkill'; readonly skill: string; readonly level: SkillLevel; readonly evidence: Record<string, string> };

/** What changed because of a command — drives the feedback (XP pop-up, level up, unlocks). */
export interface Outcome {
  readonly xp: number;
  readonly levelUp: LevelInfo | null;
  readonly completed: readonly string[];
  readonly mastered: readonly string[];
  readonly unlocked: readonly string[];
  readonly worldsOpened: readonly string[];
  readonly boss: BossAttempt | null;
  /** Mastery level newly reached. */
  readonly skill: { readonly id: string; readonly level: SkillLevel } | null;
  /** Items newly held (relics from bosses, gear from mastery). */
  readonly items: readonly string[];
}

export type Result = { readonly ok: true; readonly journal: Journal; readonly ledger: Ledger; readonly outcome: Outcome } | { readonly ok: false; readonly error: string };

export function apply(j: Journey, journal: Journal, cmd: Command, now: Date, demo = false): Result {
  const before = fold(j, journal);
  const at = now.toISOString();
  const tag = demo ? { demo: true as const } : {};
  const trimmed = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.trim()]));
  if (cmd.type === 'assessSkill') {
    const event: JournalEvent = { type: 'skillAssessment', skill: cmd.skill, level: cmd.level, evidence: trimmed(cmd.evidence), at, ...tag };
    const levels = Object.fromEntries(Object.entries(before.skills).map(([id, r]) => [id, r.level]));
    const problem = assessmentProblem(j, before.progress, levels, cmd.skill, cmd.level, event.evidence);
    if (problem) return { ok: false, error: problem };
    const next: Journal = { events: [...journal.events, event] };
    const after = fold(j, next);
    return { ok: true, journal: next, ledger: after, outcome: outcome(j, before, after, null) };
  }
  const event: NodeEvent =
    cmd.type === 'start'
      ? { type: 'started', node: cmd.node, at, ...tag }
      : cmd.type === 'record'
        ? { type: 'activity', node: cmd.node, activity: cmd.activity, evidence: cmd.evidence.trim(), at, ...tag }
        : cmd.type === 'markCheck'
          ? { type: 'check', node: cmd.node, check: cmd.check, level: cmd.level, at, ...tag }
          : { type: 'bossAttempt', node: cmd.node, scores: cmd.scores, notes: trimmed(cmd.notes), at, ...tag };
  const problem = check(j, before.progress, before.records[cmd.node] as MutableRecord | undefined, event);
  if (problem) return { ok: false, error: problem };
  const next: Journal = { events: [...journal.events, event] };
  const after = fold(j, next);
  return { ok: true, journal: next, ledger: after, outcome: outcome(j, before, after, cmd.node) };
}

function outcome(j: Journey, a: Ledger, b: Ledger, node: string | null): Outcome {
  const sa = nodeStates(j, a.progress);
  const sb = nodeStates(j, b.progress);
  const reached = (s: NodeState | undefined, ...ok: NodeState[]) => !!s && ok.includes(s);
  const ids = j.nodes.map((n) => n.id);
  const attempts = (node && b.records[node]?.attempts) || [];
  const boss = node && attempts.length > (a.records[node]?.attempts.length ?? 0) ? attempts.at(-1)! : null;
  const raised = Object.entries(b.skills).find(([id, r]) => levelRank(r.level) > levelRank(a.skills[id]?.level));
  return {
    xp: b.xp - a.xp,
    levelUp: b.level.level > a.level.level ? b.level : null,
    completed: ids.filter((id) => !reached(sa[id], 'completed', 'mastered') && reached(sb[id], 'completed', 'mastered')),
    mastered: ids.filter((id) => sa[id] !== 'mastered' && sb[id] === 'mastered'),
    unlocked: ids.filter((id) => sa[id] === 'locked' && sb[id] !== 'locked'),
    worldsOpened: j.worlds.filter((w) => !worldUnlocked(j, a.progress, w.id) && worldUnlocked(j, b.progress, w.id)).map((w) => w.id),
    boss,
    skill: raised && raised[1].level ? { id: raised[0], level: raised[1].level } : null,
    items: j.items.filter((i) => !hasItem(j, a.progress, i) && hasItem(j, b.progress, i)).map((i) => i.id),
  };
}
