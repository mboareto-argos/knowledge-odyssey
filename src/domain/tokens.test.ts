import { describe, expect, it } from 'vitest';

import { analogy, cosine, decode, dot, encode, mergePair, oneHotTimes, rank, split, train, trainText, trainWords, utf8 } from './tokens';

/** The Merge Loom's corpus (proposal §8.1). */
const CORPUS = [
  ['word', 6],
  ['words', 4],
  ['weave', 5],
  ['weaver', 4],
  ['weaving', 3],
  ['woven', 3],
] as const;
const SENTENCE = 'the weaver wove the words, and the words wove the weaver';

/** The Spore Field's toy table (proposal §8.2): light, water, size, plural. */
const WORDS = ['lantern', 'lanterns', 'ember', 'embers', 'river', 'rivers', 'pebble', 'pebbles'];
const TABLE = [
  [4, 0, 1, 0],
  [4, 0, 1, 3],
  [3, 0, -1, 0],
  [3, 0, -1, 3],
  [0, 4, 2, 0],
  [0, 4, 2, 3],
  [0, 1, -2, 0],
  [0, 1, -2, 3],
];
const at = (w: string) => TABLE[WORDS.indexOf(w)]!;

/** A small seeded generator, so the properties run on the same texts every time. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
const ALPHABET = [...'abcde ação, 🍄ñ'];
const texts = (n: number, seed = 7) => {
  const r = rng(seed);
  return Array.from({ length: n }, () => Array.from({ length: 4 + Math.floor(r() * 40) }, () => ALPHABET[Math.floor(r() * ALPHABET.length)]!).join(''));
};

describe('text is bytes', () => {
  it('counts the bytes of word, ação and the mushroom as the Merge Loom says', () => {
    expect(utf8('word')).toEqual([119, 111, 114, 100]);
    expect(utf8('ação')).toEqual([97, 195, 167, 195, 163, 111]);
    expect(utf8('🍄')).toEqual([240, 159, 141, 132]);
    expect(utf8(SENTENCE)).toHaveLength(56);
  });
});

describe('BPE on the Merge Loom’s corpus', () => {
  const { merges } = trainWords(CORPUS, 8);

  it('starts from 129 symbols and makes the eight merges of §8.1, ties going to the pair met first', () => {
    expect(CORPUS.reduce((t, [w, c]) => t + w.length * c, 0)).toBe(129);
    expect(merges.map((m) => [m.pair.join('+'), m.count, m.tokens])).toEqual([
      ['w+o', 13, 116],
      ['w+e', 12, 104],
      ['we+a', 12, 92],
      ['wea+v', 12, 80],
      ['wo+r', 10, 70],
      ['wor+d', 10, 60],
      ['weav+e', 9, 51],
      ['word+s', 4, 47],
    ]);
    expect(merges[1]!.ties.map((t) => t.join(''))).toEqual(['ea', 'av', 've']);
    expect(merges[2]!.ties.map((t) => t.join(''))).toEqual(['av', 've']);
    expect(merges[3]!.ties.map((t) => t.join(''))).toEqual(['ve']);
    expect(merges[4]!.ties.map((t) => t.join(''))).toEqual(['rd']);
    expect(merges[7]!.ties.map((t) => t.join(''))).toEqual(['weaver']);
    expect(merges[0]!.ties.map((t) => t.join(''))).toEqual([]);
  });

  it('leaves the corpus as word, words, weave, weave·r, weav·i·n·g and wo·v·e·n', () => {
    expect(CORPUS.map(([w]) => encode(w, merges).join('·'))).toEqual(['word', 'words', 'weave', 'weave·r', 'weav·i·n·g', 'wo·v·e·n']);
  });

  it('encodes words it never saw from threads it knows', () => {
    expect(['weavers', 'sword', 'waver', 'rewoven'].map((w) => encode(w, merges).join('·'))).toEqual(['weave·r·s', 's·word', 'w·a·v·e·r', 'r·e·wo·v·e·n']);
  });

  it('gives a different encoding when the merges are applied out of order', () => {
    expect(encode('words', [...merges].reverse()).join('·')).not.toBe(encode('words', merges).join('·'));
  });
});

describe('the split before merging', () => {
  it('without a split, the fourth merge of the sentence crosses a space: "the w"', () => {
    const { merges } = trainText(SENTENCE, 4, false);
    expect(merges[0]!.pair.join('')).toBe('e ');
    expect(merges[0]!.count).toBe(6);
    expect(merges[3]!.pair.join('')).toBe('the w');
  });

  it('with the split, no token ever holds a space after a letter', () => {
    const { merges } = trainText(SENTENCE, 20, true);
    for (const m of merges) expect(m.pair.join('')).not.toMatch(/\S\s/);
  });

  it('splits into pieces that join back to the text', () => {
    expect(split(SENTENCE).slice(0, 4)).toEqual(['the', ' weaver', ' wove', ' the']);
    for (const t of texts(200)) expect(split(t).join('')).toBe(t);
  });
});

describe('properties of BPE', () => {
  it('decode(encode(t)) gives t back, accents and emojis included', () => {
    const { merges } = trainWords(CORPUS, 8);
    for (const t of [...texts(300), 'ação 🍄 weavers', '']) expect(decode(encode(t, merges))).toBe(t);
    const own = trainText(texts(1, 3)[0]!.repeat(5), 12, false).merges;
    for (const t of texts(300, 11)) expect(decode(encode(t, own))).toBe(t);
  });

  it('each merge shortens the sequences by exactly the replacements it makes, never more than the pair’s count', () => {
    for (const t of texts(60, 5)) {
      const { merges, steps } = train([[[...t], 1]], 10);
      merges.forEach((m, i) => {
        const before = steps[i]!.reduce((n, [s]) => n + s.length, 0);
        const replaced = steps[i]!.reduce((n, [s]) => n + (s.length - mergePair(s, m.pair).length), 0);
        expect(m.tokens).toBe(before - replaced);
        expect(replaced).toBeGreaterThanOrEqual(1);
        expect(replaced).toBeLessThanOrEqual(m.count);
      });
    }
  });

  it('on the corpus, with no pair overlapping itself, each merge shortens it by exactly its count', () => {
    const { merges } = trainWords(CORPUS, 8);
    merges.reduce((before, m) => (expect(before - m.tokens).toBe(m.count), m.tokens), 129);
  });

  it('counts overlapping pairs but replaces them left to right: "aaa" counts aa twice and merges it once', () => {
    const { merges } = train([[[...'aaab'], 1], [[...'aaab'], 1]], 1);
    expect(merges[0]!.count).toBe(4);
    expect(merges[0]!.tokens).toBe(6);
  });
});

describe('the Spore Field', () => {
  it('a one-hot id times the table is the row it picks', () => {
    expect(oneHotTimes(2, TABLE)).toEqual([3, 0, -1, 0]);
    TABLE.forEach((row, i) => expect(oneHotTimes(i, TABLE)).toEqual(row));
  });

  it('ranks lantern’s neighbours by cosine and by dot product as §8.2 says', () => {
    const others = WORDS.filter((w) => w !== 'lantern');
    const byCos = rank(at('lantern'), WORDS, TABLE, 'cosine', ['lantern']);
    expect(byCos.slice(0, 3).map((r) => [r.word, r.score.toFixed(3)])).toEqual([
      ['ember', '0.844'],
      ['lanterns', '0.809'],
      ['embers', '0.612'],
    ]);
    const byDot = rank(at('lantern'), WORDS, TABLE, 'dot', ['lantern']);
    expect(byDot.slice(0, 2).map((r) => [r.word, r.score])).toEqual([
      ['lanterns', 17],
      ['ember', 11],
    ]);
    expect(byCos).toHaveLength(others.length);
  });

  it('cosine never changes when a vector is scaled; the dot product does', () => {
    const r = rng(1);
    for (let k = 0; k < 100; k++) {
      const a = [r() - 0.5, r() - 0.5, r() - 0.5, r() - 0.5];
      const b = [r() - 0.5, r() - 0.5, r() - 0.5, r() - 0.5];
      const s = 1 + r() * 5;
      expect(cosine(a, b.map((x) => x * s))).toBeCloseTo(cosine(a, b), 12);
      expect(dot(a, b.map((x) => x * s))).toBeCloseTo(dot(a, b) * s, 12);
      expect(Math.abs(cosine(a, b))).toBeLessThanOrEqual(1 + 1e-12);
    }
  });

  it('lanterns − lantern + river is exactly rivers', () => {
    const v = analogy(at('lantern'), at('lanterns'), at('river'));
    expect(v).toEqual([0, 4, 2, 3]);
    const best = rank(v, WORDS, TABLE, 'cosine')[0]!;
    expect(best.word).toBe('rivers');
    expect(best.score).toBeCloseTo(1, 12);
  });

  it('river − lantern + ember finds river itself, unless the question’s words are left out', () => {
    const v = analogy(at('lantern'), at('river'), at('ember'));
    expect(v).toEqual([-1, 4, 0, 0]);
    const all = rank(v, WORDS, TABLE, 'cosine');
    expect([all[0]!.word, all[0]!.score.toFixed(3)]).toEqual(['river', '0.868']);
    const out = rank(v, WORDS, TABLE, 'cosine', ['lantern', 'river', 'ember']);
    expect([out[0]!.word, out[0]!.score.toFixed(3)]).toEqual(['rivers', '0.721']);
    expect(out.find((r) => r.word === 'pebble')!.score.toFixed(3)).toBe('0.434');
  });
});
