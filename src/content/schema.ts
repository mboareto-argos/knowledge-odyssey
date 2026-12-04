import { z } from 'zod';

import { ACTIVITY_XP, type ActivityKind } from './balance';
import { GEAR_SLOTS } from './items';
import { SKILL_LEVELS } from './skills';

/**
 * Content schemas. Content (worlds, quests) is authored data, separate from
 * progress; it is validated once at boot so a bad edit fails loudly.
 */
export const NODE_KINDS = ['checkpoint', 'main', 'side', 'challenge', 'discovery', 'boss'] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

const activity = z.enum(Object.keys(ACTIVITY_XP) as [ActivityKind, ...ActivityKind[]]);

export const RESOURCE_KINDS = ['video', 'book', 'course', 'docs', 'paper', 'code', 'site'] as const;
export type ResourceKind = (typeof RESOURCE_KINDS)[number];

/**
 * A study resource. `url` is left out when no official address could be
 * checked: the resource is then shown as pending, never with a guessed link.
 */
export const ResourceSchema = z.object({
  title: z.string().min(1),
  url: z.string().url().optional(),
  kind: z.enum(RESOURCE_KINDS).optional(),
  /** One line on what it is and what to use it for. */
  note: z.string().min(1).optional(),
});
export type Resource = z.infer<typeof ResourceSchema>;

export const NodeSchema = z.object({
  id: z.string().regex(/^w[1-9]-[a-z0-9-]+$/),
  world: z.string(),
  kind: z.enum(NODE_KINDS),
  /** The building or place on the world's region map that stands for this node. */
  place: z.string(),
  title: z.string().min(1),
  summary: z.string().min(1),
  objectives: z.array(z.string()).min(1),
  topics: z.array(z.string()).min(1),
  /** Node ids that must be completed first. */
  requires: z.array(z.string()),
  /**
   * Activities that earn XP here (their XP comes from balance.ts). The
   * required ones complete the place; the mastery ones prove mastery.
   */
  activities: z.object({ required: z.array(activity).min(1), mastery: z.array(activity) }),
  /** What the learner will be able to do after this place, in one sentence. */
  objective: z.string().min(1),
  /** Estimated duration in weeks, at about 1.5–2 hours a day. */
  weeks: z.number().positive(),
  /**
   * The place's steps, in the order to do them: one per activity, each with a
   * specific, checkable task (what to do and what to hand in as evidence).
   * They are what a future interior view of the place will lay out.
   */
  steps: z.array(z.object({ activity, title: z.string().min(1), task: z.string().min(1) })).min(1),
  /** What mastering the place means, beyond completing it. */
  mastery: z.string().min(1),
  /** A few high-quality references (at most three). */
  resources: z.array(ResourceSchema).max(4),
  /**
   * Checks: per-concept criteria of this place, each tied to one of its
   * activities. After recording that activity's evidence, the learner marks
   * each check notYet / meets / strong (the rubric scale). A check earns no
   * XP and never locks anything; it only tells later places how it went.
   * See ADR 0016.
   */
  checks: z
    .array(
      z.object({
        id: z.string().regex(/^[a-z][a-z0-9-]*$/),
        activity,
        label: z.string().min(1),
        /** What “Meets the bar” means for this check. */
        meets: z.string().min(1),
        /** What “Strong — could teach it” means for this check. */
        strong: z.string().min(1),
        /**
         * The labelled part of the activity's evidence this check reads, as
         * its header says it (“Part 1 — Linear regression”). When an
         * activity's checks have parts, its evidence is recorded part by part
         * and a check is marked only once its part is there (ADR 0020).
         */
        part: z.string().min(1).optional(),
      }),
    )
    .optional(),
  /** Boss only: what the assessment checks. */
  rubric: z.array(z.object({ id: z.string(), label: z.string(), description: z.string() })).optional(),
  /** What counts as done. */
  completion: z.string().min(1),
});
export type QuestNode = z.infer<typeof NodeSchema>;

export const WorldSchema = z.object({
  id: z.string().regex(/^w[1-9]$/),
  n: z.number().int().positive(),
  name: z.string(),
  theme: z.string(),
  boss: z.object({ name: z.string(), node: z.string() }),
});
export type World = z.infer<typeof WorldSchema>;

export const SkillGroupSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  name: z.string().min(1),
  summary: z.string().min(1),
});
export type SkillGroup = z.infer<typeof SkillGroupSchema>;

/**
 * A skill in the skill tree. Mastery of it is assessed on its own (see
 * content/skills.ts), never granted by completing the places that teach it.
 */
