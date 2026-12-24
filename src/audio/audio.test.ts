import { describe, expect, it } from 'vitest';

import { themeFor } from '../app/opening/Sound';
import { EFFECTS_GAIN, FANFARE_GAIN, family, MUSIC_GAIN, MusicPlayer, overworldTrack, RESUME_WITHIN, trackTheme } from './music';
import { loopSeconds, midi, overworldWith, scaleAt, THEMES } from './score';
import { anyHeard, effectsOn, musicOn, readSound, SOUND_DEFAULT, soundState, toggleMute } from './sound';
import { envelope, pluck, renderTheme, VOICES, wav } from './synth';
import { fakeContext } from './testing';

const RATE = 11025;

describe('the score', () => {
  it('reads note names', () => {
    expect([midi('C4'), midi('A4'), midi('Bb1'), midi('C#5')]).toEqual([60, 69, 34, 73]);
    expect(() => midi('H2')).toThrow();
  });

  for (const t of Object.values(THEMES)) {
    it(`keeps “${t.name}” in its scale and inside its loop`, () => {
      expect(t.notes.length).toBeGreaterThan(20);
      for (const n of t.notes) {
        expect(scaleAt(t, n.at)).toContain(((n.midi % 12) + 12) % 12);
        expect(n.at).toBeGreaterThanOrEqual(0);
        expect(n.at).toBeLessThan(t.beats);
        expect(n.len).toBeGreaterThan(0);
        expect(n.vel).toBeGreaterThan(0);
        expect(n.vel).toBeLessThanOrEqual(1);
      }
      // The opening's loops are short; the overworld's passes through six worlds; a world's map and rooms sit between.
      const [lo, hi] = t.id === 'overworld' ? [50, 70] : t.id === 'title' || t.id === 'prologue' ? [25, 40] : [35, 60];
      expect(loopSeconds(t)).toBeGreaterThanOrEqual(lo);
      expect(loopSeconds(t)).toBeLessThanOrEqual(hi);
    });
  }
});

describe('the loops', () => {
  it('last a time of their own, unless one theme is a version of the other: the smoke tests know them by it', () => {
    const all = Object.values(THEMES);
    for (const a of all) for (const b of all) if (a !== b && a.versionOf !== b.id && b.versionOf !== a.id) expect(loopSeconds(a), `${a.id} and ${b.id}`).not.toBe(loopSeconds(b));
  });
});

