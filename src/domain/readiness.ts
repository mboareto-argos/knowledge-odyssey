import { ACTIVITY_LABEL, RUBRIC_LABEL, type RubricLevel } from '../content/balance';
import type { Journey } from '../content/schema';
import { MASTERY } from '../content/skills';
import type { GuardianMap, Prerequisite, Source, StudyKit, Unit } from '../content/studyKits';
import type { Ledger } from './journal';
import { levelRank } from './skills';

/**
 * Readiness: what earlier places say about what a place builds on, and the
 * route through its units that follows. One table, no weights or sums
 * (docs/proposals/w1-library-adaptive.md §4):
 *
 *   sign                         → advice
 *   none, or evidence only       → core
 *   check “meets”                → core
 *   check “not yet”              → reinforce
 *   check “strong”, or the skill → go further (skim, for an introduction)
 *
 * For each prerequisite the first source that exists is its sign. A unit is
 * reinforced when any need is weak, skimmed when the learner holds its
 * `skimWith` skill (or passed this visit's warm-up, when the warm-up's level
 * reaches it), and taken further when every need is strong. Advice only
 * suggests: nothing is ever locked by it.
 */
export interface Sign {
  /** How it went, or null when no source says anything yet. */
  readonly level: RubricLevel | null;
  /** Why, in a line the learner reads. */
  readonly because: string;
}

export const ADVICE = ['skim', 'core', 'reinforce', 'stretch'] as const;
export type Advice = (typeof ADVICE)[number];
export const ADVICE_LABEL: Record<Advice, string> = { skim: 'Suggested: skim', core: 'Core', reinforce: 'Reinforce first', stretch: 'Go further' };

const NO_SIGN = 'No sign yet from earlier places.';

const title = (j: Journey, node: string) => j.nodes.find((n) => n.id === node)?.title ?? node;

/** What one source says, or null when it says nothing yet. */
function read(j: Journey, l: Ledger, s: Source): Sign | null {
  if (s.kind === 'skill') {
    const held = l.skills[s.skill]?.level;
    if (levelRank(held) < levelRank(s.level)) return null;
    return { level: 'strong', because: `You hold ${MASTERY[held!].name} in ${j.skills.find((x) => x.id === s.skill)?.name ?? s.skill}.` };
  }
  const r = l.records[s.node];
  if (s.kind === 'check') {
    const m = r?.checks[s.check];
    if (!m) return null;
    const label = j.nodes.find((n) => n.id === s.node)?.checks?.find((c) => c.id === s.check)?.label ?? s.check;
    return { level: m.level, because: `Your check “${label}” at ${title(j, s.node)}: ${RUBRIC_LABEL[m.level]}.` };
  }
  if (!r?.activities[s.activity]) return null;
  const step = j.nodes.find((n) => n.id === s.node)?.steps.find((x) => x.activity === s.activity)?.title ?? ACTIVITY_LABEL[s.activity];
  return { level: 'meets', because: `You recorded “${step}” at ${title(j, s.node)}, without marking how it went.` };
}

/** The sign for a prerequisite: its first source that says something. */
export function signOf(j: Journey, l: Ledger, p: Prerequisite): Sign {
  for (const s of p.sources) {
    const sign = read(j, l, s);
    if (sign) return sign;
  }
  return { level: null, because: NO_SIGN };
}

export interface RouteStep {
  readonly unit: Unit;
  readonly advice: Advice;
  /** The lines behind the advice (empty for plain core). */
  readonly because: readonly string[];
  /** The text that goes with the advice: the reinforcement or the challenge. */
  readonly extra?: string;
}

/** What this visit adds: the warm-up answered all right (never saved). */
export interface VisitSigns {
  readonly warmup?: boolean;
}

export const WARMUP_SIGN = 'Your warm-up today: all right.';

