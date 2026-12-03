import { describe, expect, it } from 'vitest';

import { JOURNEY } from '../content/journey';
import { layoutSkills } from './skillGraph';

describe('skill graph layout', () => {
  const g = layoutSkills(JOURNEY.skills);
  const at = new Map(g.nodes.map((n) => [n.id, n]));

  it('places every skill once', () => {
    expect(g.nodes.map((n) => n.id).sort()).toEqual(JOURNEY.skills.map((s) => s.id).sort());
  });

  it('puts each skill below every skill it builds on, one tier under the deepest', () => {
    for (const s of JOURNEY.skills) {
      const me = at.get(s.id)!;
      if (!s.builds.length) expect(me.tier).toBe(0);
      for (const b of s.builds) expect(at.get(b)!.tier).toBeLessThan(me.tier);
      if (s.builds.length) expect(me.tier).toBe(1 + Math.max(...s.builds.map((b) => at.get(b)!.tier)));
    }
  });

  it('never overlaps two skills and stays inside its bounds', () => {
    const seen = new Set<string>();
    for (const n of g.nodes) {
      const key = `${n.tier}:${n.slot}`;
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
      expect(Number.isInteger(n.slot)).toBe(true);
      expect(n.slot).toBeGreaterThanOrEqual(0);
      expect(n.slot).toBeLessThan(g.slots);
      expect(n.tier).toBeLessThan(g.tiers);
    }
  });

  it('has an edge for every dependency, from the skill built on', () => {
    expect(g.edges.length).toBe(JOURNEY.skills.reduce((n, s) => n + s.builds.length, 0));
    expect(g.edges).toContainEqual({ from: 'transformers', to: 'prompting' });
  });

  it('spreads a crowded tier and rejects loops', () => {
    const wide = layoutSkills([{ id: 'r', builds: [] }, ...['a', 'b', 'c', 'd'].map((id) => ({ id, builds: ['r'] }))]);
    expect(new Set(wide.nodes.filter((n) => n.tier === 1).map((n) => n.slot)).size).toBe(4);
    expect(() => layoutSkills([{ id: 'a', builds: ['b'] }, { id: 'b', builds: ['a'] }])).toThrow(/loop/);
  });
});
