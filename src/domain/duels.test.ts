import { describe, expect, it } from 'vitest';

import { STUDY_KITS } from '../content/studyKits';
import { TITAN_DATA } from '../content/titanData.data';
import { outcomeOf, summarise, type DuelRun, type DuelVariant } from './duels';

/** The Duelling Heads (ADR 0036, proposal §8.2): the rule by hand, then the facts each stored claim rests on. */
const D = TITAN_DATA.duels;
const v = (name: string): DuelVariant => D.variants[name]!;
const duels = STUDY_KITS['w2-hydra']!.duels!;
const mean = (name: string) => v(name).finals.reduce((s, x) => s + x, 0) / v(name).finals.length;

describe('a duel, by hand', () => {
  const side = (...finals: number[]): DuelVariant => ({ params: 1, seconds: 1, mean: [], finals });
  it('is won only when the seeds’ ranges do not touch', () => {
    expect(outcomeOf(side(1, 2), side(3, 4))).toBe('a');
    expect(outcomeOf(side(3, 4), side(1, 2))).toBe('b');
    expect(outcomeOf(side(1, 3), side(2, 4))).toBe('tie');
    expect(outcomeOf(side(1, 2), side(2, 3))).toBe('tie');
  });

  it('averages the seeds’ curves, keeps their ends, and refuses a missing seed', () => {
    const about = { torch: 'x', device: 'cpu', steps: 100, every: 100, batch: 1, context: 1 };
    const run = (variant: string, seed: number, loss: number[], seconds: number): DuelRun => ({ variant, seed, params: 7, loss, seconds });
    const d = summarise(about, [run('a', 2, [4, 2], 9), run('a', 1, [4, 1], 5)]);
    expect(d.about.seeds).toEqual([1, 2]);
    expect(d.variants.a).toEqual({ params: 7, seconds: 9, mean: [4, 1.5], finals: [1, 2] });
    expect(() => summarise(about, [run('a', 1, [1], 1), run('b', 2, [1], 1)])).toThrow(/no run with seed/);
  });
});

describe('the recorded runs', () => {
  it('are eleven variants, three seeds each, all from near ln 65 and all but one learning', () => {
    expect(D.about).toMatchObject({ steps: 1000, every: 100, seeds: [1, 2, 3] });
    expect(Object.keys(D.variants)).toHaveLength(11);
    for (const [name, x] of Object.entries(D.variants)) {
      expect(x.finals, name).toHaveLength(3);
      expect(x.mean, name).toHaveLength(11);
      expect(Math.abs(x.mean[0]! - Math.log(65)), name).toBeLessThan(0.3);
      if (name !== 'noResiduals') expect(x.mean.at(-1)!, name).toBeLessThan(2);
    }
  });

  it('residuals: a wide gap, and a curve that is flat without them', () => {
    expect(mean('noResiduals') - mean('base')).toBeGreaterThan(1);
    expect(Math.abs(v('noResiduals').mean[1]! - v('noResiduals').mean.at(-1)!)).toBeLessThan(0.05);
  });

  it('positions: the raw waves tie with none, the scale makes them win, and then they tie with learned ones', () => {
    expect(outcomeOf(v('sinusoidal'), v('noPositions'))).toBe('tie');
    expect(outcomeOf(v('sinusoidalScaled'), v('noPositions'))).toBe('a');
    expect(outcomeOf(v('sinusoidalScaled'), v('sinusoidal'))).toBe('a');
    expect(outcomeOf(v('sinusoidalScaled'), v('base'))).toBe('tie');
  });

  it('norm: the winner turns round with the learning rate', () => {
    expect(outcomeOf(v('base'), v('postLn'))).toBe('a');
    expect(outcomeOf(v('preLnFast'), v('postLnFast'))).toBe('b');
  });

  it('heads: on equal parameters one head ends lower with every seed, by a gap smaller than any other duel’s', () => {
    expect(outcomeOf(v('oneHead'), v('base'))).toBe('a');
    expect(mean('base') - mean('oneHead')).toBeLessThan(0.03);
    for (const [x, y] of [['noResiduals', 'base'], ['postLn', 'base'], ['deep', 'wide']] as const) expect(mean(x) - mean(y)).toBeGreaterThan(0.05);
    expect(v('oneHead').params).toBe(v('base').params);
  });

  it('depth: about the same parameters, the wide one lower and faster, and both still falling', () => {
    expect(Math.abs(v('wide').params / v('deep').params - 1)).toBeLessThan(0.03);
    expect(outcomeOf(v('wide'), v('deep'))).toBe('a');
    expect(v('wide').seconds * 1.3).toBeLessThan(v('deep').seconds);
    for (const name of ['wide', 'deep']) expect(v(name).mean.at(-2)! - v(name).mean.at(-1)!, name).toBeGreaterThan(0.01);
  });
});

describe('the duels in the kit', () => {
  it('are five, change one thing a round, and ask each verdict once a duel', () => {
    expect(duels.duels.map((d) => d.id)).toEqual(['residuals', 'positions', 'norm', 'heads', 'depth']);
    for (const d of duels.duels) {
      expect(d.claims.map((c) => c.verdict).sort(), d.id).toEqual(['contradicted', 'not supported', 'supported']);
      for (const r of d.rounds) expect(r.a.variant, d.id).not.toBe(r.b.variant);
    }
    // The answers do not sit in one order that can be learned.
    expect(new Set(duels.duels.map((d) => d.claims.map((c) => c.verdict).join())).size).toBeGreaterThan(2);
  });

  it('have more than one kind of outcome, so no prediction is always right', () => {
    const first = duels.duels.map((d) => outcomeOf(v(d.rounds[0]!.a.variant), v(d.rounds[0]!.b.variant)));
    expect(new Set(first)).toEqual(new Set(['a', 'b', 'tie']));
  });
});
