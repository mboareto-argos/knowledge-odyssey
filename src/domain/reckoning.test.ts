import { describe, expect, it } from 'vitest';

import { CURVE_DATA } from '../content/curveBench.data';
import { GUARDIAN_DATA } from '../content/guardianData.data';
import { STUDY_KITS } from '../content/studyKits';
import { GUARDIAN_CONFIG, generateGuardian } from './guardianData';
import { FLAWS, fitLogistic, lineResult, scalerOf } from './ledger';
import { choose } from './models';
import { tabletsPrompt } from './prompts';
import { evidenceLine, isRight, markList, minutesOf, parseAnswer, PROBLEM_KINDS, slipOf, tolerance, type Problem } from './reckoning';

/** The Guardian's Gate widgets (ADR 0022, proposal §8): the functions by hand, then properties of the stored data. */
const lists = GUARDIAN_DATA.tablets;
const L = GUARDIAN_DATA.ledger;
const kit = STUDY_KITS['w1-guardian']!;

describe('answers, by hand', () => {
  it('parses integers, decimals with a point or a comma, fractions and a true minus sign', () => {
    expect(parseAnswer('12')).toBe(12);
    expect(parseAnswer(' −3 ')).toBe(-3);
    expect(parseAnswer('0,25')).toBe(0.25);
    expect(parseAnswer('.5')).toBe(0.5);
    expect(parseAnswer('3/4')).toBe(0.75);
    expect(parseAnswer('-1 / 8')).toBe(-0.125);
    for (const bad of ['', 'abc', '1/0', '1..2', '2x', '3/']) expect(parseAnswer(bad), bad).toBeNull();
  });

  it('is exact for an integer and allows a little over half the last decimal asked for', () => {
    const p = (answer: number, decimals: number) => ({ answer, decimals });
    expect(isRight(p(-24, 0), -24)).toBe(true);
    expect(isRight(p(-24, 0), -23.9)).toBe(false);
    expect(isRight(p(0.153846, 2), 0.15)).toBe(true);
    expect(isRight(p(0.153846, 2), 2 / 13)).toBe(true);
    expect(isRight(p(0.153846, 2), 0.16)).toBe(false);
    expect(isRight(p(0.03456, 4), 0.0346)).toBe(true);
    expect(isRight(p(0.03456, 4), 0.035)).toBe(false);
    expect(isRight(p(1, 0), null)).toBe(false);
    expect(tolerance({ decimals: 2 })).toBeCloseTo(0.006);
  });

  it('marks a list, names the slip a wrong answer matches, and writes the evidence line', () => {
    const list = lists[0]!;
    const answers = Object.fromEntries(list.problems.map((p) => [p.id, String(p.answer)]));
    const chain = list.problems.find((p) => p.kind === 'chain')!;
    answers[chain.id] = String(chain.slips[0]!.value);
    delete answers[list.problems.find((p) => p.kind === 'norm')!.id];
    const m = markList(list, answers);
    expect(m.right).toBe(8);
    expect(m.missed.map((x) => x.problem.kind)).toEqual(['chain', 'norm']);
    expect(m.missed[0]!.slip!.note).toMatch(/inner derivative/);
    expect(m.missed[1]).toMatchObject({ given: null, slip: null });
    const label = (k: string) => kit.tablets!.kinds.find((x) => x.kind === k)!.label;
    expect(evidenceLine(list, m, 17 * 60000 - 5000, label)).toBe('Reckoning Tablets, List A: 8/10 in 17 min; missed the chain rule, a norm; each redone on paper.');
    expect(evidenceLine(list, markList(list, Object.fromEntries(list.problems.map((p) => [p.id, String(p.answer)]))), 1000, label)).toBe('Reckoning Tablets, List A: 10/10 in 1 min; none missed.');
    expect(minutesOf(60001)).toBe(2);
  });
});

