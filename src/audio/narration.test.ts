import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { NAME_QUESTION_ID, NARRATED, prologueId } from '../content/narration';
import { NARRATION_SECONDS } from '../content/narration.data';
import { NAME_QUESTION, PROLOGUE } from '../content/opening';
import { MusicPlayer } from './music';
import { CUT_FADE, Narrator, type LoadLine } from './narrator';

/** An Ogg Opus file's length: the last page's granule position, less the pre-skip, at 48 kHz. */
function opusSeconds(file: string): number {
  const b = readFileSync(file);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const head = b.indexOf('OpusHead');
  const preSkip = dv.getUint16(head + 10, true);
  const last = b.lastIndexOf('OggS');
  return (Number(dv.getBigUint64(last + 6, true)) - preSkip) / 48000;
}

describe('the narration', () => {
  it('speaks the six panels and the name question, and nothing else', () => {
    expect(NARRATED.map((l) => l.id)).toEqual([...PROLOGUE.map((_, i) => prologueId(i)), NAME_QUESTION_ID]);
    expect(NARRATED.map((l) => l.text)).toEqual([...PROLOGUE.map((p) => p.text), NAME_QUESTION]);
    expect(Object.keys(NARRATION_SECONDS).sort()).toEqual(NARRATED.map((l) => l.id).sort());
  });

  it('has a treated file for every line, as long as the manifest says (plus the room’s 1 s tail)', () => {
    for (const { id, text } of NARRATED) {
      const seconds = NARRATION_SECONDS[id]!;
      expect(seconds).toBeGreaterThan(1);
      // Spoken slower than it can be read, faster than a crawl: 5–25 letters a second.
      expect(text.length / seconds).toBeGreaterThan(5);
      expect(text.length / seconds).toBeLessThan(25);
      expect(opusSeconds(`public/audio/narration/${id}.opus`) - 1).toBeCloseTo(seconds, 1);
    }
  });
});

/** A stand-in context for the narrator: sources that can be ended by hand. */
function fakeAudio() {
  const log: string[] = [];
  const sources: { onended: (() => void) | null; started: boolean; stopAt?: number }[] = [];
  const param = () => ({
    value: 1,
    setValueAtTime: () => {},
    linearRampToValueAtTime: (v: number, t: number) => log.push(`ramp ${v}@${t}`),
    cancelScheduledValues: () => {},
    setTargetAtTime: (v: number) => log.push(v < 0.1 ? 'duck' : 'unduck'),
  });
  const ctx = {
    state: 'running',
    currentTime: 3,
    destination: {},
    resume: async () => {},
    suspend: async () => {},
    createGain: () => ({ gain: param(), connect: () => {}, context: ctx }),
    createBuffer: () => ({ copyToChannel: () => {} }),
    createBufferSource: () => {
      const s = {
        buffer: null as unknown,
        loop: false,
        onended: null as (() => void) | null,
        started: false,
        stopAt: undefined as number | undefined,
        connect: () => {},
        start: () => (s.started = true),
        stop: (t: number) => (s.stopAt = t),
      };
      sources.push(s);
      return s;
    },
  };
  return { ctx: ctx as unknown as AudioContext, log, sources };
}

const tick = () => new Promise((ok) => setTimeout(ok, 0));

describe('the narrator', () => {
  const setup = (load: LoadLine) => {
    const a = fakeAudio();
    const player = new MusicPlayer(() => a.ctx);
    const n = new Narrator(player, load);
    return { ...a, player, n };
  };
  const loaded: LoadLine = async (_ctx, id) => ({ id }) as unknown as AudioBuffer;

  it('says nothing before the first gesture', async () => {
    const { n, player } = setup(loaded);
    expect(n.ready).toBe(false);
    expect(await n.say('prologue-1')).toBe(false);
    player.unlock();
    expect(n.ready).toBe(true);
  });

  it('speaks a line with the music dipped under it, and brings the music back when it ends', async () => {
    const { n, player, log, sources } = setup(loaded);
    player.unlock();
    expect(await n.say('prologue-1')).toBe(true);
    expect(n.current).toBe('prologue-1');
    expect(log).toContain('duck');
    sources.at(-1)!.onended!();
    expect(n.current).toBeNull();
    expect(log.at(-1)).toBe('unduck');
  });

  it('cuts a line in 150 ms when another starts or the player moves on', async () => {
    const { n, player, log, sources } = setup(loaded);
    player.unlock();
    await n.say('prologue-1');
    const first = sources.at(-1)!;
    await n.say('prologue-2');
    expect(log).toContain(`ramp 0@${3 + CUT_FADE}`);
    expect(first.stopAt).toBeCloseTo(3 + CUT_FADE + 0.02);
    expect(n.current).toBe('prologue-2');
    // The cut line's end does not bring the music back under the new one.
    first.onended?.();
    expect(n.current).toBe('prologue-2');
    n.stop();
    expect(n.current).toBeNull();
    expect(log.at(-1)).toBe('unduck');
  });

  it('never starts a line that was stopped, or overtaken, while it loaded', async () => {
    let release!: () => void;
    const slow: LoadLine = (_ctx, id) => new Promise((ok) => (release = () => ok({ id } as unknown as AudioBuffer)));
    const { n, player, sources } = setup(slow);
    player.unlock();
    const said = n.say('prologue-3');
    n.stop();
    release();
    expect(await said).toBe(false);
    await tick();
    expect(sources.filter((s) => s.started)).toHaveLength(0);
  });

  it('leaves a line to the text when its file cannot be loaded, and tries it again next time', async () => {
    let fail = true;
    const flaky: LoadLine = async (_ctx, id) => {
      if (fail) throw new Error('offline');
      return { id } as unknown as AudioBuffer;
    };
    const { n, player } = setup(flaky);
    player.unlock();
    expect(await n.say('prologue-4')).toBe(false);
    expect(n.current).toBeNull();
    fail = false;
    expect(await n.say('prologue-4')).toBe(true);
  });
});