describe('the synthesizer', () => {
  it('plucks a string in tune, dying away, the same every time', () => {
    const rate = 22050;
    for (const f of [110, 293.66, 440, 880]) {
      const y = pluck(f, rate, rate, 0.996, 0.45, 7);
      // The pitch, by autocorrelation between 0.2 and 0.4 s, refined between lags.
      const [a, b] = [Math.floor(rate * 0.2), Math.floor(rate * 0.4)];
      const corr = (lag: number) => {
        let c = 0;
        for (let i = a; i < b; i++) c += y[i]! * y[i + lag]!;
        return c;
      };
      let best = 0;
      for (let lag = Math.floor((rate / f) * 0.8); lag < (rate / f) * 1.25; lag++) if (!best || corr(lag) > corr(best)) best = lag;
      const [p, q, r] = [corr(best - 1), corr(best), corr(best + 1)];
      const heard = rate / (best + (0.5 * (p - r)) / (p - 2 * q + r));
      expect(Math.abs(1200 * Math.log2(heard / f))).toBeLessThan(2);
      const energy = (from: number) => y.slice(from, from + 2205).reduce((e, x) => e + x * x, 0);
      // Low strings ring longest: even the lowest has lost three quarters of its energy after a second.
      expect(energy(rate - 2205)).toBeLessThan(energy(0) / 4);
      expect(pluck(f, rate, rate, 0.996, 0.45, 7)).toEqual(y);
    }
  });

  it('shapes each note: up during the attack, held at the sustain, silent after the release', () => {
    const v = VOICES.pad;
    expect(envelope(v, -0.1, 2)).toBe(0);
    expect(envelope(v, v.attack / 2, 4)).toBeCloseTo(0.5);
    expect(envelope(v, v.attack + v.decay + 0.1, 4)).toBeCloseTo(v.sustain);
    expect(envelope(v, 4 + v.release + 0.01, 4)).toBe(0);
  });

  for (const t of Object.values(THEMES)) {
    it(`renders “${t.name}” as a seamless loop of the right length, peaking near 0.9`, () => {
      const out = renderTheme(t, RATE);
      expect(out.length).toBe(Math.round(loopSeconds(t) * RATE));
      let peak = 0;
      let step = 0;
      for (let i = 1; i < out.length; i++) {
        peak = Math.max(peak, Math.abs(out[i]!));
        step = Math.max(step, Math.abs(out[i]! - out[i - 1]!));
      }
      // The opening's themes are normalised to 0.9; the others have a fixed gain, set by loudness, that peaks below it.
      if (t.gain === undefined) expect(peak).toBeCloseTo(0.9, 5);
      else expect(peak).toBeGreaterThan(0.6), expect(peak).toBeLessThan(0.95);
      // Played on repeat, the jump from the last sample to the first is no bigger than the music's own steps.
      expect(Math.abs(out[0]! - out[out.length - 1]!)).toBeLessThan(step);
      // Deterministic: the same theme renders the same samples.
      expect(renderTheme(t, RATE).every((s, i) => s === out[i])).toBe(true);
    }, 30_000); // The choir and the long loops take a few seconds on a slow machine.
  }

  it('hears a locked world’s motif from afar: the same theme, quieter there and never louder elsewhere', () => {
    const t = THEMES.overworld;
    const all = renderTheme(overworldWith([1, 2, 3, 4, 5, 6]), RATE);
    const one = renderTheme(overworldWith([1]), RATE);
    expect(overworldWith([1]).notes.filter((n) => n.dim).every((n) => n.world !== 1)).toBe(true);
    expect(overworldWith([1, 2, 3, 4, 5, 6]).notes.some((n) => n.dim)).toBe(false);
    const rms = (s: Float32Array, k: number) => {
      const a = Math.round(((k * t.beats) / 6) * (60 / t.bpm) * RATE);
      const b = Math.round((((k + 1) * t.beats) / 6) * (60 / t.bpm) * RATE);
      let e = 0;
      for (let i = a; i < b; i++) e += s[i]! ** 2;
      return Math.sqrt(e / (b - a));
    };
    // World 1's phrase is about the same; every locked world's phrase is quieter (its motif muffled), the chords still there.
    expect(rms(one, 0) / rms(all, 0)).toBeGreaterThan(0.85);
    for (let k = 1; k < 6; k++) {
      expect(rms(one, k)).toBeLessThan(rms(all, k) * 0.95);
      expect(rms(one, k)).toBeGreaterThan(rms(all, k) * 0.4);
    }
    let peak = 0;
    for (const s of one) peak = Math.max(peak, Math.abs(s));
    expect(peak).toBeLessThan(0.95);
  }, 30_000);

  it('writes a mono 16-bit WAV', () => {
    const b = wav(new Float32Array([0, 1, -1, 2]), 8000);
    expect(String.fromCharCode(...b.slice(0, 4))).toBe('RIFF');
    expect(b.length).toBe(44 + 8);
    const dv = new DataView(b.buffer);
    expect([dv.getInt16(44, true), dv.getInt16(46, true), dv.getInt16(48, true), dv.getInt16(50, true)]).toEqual([0, 32767, -32767, 32767]);
  });
});

describe('the sound setting', () => {
  it('migrates the opening’s three states (on → everything, voice → music off, off → muted) and drops the old Voice switch', () => {
    expect(readSound('on')).toEqual(SOUND_DEFAULT);
    expect(readSound('voice')).toEqual({ ...SOUND_DEFAULT, music: false });
    expect(readSound({ music: false, effects: true, voice: true, volume: 0.5, muted: false })).toEqual({ music: false, effects: true, volume: 0.5, muted: false });
    expect(readSound('off')).toEqual({ ...SOUND_DEFAULT, muted: true });
    expect(readSound('loud')).toEqual(SOUND_DEFAULT);
    expect(readSound(undefined)).toEqual(SOUND_DEFAULT);
    // A damaged field keeps its default; the volume stays within 0–1.
    expect(readSound({ music: false, effects: 'yes', volume: 3 })).toEqual({ ...SOUND_DEFAULT, music: false, volume: 1 });
    expect(readSound({ volume: -1, muted: true })).toEqual({ ...SOUND_DEFAULT, volume: 0, muted: true });
  });

  it('hears each kind only when it is on, unmuted and with some volume', () => {
    const s = { ...SOUND_DEFAULT, effects: false };
    expect([musicOn(s), effectsOn(s)]).toEqual([true, false]);
    expect(anyHeard({ ...s, muted: true })).toBe(false);
    expect(anyHeard({ ...s, volume: 0 })).toBe(false);
    expect([SOUND_DEFAULT, { ...SOUND_DEFAULT, music: false }, { ...SOUND_DEFAULT, muted: true }].map(soundState)).toEqual(['on', 'on', 'off']);
  });

  it('mutes and unmutes without losing the switches; unmuting silence brings everything back', () => {
    const s = { ...SOUND_DEFAULT, music: false, volume: 0.4 };
    expect(toggleMute(s)).toEqual({ ...s, muted: true });
    expect(toggleMute(toggleMute(s))).toEqual(s);
    expect(toggleMute({ ...SOUND_DEFAULT, music: false, effects: false })).toEqual(SOUND_DEFAULT);
    expect(toggleMute({ ...SOUND_DEFAULT, volume: 0 })).toEqual(SOUND_DEFAULT);
  });

  it('plays the journal under the Chronicler’s pages and the title’s theme elsewhere', () => {
    expect((['title', 'confirm', 'prologue', 'name', 'written', 'guide'] as const).map(themeFor)).toEqual(['title', 'title', 'prologue', 'title', 'prologue', 'title']);
  });
});

