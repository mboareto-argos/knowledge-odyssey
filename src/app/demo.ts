import type { Journey } from '../content/schema';
import { EMPTY_PROGRESS, heroLocation, type Progress } from '../domain/progress';

/**
 * DEMO SCENARIOS — development only, never persisted, never the default.
 * They exist so the map's states and the explorer's walk can be checked
 * before missions and XP arrive in Etapa 4. Completing a place here awards
 * no XP: XP will come only from demonstrated learning.
 */
export type DemoScenario = 'fresh' | 'midJourney';
/** What the demo bar shows: a loaded scenario, or progress changed by hand. */
export type DemoState = DemoScenario | 'edited';

export const DEMO_LABEL: Record<DemoScenario, string> = {
  fresh: 'Fresh start (real default)',
  midJourney: 'Mid-journey (demo)',
};

export function demoProgress(j: Journey, s: DemoScenario): Progress {
  if (s === 'fresh') return EMPTY_PROGRESS;
  const nodes: Record<string, 'completed' | 'inProgress' | 'mastered'> = {};
  for (const n of j.nodes.filter((x) => x.world === 'w1')) nodes[n.id] = 'completed';
  nodes['w1-library'] = 'mastered';
  nodes['w2-camp'] = 'completed';
  const firstMain = j.nodes.find((n) => n.world === 'w2' && n.kind === 'main');
  if (firstMain) nodes[firstMain.id] = 'inProgress';
  return { nodes };
}

/** Mark the explorer's current place as completed (demo only). */
export function demoCompleteCurrent(j: Journey, p: Progress): Progress {
  const at = heroLocation(j, p);
  if (p.nodes[at.id] === 'completed' || p.nodes[at.id] === 'mastered') return p;
  return { nodes: { ...p.nodes, [at.id]: 'completed' } };
}
