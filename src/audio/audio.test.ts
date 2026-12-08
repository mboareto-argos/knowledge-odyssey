import { describe, expect, it } from 'vitest';

import { themeFor } from '../app/opening/Sound';
import { EFFECTS_GAIN, FANFARE_GAIN, DUCKED_GAIN, MUSIC_GAIN, MusicPlayer, overworldTrack, trackTheme } from './music';
import { loopSeconds, midi, overworldWith, scaleAt, THEMES } from './score';
import { anyHeard, effectsOn, musicOn, readSound, SOUND_DEFAULT, soundState, toggleMute, voiceOn } from './sound';
import { envelope, renderTheme, VOICES, wav } from './synth';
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
      // The opening's loops are short; the overworld's passes through six worlds.
      expect(loopSeconds(t)).toBeGreaterThanOrEqual(t.id === 'overworld' ? 50 : 25);
      expect(loopSeconds(t)).toBeLessThanOrEqual(t.id === 'overworld' ? 70 : 40);
    });
  }
});

describe('the synthesizer', () => {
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
      // The opening's themes are normalised to 0.9; the overworld's has a fixed gain that lands near it.
      if (t.gain === undefined) expect(peak).toBeCloseTo(0.9, 5);
      else expect(peak).toBeGreaterThan(0.75), expect(peak).toBeLessThan(0.95);
      // Played on repeat, the jump from the last sample to the first is no bigger than the music's own steps.
      expect(Math.abs(out[0]! - out[out.length - 1]!)).toBeLessThan(step);
      // Deterministic: the same theme renders the same samples.
      expect(renderTheme(t, RATE).every((s, i) => s === out[i])).toBe(true);
    });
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
  });

  it('writes a mono 16-bit WAV', () => {
    const b = wav(new Float32Array([0, 1, -1, 2]), 8000);
    expect(String.fromCharCode(...b.slice(0, 4))).toBe('RIFF');
    expect(b.length).toBe(44 + 8);
    const dv = new DataView(b.buffer);
    expect([dv.getInt16(44, true), dv.getInt16(46, true), dv.getInt16(48, true), dv.getInt16(50, true)]).toEqual([0, 32767, -32767, 32767]);
  });
});

describe('the sound setting', () => {
  it('migrates the opening’s three states: on → everything, voice → the voice alone, off → muted', () => {
    expect(readSound('on')).toEqual(SOUND_DEFAULT);
    expect(readSound('voice')).toEqual({ ...SOUND_DEFAULT, music: false, effects: false });
    expect(readSound('off')).toEqual({ ...SOUND_DEFAULT, muted: true });
    expect(readSound('loud')).toEqual(SOUND_DEFAULT);
    expect(readSound(undefined)).toEqual(SOUND_DEFAULT);
    // A damaged field keeps its default; the volume stays within 0–1.
    expect(readSound({ music: false, effects: 'yes', volume: 3 })).toEqual({ ...SOUND_DEFAULT, music: false, volume: 1 });
    expect(readSound({ volume: -1, muted: true })).toEqual({ ...SOUND_DEFAULT, volume: 0, muted: true });
  });

  it('hears each kind only when it is on, unmuted and with some volume', () => {
    const s = { ...SOUND_DEFAULT, effects: false };
    expect([musicOn(s), effectsOn(s), voiceOn(s)]).toEqual([true, false, true]);
    expect(anyHeard({ ...s, muted: true })).toBe(false);
    expect(anyHeard({ ...s, volume: 0 })).toBe(false);
    expect([SOUND_DEFAULT, { ...SOUND_DEFAULT, music: false }, { ...SOUND_DEFAULT, muted: true }].map(soundState)).toEqual(['on', 'voice', 'off']);
  });

  it('mutes and unmutes without losing the switches; unmuting silence brings everything back', () => {
    const s = { ...SOUND_DEFAULT, music: false, volume: 0.4 };
    expect(toggleMute(s)).toEqual({ ...s, muted: true });
    expect(toggleMute(toggleMute(s))).toEqual(s);
    expect(toggleMute({ ...SOUND_DEFAULT, music: false, effects: false, voice: false })).toEqual(SOUND_DEFAULT);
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
    // The mix comes first (volume, music, effects, voice); the theme's own gain fades in from silence.
    expect(MUSIC_GAIN).toBeCloseTo(0.126, 3);
    expect(log).toContain('gain4 set 0@0');
    expect(log).toContain('gain4 ramp 1@1.5');

    ctx.currentTime = 10;
    p.want('prologue');
    await settle(p, 'prologue');
    expect(log).toContain('gain4 ramp 0@11.5');
    expect(log).toContain('stop@11.55');
    expect(log).toContain('gain5 ramp 1@11.5');

    p.visible(false);
    p.visible(true);
    await new Promise((ok) => setTimeout(ok, 0));
    expect(log.slice(-2)).toEqual(['suspend', 'resume']);

    // Under the narrator the music dips to −28 dB, and comes back.
    p.duck(true);
    p.duck(false);
    expect(log.slice(-2)).toEqual([`gain1 target ${DUCKED_GAIN.toFixed(4)}@10`, `gain1 target ${MUSIC_GAIN.toFixed(4)}@10`]);
    expect(20 * Math.log10(DUCKED_GAIN)).toBeCloseTo(-28);

    p.want(null);
    await settle(p, null);
    expect(p.current).toBeNull();
    expect(log).toContain('gain5 ramp 0@11.5');
    expect(made).toBe(1);
  });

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

  it('mixes three buses into one volume: effects at −12 dB through a limiter, the music dipped under fanfares', () => {
    const { ctx, log } = fakeContext();
    const p = new MusicPlayer(() => ctx as unknown as AudioContext);
    p.setVolume(0.5);
    expect(p.bus('effects')).toBeNull();
    p.unlock();
    expect(p.bus('effects')).not.toBeNull();
    expect(p.bus('voice')).not.toBeNull();
    expect(20 * Math.log10(EFFECTS_GAIN)).toBeCloseTo(-12);
    expect(20 * Math.log10(FANFARE_GAIN / MUSIC_GAIN)).toBeCloseTo(-6);
    expect(log).toContain('limiter');
    ctx.currentTime = 3;
    p.setVolume(0);
    expect(log.at(-1)).toBe('gain0 target 0.0000@3');
    p.dip(2);
    expect(log.slice(-2)).toEqual([`gain1 target ${FANFARE_GAIN.toFixed(4)}@3`, `gain1 target ${MUSIC_GAIN.toFixed(4)}@5`]);
    // Not under the narrator: the voice keeps the music down.
    p.duck(true);
    const n = log.length;
    p.dip(2);
    expect(log.length).toBe(n);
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
    expect(buffers.has('overworld:1')).toBe(false);
    expect(buffers.has('title')).toBe(true);
    // Another theme starts from its beginning.
    ctx.currentTime = 80;
    p.want('title');
    await settle(p, 'title');
    expect(log.at(-1)).toBe('start loop=true at 80 offset 0');
  }, 20_000);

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
