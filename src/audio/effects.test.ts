import { describe, expect, it } from 'vitest';

import type { BossAttempt, Outcome } from '../domain/journal';
import { HeroController, STEP_MS } from '../engine/hero';
import { fakeContext } from './testing';
import { effectFor, EffectsPlayer, STEP_GAP } from './effects';
import { MusicPlayer } from './music';
import { EFFECT_IDS, effectSeconds, renderEffect, SFX } from './sfx';

const RATE = 16000;
const QUICK = new Set(['tick', 'open', 'close', 'denied', 'toggle', 'stepDirt', 'stepWood', 'stepStone', 'door', 'point', 'check']);

describe('the effects', () => {
  for (const id of EFFECT_IDS) {
    it(`renders “${id}” short, at its peak, deterministic and centred`, () => {
      const e = SFX[id];
      expect(e.id).toBe(id);
      const out = renderEffect(e, RATE);
      expect(out.length).toBe(Math.ceil(effectSeconds(e) * RATE));
      // The interface and the map are quick; fanfares ring on, their room included.
      expect(effectSeconds(e)).toBeLessThan(QUICK.has(id) ? 0.6 : 2.5);
      let peak = 0;
      let sum = 0;
      for (const s of out) {
        expect(Number.isFinite(s)).toBe(true);
        peak = Math.max(peak, Math.abs(s));
        sum += s;
      }
      expect(peak).toBeCloseTo(e.peak, 5);
      expect(peak).toBeLessThan(1);
      // No offset: the DC blocker keeps the effect centred.
      expect(Math.abs(sum / out.length)).toBeLessThan(0.01);
      // It ends in silence, so it never clicks off.
      expect(Math.abs(out.at(-1)!)).toBe(0);
      expect(renderEffect(e, RATE).every((s, i) => s === out[i])).toBe(true);
    });
  }
});

const nothing: Outcome = { xp: 0, levelUp: null, completed: [], mastered: [], unlocked: [], worldsOpened: [], boss: null, skill: null, items: [] };
const attempt = (passed: boolean) => ({ passed }) as BossAttempt;

describe('the effect of an outcome', () => {
  it('plays only the most important: boss, world, level, mastery, item, completion, unlock, evidence', () => {
    const all: Outcome = {
      xp: 40,
      levelUp: { level: 3 } as Outcome['levelUp'],
      completed: ['a'],
      mastered: ['a'],
      unlocked: ['b'],
      worldsOpened: ['w2'],
      boss: attempt(true),
      skill: { id: 's', level: 'bronze' } as Outcome['skill'],
      items: ['relic'],
    };
    const order: [Partial<Outcome>, string][] = [
      [{}, 'bossWin'],
      [{ boss: null }, 'worldOpen'],
      [{ boss: null, worldsOpened: [] }, 'levelUp'],
      [{ boss: null, worldsOpened: [], levelUp: null }, 'mastery'],
      [{ boss: null, worldsOpened: [], levelUp: null, skill: null, mastered: [] }, 'item'],
      [{ boss: null, worldsOpened: [], levelUp: null, skill: null, mastered: [], items: [] }, 'complete'],
      [{ boss: null, worldsOpened: [], levelUp: null, skill: null, mastered: [], items: [], completed: [] }, 'unlock'],
      [{ boss: null, worldsOpened: [], levelUp: null, skill: null, mastered: [], items: [], completed: [], unlocked: [] }, 'evidence'],
    ];
    for (const [change, effect] of order) expect(effectFor({ ...all, ...change })).toBe(effect);
    expect(effectFor({ ...nothing, boss: attempt(false), xp: 10 })).toBe('bossNotYet');
    // A check earns nothing (ADR 0016): it is stamped. Starting a mission is quiet.
    expect(effectFor(nothing, 'markCheck')).toBe('check');
    expect(effectFor(nothing, 'start')).toBeNull();
  });
});

describe('the effects player', () => {
  const setup = () => {
    const { ctx, log } = fakeContext();
    let t = 0;
    const music = new MusicPlayer(() => ctx as unknown as AudioContext);
    const fx = new EffectsPlayer(music, () => t);
    return { fx, music, log, ctx, at: (s: number) => (t = s) };
  };

  it('is silent before the first gesture and while effects are off', () => {
    const { fx, music } = setup();
    expect(fx.play('open')).toBe(false);
    music.unlock();
    expect(fx.play('open')).toBe(true);
    fx.enable(false);
    expect(fx.play('close')).toBe(false);
    expect(fx.played).toEqual(['open']);
  });

  it('never plays one effect twice in a moment, and footsteps at most about four a second', () => {
    const { fx, music, at } = setup();
    music.unlock();
    expect(fx.play('point')).toBe(true);
    expect(fx.play('point')).toBe(false);
    at(0.1);
    expect(fx.play('point')).toBe(true);
    // Footsteps share one limit, whatever the floor.
    expect(fx.step('dirt')).toBe(true);
    at(0.2);
    expect(fx.step('wood')).toBe(false);
    at(0.35);
    expect(fx.step('stone')).toBe(true);
    expect(1 / STEP_GAP).toBeLessThanOrEqual(4.2);
    // The hero's stride is slower than the limit, so a walk is heard step by step.
    expect(STEP_MS / 1000).toBeGreaterThanOrEqual(STEP_GAP);
    // The sound board skips the limits.
    expect(fx.play('point', { force: true })).toBe(true);
  });

  it('lets a button’s tick give way to the richer effect its click set off', async () => {
    const { fx, music } = setup();
    music.unlock();
    fx.tick();
    fx.play('door');
    await new Promise((ok) => setTimeout(ok, 5));
    expect(fx.played).toEqual(['door']);
    fx.tick();
    await new Promise((ok) => setTimeout(ok, 5));
    expect(fx.played).toEqual(['door', 'tick']);
  });

  it('dips the music under a fanfare', () => {
    const { fx, music, log } = setup();
    music.unlock();
    fx.play('evidence');
    expect(log.some((l) => l.startsWith('gain1 target'))).toBe(false);
    fx.play('levelUp');
    expect(log.filter((l) => l.startsWith('gain1 target'))).toHaveLength(2);
  });
});

describe('the explorer’s footsteps', () => {
  it('steps while walking or steered, never while standing', () => {
    const h = new HeroController({ x: 0, y: 0 }, 0.01);
    let steps = 0;
    h.onStep = () => steps++;
    h.update(1000);
    expect(steps).toBe(0);
    h.walk([{ x: 100, y: 0 }]);
    for (let i = 0; i < 100; i++) h.update(10);
    // One second of walking: the first step soon after setting off, then one every STEP_MS.
    expect(steps).toBe(Math.floor((1000 + STEP_MS * 0.6) / STEP_MS));
    h.halt();
    const before = steps;
    h.update(1000);
    expect(steps).toBe(before);
  });
});
