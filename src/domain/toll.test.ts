import { describe, expect, it } from 'vitest';

import { STUDY_KITS } from '../content/studyKits';
import { atMost, bill, interval, lastTurn, lighten, turnInput, turnParts } from './toll';

/** A conversation's bill, its window and the proof a count gives, as the Toll Scale shows them (ADR 0037). */
const toll = STUDY_KITS['w3-camp']!.toll!;
const { talk } = toll;

describe('a conversation’s bill', () => {
  it('sends the whole history on every turn', () => {
    for (let i = 1; i <= 60; i++) {
      const p = turnParts(talk, i);
      expect(p.instructions + p.history + p.question).toBe(turnInput(talk, i));
      if (i > 1) expect(turnInput(talk, i) - turnInput(talk, i - 1)).toBe(talk.question + talk.answer);
      expect(bill(talk, i).sent).toBe(Array.from({ length: i }, (_, k) => turnInput(talk, k + 1)).reduce((a, b) => a + b, 0));
    }
  });

  it('gives the figures of the proposal', () => {
    const rows = toll.bills.map((n) => bill(talk, n));
    expect(rows.map((b) => b.sent)).toEqual([39000, 138000, 516000]);
    expect(rows.map((b) => b.once.toFixed(3))).toEqual(['0.027', '0.053', '0.105']);
    expect(rows.map((b) => b.real.toFixed(3))).toEqual(['0.059', '0.178', '0.596']);
    expect(rows.map((b) => b.cached.toFixed(3))).toEqual(['0.031', '0.068', '0.160']);
    // "Twice the turns cost about three times as much, and it gets worse."
    const growth = [rows[1]!.real / rows[0]!.real, rows[2]!.real / rows[1]!.real];
    expect(growth[0]).toBeCloseTo(3, 1);
    expect(growth[1]).toBeGreaterThan(growth[0]!);
    expect(toll.text.sent).toContain((toll.bills[0]! * talk.question).toLocaleString('en-US'));
  });
});

describe('the window', () => {
  it('holds the last turn with its answer, and not the next', () => {
    for (const w of [2000, 8000, 32000, 200000]) {
      const n = lastTurn(talk, w);
      expect(turnInput(talk, n) + talk.answer).toBeLessThanOrEqual(w);
      expect(turnInput(talk, n + 1) + talk.answer).toBeGreaterThan(w);
    }
    expect(lastTurn(talk, toll.window)).toBe(51);
  });

  it('every way out fits, for as many turns as it says and no more', () => {
    const loads = lighten(talk, toll.window, toll.summary, toll.keep);
    expect(loads.map((l) => [l.way, l.sent, l.turns])).toEqual([['cut', 31200, 1], ['summary', 7700, 40], ['restart', 1200, 51]]);
    for (const l of loads) {
      const needs = (k: number) => l.sent + (k - 1) * (talk.question + talk.answer) + talk.answer;
      expect(needs(l.turns)).toBeLessThanOrEqual(toll.window);
      expect(needs(l.turns + 1)).toBeGreaterThan(toll.window);
    }
    expect(toll.ways.summary.lost).toContain(`last ${toll.keep} turns become ${toll.summary} tokens`);
  });
});

describe('what a count proves', () => {
  it('matches the reference intervals, and the closed form when every try succeeds', () => {
    const shown = toll.trials.map((t) => interval(t.hits, t.tries).map((v) => Number((100 * v).toFixed(v < 0.1 ? 1 : 0))));
    expect(shown).toEqual([[2.5, 100], [48, 100], [69, 100], [83, 100], [78, 97]]);
    for (const n of [1, 5, 10, 20, 50]) {
      expect(interval(n, n)[0]).toBeCloseTo(0.025 ** (1 / n), 8);
      expect(interval(0, n)[1]).toBeCloseTo(1 - 0.025 ** (1 / n), 8);
    }
    expect(interval(8, 10).map((v) => v.toFixed(3))).toEqual(['0.444', '0.975']);
  });

  it('holds the observed rate, narrows with more tries, and mirrors hits and misses', () => {
    for (const n of [4, 10, 20, 40])
      for (let k = 0; k <= n; k++) {
        const [lo, hi] = interval(k, n);
        expect(lo).toBeLessThanOrEqual(k / n);
        expect(hi).toBeGreaterThanOrEqual(k / n);
        expect(interval(n - k, n)[0]).toBeCloseTo(1 - hi, 8);
        const [lo2, hi2] = interval(2 * k, 2 * n);
        expect(hi2 - lo2).toBeLessThan(hi - lo);
      }
  });

  it('covers the true rate at least 95% of the time', () => {
    for (const p of [0.1, 0.5, 0.8, 0.97]) {
      let covered = 0;
      for (let k = 0; k <= 20; k++) {
        const [lo, hi] = interval(k, 20);
        if (lo <= p && p <= hi) covered += atMost(k, 20, p) - (k ? atMost(k - 1, 20, p) : 0);
      }
      expect(covered, `p = ${p}`).toBeGreaterThanOrEqual(0.95);
    }
  });

  it('20 of 20 is the first to support the claim, and 45 of 50 supports it too', () => {
    expect(toll.trials.map((t) => interval(t.hits, t.tries)[0] >= toll.claim)).toEqual([false, false, false, true, true]);
    expect(1 - atMost(4, 5, 0.8)).toBeCloseTo(0.328, 3);
  });
});
