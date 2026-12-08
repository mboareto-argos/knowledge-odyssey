import type { Instrument, Note, Theme } from './score';
import { loopSeconds } from './score';

/**
 * A small software synthesizer for the opening's music: it renders a theme's
 * loop into samples, the same in the browser (played from an AudioBuffer) and
 * in Node (written to a preview file). Pure and deterministic.
 *
 * The loop is seamless: notes that ring past its end, and the echo's tail,
 * are folded back onto its start, so playing it on repeat has no seam.
 */

export interface Voice {
  /** Seconds to full level. */
  readonly attack: number;
  /** Seconds the level falls after the attack, towards `sustain` (0–1). */
  readonly decay: number;
  readonly sustain: number;
  /** Seconds to silence after the note is let go. */
  readonly release: number;
  /** Overall level. */
  readonly level: number;
  /** Cut-off of a gentle low-pass filter, in Hz (none when absent). */
  readonly lowpass?: number;
  /** One sample of the raw waveform at phase `p` (cycles) for frequency `f`. */
  wave(p: number, f: number): number;
}

const TAU = Math.PI * 2;
const tri = (p: number) => 1 - 4 * Math.abs((p % 1) - 0.5);
const square = (p: number, duty: number) => ((p % 1) < duty ? 1 : -1);
const cents = (c: number) => Math.pow(2, c / 1200);
const FLAT = cents(-6);
const SHARP = cents(6);

export const VOICES: Readonly<Record<Instrument, Voice>> = {
  // Two triangles a few cents apart: a slow, breathing pad.
  pad: { attack: 0.9, decay: 1.2, sustain: 0.8, release: 1.6, level: 0.11, lowpass: 1400, wave: (p) => 0.5 * (tri(p * FLAT) + tri(p * SHARP)) },
  // A narrow square, softened: the arpeggio's pluck.
  arp: { attack: 0.006, decay: 0.28, sustain: 0.25, release: 0.12, level: 0.06, lowpass: 2200, wave: (p) => square(p, 0.25) },
  // A sine with a touch of its octave: a round bass.
  bass: { attack: 0.02, decay: 0.6, sustain: 0.7, release: 0.35, level: 0.16, wave: (p) => Math.sin(TAU * p) + 0.18 * Math.sin(TAU * 2 * p) },
  // A sine and a quiet inharmonic partial, dying away: a small bell.
  bell: { attack: 0.003, decay: 1.8, sustain: 0, release: 1.2, level: 0.14, wave: (p) => Math.sin(TAU * p) + 0.25 * Math.sin(TAU * 2.76 * p) + 0.08 * Math.sin(TAU * 5.4 * p) },
};

/** The echo that gives the music a room: a delay that feeds back on itself. */
export const ECHO = { seconds: 0.42, feedback: 0.32, wet: 0.28 };

export const hz = (midiNote: number) => 440 * Math.pow(2, (midiNote - 69) / 12);

/** The envelope's level `t` seconds after the note starts, for a note held `held` seconds. */
export function envelope(v: Voice, t: number, held: number): number {
  const on = (x: number) => (x < v.attack ? x / v.attack : x < v.attack + v.decay ? 1 - (1 - v.sustain) * ((x - v.attack) / v.decay) : v.sustain);
  if (t < 0) return 0;
  if (t < held) return on(t);
  const r = t - held;
  return r >= v.release ? 0 : on(held) * (1 - r / v.release);
}

/** Add one note into `out`, which stands for a buffer of `period` samples that repeats (indices wrap). */
function renderNote(out: Float32Array, n: Note, rate: number, spb: number): void {
  const v = VOICES[n.inst];
  const f = hz(n.midi);
  const start = Math.round(n.at * spb * rate);
  const held = n.len * spb;
  const total = Math.ceil((held + v.release) * rate);
  const period = out.length;
  // One-pole low-pass, run over the note alone.
  const a = v.lowpass ? 1 - Math.exp((-TAU * v.lowpass) / rate) : 1;
  let y = 0;
  for (let i = 0; i < total; i++) {
    const t = i / rate;
    const x = v.wave(f * t, f) * envelope(v, t, held) * v.level * n.vel;
    y += a * (x - y);
    out[(start + i) % period]! += y;
  }
}

/**
 * The echo, run round the loop: each repeat comes `ECHO.seconds` later and
 * quieter by `ECHO.feedback`, wrapping past the end onto the start, until it
 * can no longer be heard.
 */
function echo(dry: Float32Array, rate: number): Float32Array {
  const d = Math.round(ECHO.seconds * rate);
  const n = dry.length;
  const out = Float32Array.from(dry);
  for (let k = 1, g = ECHO.wet; g > 0.001; k++, g *= ECHO.feedback) {
    const shift = (k * d) % n;
    for (let i = 0; i < n; i++) out[(i + shift) % n]! += g * dry[i]!;
  }
  return out;
}

/**
 * Render a theme step by step: it yields after each note, so a caller can
 * spread the work over several frames; the generator's value is the loop as
 * mono samples at `rate` Hz, peaking at `peak`.
 */
export function* renderSteps(theme: Theme, rate: number, peak = 0.9): Generator<void, Float32Array> {
  const spb = 60 / theme.bpm;
  const dry = new Float32Array(Math.round(loopSeconds(theme) * rate));
  for (const n of theme.notes) {
    renderNote(dry, n, rate, spb);
    yield;
  }
  const out = echo(dry, rate);
  let max = 0;
  for (const s of out) max = Math.max(max, Math.abs(s));
  if (max > 0) for (let i = 0; i < out.length; i++) out[i]! *= peak / max;
  return out;
}

/** The theme's loop, all at once (for previews and tests). */
export function renderTheme(theme: Theme, rate: number, peak = 0.9): Float32Array {
  const steps = renderSteps(theme, rate, peak);
  for (;;) {
    const r = steps.next();
    if (r.done) return r.value;
  }
}

/** The theme's loop, rendered in slices of about `budgetMs` with a pause between them, so the page stays responsive. */
export async function renderThemeAsync(theme: Theme, rate: number, budgetMs = 12): Promise<Float32Array> {
  const steps = renderSteps(theme, rate);
  for (;;) {
    const until = performance.now() + budgetMs;
    let r = steps.next();
    while (!r.done && performance.now() < until) r = steps.next();
    if (r.done) return r.value;
    await new Promise((ok) => setTimeout(ok, 0));
  }
}

/** 16-bit PCM WAV bytes for mono samples, for previews. */
export function wav(samples: Float32Array, rate: number): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const dv = new DataView(bytes.buffer);
  const str = (o: number, s: string) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  dv.setUint32(4, 36 + samples.length * 2, true);
  str(8, 'WAVEfmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true);
  dv.setUint32(28, rate * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  str(36, 'data');
  dv.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return bytes;
}
