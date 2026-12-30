import { describe, expect, it } from 'vitest';

import { CARAVAN_DATA } from '../content/caravanData.data';
import { STUDY_KITS } from '../content/studyKits';
import { cupBand, drawAt, favouriteBand, nucleusSize, softmax, varietyBand } from './sampling';
import { mulberry32 } from './stats';

/** How the next token is drawn, and what the Dice Rug says about GPT-2's recorded scores (ADR 0037). */
const rng = mulberry32(37);
const lists = Array.from({ length: 200 }, () => Array.from({ length: 2 + Math.floor(rng() * 12) }, () => rng() * 20 - 10));

describe('a softmax with a temperature', () => {
  it('sums to 1, and never changes the order', () => {
    for (const z of lists)
      for (const t of [0.05, 0.5, 1, 2, 10]) {
        const p = softmax(z, t);
        expect(p.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 10);
        z.forEach((a, i) => z.forEach((b, j) => a > b && expect(p[i]!).toBeGreaterThanOrEqual(p[j]!)));
      }
  });

  it('gives the favourite less as the temperature rises, nears an argmax as it falls, and refuses 0', () => {
    for (const z of lists) {
      const top = [0.1, 0.5, 1, 2, 5].map((t) => Math.max(...softmax(z, t)));
      for (let i = 1; i < top.length; i++) expect(top[i]!).toBeLessThanOrEqual(top[i - 1]! + 1e-12);
    }
    expect(softmax([2, 1, 0], 0.01)[0]).toBeCloseTo(1, 10);
    expect(() => softmax([2, 1], 0)).toThrow('argmax');
  });

  it('does not overflow, and ignores a constant added to every score', () => {
    expect(softmax([1000, 999], 1)[0]).toBeCloseTo(1 / (1 + Math.exp(-1)), 10);
    for (const z of lists.slice(0, 20)) softmax(z.map((v) => v + 100), 1).forEach((v, i) => expect(v).toBeCloseTo(softmax(z, 1)[i]!, 9));
  });
});

describe('top-p', () => {
  it('keeps the smallest group that reaches p', () => {
    for (const z of lists) {
      const p = softmax(z, 1).sort((a, b) => b - a);
      for (const cut of [0.1, 0.5, 0.9]) {
        const n = nucleusSize(p, cut);
        const sum = (k: number) => p.slice(0, k).reduce((s, v) => s + v, 0);
        expect(sum(n)).toBeGreaterThanOrEqual(cut);
        expect(sum(n - 1)).toBeLessThan(cut);
      }
      expect(nucleusSize(p, 1)).toBe(p.length);
    }
  });

  it('draws only from the cup, in proportion to the chances', () => {
    const p = [0.6, 0.25, 0.1, 0.05];
    const seen = [0, 0, 0, 0];
    const N = 20000;
    for (let i = 0; i < N; i++) seen[drawAt(p, 0.8, rng())]!++;
    expect(seen.slice(2)).toEqual([0, 0]);
    expect(seen[0]! / N).toBeCloseTo(0.6 / 0.85, 1);
    expect([drawAt(p, 1, 0), drawAt(p, 1, 0.9999999)]).toEqual([0, 3]);
  });
});

describe('the Dice Rug’s recorded sentences', () => {
  const dice = STUDY_KITS['w3-camp']!.dice!;
  const of = (id: string) => CARAVAN_DATA.sentences.find((x) => x.id === id)!;
  const at = (id: string, t: number) => of(id).settings.find((x) => x.temperature === t)!;
  const cup = (id: string, t: number, p: number) => at(id, t).cups.find((c) => c.topP === p)!;
  const pc = (v: number) => `${(100 * v).toFixed(1)}%`;

  it('hold every chance, in order, at every temperature', () => {
    for (const x of CARAVAN_DATA.sentences)
      for (const s of x.settings) {
        expect(s.chances.reduce((a, b) => a + b, 0) + s.rest, `${x.id} at ${s.temperature}`).toBeCloseTo(1, 3);
        for (let i = 1; i < s.chances.length; i++) expect(s.chances[i]!).toBeLessThanOrEqual(s.chances[i - 1]!);
        for (const c of s.cups) expect(c.rolls).toHaveLength(10);
        // The cup's size agrees with the chances shown, whenever those are enough to reach p.
        for (const c of s.cups.filter((y) => y.topP < 1 && s.chances.reduce((a, b) => a + b, 0) >= y.topP)) expect(nucleusSize(s.chances, c.topP)).toBe(c.size);
        // A small cup lets nothing else out.
        for (const c of s.cups.filter((y) => y.size <= x.tokens.length)) for (const r of c.rolls) expect(x.tokens.slice(0, c.size)).toContain(r);
      }
  });

  it('say what the answers say', () => {
    for (const [id, name] of [['certain', 'America'], ['favourite', 'door'], ['open', 'full']] as const) {
      expect(of(id).tokens[0]).toBe(` ${name}`);
      for (const part of [`“${name}”`, pc(at(id, 1).chances[0]!), pc(at(id, 1.5).chances[0]!)]) expect(dice.answers.heat![id], id).toContain(part);
    }
    expect(1 / at('favourite', 1.5).chances[0]!).toBeCloseTo(16.5, 0);
    expect(['certain', 'favourite', 'open'].map((id) => cup(id, 1, 0.9).size)).toEqual([1, 845, 850]);
    expect(dice.answers.cup!.favourite).toContain('845');
    expect(dice.answers.cup!.open).toContain('850');
    const plain = (id: string) => cup(id, 1, 1).rolls;
    expect(['certain', 'favourite', 'open'].map((id) => new Set(plain(id)).size)).toEqual([1, 6, 9]);
    expect(plain('favourite').filter((r) => r === ' door')).toHaveLength(4);
    expect(at('certain', 1).chances[0]! ** 10).toBeCloseTo(0.7, 1);
    for (const id of ['certain', 'favourite', 'open']) {
      expect(at(id, 2).rest, id).toBeGreaterThan(0.8);
      expect(cup(id, 2, 0.9).size, id).toBeGreaterThan(10000);
    }
  });

  it('do not give the same answer to every guess', () => {
    const ids = CARAVAN_DATA.sentences.map((x) => x.id);
    expect(ids.map((id) => favouriteBand(at(id, 1.5).chances[0]!))).toEqual(['middle', 'low', 'low']);
    expect(ids.map((id) => cupBand(cup(id, 1, 0.9).size))).toEqual(['low', 'high', 'high']);
    expect(ids.map((id) => varietyBand(new Set(cup(id, 1, 1).rolls).size))).toEqual(['low', 'high', 'high']);
  });
});