/** The route through a kit's units, in order, with advice for each. */
export function route(j: Journey, l: Ledger, kit: StudyKit, visit: VisitSigns = {}): RouteStep[] {
  const signs = new Map((kit.prerequisites ?? []).map((p) => [p.id, signOf(j, l, p)]));
  return (kit.units ?? []).map((unit): RouteStep => {
    const needs = unit.needs.map((id) => signs.get(id)!);
    const weak = needs.filter((s) => s.level === 'notYet');
    if (weak.length) return { unit, advice: 'reinforce', because: weak.map((s) => s.because), ...(unit.reinforce ? { extra: unit.reinforce } : {}) };
    const skill = unit.skimWith && read(j, l, { kind: 'skill', ...unit.skimWith });
    if (skill) return { unit, advice: 'skim', because: [skill.because] };
    // The warm-up counts as the skill at its kit's level (bronze by default), never higher.
    const warm = visit.warmup && unit.skimWith && levelRank(kit.warmup?.level ?? 'bronze') >= levelRank(unit.skimWith.level);
    if (warm) return { unit, advice: 'skim', because: [WARMUP_SIGN] };
    if (needs.length && needs.every((s) => s.level === 'strong')) {
      const because = needs.map((s) => s.because);
      return unit.intro ? { unit, advice: 'skim', because } : { unit, advice: 'stretch', because, ...(unit.stretch ? { extra: unit.stretch } : {}) };
    }
    return { unit, advice: 'core', because: [] };
  });
}

/** What a lesson prompt is told about the learner, for one step. */
export interface LessonContext {
  readonly shown: readonly string[];
  readonly care: readonly string[];
  readonly skim: readonly string[];
  readonly further: readonly string[];
}

/**
 * The context for a lesson on one step: the prerequisites its units rest on
 * that are strong or weak, and its units to reinforce, skim or take further.
 * Null when nothing applies, so the prompt stays exactly as without it.
 */
export function lessonContext(j: Journey, l: Ledger, kit: StudyKit | undefined, step: string, visit: VisitSigns = {}): LessonContext | null {
  if (!kit?.units?.length) return null;
  const mine = route(j, l, kit, visit).filter((s) => s.unit.step === step);
  const needs = new Set(mine.flatMap((s) => s.unit.needs));
  const pre = (kit.prerequisites ?? []).filter((p) => needs.has(p.id)).map((p) => ({ p, sign: signOf(j, l, p) }));
  const ctx: LessonContext = {
    shown: pre.filter((x) => x.sign.level === 'strong').map((x) => x.p.label),
    care: [
      ...pre.filter((x) => x.sign.level === 'notYet').map((x) => x.p.label),
      ...mine.filter((s) => s.advice === 'reinforce').map((s) => (s.unit.reinforce ? `${s.unit.title}: ${s.unit.reinforce}` : s.unit.title)),
    ],
    skim: mine.filter((s) => s.advice === 'skim').map((s) => s.unit.title),
    further: mine.filter((s) => s.advice === 'stretch').map((s) => (s.unit.stretch ? `${s.unit.title}: ${s.unit.stretch}` : s.unit.title)),
  };
  return ctx.shown.length || ctx.care.length || ctx.skim.length || ctx.further.length ? ctx : null;
}

/** Sources that point at nothing in the journey (for content tests). */
export function unknownSources(j: Journey, kit: StudyKit): string[] {
  const out: string[] = [];
  const skills = new Set(j.skills.map((s) => s.id));
  const sources: Source[] = [...(kit.prerequisites ?? []).flatMap((p) => p.sources), ...(kit.units ?? []).flatMap((u) => (u.skimWith ? [{ kind: 'skill' as const, ...u.skimWith }] : []))];
  for (const s of sources) {
    if (s.kind === 'skill') {
      if (!skills.has(s.skill)) out.push(`skill ${s.skill}`);
      continue;
    }
    const n = j.nodes.find((x) => x.id === s.node);
    if (!n) out.push(`place ${s.node}`);
    else if (s.kind === 'check' && !n.checks?.some((c) => c.id === s.check)) out.push(`check ${s.node}/${s.check}`);
    else if (s.kind === 'evidence' && !n.steps.some((x) => x.activity === s.activity)) out.push(`activity ${s.node}/${s.activity}`);
  }
  for (const u of kit.units ?? []) if (u.setupHelp && !j.nodes.some((n) => n.id === u.setupHelp)) out.push(`setup help ${u.setupHelp}`);
  for (const c of kit.embers?.cards ?? []) if (!j.nodes.find((n) => n.id === c.node)?.checks?.some((k) => k.id === c.check)) out.push(`embers ${c.id}: check ${c.node}/${c.check}`);
  const g = kit.guardian;
  if (g) {
    const boss = j.nodes.find((n) => n.id === g.boss);
    if (!boss?.rubric) out.push(`boss ${g.boss}`);
    for (const c of g.criteria) {
      if (boss?.rubric && !boss.rubric.some((r) => r.id === c.id)) out.push(`criterion ${g.boss}/${c.id}`);
      for (const x of c.checks) if (!j.nodes.find((n) => n.id === x.node)?.checks?.some((k) => k.id === x.check)) out.push(`check ${x.node}/${x.check}`);
    }
  }
  return out;
}

