import type { Instrument, Note, Theme } from './score';
import { loopSeconds } from './score';

/**
 * A small software synthesizer for the game's music: it renders a theme's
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
  /** A plucked string instead of the waveform (Karplus–Strong): how much of each round trip is kept (0–1), and the pluck's brightness (0–1). */
  readonly pluck?: { readonly keep: number; readonly bright: number };
}

const TAU = Math.PI * 2;
const tri = (p: number) => 1 - 4 * Math.abs((p % 1) - 0.5);
const square = (p: number, duty: number) => ((p % 1) < duty ? 1 : -1);
const cents = (c: number) => Math.pow(2, c / 1200);
const FLAT = cents(-6);
const SHARP = cents(6);
const saw = (p: number) => 2 * (p % 1) - 1;
/** A few harmonics, each 1/k, odd ones fuller: a plucked string's brightness without aliasing. */
const bright = (p: number) => {
  let s = 0;
  for (let k = 1; k <= 7; k++) s += Math.sin(TAU * k * p) / k * (k % 2 ? 1 : 0.6);
  return s * 0.6;
};
/** Each harmonic's weight for a sung "ah" at a pitch, worked out once per pitch: they do not change along a note. */
const AH_WEIGHTS = new Map<number, Float64Array>();
const ahWeights = (f: number) => {
  let w = AH_WEIGHTS.get(f);
  if (!w) {
    w = new Float64Array(11);
    for (let k = 1; k <= 10; k++) {
      const h = k * f;
      w[k] = Math.exp(-(((h - 700) / 260) ** 2)) + 0.7 * Math.exp(-(((h - 1150) / 320) ** 2)) + 0.25 / k;
    }
    AH_WEIGHTS.set(f, w);
  }
  return w;
};
/** Harmonics weighted towards a sung "ah" (formants near 700 and 1150 Hz): a soft choir. */
const ah = (p: number, f: number) => {
  const w = ahWeights(f);
  return (harmonics(TAU * p * FLAT, w) + harmonics(TAU * p * SHARP, w)) * 0.35;
};
/** Σ w[k]·sin(k·x) for k = 1…10, by the recurrence sin(kx) = 2cos(x)·sin((k−1)x) − sin((k−2)x): two calls to the maths library instead of ten. */
function harmonics(x: number, w: Float64Array): number {
  const c2 = 2 * Math.cos(x);
  let prev = 0;
  let cur = Math.sin(x);
  let s = w[1]! * cur;
  for (let k = 2; k <= 10; k++) {
    const next = c2 * cur - prev;
    prev = cur;
    cur = next;
    s += w[k]! * cur;
  }
  return s;
}
/** A small generator of noise from a seed, so a plucked note sounds the same every time it is rendered. */
function noise(seed: number): () => number {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return ((x >>> 0) / 0xffffffff) * 2 - 1;
  };
}

/**
 * A plucked string (Karplus–Strong): a burst of noise one period long goes
 * round a delay line, averaged with its neighbour each time, so it rings at
 * the note's pitch and dulls as it dies. The period is read between samples
 * (cubic interpolation), so high notes stay in tune. `n` samples, deterministic for a given seed.
 */
export function pluck(f: number, rate: number, n: number, keep: number, bright: number, seed: number): Float32Array {
  const y = new Float32Array(n);
  const period = rate / f;
  const first = Math.min(n, Math.ceil(period) + 3);
  const rnd = noise(seed);
  // The burst, softened by a one-pole filter (a duller pluck for less brightness) and with its average taken out.
  let lp = 0;
  for (let i = 0; i < first; i++) y[i] = lp += (0.2 + 0.8 * bright) * (rnd() - lp);
  let mean = 0;
  for (let i = 0; i < first; i++) mean += y[i]!;
  mean /= first;
  for (let i = 0; i < first; i++) y[i]! -= mean;
  // The averaging adds half a sample of delay; the rest is read between samples (cubic Lagrange, in tune up high).
  const lag = period - 0.5;
  const at = (d: number) => {
    const i = Math.floor(d);
    const x = d - i;
    const [a, b, c, e] = [y[i - 1]!, y[i]!, y[i + 1]!, y[i + 2]!];
    return (-x * (x - 1) * (x - 2) * a) / 6 + ((x + 1) * (x - 1) * (x - 2) * b) / 2 - ((x + 1) * x * (x - 2) * c) / 2 + ((x + 1) * x * (x - 1) * e) / 6;
  };
  for (let i = first; i < n; i++) {
    const d = i - lag;
    y[i] = keep * 0.5 * (at(d) + at(d - 1));
  }
  return y;
}

/** Deterministic white noise at time `t` (s): the same sample for the same instant, on every render. */
const hiss = (t: number) => {
  let x = Math.round(t * 44100) * 0x9e3779b1;
  x ^= x >>> 15;
  x = Math.imul(x, 0x85ebca6b);
  x ^= x >>> 13;
  return ((x >>> 0) / 0xffffffff) * 2 - 1;
};
/** A kick drum: a sine whose pitch falls fast from four times the note to the note itself. */
const KICK_FALL = 0.035;
const kick = (p: number, f: number) => {
  const t = p / f;
  return Math.sin(TAU * (f * t + 3 * f * KICK_FALL * (1 - Math.exp(-t / KICK_FALL))));
};

