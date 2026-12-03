import { buildOverworld, type OverworldScene } from '../art/v2/overworld';
import type { NodeStates, RegionScene } from '../art/v2/region';
import { REGIONS } from '../art/v2/regions';
import type { Journey } from '../content/schema';
import { nodeStates, worldUnlocked, type Progress } from '../domain/progress';

export type MapScene = RegionScene | OverworldScene;

/**
 * Scenes for the map, built once per look. Building a scene (terrain, structures,
 * lighting) takes ~100 ms, but what it draws only depends on which places are
 * locked: a locked structure is drawn dormant. Badges for the other states are
 * drawn live from `states`, so recording evidence or completing a place reuses
 * the scene instead of rebuilding it.
 */
export interface SceneFor {
  readonly scene: MapScene;
  /** Visual state of every place on this map, for the live badges. */
  readonly states: NodeStates;
}

const MAX = 12;

export function createSceneCache(journey: Journey) {
  const cache = new Map<string, MapScene>();
  let builds = 0;

  /** What the scene's base layer depends on: the open worlds, or this world's locked places. */
  function lookKey(view: string, progress: Progress, states = nodeStates(journey, progress)): string {
    if (view === 'overworld') return `overworld|${journey.worlds.map((w) => (worldUnlocked(journey, progress, w.id) ? 1 : 0)).join('')}`;
    return `${view}|${ownStates(view, states)
      .map(([, s]) => (s === 'locked' ? 1 : 0))
      .join('')}`;
  }

  function sceneFor(view: string, progress: Progress): SceneFor {
    const all = nodeStates(journey, progress);
    const states: NodeStates = view === 'overworld' ? {} : Object.fromEntries(ownStates(view, all));
    const key = lookKey(view, progress, all);
    let scene = cache.get(key);
    if (scene) {
      // Most recently used goes last.
      cache.delete(key);
      cache.set(key, scene);
    } else {
      scene = view === 'overworld' ? buildOverworld(new Set(journey.worlds.filter((w) => worldUnlocked(journey, progress, w.id)).map((w) => w.id))) : REGIONS[view]!(states);
      builds++;
      cache.set(key, scene);
      if (cache.size > MAX) cache.delete(cache.keys().next().value!);
    }
    return { scene, states };
  }

  return {
    sceneFor,
    lookKey,
    /** Whether a scene for this look is already built. */
    has: (view: string, progress: Progress) => cache.has(lookKey(view, progress)),
    /** How many scenes were built (for tests and diagnostics). */
    get builds() {
      return builds;
    },
  };
}

function ownStates(view: string, all: Record<string, NodeStates[string]>) {
  return Object.entries(all)
    .filter(([id]) => id.startsWith(`${view}-`))
    .sort(([a], [b]) => a.localeCompare(b));
}