// ── Ready for the Guardian? (ADR 0020) ──

/** Where one check stands: its latest mark, evidence without a mark, or nothing yet. */
export const GUARDIAN_STATES = ['strong', 'meets', 'notYet', 'unmarked', 'none'] as const;
export type GuardianState = (typeof GUARDIAN_STATES)[number];
export const GUARDIAN_LABEL: Record<GuardianState, string> = { strong: 'Strong', meets: 'Meets', notYet: 'Not yet', unmarked: 'Recorded, not marked', none: 'No evidence yet' };

/** Where one check stands in the ledger: its latest mark, evidence for its activity without a mark, or nothing. */
export function checkState(j: Journey, l: Ledger, node: string, check: string): GuardianState {
  const def = j.nodes.find((x) => x.id === node)?.checks?.find((k) => k.id === check);
  const r = l.records[node];
  const mark = r?.checks[check];
  return mark ? mark.level : def && r?.activities[def.activity] ? 'unmarked' : 'none';
}

export interface GuardianLine {
  readonly node: string;
  readonly place: string;
  readonly check: string;
  readonly label: string;
  readonly state: GuardianState;
}

export interface GuardianCriterion {
  readonly id: string;
  readonly label: string;
  readonly lines: readonly GuardianLine[];
  /** The count per state, in the states' order, for one line of text. */
  readonly summary: string;
}

/**
 * For each criterion of a boss's rubric, where the checks that speak to it
 * stand. Read only: it adds no requirement and no XP, and the boss is still
 * scored by its own rubric.
 */
export function guardianReadiness(j: Journey, l: Ledger, map: GuardianMap): GuardianCriterion[] {
  const boss = j.nodes.find((n) => n.id === map.boss);
  return map.criteria.map((c) => {
    const lines = c.checks.map(({ node, check }): GuardianLine => {
      const n = j.nodes.find((x) => x.id === node);
      const def = n?.checks?.find((k) => k.id === check);
      return { node, place: n?.title ?? node, check, label: def?.label ?? check, state: checkState(j, l, node, check) };
    });
    const summary = GUARDIAN_STATES.flatMap((s) => {
      const k = lines.filter((x) => x.state === s).length;
      return k ? [`${k} ${GUARDIAN_LABEL[s]}`] : [];
    }).join(' · ');
    return { id: c.id, label: boss?.rubric?.find((r) => r.id === c.id)?.label ?? c.id, lines, summary };
  });
}

/** How far a check has got, for comparing criteria: nothing yet is the weakest, strong the strongest. */
export const STATE_RANK: Record<GuardianState, number> = { none: 0, notYet: 1, unmarked: 2, meets: 3, strong: 4 };

/**
 * The criterion to prepare first (ADR 0022): the one whose checks stand
 * lowest on average; the rubric's order breaks a tie. Null when every check
 * is strong.
 */
export function weakestCriterion(list: readonly GuardianCriterion[]): string | null {
  let best: { id: string; score: number } | null = null;
  for (const c of list) {
    const score = c.lines.reduce((s, x) => s + STATE_RANK[x.state], 0) / Math.max(1, c.lines.length);
    if (score < STATE_RANK.strong && (!best || score < best.score)) best = { id: c.id, score };
  }
  return best?.id ?? null;
}