describe('the Reckoning Tablets’ lists', () => {
  it('are A, B and C of ten problems, one of each kind in order, and a hard list', () => {
    expect(lists.map((l) => [l.id, l.hard])).toEqual([['A', false], ['B', false], ['C', false], ['H', true]]);
    for (const l of lists) expect(l.problems.map((p) => p.kind)).toEqual([...PROBLEM_KINDS]);
    const ids = lists.flatMap((l) => l.problems.map((p) => p.id));
    expect(new Set(ids).size).toBe(ids.length);
    const texts = lists.flatMap((l) => l.problems.map((p) => p.text));
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('(1) each answer is unique within its tolerance: the stored answer passes and every classic slip fails', () => {
    for (const p of lists.flatMap((l) => l.problems) as Problem[]) {
      expect(isRight(p, p.answer), p.id).toBe(true);
      expect(isRight(p, parseAnswer(p.answer.toFixed(p.decimals))), `${p.id} rounded`).toBe(true);
      expect(p.slips.length, p.id).toBeGreaterThan(0);
      for (const s of p.slips) {
        expect(isRight(p, s.value), `${p.id}: ${s.note}`).toBe(false);
        expect(slipOf(p, s.value), p.id).toBe(s);
      }
    }
  });

  it('asks for the decimals it checks, and shows no formula in the problem', () => {
    for (const p of lists.flatMap((l) => l.problems)) {
      if (p.decimals === 0) expect(Number.isInteger(p.answer), p.id).toBe(true);
      else expect(p.text, p.id).toContain(p.decimals === 4 ? '(four decimals)' : '(two decimals)');
      expect(p.text, p.id).not.toMatch(/formula|hint/i);
    }
  });

  it('names where every kind was taught', () => {
    expect(kit.tablets!.kinds.map((k) => k.kind).sort()).toEqual([...PROBLEM_KINDS].sort());
    for (const k of kit.tablets!.kinds) expect(k.taught).toMatch(/Library|Observatory|Cottage/);
    expect(kit.tablets!.minutes).toBe(20);
  });
});

describe('the Flawed Ledger’s numbers', () => {
  it('fits a logistic regression that separates a clean line, and scales with the n-divisor', () => {
    const fit = fitLogistic([[-2], [-1], [1], [2]], [0, 0, 1, 1], 500, 0.5);
    expect(fit.w[0]!).toBeGreaterThan(1);
    expect(scalerOf([[1], [3]])).toEqual({ mean: [2], sd: [1] });
  });

  it('(2) the honest score is always worse than the reported one, in every report and row', () => {
    for (const r of kit.ledger!.reports)
      for (const n of r.numbers) {
        if (n.better === 'higher') expect(n.honest, `${r.id}: ${n.label}`).toBeLessThan(n.reported);
        else expect(n.honest, `${r.id}: ${n.label}`).toBeGreaterThan(n.reported);
      }
  });

  it('the leaky clinic: the leak makes it near perfect, the honest model still beats always saying healthy', () => {
    expect(L.clinic.reported).toBeGreaterThan(0.95);
    expect(L.clinic.honest).toBeGreaterThan(L.clinic.majority);
    expect(L.clinic.reported - L.clinic.honest).toBeGreaterThan(0.1);
    expect(Math.abs(L.clinic.reported - L.clinic.scalerFixed)).toBeLessThan(0.03);
  });

  it('the tuned chest reuses the Curve Bench: the chest’s own choice, the copies flattering it, and a fresh chest exposing it', () => {
    expect(L.chest.tuned).toMatchObject({ degree: choose(CURVE_DATA, 'chestA').degree, lambda: choose(CURVE_DATA, 'chestA').lambda });
    expect(L.chest.honestChoice).toMatchObject({ degree: choose(CURVE_DATA, 'validation').degree, lambda: choose(CURVE_DATA, 'validation').lambda });
    expect(L.chest.tuned).not.toEqual(L.chest.honestChoice);
    expect(L.chest.reported).toBeLessThan(L.chest.tunedClean);
    expect(L.chest.tunedClean).toBeLessThan(L.chest.honest);
    expect(L.chest.tunedFresh).toBeGreaterThan(L.chest.tunedClean);
  });

  it('the quiet fraud: about 2% positives, accuracy barely above always saying no, and recall gone with a split by time', () => {
    const rate = L.fraud.positives / L.fraud.n;
    expect(rate).toBeGreaterThan(0.012);
    expect(rate).toBeLessThan(0.028);
    expect(L.fraud.randomAccuracy).toBeGreaterThan(L.fraud.alwaysNo);
    expect(L.fraud.randomAccuracy - L.fraud.alwaysNo).toBeLessThan(0.02);
    expect(L.fraud.randomRecall).toBeGreaterThan(0.6);
    expect(L.fraud.timeRecall).toBeLessThan(0.2);
  });

  it('plants two or three flaws in each six-line report, every kind of flaw once at least, and marks lines', () => {
    const reports = kit.ledger!.reports;
    expect(reports.map((r) => r.id)).toEqual(['leaky-clinic', 'tuned-chest', 'quiet-fraud']);
    for (const r of reports) {
      expect(r.lines).toHaveLength(6);
      const n = r.lines.filter((l) => l.flaw).length;
      expect(n).toBeGreaterThanOrEqual(2);
      expect(n).toBeLessThanOrEqual(3);
    }
    expect(new Set(reports.flatMap((r) => r.lines.flatMap((l) => (l.flaw ? [l.flaw] : []))))).toEqual(new Set(FLAWS));
    expect(lineResult('duplicates', 'duplicates')).toBe('found');
    expect(lineResult('duplicates', 'suspect')).toBe('wrong-type');
    expect(lineResult('duplicates', 'target-leak')).toBe('wrong-type');
    expect(lineResult('duplicates', null)).toBe('missed');
    expect(lineResult(undefined, 'suspect')).toBe('false-alarm');
    expect(lineResult(undefined, null)).toBe('clear');
  });

  it('says the numbers are synthetic, and quotes them in the report lines', () => {
    expect(kit.ledger!.text.synthetic).toMatch(/synthetic/);
    const clinic = kit.ledger!.reports[0]!;
    expect(clinic.lines[5]!.text).toContain(L.clinic.reported.toFixed(2));
    expect(kit.ledger!.reports[2]!.lines[5]!.text).toContain(L.fraud.randomAccuracy.toFixed(3));
  });
});

describe('the tutor prompt after the tablets', () => {
  it('names the kinds missed, or all ten, and never asks for the answer', () => {
    const p = tabletsPrompt(['the chain rule', 'a norm']);
    expect(p).toContain('the chain rule; a norm');
    expect(p).toMatch(/Never give me the answer/);
    expect(tabletsPrompt([])).toContain('ten problems');
  });
});

describe('the stored data', () => {
  it('is exactly what the generator writes from its config', () => {
    expect(generateGuardian(GUARDIAN_CONFIG, CURVE_DATA)).toEqual(GUARDIAN_DATA);
  });
});
