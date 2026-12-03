import { EVIDENCE_MIN_CHARS } from '../content/balance';
import type { Journey, Skill } from '../content/schema';
import { MASTERY, SKILL_LEVELS, type SkillLevel } from '../content/skills';
import type { Progress } from './progress';

/**
 * Skill mastery rules. Mastery is its own axis: it is never granted by
 * completing places or beating bosses, only by an assessment with written
 * evidence for every criterion of the level, one level at a time.
 */
export type SkillLevels = Readonly<Record<string, SkillLevel | null | undefined>>;

export function skillById(j: Journey, id: string): Skill | undefined {
  return j.skills.find((s) => s.id === id);
}

/** The level after this one, or null at Gold. */
export function nextLevel(current: SkillLevel | null | undefined): SkillLevel | null {
  return SKILL_LEVELS[current ? SKILL_LEVELS.indexOf(current) + 1 : 0] ?? null;
}

export const levelRank = (l: SkillLevel | null | undefined): number => (l ? SKILL_LEVELS.indexOf(l) + 1 : 0);

/**
 * Why a skill cannot be assessed yet, or null when it can: one of the places
 * that teach it must be started, and every skill it builds on needs Bronze.
 */
export function skillGate(j: Journey, p: Progress, levels: SkillLevels, id: string): string | null {
  const s = skillById(j, id);
  if (!s) return 'Unknown skill.';
  if (!s.places.some((place) => p.nodes[place])) {
    const titles = s.places.map((place) => j.nodes.find((n) => n.id === place)?.title ?? place);
    return `Start a mission that teaches it first: ${titles.join(' or ')}.`;
  }
  const missing = s.builds.filter((b) => !levels[b]).map((b) => skillById(j, b)?.name ?? b);
  if (missing.length) return `Reach Bronze in ${missing.join(', ')} first.`;
  return null;
}

/** Why recording this level of mastery is refused now, or null when it is accepted. */
export function assessmentProblem(j: Journey, p: Progress, levels: SkillLevels, skill: string, level: SkillLevel, evidence: Readonly<Record<string, string>>): string | null {
  if (!skillById(j, skill)) return 'Unknown skill.';
  if (!SKILL_LEVELS.includes(level)) return 'Unknown mastery level.';
  const next = nextLevel(levels[skill]);
  if (!next) return 'This skill is already at Gold.';
  if (level !== next) return levelRank(level) < levelRank(next) ? `${MASTERY[level].name} is already recorded.` : `Record ${MASTERY[next].name} first.`;
  const gate = skillGate(j, p, levels, skill);
  if (gate) return gate;
  for (const c of MASTERY[level].criteria)
    if ((evidence[c.id] ?? '').trim().length < EVIDENCE_MIN_CHARS) return `Give evidence for "${c.label}" (at least ${EVIDENCE_MIN_CHARS} characters).`;
  return null;
}