export const SkillSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  group: z.string(),
  name: z.string().min(1),
  summary: z.string().min(1),
  /** Places (node ids) that teach this skill; starting one of them opens the skill for assessment. */
  places: z.array(z.string()).min(1),
  /** Skills this one builds on: each needs Bronze before this one can be assessed. */
  builds: z.array(z.string()),
  /** What each level means for this skill, specifically (the generic criteria still apply). */
  levels: z.object({ bronze: z.string().min(1), silver: z.string().min(1), gold: z.string().min(1) }),
});
export type Skill = z.infer<typeof SkillSchema>;

/** An item: a relic earned from a boss, or gear earned by skill mastery (see content/items.ts). */
export const ItemSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  name: z.string().min(1),
  kind: z.enum(['relic', 'gear']),
  slot: z.enum(GEAR_SLOTS).optional(),
  summary: z.string().min(1),
  purpose: z.string().min(1),
  source: z.discriminatedUnion('type', [
    z.object({ type: z.literal('boss'), world: z.string() }),
    z.object({ type: z.literal('mastery'), skill: z.string(), level: z.enum(SKILL_LEVELS) }),
  ]),
  /** Optional places (node ids) that need this item. */
  opens: z.array(z.string()),
  look: z.string().min(1),
});
export type Item = z.infer<typeof ItemSchema>;

