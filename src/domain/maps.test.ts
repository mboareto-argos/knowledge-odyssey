import { describe, expect, it } from 'vitest';

import { buildOverworld, WORLDS } from '../art/v2/overworld';
import { REGIONS } from '../art/v2/regions';
import { JOURNEY } from '../content/journey';
import { EMPTY_PROGRESS, nodeStates } from './progress';

/** The content and the hand-placed maps must describe the same journey. */
describe('content ↔ maps', () => {
  it('places every journey node on its world map, and nothing else', () => {
    for (const w of JOURNEY.worlds) {
      const onMap = REGIONS[w.id]!().nodes.map((n) => n.id).sort();
      const inContent = JOURNEY.nodes.filter((n) => n.world === w.id).map((n) => n.id).sort();
      expect(onMap).toEqual(inContent);
    }
  });

  it('agrees on node kinds', () => {
    for (const w of JOURNEY.worlds) {
      for (const n of REGIONS[w.id]!().nodes) {
        expect(n.kind).toBe(JOURNEY.nodes.find((q) => q.id === n.id)!.kind);
      }
    }
  });

  it('draws each node in the state the domain derives', () => {
    const states = nodeStates(JOURNEY, EMPTY_PROGRESS);
    for (const w of JOURNEY.worlds) {
      const scene = REGIONS[w.id]!(states);
      for (const n of scene.nodes) expect(n.state).toBe(states[n.id]);
      for (const n of scene.nodes) expect(n.foot).toBeDefined();
    }
  });

  it('dims a region whose nodes are all locked', () => {
    const lit = REGIONS.w2!({});
    const locked = REGIONS.w2!(Object.fromEntries(lit.nodes.map((n) => [n.id, 'locked'])));
    expect(locked.lights.length).toBeLessThan(lit.lights.length);
    expect(locked.animated.length).toBeLessThan(lit.animated.length);
  });

  it('opens overworld worlds from the given set and keeps a stop per world', () => {
    const scene = buildOverworld(new Set(['w1']));
    expect(scene.worlds.filter((w) => w.unlocked).map((w) => w.id)).toEqual(['w1']);
    expect(scene.stops).toHaveLength(WORLDS.length);
    scene.stops.forEach((s, i) => {
      const p = scene.route[s]!;
      expect(Math.hypot(p.x - WORLDS[i]!.x, p.y - WORLDS[i]!.y)).toBeLessThan(24);
    });
  });
});
