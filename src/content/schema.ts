import { z } from 'zod';

import { ACTIVITY_XP, type ActivityKind } from './balance';

/**
 * Content schemas. Content (worlds, quests) is authored data, separate from
 * progress; it is validated once at boot so a bad edit fails loudly.
 */
export const NODE_KINDS = ['checkpoint', 'main', 'side', 'challenge', 'discovery', 'boss'] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

const activity = z.enum(Object.keys(ACTIVITY_XP) as [ActivityKind, ...ActivityKind[]]);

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

export const JourneySchema = z
  .object({
    /** True while the quests are demonstration content, not the real curriculum. */
    demo: z.boolean(),
    worlds: z.array(WorldSchema).min(1),
    nodes: z.array(NodeSchema).min(1),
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
  });
export type Journey = z.infer<typeof JourneySchema>;
