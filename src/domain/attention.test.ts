import { describe, expect, it } from 'vitest';

import { attention, concat, gptParams, gptShapes, scaleRow, sinusoid, softmax, type Matrix } from './attention';
import { mulberry32, normal } from './stats';

/** The Trial's arithmetic (ADR 0034, stage 3): properties on random inputs, then the generator's facts in trial.test.ts. */
const rng = mulberry32(34);
const random = (n: number, d: number): number[][] => Array.from({ length: n }, () => Array.from({ length: d }, () => normal(rng, 0, 1)));
const close = (a: Matrix, b: Matrix, digits = 10) => a.forEach((r, i) => r.forEach((x, j) => expect(x, `${i},${j}`).toBeCloseTo(b[i]![j]!, digits)));
const runs = Array.from({ length: 40 }, (_, i) => ({ n: 2 + (i % 5), d: 2 + 2 * (i % 4), c: 1 + (i % 3) }));

describe('softmax', () => {
  it('sums to 1, ignores a constant added to the row, and survives large scores', () => {
    for (const { d } of runs) {
      const [r] = random(1, d) as [number[]];
      const p = softmax(r);
      expect(p.reduce((t, x) => t + x, 0)).toBeCloseTo(1, 12);
      close([p], [softmax(r.map((x) => x + 1000))], 9);
    }
    expect(softmax([1000, 1000])).toEqual([0.5, 0.5]);
    expect(softmax([-1000, -Infinity])).toEqual([1, 0]);
  });
});

describe('attention', () => {
  it('matches the formula written out, entry by entry', () => {
    for (const { n, d, c } of runs) {
      const [q, k, v] = [random(n, d), random(n, d), random(n, c)];
      const { out } = attention(q, k, v);
      const naive = q.map((a) => {
        const e = k.map((b) => Math.exp(a.reduce((t, x, i) => t + x * b[i]!, 0) / Math.sqrt(d)));
        const z = e.reduce((t, x) => t + x, 0);
        return v[0]!.map((_, col) => e.reduce((t, x, j) => t + (x / z) * v[j]![col]!, 0));
      });
      close(out, naive);
    }
  });

  it('gives rows that sum to 1, and exactly 0 above the diagonal under the causal mask', () => {
    for (const { n, d, c } of runs)
      for (const mask of [false, true]) {
        const { weights } = attention(random(n, d), random(n, d), random(n, c), { mask });
        weights.forEach((w, t) => {
          expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
          if (mask) expect(w.slice(t + 1).every((x) => x === 0)).toBe(true);
        });
      }
  });

  it('is causal under the mask: a new last token changes no earlier output', () => {
    for (const { n, d, c } of runs) {
      const [q, k, v] = [random(n, d), random(n, d), random(n, c)];
      const swap = (m: number[][]) => [...m.slice(0, -1), ...random(1, m[0]!.length)];
      const before = attention(q, k, v, { mask: true }).out;
      const after = attention(swap(q), swap(k), swap(v), { mask: true }).out;
      expect(after.slice(0, -1)).toEqual(before.slice(0, -1));
    }
  });

  it('without a mask or positions, shuffled tokens give shuffled outputs; with positions they do not', () => {
    for (const { n, d, c } of runs) {
      const [q, k, v] = [random(n, d), random(n, d), random(n, c)];
      const flip = <T,>(m: readonly T[]) => [...m].reverse();
      const place = (m: Matrix) => m.map((r, pos) => r.map((x, i) => x + sinusoid(pos, d)[i]!));
      close(attention(flip(q), flip(k), flip(v)).out, flip(attention(q, k, v).out));
      const a = flip(attention(place(q), place(k), v).out).flat();
      const b = attention(place(flip(q)), place(flip(k)), flip(v)).out.flat();
      expect(Math.max(...a.map((x, i) => Math.abs(x - b[i]!)))).toBeGreaterThan(1e-6);
    }
  });

  it('lays the heads’ outputs side by side', () => {
    expect(concat([[[1, 2], [3, 4]], [[5], [6]]])).toEqual([[1, 2, 5], [3, 4, 6]]);
  });
});

describe('the scale', () => {
  it('unscaled, the spread is √d and the top weight climbs with d; scaled, it holds still', () => {
    const rows = [4, 16, 64].map((d) => scaleRow(d, 8, 1500, mulberry32(d)));
    for (const r of rows) expect(Math.abs(r.spread / Math.sqrt(r.d) - 1)).toBeLessThan(0.06);
    expect(rows[0]!.raw).toBeLessThan(rows[1]!.raw);
    expect(rows[1]!.raw).toBeLessThan(rows[2]!.raw);
    expect(Math.max(...rows.map((r) => r.scaled)) - Math.min(...rows.map((r) => r.scaled))).toBeLessThan(0.04);
  });
});

describe('a small GPT', () => {
  const total = (c: Parameters<typeof gptParams>[0]) => gptParams(c).reduce((t, p) => t + p.n, 0);

  it('counts the parameters of the small configuration and of the lecture’s gpt.py; the heads change nothing', () => {
    const small = { B: 4, T: 128, C: 128, h: 4, L: 4, V: 65 };
    expect(total(small)).toBe(824_897);
    expect(total({ ...small, h: 8 })).toBe(824_897);
    expect(total({ B: 64, T: 256, C: 384, h: 6, L: 6, V: 65 })).toBe(10_788_929);
  });

  it('follows the shapes, and refuses a width the heads do not divide', () => {
    const c = { B: 2, T: 5, C: 12, h: 3, L: 1, V: 7 };
    expect(gptShapes(c).map((x) => x.shape)).toEqual([[2, 5], [2, 5, 12], [2, 3, 5, 4], [2, 3, 5, 5], [2, 3, 5, 4], [2, 5, 12], [2, 5, 7]]);
    for (const x of gptShapes(c)) expect(x.names).toHaveLength(x.shape.length);
    expect(() => gptShapes({ ...c, h: 5 })).toThrow(/divide/);
  });
});
