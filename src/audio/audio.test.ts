import { describe, expect, it } from 'vitest';

import { themeFor } from '../app/opening/Sound';
import { DUCKED_GAIN, MUSIC_GAIN, MusicPlayer } from './music';
import { loopSeconds, midi, THEMES } from './score';
import { isSound, musicOn, nextSound, SOUNDS } from './sound';
import { envelope, renderTheme, VOICES, wav } from './synth';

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
        expect(t.scale).toContain(((n.midi % 12) + 12) % 12);
        expect(n.at).toBeGreaterThanOrEqual(0);
        expect(n.at).toBeLessThan(t.beats);
        expect(n.len).toBeGreaterThan(0);
        expect(n.vel).toBeGreaterThan(0);
        expect(n.vel).toBeLessThanOrEqual(1);
      }
      expect(loopSeconds(t)).toBeGreaterThanOrEqual(25);
      expect(loopSeconds(t)).toBeLessThanOrEqual(40);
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
    it(`renders “${t.name}” as a seamless loop of the right length, peaking at 0.9`, () => {
      const out = renderTheme(t, RATE);
      expect(out.length).toBe(Math.round(loopSeconds(t) * RATE));
      let peak = 0;
      let step = 0;
      for (let i = 1; i < out.length; i++) {
        peak = Math.max(peak, Math.abs(out[i]!));
        step = Math.max(step, Math.abs(out[i]! - out[i - 1]!));
      }
      expect(peak).toBeCloseTo(0.9, 5);
      // Played on repeat, the jump from the last sample to the first is no bigger than the music's own steps.
      expect(Math.abs(out[0]! - out[out.length - 1]!)).toBeLessThan(step);
      // Deterministic: the same theme renders the same samples.
      expect(renderTheme(t, RATE).every((s, i) => s === out[i])).toBe(true);
    });
  }

  it('writes a mono 16-bit WAV', () => {
    const b = wav(new Float32Array([0, 1, -1, 2]), 8000);
    expect(String.fromCharCode(...b.slice(0, 4))).toBe('RIFF');
    expect(b.length).toBe(44 + 8);
    const dv = new DataView(b.buffer);
    expect([dv.getInt16(44, true), dv.getInt16(46, true), dv.getInt16(48, true), dv.getInt16(50, true)]).toEqual([0, 32767, -32767, 32767]);
  });
});

describe('the sound setting', () => {
  it('cycles Sound on → Voice only → Muted, and only plays music when on', () => {
    expect(SOUNDS.map(nextSound)).toEqual(['voice', 'off', 'on']);
    expect(SOUNDS.map(musicOn)).toEqual([true, false, false]);
    expect([isSound('voice'), isSound('loud'), isSound(undefined)]).toEqual([true, false, false]);
  });

  it('plays the journal under the Chronicler’s pages and the title’s theme elsewhere', () => {
    expect((['title', 'confirm', 'prologue', 'name', 'written', 'guide'] as const).map(themeFor)).toEqual(['title', 'title', 'prologue', 'title', 'prologue', 'title']);
  });
});

/** Just enough of an AudioContext to follow what the player asks of it. */
function fakeContext() {
  const log: string[] = [];
  const param = (name: string) => ({
    value: 1,
    setValueAtTime: (v: number, t: number) => log.push(`${name} set ${v}@${t}`),
    linearRampToValueAtTime: (v: number, t: number) => log.push(`${name} ramp ${v}@${t}`),
    cancelScheduledValues: () => {},
    setTargetAtTime: (v: number, t: number) => log.push(`${name} target ${v.toFixed(4)}@${t}`),
  });
  let gains = 0;
  const ctx = {
    state: 'running' as AudioContextState,
    currentTime: 0,
    destination: {},
    resume: async () => {
      ctx.state = 'running';
      log.push('resume');
    },
    suspend: async () => {
      ctx.state = 'suspended';
      log.push('suspend');
    },
    createGain: () => ({ gain: param(`gain${gains++}`), connect: () => {} }),
    createBuffer: (_ch: number, length: number, rate: number) => ({ length, sampleRate: rate, copyToChannel: () => {} }),
    createBufferSource: () => {
      const s = { buffer: null as unknown, loop: false, connect: () => {}, start: () => log.push(`start loop=${s.loop}`), stop: (t: number) => log.push(`stop@${t}`) };
      return s;
    },
  };
  return { ctx, log };
}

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
    expect(log).toContain('start loop=true');
    // The first gain is the master, at −18 dB; the theme's own gain fades in from silence.
    expect(MUSIC_GAIN).toBeCloseTo(0.126, 3);
    expect(log).toContain('gain1 set 0@0');
    expect(log).toContain('gain1 ramp 1@1.5');

    ctx.currentTime = 10;
    p.want('prologue');
    await settle(p, 'prologue');
    expect(log).toContain('gain1 ramp 0@11.5');
    expect(log).toContain('stop@11.55');
    expect(log).toContain('gain2 ramp 1@11.5');

    p.visible(false);
    p.visible(true);
    await new Promise((ok) => setTimeout(ok, 0));
    expect(log.slice(-2)).toEqual(['suspend', 'resume']);

    // Under the narrator the music dips to −28 dB, and comes back.
    p.duck(true);
    p.duck(false);
    expect(log.slice(-2)).toEqual([`gain0 target ${DUCKED_GAIN.toFixed(4)}@10`, `gain0 target ${MUSIC_GAIN.toFixed(4)}@10`]);
    expect(20 * Math.log10(DUCKED_GAIN)).toBeCloseTo(-28);

    p.want(null);
    await settle(p, null);
    expect(p.current).toBeNull();
    expect(log).toContain('gain2 ramp 0@11.5');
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