export const JourneySchema = z
  .object({
    /** True while the quests are demonstration content, not the real curriculum. */
    demo: z.boolean(),
    worlds: z.array(WorldSchema).min(1),
    nodes: z.array(NodeSchema).min(1),
    groups: z.array(SkillGroupSchema).min(1),
    skills: z.array(SkillSchema).min(1),
    items: z.array(ItemSchema),
  })
  .superRefine((j, ctx) => {
    const ids = new Set<string>();
    const places = new Set<string>();
    for (const n of j.nodes) {
      if (ids.has(n.id)) ctx.addIssue({ code: 'custom', message: `duplicate node id ${n.id}` });
      if (places.has(n.place)) ctx.addIssue({ code: 'custom', message: `place ${n.place} used twice` });
      ids.add(n.id);
      places.add(n.place);
    }
    const worlds = new Set(j.worlds.map((w) => w.id));
    for (const n of j.nodes) {
      if (!worlds.has(n.world)) ctx.addIssue({ code: 'custom', message: `${n.id}: unknown world ${n.world}` });
      for (const r of n.requires) if (!ids.has(r)) ctx.addIssue({ code: 'custom', message: `${n.id}: unknown prerequisite ${r}` });
      if (n.requires.includes(n.id)) ctx.addIssue({ code: 'custom', message: `${n.id} requires itself` });
      if ((n.kind === 'boss') !== !!n.rubric?.length) ctx.addIssue({ code: 'custom', message: `${n.id}: a rubric belongs to bosses, and every boss needs one` });
      const acts = [...n.activities.required, ...n.activities.mastery];
      if (new Set(acts).size !== acts.length) ctx.addIssue({ code: 'custom', message: `${n.id}: activity listed twice` });
      // One step per activity, no more, no less.
      const stepActs = n.steps.map((s) => s.activity);
      if (new Set(stepActs).size !== stepActs.length || stepActs.length !== acts.length || !acts.every((a) => stepActs.includes(a)))
        ctx.addIssue({ code: 'custom', message: `${n.id}: needs exactly one step per activity` });
      const checkIds = new Set<string>();
      for (const c of n.checks ?? []) {
        if (checkIds.has(c.id)) ctx.addIssue({ code: 'custom', message: `${n.id}: check ${c.id} twice` });
        checkIds.add(c.id);
        if (!acts.includes(c.activity) || c.activity === 'bossPassed') ctx.addIssue({ code: 'custom', message: `${n.id}: check ${c.id} belongs to an activity this place does not have` });
      }
      // Parts: all the checks of an activity have one, or none does, and no part twice.
      for (const a of acts) {
        const mine = (n.checks ?? []).filter((c) => c.activity === a);
        const parts = mine.flatMap((c) => (c.part ? [c.part] : []));
        if (parts.length && parts.length !== mine.length) ctx.addIssue({ code: 'custom', message: `${n.id}: some ${a} checks have a part and some do not` });
        if (new Set(parts).size !== parts.length) ctx.addIssue({ code: 'custom', message: `${n.id}: a ${a} part is read by two checks` });
      }
    }
    for (const w of j.worlds) {
      const mine = j.nodes.filter((n) => n.world === w.id);
      if (mine.filter((n) => n.kind === 'boss').length !== 1) ctx.addIssue({ code: 'custom', message: `${w.id} needs exactly one boss` });
      if (!mine.some((n) => n.id === w.boss.node && n.kind === 'boss')) ctx.addIssue({ code: 'custom', message: `${w.id}: boss node ${w.boss.node} missing` });
    }
    // No cycles in the prerequisite graph.
    const byId = new Map(j.nodes.map((n) => [n.id, n]));
    const state = new Map<string, 1 | 2>();
    const visit = (id: string, trail: string[]): void => {
      if (state.get(id) === 2) return;
      if (state.get(id) === 1) {
        ctx.addIssue({ code: 'custom', message: `prerequisite cycle: ${[...trail, id].join(' → ')}` });
        return;
      }
      state.set(id, 1);
      for (const r of byId.get(id)?.requires ?? []) visit(r, [...trail, id]);
      state.set(id, 2);
    };
    for (const n of j.nodes) visit(n.id, []);

    // Skills: known groups, places and base skills; no cycles; every group and world has skills.
    const groups = new Set(j.groups.map((g) => g.id));
    if (groups.size !== j.groups.length) ctx.addIssue({ code: 'custom', message: 'duplicate skill group id' });
    const skillIds = new Set<string>();
    for (const s of j.skills) {
      if (skillIds.has(s.id)) ctx.addIssue({ code: 'custom', message: `duplicate skill id ${s.id}` });
      skillIds.add(s.id);
    }
    for (const s of j.skills) {
      if (!groups.has(s.group)) ctx.addIssue({ code: 'custom', message: `skill ${s.id}: unknown group ${s.group}` });
      for (const p of s.places) if (!ids.has(p)) ctx.addIssue({ code: 'custom', message: `skill ${s.id}: unknown place ${p}` });
      for (const b of s.builds) if (!skillIds.has(b)) ctx.addIssue({ code: 'custom', message: `skill ${s.id}: unknown base skill ${b}` });
      if (s.builds.includes(s.id)) ctx.addIssue({ code: 'custom', message: `skill ${s.id} builds on itself` });
    }
    for (const g of j.groups) if (!j.skills.some((s) => s.group === g.id)) ctx.addIssue({ code: 'custom', message: `skill group ${g.id} has no skills` });
    for (const w of j.worlds)
      if (!j.skills.some((s) => s.places.some((p) => byId.get(p)?.world === w.id))) ctx.addIssue({ code: 'custom', message: `${w.id} teaches no skill` });
    const skillById = new Map(j.skills.map((s) => [s.id, s]));
    const skillState = new Map<string, 1 | 2>();
    const visitSkill = (id: string, trail: string[]): void => {
      if (skillState.get(id) === 2) return;
      if (skillState.get(id) === 1) {
        ctx.addIssue({ code: 'custom', message: `skill cycle: ${[...trail, id].join(' → ')}` });
        return;
      }
      skillState.set(id, 1);
      for (const b of skillById.get(id)?.builds ?? []) visitSkill(b, [...trail, id]);
      skillState.set(id, 2);
    };
    for (const s of j.skills) visitSkill(s.id, []);

    // Items: relics come from bosses (one each), gear from mastery and opens only
    // optional places; an item never stands between the learner and a skill.
    const itemIds = new Set<string>();
    const gated = new Map<string, string>();
    const required = new Set(j.nodes.flatMap((n) => n.requires));
    for (const it of j.items) {
      const bad = (message: string) => ctx.addIssue({ code: 'custom', message: `item ${it.id}: ${message}` });
      if (itemIds.has(it.id)) bad('duplicate id');
      itemIds.add(it.id);
      if ((it.kind === 'gear') !== !!it.slot) bad('gear needs a slot, and only gear has one');
      if (it.kind === 'relic' && (it.source.type !== 'boss' || it.opens.length)) bad('a relic comes from a boss and opens no extra place');
      if (it.kind === 'gear' && (it.source.type !== 'mastery' || !it.opens.length)) bad('gear comes from skill mastery and opens at least one place');
      if (it.source.type === 'boss' && !worlds.has(it.source.world)) bad(`unknown world ${it.source.world}`);
      if (it.source.type === 'mastery' && !skillIds.has(it.source.skill)) bad(`unknown skill ${it.source.skill}`);
      for (const p of it.opens) {
        const n = byId.get(p);
        if (!n) bad(`unknown place ${p}`);
        else if (n.kind !== 'side' && n.kind !== 'discovery') bad(`${p} is on the main path; items open only side quests and discoveries`);
        if (required.has(p)) bad(`${p} is a prerequisite of another place`);
        if (gated.has(p)) bad(`${p} is already opened by ${gated.get(p)}`);
        gated.set(p, it.id);
      }
    }
    for (const w of j.worlds)
      if (j.items.filter((it) => it.source.type === 'boss' && it.source.world === w.id).length !== 1) ctx.addIssue({ code: 'custom', message: `${w.id} needs exactly one relic` });
    for (const s of j.skills)
      if (s.places.every((p) => gated.has(p))) ctx.addIssue({ code: 'custom', message: `skill ${s.id} is taught only at places that need an item` });
  });
export type Journey = z.infer<typeof JourneySchema>;
