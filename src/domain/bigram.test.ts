import { describe, expect, it } from 'vitest';

import { COUNTS, RATE, wellData } from '../../scripts/well-data';
import { WELL_DATA } from '../content/wellData.data';
import { ALPHABET, blank, countPairs, descend, foldText, mixCounts, pairGradient, pairLoss, perplexity, probabilities, total } from './bigram';

const pairs = countPairs(foldText('The owl saw it, and the moon saw the owl.'));
const some = descend(blank(), pairs, 5, RATE);
const flat = (m: readonly (readonly number[])[]) => m.flat();

describe('the letter-pair model (ADR 0035)', () => {
  it('folds a text into 27 signs and counts each pair once', () => {
    expect(foldText("Don’t — I can't!\n\nGo")).toBe('dont i cant go');
    const c = countPairs('aba b');
    expect(total(c)).toBe(4);
    expect(c[ALPHABET.indexOf('a')]![ALPHABET.indexOf('b')]).toBe(1);
    expect(c[ALPHABET.indexOf('a')]![0]).toBe(1);
  });

  it('gives every row probabilities that sum to 1', () => {
    for (const row of probabilities(some)) {
      expect(row.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
      expect(Math.min(...row)).toBeGreaterThan(0);
    }
  });

  it('starts at ln 27, a perplexity of 27, whatever the text', () => {
    expect(pairLoss(blank(), pairs)).toBeCloseTo(Math.log(27), 12);
    expect(perplexity(pairLoss(blank(), pairs))).toBeCloseTo(27, 10);
  });

  it('has the gradient that finite differences give', () => {
    const g = pairGradient(some, pairs);
    const h = 1e-5;
    for (const [i, j] of [[0, 20], [20, 8], [8, 5], [15, 3], [17, 0]] as const) {
      const nudged = (d: number) => some.map((r, a) => r.map((x, b) => (a === i && b === j ? x + d : x)));
      expect(g[i]![j]!).toBeCloseTo((pairLoss(nudged(h), pairs) - pairLoss(nudged(-h), pairs)) / (2 * h), 7);
    }
  });

  it('changes nothing at rate 0, lowers the loss otherwise, and leaves its start alone', () => {
    const before = JSON.stringify(some);
    expect(descend(some, pairs, 10, 0)).toEqual(some);
    expect(pairLoss(descend(some, pairs, 10, RATE), pairs)).toBeLessThan(pairLoss(some, pairs));
    expect(JSON.stringify(some)).toBe(before);
  });

  it('mixes by share, not by length', () => {
    const other = countPairs('zzzzzzzzzzzz');
    expect(total(mixCounts(other, pairs, 0.25))).toBeCloseTo(1, 12);
    expect(mixCounts(other, pairs, 0.25)[26]![26]).toBeCloseTo(0.25, 12);
    const zero = flat(mixCounts(other, pairs, 0));
    flat(pairs).forEach((n, i) => expect(zero[i]).toBeCloseTo(n / total(pairs), 12));
  });
});

describe('the Moonwell’s numbers', () => {
  const d = WELL_DATA;

  it('are what the generator writes', () => expect(wellData()).toEqual(d));

  it('come from counts of the size they claim', () => {
    for (const t of [...COUNTS.old.train, ...COUNTS.fresh.train]) expect(total(t.pairs)).toBe(t.letters - 1);
  });

  it('expect u after q, h after t and t after a space, each among its options', () => {
    expect(d.next.map((n) => [n.after, n.top[0]!.letter])).toEqual([['q', 'u'], ['t', 'h'], [' ', 't']]);
    for (const n of d.next) expect(n.options).toContain(n.top[0]!.letter);
  });

  it('show that depth raises the training loss, lowers the one on new text, and closes the gap', () => {
    const { rows } = d.depth;
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i]!.train).toBeGreaterThan(rows[i - 1]!.train);
      expect(rows[i]!.held).toBeLessThan(rows[i - 1]!.held);
    }
    expect(rows[0]!.held).toBeGreaterThan(d.uniform);
    expect(rows.at(-1)!.held - rows.at(-1)!.train).toBeLessThan(0.05);
  });

  it('put the trained start ahead at every step up to 30, in every cup', () => {
    for (const c of d.cups) c.tuned.forEach((p, i) => p.step <= 30 && expect(p.fresh, `${c.letters} at ${p.step}`).toBeLessThan(c.scratch[i]!.fresh));
  });

  const best = (points: (typeof d.cups)[number]['tuned']) => points.reduce((b, p) => (p.fresh < b.fresh ? p : b));

  it('make the base worth more the smaller the cup, and nothing worth pouring from the smallest', () => {
    const gain = d.cups.map((c) => best(c.scratch).fresh - best(c.tuned).fresh);
    for (let i = 1; i < gain.length; i++) expect(gain[i]).toBeLessThan(gain[i - 1]!);
    expect(gain.at(-1)).toBeLessThan(0.01);
    expect(best(d.cups[0]!.tuned).step).toBe(0);
    d.cups[0]!.tuned.slice(1).forEach((p, i) => expect(p.fresh).toBeGreaterThan(d.cups[0]!.tuned[i]!.fresh));
  });

  it('make the pour’s cup turn back early, with the head start almost gone at the end', () => {
    const c = d.cups.at(-2)!;
    expect(best(c.tuned).step).toBeLessThan(30);
    expect(c.scratch.at(-1)!.fresh - c.tuned.at(-1)!.fresh).toBeLessThan(0.02);
  });

  it('forget the old text at every pour, and less with more of it in the mix, at a price', () => {
    const c = d.cups.at(-1)!;
    for (let i = 1; i < c.tuned.length; i++) {
      expect(c.tuned[i]!.old).toBeGreaterThan(c.tuned[i - 1]!.old);
      expect(c.tuned[i]!.fresh).toBeLessThan(c.tuned[i - 1]!.fresh);
    }
    const { rows } = d.mixed;
    expect(rows[0]!.old).toBeCloseTo(c.tuned.at(-1)!.old, 5);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i]!.old).toBeLessThan(rows[i - 1]!.old);
      expect(rows[i]!.fresh).toBeGreaterThan(rows[i - 1]!.fresh);
    }
  });
});
