import { describe, expect, it } from 'vitest';

import { JOURNEY } from '../content/journey';
import { JourneySchema } from '../content/schema';
import { canVisit, EMPTY_PROGRESS, heroLocation, missingPrerequisites, nodeState, nodeStates, summarize, worldUnlocked, xpAvailable, type Progress } from './progress';

const J = JOURNEY;

describe('content', () => {
  it('is the real curriculum (not demo content) with six worlds of seven places', () => {
    expect(J.demo).toBe(false);
    expect(J.worlds).toHaveLength(6);
    for (const w of J.worlds) expect(J.nodes.filter((n) => n.world === w.id)).toHaveLength(7);
  });

  it('gives every place an objective, a step per activity, a mastery criterion and at most three resources', () => {
    for (const n of J.nodes) {
      const acts = [...n.activities.required, ...n.activities.mastery];
      expect(n.steps.map((x) => x.activity).sort(), n.id).toEqual(acts.sort());
      expect(n.objective.length, n.id).toBeGreaterThan(20);
      expect(n.mastery.length, n.id).toBeGreaterThan(20);
      expect(n.resources.length, n.id).toBeLessThanOrEqual(3);
    }
    // Every place but the bosses practises English for mastery.
    for (const n of J.nodes.filter((x) => x.kind !== 'boss' && x.kind !== 'challenge')) expect(n.activities.mastery, n.id).toContain('englishPractice');
  });

  it('judges every boss on explanation, problem solving, implementation, critical analysis and justification', () => {
    for (const n of J.nodes.filter((x) => x.kind === 'boss')) expect(n.rubric!.map((c) => c.id), n.id).toEqual(['explain', 'solve', 'implement', 'analyse', 'justify']);
  });

  it('plans about a year of study: 470 XP and one gear-gated deep dive per world', () => {
    const weeks = J.nodes.reduce((t, n) => t + n.weeks, 0);
    expect(weeks).toBeGreaterThanOrEqual(46);
    expect(weeks).toBeLessThanOrEqual(54);
    for (const w of J.worlds) {
      const ns = J.nodes.filter((n) => n.world === w.id);
      expect(ns.reduce((t, n) => t + xpAvailable(n), 0), w.id).toBe(470);
      expect(ns.filter((n) => J.items.some((i) => i.opens.includes(n.id))), w.id).toHaveLength(1);
    }
  });

  it('rejects prerequisite cycles and unknown ids', () => {
    const bad = structuredClone(J);
    bad.nodes[0]!.requires = [bad.nodes[1]!.id];
    expect(() => JourneySchema.parse(bad)).toThrow(/cycle/);
    bad.nodes[0]!.requires = ['w1-nowhere'];
    expect(() => JourneySchema.parse(bad)).toThrow(/unknown prerequisite/);
  });

  it('uses the boss names from the brief', () => {
    expect(J.worlds.map((w) => w.boss.name)).toEqual([
      'The Mathematical Guardian', 'The Transformer Titan', 'The Knowledge Devourer',
      'The Autonomous Overlord', 'The Production Colossus', 'The Final Intelligence',
    ]);
  });
});

describe('a fresh start', () => {
  const states = nodeStates(J, EMPTY_PROGRESS);

  it('claims nothing: only the first checkpoint is open', () => {
    expect(Object.entries(states).filter(([, s]) => s !== 'locked')).toEqual([['w1-camp', 'available']]);
    expect(summarize(J, EMPTY_PROGRESS)).toMatchObject({ completed: 0, worldsCleared: 0 });
  });

  it('opens only World 1 and puts the explorer at its camp', () => {
    expect(J.worlds.filter((w) => worldUnlocked(J, EMPTY_PROGRESS, w.id)).map((w) => w.id)).toEqual(['w1']);
    expect(heroLocation(J, EMPTY_PROGRESS).id).toBe('w1-camp');
  });
});

describe('unlocking', () => {
  const p = (nodes: Progress['nodes']): Progress => ({ nodes });

  it('opens the next places as prerequisites complete', () => {
    const after = p({ 'w1-camp': 'completed', 'w1-library': 'completed' });
    expect(nodeState(J, after, 'w1-observatory')).toBe('available');
    expect(nodeState(J, after, 'w1-cottage')).toBe('available');
    expect(nodeState(J, after, 'w1-yard')).toBe('locked');
    expect(heroLocation(J, after).id).toBe('w1-observatory');
  });

  it('keeps the boss locked until both mains and the challenge are done, whatever else is done', () => {
    const lots = p({ 'w1-camp': 'mastered', 'w1-library': 'completed', 'w1-observatory': 'completed', 'w1-cottage': 'completed', 'w1-stones': 'completed' });
    expect(nodeState(J, lots, 'w1-guardian')).toBe('locked');
    expect(missingPrerequisites(J, lots, 'w1-guardian').map((n) => n.id)).toEqual(['w1-yard']);
    expect(nodeState(J, p({ ...lots.nodes, 'w1-yard': 'completed' }), 'w1-guardian')).toBe('available');
  });

  it('opens World 2 only when the World 1 boss falls', () => {
    expect(worldUnlocked(J, p({ 'w1-guardian': 'inProgress' }), 'w2')).toBe(false);
    expect(worldUnlocked(J, p({ 'w1-guardian': 'completed' }), 'w2')).toBe(true);
  });

  it('stands the explorer on the quest in progress', () => {
    expect(heroLocation(J, p({ 'w1-camp': 'completed', 'w1-library': 'inProgress' })).id).toBe('w1-library');
  });
});

describe('xp', () => {
  it('comes from the balance table, and a boss is worth 100', () => {
    expect(xpAvailable(J.nodes.find((n) => n.kind === 'boss')!)).toBe(100);
    expect(xpAvailable(J.nodes.find((n) => n.id === 'w1-library')!)).toBe(80);
  });
});

describe('free movement', () => {
  it('lets the explorer visit open worlds and places that are not locked, nothing else', () => {
    const p = EMPTY_PROGRESS;
    expect(canVisit(J, p, 'w1')).toBe(true);
    expect(canVisit(J, p, 'w2')).toBe(false);
    for (const n of J.nodes) expect([n.id, canVisit(J, p, n.id)]).toEqual([n.id, n.world === 'w1' && nodeState(J, p, n.id) !== 'locked']);
    expect(canVisit(J, p, 'nowhere')).toBe(false);
  });

  it('opens up as places are completed, and never needs progress to change', () => {
    const first = J.nodes.find((n) => n.world === 'w1' && n.kind === 'checkpoint')!;
    const next = J.nodes.find((n) => n.requires.length === 1 && n.requires[0] === first.id)!;
    expect(canVisit(J, EMPTY_PROGRESS, next.id)).toBe(false);
    const p: Progress = { nodes: { [first.id]: 'completed' } };
    expect(canVisit(J, p, next.id)).toBe(nodeState(J, p, next.id) !== 'locked');
    expect(canVisit(J, p, first.id)).toBe(true);
  });
});