/** How a locked world's motif is heard: from afar, muffled. */
export const DIM = { gain: 0.38, lowpass: 650 };

export const VOICES: Readonly<Record<Instrument, Voice>> = {
  // Two triangles a few cents apart: a slow, breathing pad.
  pad: { attack: 0.9, decay: 1.2, sustain: 0.8, release: 1.6, level: 0.11, lowpass: 1400, wave: (p) => 0.5 * (tri(p * FLAT) + tri(p * SHARP)) },
  // A narrow square, softened: the arpeggio's pluck.
  arp: { attack: 0.006, decay: 0.28, sustain: 0.25, release: 0.12, level: 0.06, lowpass: 2200, wave: (p) => square(p, 0.25) },
  // A sine with a touch of its octave: a round bass.
  bass: { attack: 0.02, decay: 0.6, sustain: 0.7, release: 0.35, level: 0.16, wave: (p) => Math.sin(TAU * p) + 0.18 * Math.sin(TAU * 2 * p) },
  // A sine and a quiet inharmonic partial, dying away: a small bell.
  bell: { attack: 0.003, decay: 1.8, sustain: 0, release: 1.2, level: 0.14, wave: (p) => Math.sin(TAU * p) + 0.25 * Math.sin(TAU * 2.76 * p) + 0.08 * Math.sin(TAU * 5.4 * p) },
  // A sine with a little of its octave and twelfth, breathing in: a wooden flute.
  flute: { attack: 0.07, decay: 0.3, sustain: 0.75, release: 0.22, level: 0.12, lowpass: 3200, wave: (p) => Math.sin(TAU * p) + 0.12 * Math.sin(TAU * 2 * p) + 0.06 * Math.sin(TAU * 3 * p) },
  // Bright harmonics dying away quickly: a harpsichord.
  harpsichord: { attack: 0.002, decay: 0.7, sustain: 0, release: 0.18, level: 0.15, lowpass: 5000, wave: bright },
  // Two saws a few cents apart under a low-pass, slow to swell: a string section.
  strings: { attack: 0.55, decay: 0.9, sustain: 0.85, release: 1, level: 0.17, lowpass: 1700, wave: (p) => 0.5 * (saw(p * FLAT) + saw(p * SHARP)) },
  // Formant-weighted harmonics: voices singing "ah".
  choir: { attack: 0.8, decay: 1, sustain: 0.85, release: 1.5, level: 0.075, lowpass: 2600, wave: (p, f) => ah(p, f) },
  // Four drawbars: a small organ.
  // A nylon string, plucked: the camp's guitar and the harps.
  pluck: { attack: 0.002, decay: 0, sustain: 1, release: 0.25, level: 0.22, lowpass: 4000, wave: () => 0, pluck: { keep: 0.996, bright: 0.45 } },
  // Percussion: a kick, a closed hat (a short burst of noise) and a wooden knock.
  kick: { attack: 0.001, decay: 0.32, sustain: 0, release: 0.05, level: 0.3, lowpass: 900, wave: kick },
  hat: { attack: 0.001, decay: 0.06, sustain: 0, release: 0.03, level: 0.07, wave: (p, f) => hiss(p / f) },
  knock: { attack: 0.001, decay: 0.09, sustain: 0, release: 0.03, level: 0.13, lowpass: 6000, wave: (p, f) => Math.sin(TAU * p) + 0.5 * Math.sin(TAU * 2.4 * p) + 0.3 * hiss(p / f) },
  organ: { attack: 0.03, decay: 0.1, sustain: 1, release: 0.18, level: 0.065, lowpass: 3000, wave: (p) => Math.sin(TAU * p) + 0.5 * Math.sin(TAU * 2 * p) + 0.3 * Math.sin(TAU * 3 * p) + 0.18 * Math.sin(TAU * 4 * p) },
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
  // One-pole low-pass, run over the note alone; a note heard from afar goes through a second, darker one.
  const cut = n.dim ? Math.min(v.lowpass ?? Infinity, DIM.lowpass) : v.lowpass;
  const a = cut ? 1 - Math.exp((-TAU * cut) / rate) : 1;
  const b = n.dim ? 1 - Math.exp((-TAU * DIM.lowpass) / rate) : 1;
  const vel = n.vel * (n.dim ? DIM.gain : 1);
  const string = v.pluck ? pluck(f, rate, total, v.pluck.keep, v.pluck.bright, n.midi * 7919 + Math.round(n.at * 1000)) : null;
  let y = 0;
  let z = 0;
  for (let i = 0; i < total; i++) {
    const t = i / rate;
    const x = (string ? string[i]! : v.wave(f * t, f)) * envelope(v, t, held) * v.level * vel;
    y += a * (x - y);
    z += b * (y - z);
    out[(start + i) % period]! += z;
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
  // A theme with a fixed gain keeps its level whatever is dimmed in it; the others peak at `peak`.
  let max = 0;
  if (theme.gain === undefined) for (const s of out) max = Math.max(max, Math.abs(s));
  const g = theme.gain ?? (max > 0 ? peak / max : 0);
  for (let i = 0; i < out.length; i++) out[i]! *= g;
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
