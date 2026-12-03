import { describe, expect, it } from 'vitest';

import { buildOverworld, WORLDS } from '../art/v2/overworld';
import { REGIONS } from '../art/v2/regions';
import { clamp, crisp, LEGIBLE_ZOOM, panBy, step, toScene, toView, zoomAt, zoomRange } from './camera';
import { CELEBRATE_MS, HeroController } from './hero';
import { PathGraph } from './pathGraph';
import { routeBetween, stopPoint, stopsFor } from './stops';

describe('path graph', () => {
  const g = PathGraph.fromPaths([
    [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 0 }],
    [{ x: 100, y: 0 }, { x: 100, y: 80 }],
  ]);

  it('merges shared vertices into one network', () => {
    expect(g.points).toHaveLength(4);
    expect(g.route(0, 3).map((p) => [p.x, p.y])).toEqual([[0, 0], [100, 0], [100, 80]]);
  });

  it('attaches a point by splitting the nearest segment', () => {
    const h = PathGraph.fromPaths([[{ x: 0, y: 0 }, { x: 100, y: 0 }]]);
    const door = h.attach({ x: 40, y: 20 });
    expect(h.route(0, door).map((p) => [p.x, p.y])).toEqual([[0, 0], [40, 0], [40, 20]]);
    expect(h.route(door, 1).at(-1)).toEqual({ x: 100, y: 0 });
  });

  it('returns no route between disconnected parts', () => {
    const h = PathGraph.fromPaths([[{ x: 0, y: 0 }, { x: 10, y: 0 }], [{ x: 50, y: 50 }, { x: 60, y: 50 }]]);
    expect(h.route(0, 3)).toEqual([]);
  });
});

describe('map stops', () => {
  it.each(Object.entries(REGIONS))('connects every node of %s to its checkpoint', (_, build) => {
    const scene = build();
    const stops = stopsFor(scene);
    const camp = scene.nodes.find((n) => n.kind === 'checkpoint')!;
    for (const n of scene.nodes) {
      const r = routeBetween(stops, camp.id, n.id);
      expect(r.length, `${camp.id} → ${n.id}`).toBeGreaterThan(0);
      expect(r.at(-1)).toEqual(stopPoint(stops, n.id));
    }
  });

  it('connects the six worlds along the overworld road', () => {
    const scene = buildOverworld(new Set(['w1']));
    const stops = stopsFor(scene);
    for (const w of WORLDS.slice(1)) expect(routeBetween(stops, 'w1', w.id).length).toBeGreaterThan(1);
  });
});

describe('camera', () => {
  const scene = { width: 768, height: 480 };
  const phone = { width: 375, height: 700 };
  const desk = { width: 1400, height: 900 };

  it('never shrinks the art below a legible scale on small screens', () => {
    expect(zoomRange(scene, phone)[0]).toBeGreaterThanOrEqual(LEGIBLE_ZOOM);
    expect(clamp({ x: 0, y: 0, zoom: 0.2 }, scene, phone).zoom).toBeGreaterThanOrEqual(LEGIBLE_ZOOM);
  });

  it('fills a large view instead of leaving bars', () => {
    const c = clamp({ x: 0, y: 0, zoom: 1 }, scene, desk);
    expect(scene.width * c.zoom).toBeGreaterThanOrEqual(desk.width - 0.01);
  });

  it('keeps the view over the map', () => {
    const c = clamp(panBy({ x: 384, y: 240, zoom: 2 }, 5000, 5000), scene, phone);
    expect(toScene(c, phone, 0, 0).x).toBeCloseTo(0);
    expect(toScene(c, phone, 0, 0).y).toBeCloseTo(0);
  });

  it('zooms around the pointer', () => {
    const c = { x: 300, y: 200, zoom: 2 };
    const before = toScene(c, desk, 900, 300);
    const after = toScene(zoomAt(c, desk, 3, 900, 300), desk, 900, 300);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
    expect(toView(c, desk, before.x, before.y).x).toBeCloseTo(900);
  });

  it('steps and snaps to whole device pixels', () => {
    expect(crisp(2.3, 2) * 2).toBe(5);
    expect(step(2, 1, 1)).toBeGreaterThan(2);
    expect(step(2, 1, -1)).toBeLessThan(2);
  });
});

describe('hero controller', () => {
  it('walks a route at a steady pace, facing its direction, then celebrates and rests', () => {
    const h = new HeroController({ x: 0, y: 0 }, 0.1);
    let arrived = false;
    h.walk([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }], 'celebrate', () => (arrived = true));
    h.update(50);
    expect(h.pose()).toMatchObject({ x: 5, y: 0, facing: 'right', mode: 'walk' });
    h.update(100);
    expect(h.pose()).toMatchObject({ x: 10, y: 5, facing: 'down', mode: 'walk' });
    h.update(60);
    expect(h.pose()).toMatchObject({ x: 10, y: 10, mode: 'celebrate' });
    expect(arrived).toBe(true);
    h.update(CELEBRATE_MS);
    expect(h.pose().mode).toBe('idle');
  });

  it('finishes at once on an empty walk', () => {
    const h = new HeroController({ x: 3, y: 4 });
    h.walk([{ x: 3, y: 4 }]);
    expect(h.pose()).toMatchObject({ x: 3, y: 4, mode: 'idle' });
  });
});

describe('steering the explorer', () => {
  it('walks while steered and stands when halted, without restarting the walk cycle', async () => {
    const { HeroController } = await import('./hero');
    const h = new HeroController({ x: 0, y: 0 });
    h.steer({ x: 1, y: 0 }, 'right');
    h.update(100);
    h.steer({ x: 2, y: 0 }, 'right');
    h.update(100);
    expect(h.pose()).toMatchObject({ x: 2, y: 0, facing: 'right', mode: 'walk', t: 200 });
    h.halt();
    expect(h.pose().mode).toBe('idle');
  });
});
