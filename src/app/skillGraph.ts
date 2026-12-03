/**
 * Lays the skill tree out as a graph, from the skills' own dependencies: each
 * skill sits one tier below the deepest skill it builds on, and skills in a
 * tier are spread out under the skills they build on, never overlapping.
 * Pure and deterministic, so the drawing follows the content and is testable.
 */
export interface GraphSkill {
  readonly id: string;
  readonly builds: readonly string[];
}

export interface GraphNode {
  readonly id: string;
  readonly tier: number;
  /** Horizontal position in slots (one slot = one node's width); integers. */
  readonly slot: number;
}

export interface GraphEdge {
  /** The skill built on. */
  readonly from: string;
  readonly to: string;
}

export interface SkillGraph {
  readonly nodes: readonly GraphNode[];
  readonly edges: readonly GraphEdge[];
  readonly tiers: number;
  /** How many slots wide the graph is. */
  readonly slots: number;
}

export function layoutSkills(skills: readonly GraphSkill[]): SkillGraph {
  const byId = new Map(skills.map((s) => [s.id, s]));
  const order = new Map(skills.map((s, i) => [s.id, i]));

  // Tier: the longest chain of skills below this one.
  const tier = new Map<string, number>();
  const tierOf = (id: string, seen: readonly string[] = []): number => {
    const known = tier.get(id);
    if (known !== undefined) return known;
    if (seen.includes(id)) throw new Error(`Skills build on each other in a loop: ${[...seen, id].join(' → ')}`);
    const s = byId.get(id);
    if (!s) throw new Error(`Unknown skill ${id}`);
    const t = s.builds.length ? 1 + Math.max(...s.builds.map((b) => tierOf(b, [...seen, id]))) : 0;
    tier.set(id, t);
    return t;
  };
  skills.forEach((s) => tierOf(s.id));
  const tiers = Math.max(0, ...tier.values()) + 1;

  // Slots: each tier is placed under the skills it builds on (their mean slot),
  // pushed apart so no two share a slot, then centred on where it wanted to be.
  const slot = new Map<string, number>();
  for (let t = 0; t < tiers; t++) {
    const row = skills.filter((s) => tier.get(s.id) === t);
    const want = (s: GraphSkill) => (s.builds.length ? s.builds.reduce((sum, b) => sum + slot.get(b)!, 0) / s.builds.length : order.get(s.id)!);
    const sorted = [...row].sort((a, b) => want(a) - want(b) || order.get(a.id)! - order.get(b.id)!);
    const placed: number[] = [];
    sorted.forEach((s, i) => placed.push(i ? Math.max(Math.round(want(s)), placed[i - 1]! + 1) : Math.round(want(s))));
    const drift = Math.round(sorted.reduce((sum, s, i) => sum + want(s) - placed[i]!, 0) / Math.max(1, sorted.length));
    sorted.forEach((s, i) => slot.set(s.id, placed[i]! + drift));
  }
  const min = Math.min(0, ...slot.values());
  const nodes = skills.map((s) => ({ id: s.id, tier: tier.get(s.id)!, slot: slot.get(s.id)! - min }));
  return {
    nodes,
    edges: skills.flatMap((s) => s.builds.map((b) => ({ from: b, to: s.id }))),
    tiers,
    slots: Math.max(0, ...nodes.map((n) => n.slot)) + 1,
  };
}