const settle = async (p: MusicPlayer, id: string | null) => {
  for (let i = 0; i < 400 && p.current !== id; i++) await new Promise((ok) => setTimeout(ok, 10));
};

describe('the music player', () => {
  it('stays silent until the first gesture, then loops, cross-fades and fades out', async () => {
    const { ctx, log } = fakeContext();
    let made = 0;
    const p = new MusicPlayer(() => (made++, ctx as unknown as AudioContext));
    p.want('title');
    await new Promise((ok) => setTimeout(ok, 20));
    expect(made).toBe(0);
    expect(p.current).toBeNull();

    p.unlock();
    await settle(p, 'title');
    expect(p.current).toBe('title');
    expect(made).toBe(1);
    expect(log).toContain('start loop=true at 0 offset 0');
    // The mix comes first (volume, music, effects); the theme's own gain fades in from silence.
    expect(MUSIC_GAIN).toBeCloseTo(0.126, 3);
    expect(log).toContain('gain3 set 0@0');
    expect(log).toContain('gain3 ramp 1@1.5');

    ctx.currentTime = 10;
    p.want('prologue');
    await settle(p, 'prologue');
    expect(log).toContain('gain3 ramp 0@11.5');
    expect(log).toContain('stop@11.55');
    expect(log).toContain('gain4 ramp 1@11.5');

    p.visible(false);
    p.visible(true);
    await new Promise((ok) => setTimeout(ok, 0));
    expect(log.slice(-2)).toEqual(['suspend', 'resume']);

    p.want(null);
    await settle(p, null);
    expect(p.current).toBeNull();
    expect(log).toContain('gain4 ramp 0@11.5');
    expect(made).toBe(1);
  }, 30_000);

  it('makes the context on the first gesture, and wakes it on each later one', async () => {
    const { ctx, log } = fakeContext();
    let made = 0;
    const p = new MusicPlayer(() => (made++, ctx as unknown as AudioContext));
    expect(p.ready).toBe(false);
    p.unlock();
    // Made inside the gesture, even with no theme wanted yet.
    expect(made).toBe(1);
    expect(p.ready).toBe(true);
    ctx.state = 'suspended';
    p.unlock();
    await new Promise((ok) => setTimeout(ok, 0));
    expect(log.at(-1)).toBe('resume');
    expect(made).toBe(1);
  });

  it('mixes two buses into one volume: effects at −12 dB through a limiter, the music dipped under fanfares', () => {
    const { ctx, log } = fakeContext();
    const p = new MusicPlayer(() => ctx as unknown as AudioContext);
    p.setVolume(0.5);
    expect(p.bus('effects')).toBeNull();
    p.unlock();
    expect(p.bus('effects')).not.toBeNull();
    expect(20 * Math.log10(EFFECTS_GAIN)).toBeCloseTo(-12);
    expect(20 * Math.log10(FANFARE_GAIN / MUSIC_GAIN)).toBeCloseTo(-6);
    expect(log).toContain('limiter');
    ctx.currentTime = 3;
    p.setVolume(0);
    expect(log.at(-1)).toBe('gain0 target 0.0000@3');
    p.dip(2);
    expect(log.slice(-2)).toEqual([`gain1 target ${FANFARE_GAIN.toFixed(4)}@3`, `gain1 target ${MUSIC_GAIN.toFixed(4)}@5`]);
  });

  it('names the overworld’s versions by the worlds open, and plays each from its score', () => {
    expect(overworldTrack([1, 2, 3, 4, 5, 6])).toBe('overworld');
    expect(overworldTrack([3, 1, 1])).toBe('overworld:13');
    expect(overworldTrack([])).toBe('overworld:');
    expect(trackTheme('title')).toBe(THEMES.title);
    expect(trackTheme('overworld')).toBe(THEMES.overworld);
    const dim = trackTheme('overworld:12').notes.filter((n) => n.dim);
    expect(dim.length).toBeGreaterThan(0);
    expect(dim.every((n) => n.world! > 2)).toBe(true);
  });

  it('follows another version of the overworld at the same point of the loop, and keeps only the one playing', async () => {
    const { ctx, log } = fakeContext();
    const p = new MusicPlayer(() => ctx as unknown as AudioContext);
    p.unlock();
    // Rendered ahead under the title, and still there once the title plays.
    p.want('title');
    p.preload('overworld:1');
    await settle(p, 'title');
    const buffers = (p as unknown as { buffers: Map<string, unknown> }).buffers;
    expect(buffers.has('overworld:1')).toBe(true);
    ctx.currentTime = 0;
    p.want('overworld:1');
    await settle(p, 'overworld:1');
    expect(log).toContain('start loop=true at 0 offset 0');
    // A world opens 70 s in: the new version starts 10 s into its 60 s loop.
    ctx.currentTime = 70;
    p.want('overworld:12');
    await settle(p, 'overworld:12');
    expect(log.at(-1)).toBe('start loop=true at 70 offset 10');
    // Only the loop playing is kept: the version it took over from, and the title left before, are freed.
    expect(buffers.has('overworld:1')).toBe(false);
    expect(buffers.has('title')).toBe(false);
  }, 20_000);

  it('follows a guardian’s room with its fight at the same point, back again when it ends, keeping both', async () => {
    const { ctx, log } = fakeContext();
    const p = new MusicPlayer(() => ctx as unknown as AudioContext);
    const buffers = (p as unknown as { buffers: Map<string, unknown> }).buffers;
    expect(family('guardianFight1')).toBe('guardian1');
    expect(family('hydra2')).toBe('titan2');
    // One follows the other at the same point only if their loops are the same length.
    for (const t of Object.values(THEMES)) if (t.versionOf) expect(loopSeconds(t), t.id).toBe(loopSeconds(THEMES[t.versionOf as keyof typeof THEMES]));
    expect(family('overworld:12')).toBe('overworld');
    p.unlock();
    ctx.currentTime = 0;
    p.want('guardian1');
    p.preload('guardianFight1');
    await settle(p, 'guardian1');
    ctx.currentTime = 10;
    p.want('guardianFight1');
    await settle(p, 'guardianFight1');
    expect(log.at(-1)).toBe('start loop=true at 10 offset 10');
    // The fight ends 30 s later: the room carries on from where the fight is, not from where it was left.
    ctx.currentTime = 40;
    p.want('guardian1');
    await settle(p, 'guardian1');
    expect(log.at(-1)).toBe('start loop=true at 40 offset 40');
    expect([...buffers.keys()].sort()).toEqual(['guardian1', 'guardianFight1']);
  }, 30_000);

  it('picks a loop left a moment ago up where it was, and starts one left long ago from the top', async () => {
    const { ctx, log } = fakeContext();
    const p = new MusicPlayer(() => ctx as unknown as AudioContext);
    const buffers = (p as unknown as { buffers: Map<string, unknown> }).buffers;
    p.unlock();
    ctx.currentTime = 0;
    p.want('world1');
    await settle(p, 'world1');
    // Into the camp 20 s in: the camp starts from its top, and the map is kept for the way out.
    ctx.currentTime = 20;
    p.want('camp1');
    await settle(p, 'camp1');
    expect(log.at(-1)).toBe('start loop=true at 20 offset 0');
    expect(buffers.has('world1')).toBe(true);
    // Out after 30 s: the map carries on from where it was left (20 s into its 48 s loop).
    ctx.currentTime = 50;
    p.want('world1');
    await settle(p, 'world1');
    expect(log.at(-1)).toBe('start loop=true at 50 offset 20');
    // Back in at once: the camp picks up 30 s in.
    ctx.currentTime = 55;
    p.want('camp1');
    await settle(p, 'camp1');
    expect(log.at(-1)).toBe('start loop=true at 55 offset 30');
    // Out to the overworld: the map is freed, the camp kept as the one just left.
    ctx.currentTime = 60;
    p.want('overworld:1');
    await settle(p, 'overworld:1');
    expect([...buffers.keys()].sort()).toEqual(['camp1', 'overworld:1']);
    // The camp again, long after: from the top.
    ctx.currentTime = 60 + RESUME_WITHIN;
    p.want('camp1');
    await settle(p, 'camp1');
    expect(log.at(-1)).toBe(`start loop=true at ${60 + RESUME_WITHIN} offset 0`);
  }, 30_000);

  it('does nothing without an AudioContext', async () => {
    const p = new MusicPlayer(() => null);
    p.unlock();
    expect(p.ready).toBe(false);
    p.want('title');
    p.visible(false);
    await new Promise((ok) => setTimeout(ok, 20));
    expect(p.current).toBeNull();
  });
});
