import { describe, expect, it } from 'vitest';

import { GUARDIAN_DATA } from '../content/guardianData.data';
import { STUDY_KITS } from '../content/studyKits';
import { TITAN_DATA } from '../content/titanData.data';
import { gptParams } from './attention';
import { tabletsPrompt } from './prompts';
import { evidenceLine, generateTablets, isRight, markList, parseAnswer, PROBLEM_KINDS, slipOf } from './reckoning';
import { TITAN_TABLETS, TRANSFORMER_PROBLEMS } from './transformerProblems';

/** The Shed Scales (ADR 0036, proposal §8.1): the stored lists, and what must hold for any draw. */
const lists = TITAN_DATA.tablets;
const scales = STUDY_KITS['w2-hydra']!.tablets!;
const kinds = Object.keys(TRANSFORMER_PROBLEMS);
const label = (k: string) => scales.kinds.find((x) => x.kind === k)!.label;

/** The numbers of a printed problem, back as numbers. */
const nums = (s: string): number[] => [...s.replaceAll('−', '-').matchAll(/-?\d+/g)].map((m) => Number(m[0]));
const soft = (s: number[]): number[] => {
  const e = s.map(Math.exp);
  return e.map((v) => v / e.reduce((a, b) => a + b, 0));
};

describe('the Shed Scales’ lists', () => {
  it('are A, B and C and a hard one, ten kinds each, with no problem and no answer of a kind twice', () => {
    expect(lists.map((l) => [l.id, l.hard])).toEqual([['A', false], ['B', false], ['C', false], ['H', true]]);
    expect(kinds).toHaveLength(10);
    for (const l of lists) expect(l.problems.map((p) => p.kind)).toEqual(kinds);
    kinds.forEach((k, i) => expect(new Set(lists.map((l) => Math.abs(l.problems[i]!.answer).toFixed(3))).size, k).toBe(lists.length));
    const texts = lists.flatMap((l) => l.problems.map((p) => p.text));
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('for any seed: the rounded answer passes, every slip fails and is named, and the decimals are asked for', () => {
    const drawn = Array.from({ length: 60 }, (_, seed) => generateTablets({ ...TITAN_TABLETS, seed }, TRANSFORMER_PROBLEMS)).flat();
    for (const p of [...lists, ...drawn].flatMap((l) => l.problems)) {
      expect(isRight(p, parseAnswer(p.answer.toFixed(p.decimals))), p.text).toBe(true);
      expect(Object.is(p.answer, -0), p.text).toBe(false);
      expect(p.slips.length, p.text).toBeGreaterThan(0);
      for (const s of p.slips) expect(slipOf(p, s.value), `${p.text} ${s.note}`).toBe(s);
      if (p.decimals === 0) expect(Number.isInteger(p.answer), p.text).toBe(true);
      else expect(p.text).toContain('(three decimals)');
    }
  });

  it('answers agree with the problem as printed, worked out again from its text', () => {
    for (const l of lists.filter((x) => !x.hard)) {
      const by = Object.fromEntries(l.problems.map((p) => [p.kind, p]));
      const nth = (s: string, re: RegExp) => Number(re.exec(s)![1]) - 1;
      {
        const { text, answer } = by.softmaxLoss!;
        const o = nums(/\(([^)]*)\)/.exec(text)![0]);
        expect(-Math.log(soft(o)[nth(text, /right class is the (\d)/)]!)).toBeCloseTo(answer, 5);
      }
      {
        const { text, answer } = by.outputWeight!;
        const h = nums(/h = \(([^)]*)\)/.exec(text)![1]!);
        const [y, i, j] = [nth(text, /right class is the (\d)/), nth(text, /row (\d)/), nth(text, /column (\d)/)];
        expect((soft(h)[i]! - (i === y ? 1 : 0)) * h[j]!).toBeCloseTo(answer, 5);
      }
      {
        const { text, answer } = by.attentionWeight!;
        const root = Math.sqrt(nums(/d = (\d+)/.exec(text)![1]!)[0]!);
        const s = nums(/products \(([^)]*)\)/.exec(text)![1]!);
        expect(soft(s.map((v) => v / root))[nth(text, /on the (\d)/)]!).toBeCloseTo(answer, 5);
      }
      {
        const { text, answer } = by.maskedWeight!;
        const s = nums(/are \(([^)]*)\)/.exec(text)![1]!).slice(0, nth(text, /the (\d)\w+ one asks/) + 1);
        expect(soft(s)[nth(text, /weight on the (\d)/)]!).toBeCloseTo(answer, 5);
      }
    }
  });

  it('turns a ReLU off in one of A, B and C, so 0 is neither always nor never the answer', () => {
    const gates = lists.filter((l) => !l.hard).map((l) => l.problems.find((p) => p.kind === 'gate')!.answer);
    expect(gates.filter((g) => g === 0)).toHaveLength(1);
  });

  it('counts the whole block as the trial’s own count does', () => {
    const p = lists.at(-1)!.problems.find((x) => x.kind === 'parameters')!;
    const C = Number(/C = (\d+)/.exec(p.text)![1]);
    const total = (L: number) => gptParams({ B: 1, T: 8, C, h: 4, L, V: 65 } as Parameters<typeof gptParams>[0]).reduce((s, x) => s + x.n, 0);
    expect(p.answer).toBe(total(2) - total(1));
  });
});

describe('the Shed Scales’ panel', () => {
  it('names where every kind was taught, in its own name', () => {
    expect(scales.kinds.map((k) => k.kind)).toEqual(kinds);
    for (const k of scales.kinds) expect(k.taught).toMatch(/Shrine|Tree|Trial/);
    expect(scales.minutes).toBe(25);
    const list = lists[0]!;
    const answers = Object.fromEntries(list.problems.map((p) => [p.id, String(p.answer)]));
    delete answers['a-gate'];
    expect(evidenceLine(list, markList(list, answers), 60000, label, scales.title)).toBe('Shed Scales, List A: 9/10 in 1 min; missed blame through a ReLU; each redone on paper.');
  });

  it('asks the tutor for this world’s problems, and leaves the Guardian’s lists and prompt alone', () => {
    const t = tabletsPrompt([], { subject: scales.subject!, kinds: scales.kinds.map((k) => k.label) });
    expect(t).toContain('You are my tutor for how a transformer computes and learns, by hand.');
    expect(t).toContain('the size of the scores and a parameter count.');
    expect(tabletsPrompt([])).toContain('You are my tutor for the mathematics behind machine learning.');
    for (const l of GUARDIAN_DATA.tablets) expect(l.problems.map((p) => p.kind)).toEqual([...PROBLEM_KINDS]);
    expect(STUDY_KITS['w1-guardian']!.tablets!.title).toBeUndefined();
  });
});
