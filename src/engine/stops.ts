import type { OverworldScene } from '../art/v2/overworld';
import type { RegionScene } from '../art/v2/region';
import { PathGraph, type Pt } from './pathGraph';

/** Where the explorer can stand on a map: one stop per node (region) or world (overworld). */
export interface MapStops {
  readonly graph: PathGraph;
  readonly stop: Readonly<Record<string, number>>;
}

export function isOverworld(scene: RegionScene | OverworldScene): scene is OverworldScene {
  return 'worlds' in scene;
}

export function stopsFor(scene: RegionScene | OverworldScene): MapStops {
  if (isOverworld(scene)) {
    const graph = PathGraph.fromPaths([scene.route]);
    const stop = Object.fromEntries(scene.worlds.map((w, i) => [w.id, graph.vertex(scene.route[scene.stops[i]!]!)]));
    return { graph, stop };
  }
  const graph = PathGraph.fromPaths(scene.paths ?? [scene.route]);
  const stop: Record<string, number> = {};
  for (const n of scene.nodes) stop[n.id] = graph.attach(n.foot ?? { x: n.x, y: n.y });
  return { graph, stop };
}

/** The point where the explorer stands for a stop id. */
export function stopPoint(s: MapStops, id: string): Pt | undefined {
  const v = s.stop[id];
  return v === undefined ? undefined : s.graph.points[v];
}

/** Walk between two stops. */
export function routeBetween(s: MapStops, from: string, to: string): Pt[] {
  const a = s.stop[from];
  const b = s.stop[to];
  return a === undefined || b === undefined ? [] : s.graph.route(a, b);
}
