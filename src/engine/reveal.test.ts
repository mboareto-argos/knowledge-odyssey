import { describe, expect, it } from 'vitest';

import { BURST_MS, pathLength, pointAlong, RISE_MS, revealAt, revealTimeline, TRAIL_MAX_MS, TRAIL_MIN_MS } from './reveal';

describe('item reveal timing', () => {
  it('rises, runs the trail at a steady pace within bounds, then bursts', () => {
    expect(revealTimeline(0).trail).toBe(TRAIL_MIN_MS);
    expect(revealTimeline(100_000).trail).toBe(TRAIL_MAX_MS);
    const len = 135;
    const tl = revealTimeline(len);
    expect(tl.total).toBe(RISE_MS + tl.trail + BURST_MS);
    expect(revealAt(0, len)).toMatchObject({ phase: 'rise', rise: 0, head: 0 });
    expect(revealAt(RISE_MS + tl.trail / 2, len)).toMatchObject({ phase: 'trail', rise: 1 });
    expect(revealAt(RISE_MS + tl.trail / 2, len).head).toBeCloseTo(len / 2);
    expect(revealAt(RISE_MS + tl.trail + BURST_MS / 2, len)).toMatchObject({ phase: 'burst', head: len });
    expect(revealAt(tl.total, len)).toEqual({ phase: 'done', rise: 1, head: len, burst: 1 });
  });

  it('measures and walks a path', () => {
    const path = [
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 30, y: 40 },
    ];
    expect(pathLength(path)).toBe(70);
    expect(pointAlong(path, 45)).toEqual({ x: 30, y: 15 });
    expect(pointAlong(path, -5)).toEqual({ x: 0, y: 0 });
    expect(pointAlong(path, 500)).toEqual({ x: 30, y: 40 });
  });
});
