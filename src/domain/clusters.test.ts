import { describe, expect, it } from 'vitest';

import { STONES_CONFIG, STONES_DATA } from '../content/stonesData.data';
import { assign, crossTab, finalOf, generateStones, halfStep, halfSteps, inertia, lloyd, means, scalingOf, silhouette, standardise } from './clusters';

/** The Standing Stones' numbers (ADR 0021, proposal §8): the functions by hand, then properties of the stored data. */
const D = STONES_DATA;
const P = D.ring.points;
const start = (id: string) => D.ring.starts.find((s) => s.id === id)!;

describe('clustering, by hand', () => {
  it('runs the unit’s six pebbles from 1 and 4 to 2 and 9, with inertia 79, 29.5, 11.5 and 4', () => {
    const pts = [1, 2, 3, 8, 9, 10].map((x) => [x]);
    const path = lloyd(pts, [[1], [4]]);
    expect(path).toEqual([[[1], [4]], [[1.5], [7.5]], [[2], [9]]]);
    expect(halfSteps(path)).toBe(6);
    expect([1, 2, 3, 4, 5].map((h) => halfStep(pts, path, h).inertia)).toEqual([79, 29.5, 11.5, 4, 4]);
    expect(halfStep(pts, path, 3).changed).toBe(1);
    expect(halfStep(pts, path, 5)).toMatchObject({ changed: 0, converged: true });
    expect(halfStep(pts, path, 0)).toMatchObject({ labels: null, inertia: null });
  });

  it('assigns to the nearest centre (a tie to the lower index) and keeps an empty group’s centre', () => {
    expect(assign([[0], [5], [10]], [[0], [10]])).toEqual([0, 0, 1]);
    expect(means([[1], [3]], [0, 0], [[0], [7]])).toEqual([[2], [7]]);
    expect(inertia([[0, 0], [3, 4]], [[0, 0]], [0, 0])).toBe(25);
  });

  it('computes the silhouette as scikit-learn does: (b − a) / max(a, b), 0 for a group of one, null for one group', () => {
    // Two points at 0 and 1, one at 10: for 0, a = 1 and b = 10, so 0.9; for 1, a = 1 and b = 9, so 8/9; the lone 10 scores 0.
    expect(silhouette([[0], [1], [10]], [0, 0, 1])).toBeCloseTo((0.9 + 8 / 9 + 0) / 3, 12);
    expect(silhouette([[0], [1]], [0, 0])).toBeNull();
  });

  it('standardises with the standard deviation that divides by n', () => {
    const s = scalingOf([[2], [4], [4], [6]]);
    expect(s.mean).toEqual([4]);
    expect(s.sd[0]).toBeCloseTo(Math.SQRT2, 12);
    expect(standardise([[2], [6]], s).map((p) => p[0]!.toFixed(2))).toEqual(['-1.41', '1.41']);
  });
});

describe('the Sorting Ring’s data', () => {
  it('has sixty pebbles in three groups, an outlier away from them, and four starts', () => {
    expect(P).toHaveLength(60);
    expect(STONES_CONFIG.groups.map((g) => g.n)).toEqual([22, 20, 18]);
    expect(D.ring.starts.map((s) => s.id)).toEqual(['one-each', 'random', 'spread', 'crowded']);
    const nearest = Math.min(...P.map((p) => Math.hypot(p[0]! - D.ring.outlier[0]!, p[1]! - D.ring.outlier[1]!)));
    expect(nearest).toBeGreaterThan(2.5);
  });

  it('(1) the inertia never rises, half-step by half-step, on every path, with and without the outlier', () => {
    for (const s of D.ring.starts) {
      for (const [pts, path] of [
        [P, s.path],
        [[...P, D.ring.outlier], s.pathOutlier],
      ] as const) {
        const xs = Array.from({ length: halfSteps(path) - 1 }, (_, h) => halfStep(pts, path, h + 1).inertia!);
        xs.slice(1).forEach((x, i) => expect(x, `${s.id} at ${i + 2}`).toBeLessThanOrEqual(xs[i]! + 1e-9));
        expect(halfStep(pts, path, halfSteps(path) - 1)).toMatchObject({ changed: 0, converged: true });
      }
    }
  });

  it('(2) one start stays in a worse minimum: two markers share a group and one covers two', () => {
    const fin = Object.fromEntries(D.ring.starts.map((s) => [s.id, finalOf(P, s.path).inertia]));
    const best = Math.min(...Object.values(fin));
    expect(fin['one-each']).toBeCloseTo(best, 6);
    expect(fin.crowded!).toBeGreaterThan(3 * best);
    const truth = STONES_CONFIG.groups.flatMap((g, i) => new Array<number>(g.n).fill(i));
    const t = crossTab(truth, finalOf(P, start('crowded').path).labels, 3);
    // The first true group is split between two markers.
    expect(t[0]!.filter((n) => n > 0)).toHaveLength(2);
  });

  it('a step shows something: the random start takes more than one move', () => {
    expect(start('random').path.length).toBeGreaterThan(3);
  });

  it('the outlier pulls a marker towards it', () => {
    const c = start('one-each');
    const before = c.path.at(-1)!;
    const after = c.pathOutlier.at(-1)!;
    const moved = Math.max(...before.map((b, k) => Math.hypot(b[0]! - after[k]![0]!, b[1]! - after[k]![1]!)));
    expect(moved).toBeGreaterThan(0.15);
  });
});

describe('the Lens Stone’s data', () => {
  it('(3) in raw units height decides the groups; standardised, weathering does', () => {
    const sp = D.scale.points;
    const worn = sp.map((_, i) => i % 2);
    const raw = assign(sp, D.scale.raw);
    const heights = (k: number) => sp.filter((_, i) => raw[i] === k).map((p) => p[0]!);
    const [lo, hi] = [0, 1].sort((a, b) => Math.min(...heights(a)) - Math.min(...heights(b)));
    expect(Math.max(...heights(lo!))).toBeLessThan(Math.min(...heights(hi!)));
    const std = assign(standardise(sp, D.scale.scaling), D.scale.standard);
    const t = crossTab(worn, std, 2);
    expect(Math.max(t[0]![0]! + t[1]![1]!, t[0]![1]! + t[1]![0]!)).toBeGreaterThanOrEqual(48);
    // The stored statistics are those of the points.
    const s = scalingOf(sp);
    s.mean.forEach((m, j) => expect(D.scale.scaling.mean[j]).toBeCloseTo(m, 3));
  });

  it('(4) the inertia always falls with K, and the silhouette favours three groups', () => {
    const rows = D.chooseK.centres.map((c) => {
      const l = assign(P, c);
      return { inertia: inertia(P, c, l), sil: silhouette(P, l) };
    });
    expect(rows).toHaveLength(8);
    rows.slice(1).forEach((r, i) => expect(r.inertia).toBeLessThan(rows[i]!.inertia));
    expect(rows[0]!.sil).toBeNull();
    const best = rows.slice(1).reduce((b, r, i) => (r.sil! > b.sil ? { k: i + 2, sil: r.sil! } : b), { k: 0, sil: -Infinity });
    expect(best.k).toBe(3);
  });

  it('(5) the rings are cut in half by K = 2: each found group holds part of both rings', () => {
    const t = crossTab(D.rings.labels, assign(D.rings.points, D.rings.centres), 2);
    for (const row of t) for (const n of row) expect(n / row.reduce((a, b) => a + b, 0)).toBeGreaterThan(0.3);
  });
});

describe('the stored data', () => {
  it('is exactly what the generator writes from its config', () => {
    expect(generateStones(STONES_CONFIG)).toEqual(D);
  });
});
