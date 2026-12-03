import { describe, expect, it } from 'vitest';

import { interiorArt } from '../art/v2/interiors';
import { canStand, route } from '../engine/interiorNav';
import { POINT_KINDS, INTERIORS, interiorOf } from './interiors';
import { JOURNEY } from './journey';

describe('interiors', () => {
  it('belong to real places, and the library has one point of every kind', () => {
    for (const d of INTERIORS) expect(JOURNEY.nodes.some((n) => n.id === d.place), d.place).toBe(true);
    const lib = interiorOf('w1-library')!;
    expect(lib.points.map((p) => p.kind).sort()).toEqual([...POINT_KINDS].sort());
    expect(lib.npcs[0]!.greeting[0]).toMatch(/^Welcome, explorer/);
  });

  it('keep pedagogy out: no objectives, tasks or links in an interior', () => {
    const text = JSON.stringify(INTERIORS);
    expect(text).not.toMatch(/https?:\/\//);
    for (const n of JOURNEY.nodes) for (const s of n.steps) expect(text).not.toContain(s.task);
  });

  it('can walk from the door to every point and back out', () => {
    for (const d of INTERIORS) {
      expect(canStand(d, d.spawn.x, d.spawn.y)).toBe(true);
      for (const p of d.points) {
        expect(canStand(d, p.stand.x, p.stand.y), `${d.place} ${p.id}`).toBe(true);
        const r = route(d, d.spawn, p.stand);
        expect(r.length, `${d.place} ${p.id}`).toBeGreaterThan(0);
        expect(r.at(-1)).toEqual(p.stand);
        expect(r.every((q) => canStand(d, q.x, q.y))).toBe(true);
      }
      const out = { x: d.exit.x + d.exit.w / 2, y: d.exit.y + d.exit.h - 1 };
      expect(canStand(d, out.x, out.y)).toBe(true);
    }
  });

  it('never routes through furniture', () => {
    const d = interiorOf('w1-library')!;
    const desk = d.points.find((p) => p.id === 'desk')!;
    expect(canStand(d, desk.box.x + 10, desk.box.y + 25)).toBe(false);
    const r = route(d, d.spawn, { x: 60, y: 120 });
    expect(r.every((q) => canStand(d, q.x, q.y))).toBe(true);
  });

  it('draws furniture inside the room, standing on the floor where the explorer cannot walk', () => {
    for (const d of INTERIORS) {
      const art = interiorArt(d);
      expect(art.base.width).toBe(d.width);
      for (const q of art.props) {
        expect(q.x >= 0 && q.y >= 0 && q.x + q.buf.width <= d.width && q.y + q.buf.height <= d.height).toBe(true);
        // The row it stands on is solid, so nobody walks through it.
        expect(canStand(d, q.x + q.buf.width / 2, q.baseY - 2)).toBe(false);
      }
    }
  });
});
