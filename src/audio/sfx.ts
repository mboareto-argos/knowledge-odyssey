import { mulberry32 } from '../art/noise';
import { midi } from './score';
import { hz } from './synth';

/**
 * The game's sound effects as data (docs/proposals/game-audio.md §3.2): each
 * effect is a few layers — a tone that may glide, a plucked string, or
 * filtered noise — under an envelope. `renderEffect` turns one into samples,
 * the same in Node (previews, tests) and in the browser. Pure and
 * deterministic: the noise is seeded.
 */

export type Wave = 'sine' | 'tri' | 'square' | 'saw' | 'pluck' | 'noise';

export interface Filter {
  readonly type: 'lp' | 'hp' | 'bp';
  /** Cut-off in Hz, or [start, end] swept over the layer's held time. */
  readonly f: number | readonly [number, number];
  /** Resonance (0.5 gentle … 8 sharp); 0.7 by default. */
  readonly q?: number;
}

export interface Layer {
  /** Start, in seconds from the start of the effect. */
  readonly at: number;
  /** How long it is held, in seconds; the release rings on after it. */
  readonly dur: number;
  readonly wave: Wave;
  /** Frequency in Hz, or [start, end] glided (exponentially) over the held time; ignored by noise. */
  readonly f?: number | readonly [number, number];
  /** Envelope, in seconds (attack, decay, release) and level (sustain, 0–1). */
  readonly a?: number;
  readonly d?: number;
  readonly s?: number;
  readonly r?: number;
  readonly gain: number;
  readonly filter?: Filter;
  /** Pulse width of a square (0–1). */
  readonly duty?: number;
  /** Vibrato: [rate in Hz, depth in cents]. */
  readonly vib?: readonly [number, number];
  /** Extra sine partials over the tone, as [ratio, level]: a bell's inharmonic ring. */
  readonly partials?: readonly (readonly [number, number])[];
}

export interface Effect {
  readonly id: EffectId;
  /** What it sounds like, for the sound board and the preview list. */
  readonly name: string;
  /** Its peak after rendering (0–1): quiet for the interface, fuller for fanfares. */
  readonly peak: number;
  readonly layers: readonly Layer[];
  /** A small room after it (two short echoes). */
  readonly space?: boolean;
}

export const EFFECT_IDS = [
  'tick',
  'open',
  'close',
  'denied',
  'toggle',
  'stepDirt',
  'stepWood',
  'stepStone',
  'arrive',
  'travel',
  'door',
  'point',
  'evidence',
  'check',
  'complete',
  'levelUp',
  'mastery',
  'item',
  'unlock',
  'worldOpen',
  'reveal',
  'bossEnter',
  'bossWin',
  'bossNotYet',
  'save',
] as const;
export type EffectId = (typeof EFFECT_IDS)[number];

const n = (name: string) => hz(midi(name));

/** A run of notes on one voice: [note, start (s), held (s)]. */
const notes = (seq: readonly (readonly [string, number, number])[], base: Omit<Layer, 'at' | 'dur' | 'f'>): Layer[] =>
  seq.map(([note, at, dur]) => ({ ...base, at, dur, f: n(note) }));

/** A small bell: a sine with two inharmonic partials, dying away. */
const BELL = { wave: 'sine', a: 0.002, d: 0.6, s: 0, r: 0.5, partials: [[2.76, 0.25], [5.4, 0.08]] } as const satisfies Omit<Layer, 'at' | 'dur' | 'gain'>;
/** A soft brass: a sawtooth behind a low-pass. */
const BRASS = { wave: 'saw', a: 0.02, d: 0.15, s: 0.7, r: 0.12, filter: { type: 'lp', f: 1800, q: 0.8 } } as const satisfies Omit<Layer, 'at' | 'dur' | 'gain'>;
/** A plucked string. */
const PLUCK = { wave: 'pluck', a: 0.001, d: 0.4, s: 0.6, r: 0.3 } as const satisfies Omit<Layer, 'at' | 'dur' | 'gain'>;

const EFFECTS: readonly Effect[] = [
  // — The interface —
  {
    id: 'tick',
    name: 'Tick — a button, a tab, an option',
    peak: 0.32,
    layers: [
      { at: 0, dur: 0.012, wave: 'square', duty: 0.3, f: [1900, 1500], a: 0.001, d: 0.02, s: 0, r: 0.02, gain: 0.6, filter: { type: 'lp', f: 5000 } },
      { at: 0, dur: 0.004, wave: 'noise', a: 0.0005, d: 0.01, s: 0, r: 0.005, gain: 0.4, filter: { type: 'hp', f: 3000 } },
    ],
  },
  {
    id: 'open',
    name: 'Open — a panel, a menu, a dialog (paper rising)',
    peak: 0.4,
    layers: [
      { at: 0, dur: 0.16, wave: 'noise', a: 0.02, d: 0.1, s: 0.5, r: 0.06, gain: 0.7, filter: { type: 'bp', f: [700, 3200], q: 1.4 } },
      { at: 0.02, dur: 0.12, wave: 'tri', f: [420, 760], a: 0.01, d: 0.1, s: 0.5, r: 0.08, gain: 0.45 },
    ],
  },
  {
    id: 'close',
    name: 'Close — paper settling',
    peak: 0.36,
    layers: [
      { at: 0, dur: 0.14, wave: 'noise', a: 0.01, d: 0.1, s: 0.5, r: 0.06, gain: 0.7, filter: { type: 'bp', f: [3000, 700], q: 1.4 } },
      { at: 0.01, dur: 0.1, wave: 'tri', f: [700, 400], a: 0.01, d: 0.08, s: 0.4, r: 0.08, gain: 0.45 },
    ],
  },
  {
    id: 'denied',
    name: 'Denied — locked, or not yet',
    peak: 0.3,
    layers: notes(
      [
        ['G3', 0, 0.07],
        ['Eb3', 0.1, 0.12],
      ],
      { wave: 'square', duty: 0.4, a: 0.004, d: 0.08, s: 0.5, r: 0.06, gain: 0.6, filter: { type: 'lp', f: 900, q: 0.9 } },
    ),
  },
  {
    id: 'toggle',
    name: 'Toggle — map only, room only',
    peak: 0.32,
    layers: [
      { at: 0, dur: 0.02, wave: 'sine', f: 1200, a: 0.001, d: 0.04, s: 0, r: 0.03, gain: 0.6 },
      { at: 0.06, dur: 0.02, wave: 'sine', f: 1600, a: 0.001, d: 0.05, s: 0, r: 0.04, gain: 0.6 },
    ],
  },

  // — The map —
  {
    id: 'stepDirt',
    name: 'Step on earth',
    peak: 0.3,
    layers: [
      { at: 0, dur: 0.03, wave: 'noise', a: 0.002, d: 0.05, s: 0, r: 0.04, gain: 0.8, filter: { type: 'lp', f: 520, q: 0.8 } },
      { at: 0, dur: 0.02, wave: 'sine', f: [120, 70], a: 0.001, d: 0.04, s: 0, r: 0.03, gain: 0.5 },
    ],
  },
  {
    id: 'stepWood',
    name: 'Step on wood',
    peak: 0.3,
    layers: [
      { at: 0, dur: 0.02, wave: 'noise', a: 0.001, d: 0.04, s: 0, r: 0.03, gain: 0.6, filter: { type: 'bp', f: 950, q: 2.5 } },
      { at: 0, dur: 0.03, wave: 'tri', f: [210, 170], a: 0.001, d: 0.06, s: 0, r: 0.04, gain: 0.6 },
    ],
  },
  {
    id: 'stepStone',
    name: 'Step on stone',
    peak: 0.28,
    layers: [
      { at: 0, dur: 0.012, wave: 'noise', a: 0.0005, d: 0.03, s: 0, r: 0.02, gain: 0.8, filter: { type: 'hp', f: 1400, q: 0.9 } },
      { at: 0, dur: 0.015, wave: 'sine', f: [300, 220], a: 0.0005, d: 0.03, s: 0, r: 0.02, gain: 0.3 },
    ],
  },
  {
    id: 'arrive',
    name: 'Arrive at a place',
    peak: 0.45,
    space: true,
    layers: notes(
      [
        ['D5', 0, 0.2],
        ['F#5', 0.05, 0.2],
        ['A5', 0.1, 0.35],
      ],
      { ...PLUCK, gain: 0.55 },
    ),
  },
  {
    id: 'travel',
    name: 'Travel — into a world, or back to the six',
    peak: 0.6,
    space: true,
    layers: [
      { at: 0, dur: 0.55, wave: 'noise', a: 0.25, d: 0.3, s: 0.4, r: 0.3, gain: 0.55, filter: { type: 'bp', f: [300, 2600], q: 1.2 } },
      { at: 0.05, dur: 0.5, wave: 'tri', f: [220, 440], a: 0.2, d: 0.2, s: 0.6, r: 0.2, gain: 0.35 },
      ...notes(
        [
          ['D5', 0.55, 0.4],
          ['A5', 0.55, 0.4],
          ['F#6', 0.6, 0.4],
        ],
        { ...BELL, gain: 0.35 },
      ),
    ],
  },
  {
    id: 'door',
    name: 'Door — into a room, or out',
    peak: 0.5,
    layers: [
      // The latch, then the swing on its hinge.
      { at: 0, dur: 0.01, wave: 'noise', a: 0.0005, d: 0.02, s: 0, r: 0.02, gain: 0.6, filter: { type: 'hp', f: 2000 } },
      { at: 0.02, dur: 0.04, wave: 'noise', a: 0.002, d: 0.08, s: 0, r: 0.06, gain: 0.8, filter: { type: 'lp', f: 380, q: 0.9 } },
      { at: 0.02, dur: 0.03, wave: 'sine', f: [110, 65], a: 0.002, d: 0.08, s: 0, r: 0.05, gain: 0.6 },
      { at: 0.08, dur: 0.32, wave: 'saw', f: [190, 150], vib: [11, 40], a: 0.08, d: 0.2, s: 0.5, r: 0.12, gain: 0.18, filter: { type: 'bp', f: 700, q: 3 } },
    ],
  },
  {
    id: 'point',
    name: 'A point in a room — mentor, lesson, practice',
    peak: 0.38,
    layers: notes(
      [
        ['A5', 0, 0.12],
        ['E6', 0.06, 0.18],
      ],
      { ...PLUCK, gain: 0.5 },
    ),
  },

  // — Progress —
  {
    id: 'evidence',
    name: 'Evidence recorded — the sparkle of XP',
    peak: 0.5,
    space: true,
    layers: [
      ...notes(
        [
          ['E6', 0, 0.06],
          ['G#6', 0.04, 0.06],
          ['B6', 0.08, 0.06],
          ['E7', 0.12, 0.2],
        ],
        { wave: 'sine', a: 0.002, d: 0.15, s: 0.2, r: 0.2, gain: 0.45, partials: [[2, 0.15]] },
      ),
      { at: 0.05, dur: 0.25, wave: 'noise', a: 0.05, d: 0.2, s: 0.2, r: 0.15, gain: 0.12, filter: { type: 'hp', f: 6000 } },
    ],
  },
  {
    id: 'check',
    name: 'Check marked — a stamp',
    peak: 0.38,
    layers: [
      { at: 0, dur: 0.03, wave: 'noise', a: 0.001, d: 0.06, s: 0, r: 0.05, gain: 0.8, filter: { type: 'lp', f: 320, q: 1 } },
      { at: 0, dur: 0.04, wave: 'sine', f: [160, 85], a: 0.001, d: 0.08, s: 0, r: 0.05, gain: 0.7 },
      { at: 0.07, dur: 0.01, wave: 'square', f: 1500, a: 0.001, d: 0.02, s: 0, r: 0.02, gain: 0.15 },
    ],
  },
  {
    id: 'complete',
    name: 'Mission complete — a short fanfare',
    peak: 0.7,
    space: true,
    layers: [
      ...notes(
        [
          ['C5', 0, 0.08],
          ['E5', 0.09, 0.08],
          ['G5', 0.18, 0.08],
          ['C6', 0.27, 0.32],
        ],
        { ...BRASS, gain: 0.45 },
      ),
      ...notes(
        [
          ['C6', 0.27, 0.4],
          ['G6', 0.27, 0.4],
        ],
        { ...BELL, gain: 0.3 },
      ),
    ],
  },
  {
    id: 'levelUp',
    name: 'Level up — the arpeggio and the chord',
    peak: 0.8,
    space: true,
    layers: [
      ...notes(
        [
          ['C5', 0, 0.07],
          ['E5', 0.07, 0.07],
          ['G5', 0.14, 0.07],
          ['C6', 0.21, 0.07],
          ['E6', 0.28, 0.07],
          ['G6', 0.35, 0.07],
        ],
        { wave: 'square', duty: 0.25, a: 0.003, d: 0.08, s: 0.4, r: 0.08, gain: 0.35, filter: { type: 'lp', f: 4000 } },
      ),
      ...notes(
        [
          ['C5', 0.44, 0.55],
          ['E5', 0.44, 0.55],
          ['G5', 0.44, 0.55],
          ['C6', 0.44, 0.55],
        ],
        { ...BRASS, gain: 0.3, a: 0.03, r: 0.35 },
      ),
      ...notes(
        [
          ['C7', 0.44, 0.5],
          ['G6', 0.5, 0.5],
          ['E7', 0.56, 0.5],
        ],
        { ...BELL, gain: 0.2 },
      ),
      { at: 0.44, dur: 0.6, wave: 'noise', a: 0.1, d: 0.4, s: 0.2, r: 0.3, gain: 0.08, filter: { type: 'hp', f: 7000 } },
    ],
  },
  {
    id: 'mastery',
    name: 'Mastery reached — a chord of bells',
    peak: 0.65,
    space: true,
    layers: notes(
      [
        ['G5', 0, 0.9],
        ['B5', 0.03, 0.9],
        ['D6', 0.06, 0.9],
        ['G6', 0.09, 0.9],
      ],
      { ...BELL, d: 1.2, r: 0.8, gain: 0.4 },
    ),
  },
  {
    id: 'item',
    name: 'An item received — treasure',
    peak: 0.6,
    space: true,
    layers: [
      ...notes(
        [
          ['B5', 0, 0.08],
          ['D#6', 0.06, 0.08],
          ['F#6', 0.12, 0.08],
          ['B6', 0.18, 0.4],
        ],
        { ...BELL, gain: 0.45 },
      ),
      { at: 0.15, dur: 0.35, wave: 'noise', a: 0.05, d: 0.3, s: 0.2, r: 0.2, gain: 0.1, filter: { type: 'hp', f: 6500 } },
    ],
  },
  {
    id: 'unlock',
    name: 'A place unlocked — the latch and a sparkle',
    peak: 0.5,
    space: true,
    layers: [
      { at: 0, dur: 0.008, wave: 'noise', a: 0.0005, d: 0.015, s: 0, r: 0.01, gain: 0.7, filter: { type: 'hp', f: 2500 } },
      { at: 0.005, dur: 0.02, wave: 'square', f: [900, 600], a: 0.001, d: 0.03, s: 0, r: 0.02, gain: 0.3 },
      ...notes(
        [
          ['A5', 0.1, 0.1],
          ['E6', 0.17, 0.3],
        ],
        { ...BELL, gain: 0.4 },
      ),
    ],
  },
  {
    id: 'worldOpen',
    name: 'A world opened — the great chord',
    peak: 0.85,
    space: true,
    layers: [
      // A kettle drum under a swelling chord.
      { at: 0, dur: 0.1, wave: 'sine', f: [hz(midi('D2')) * 1.15, hz(midi('D2'))], a: 0.003, d: 0.8, s: 0, r: 0.5, gain: 0.7 },
      { at: 0, dur: 0.05, wave: 'noise', a: 0.002, d: 0.2, s: 0, r: 0.1, gain: 0.3, filter: { type: 'lp', f: 250 } },
      ...notes(
        [
          ['D4', 0.05, 1.1],
          ['A4', 0.05, 1.1],
          ['D5', 0.05, 1.1],
          ['F#5', 0.05, 1.1],
        ],
        { ...BRASS, a: 0.35, d: 0.4, s: 0.8, r: 0.5, gain: 0.26 },
      ),
      ...notes(
        [
          ['A6', 0.6, 0.6],
          ['D7', 0.75, 0.6],
        ],
        { ...BELL, gain: 0.18 },
      ),
    ],
  },
  {
    id: 'reveal',
    name: 'Reveal — an item’s trail running to what it opens',
    peak: 0.5,
    space: true,
    layers: [
      { at: 0, dur: 0.9, wave: 'sine', f: [600, 2400], vib: [9, 30], a: 0.2, d: 0.3, s: 0.6, r: 0.2, gain: 0.35, partials: [[2, 0.2]] },
      { at: 0, dur: 0.9, wave: 'noise', a: 0.3, d: 0.3, s: 0.5, r: 0.2, gain: 0.12, filter: { type: 'bp', f: [2000, 8000], q: 1.5 } },
    ],
  },

  // — Bosses —
  {
    id: 'bossEnter',
    name: 'Boss fight — a low drum and a horn',
    peak: 0.75,
    space: true,
    layers: [
      { at: 0, dur: 0.12, wave: 'sine', f: [75, 42], a: 0.002, d: 0.5, s: 0, r: 0.3, gain: 0.8 },
      { at: 0, dur: 0.06, wave: 'noise', a: 0.002, d: 0.25, s: 0, r: 0.1, gain: 0.35, filter: { type: 'lp', f: 220 } },
      ...notes(
        [
          ['A2', 0.12, 0.55],
          ['E3', 0.12, 0.55],
        ],
        { ...BRASS, a: 0.12, filter: { type: 'lp', f: 900, q: 1 }, r: 0.3, gain: 0.35 },
      ),
    ],
  },
  {
    id: 'bossWin',
    name: 'Boss defeated — the fanfare',
    peak: 0.85,
    space: true,
    layers: [
      ...notes(
        [
          ['G4', 0, 0.1],
          ['C5', 0.11, 0.1],
          ['E5', 0.22, 0.1],
          ['G5', 0.33, 0.12],
        ],
        { ...BRASS, gain: 0.4 },
      ),
      ...notes(
        [
          ['C5', 0.48, 0.75],
          ['E5', 0.48, 0.75],
          ['G5', 0.48, 0.75],
          ['C6', 0.48, 0.75],
        ],
        { ...BRASS, a: 0.03, r: 0.45, gain: 0.3 },
      ),
      { at: 0.48, dur: 0.1, wave: 'sine', f: [hz(midi('C2')) * 1.15, hz(midi('C2'))], a: 0.002, d: 0.6, s: 0, r: 0.4, gain: 0.6 },
      ...notes(
        [
          ['G6', 0.55, 0.5],
          ['C7', 0.62, 0.6],
        ],
        { ...BELL, gain: 0.2 },
      ),
    ],
  },
  {
    id: 'bossNotYet',
    name: 'Not yet — a gentle fall, try again',
    peak: 0.45,
    space: true,
    layers: notes(
      [
        ['E5', 0, 0.14],
        ['D5', 0.16, 0.14],
        ['B4', 0.32, 0.4],
      ],
      { wave: 'tri', a: 0.01, d: 0.2, s: 0.5, r: 0.3, gain: 0.5, filter: { type: 'lp', f: 2200 } },
    ),
  },
  {
    id: 'save',
    name: 'Save — exported or imported',
    peak: 0.42,
    space: true,
    layers: [
      { at: 0, dur: 0.1, wave: 'noise', a: 0.01, d: 0.08, s: 0.4, r: 0.05, gain: 0.5, filter: { type: 'bp', f: [1200, 2600], q: 1.5 } },
      ...notes([['A5', 0.08, 0.3]], { ...BELL, gain: 0.45 }),
    ],
  },
];

export const SFX: Readonly<Record<EffectId, Effect>> = Object.fromEntries(EFFECTS.map((e) => [e.id, e])) as Record<EffectId, Effect>;

const TAU = Math.PI * 2;

const at = (v: number | readonly [number, number], t: number, dur: number, exp: boolean): number => {
  if (typeof v === 'number') return v;
  const k = dur > 0 ? Math.min(1, t / dur) : 1;
  return exp ? v[0] * Math.pow(v[1] / v[0], k) : v[0] + (v[1] - v[0]) * k;
};

/** The envelope's level `t` seconds into a layer held `held` seconds. */
function envelope(l: Layer, t: number, held: number): number {
  const a = l.a ?? 0.005;
  const d = l.d ?? 0.1;
  const s = l.s ?? 0.7;
  const r = l.r ?? 0.1;
  const on = (x: number) => (x < a ? x / a : x < a + d ? 1 - (1 - s) * ((x - a) / d) : s);
  if (t < 0) return 0;
  if (t < held) return on(t);
  const x = t - held;
  return x >= r ? 0 : on(held) * (1 - x / r);
}

/** A state-variable filter (topology-preserving), whose cut-off may move sample by sample. */
class SVF {
  private ic1 = 0;
  private ic2 = 0;
  constructor(private readonly type: Filter['type'], private readonly k: number) {}
  run(x: number, fc: number, rate: number): number {
    const g = Math.tan((Math.PI * Math.min(fc, rate * 0.45)) / rate);
    const a1 = 1 / (1 + g * (g + this.k));
    const a2 = g * a1;
    const a3 = g * a2;
    const v3 = x - this.ic2;
    const v1 = a1 * this.ic1 + a2 * v3;
    const v2 = this.ic2 + a2 * this.ic1 + a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    return this.type === 'lp' ? v2 : this.type === 'bp' ? v1 : x - this.k * v1 - v2;
  }
}

function renderLayer(out: Float32Array, l: Layer, rate: number, seed: number): void {
  const start = Math.round(l.at * rate);
  const total = Math.ceil((l.dur + (l.r ?? 0.1)) * rate);
  const rnd = mulberry32(seed);
  const filter = l.filter ? new SVF(l.filter.type, 1 / (l.filter.q ?? 0.7)) : null;
  // A plucked string: a burst of noise round a delay line the length of one period, softened each pass.
  const f0 = l.f === undefined ? 440 : typeof l.f === 'number' ? l.f : l.f[0];
  const ks = l.wave === 'pluck' ? Float32Array.from({ length: Math.max(2, Math.round(rate / f0)) }, () => rnd() * 2 - 1) : null;
  let ksAt = 0;
  let phase = 0;
  for (let i = 0; i < total && start + i < out.length; i++) {
    const t = i / rate;
    let f = l.f === undefined ? 0 : at(l.f, t, l.dur, true);
    if (l.vib) f *= Math.pow(2, (l.vib[1] / 1200) * Math.sin(TAU * l.vib[0] * t));
    phase += f / rate;
    const p = phase % 1;
    let x: number;
    switch (l.wave) {
      case 'sine':
        x = Math.sin(TAU * phase);
        break;
      case 'tri':
        x = 1 - 4 * Math.abs(p - 0.5);
        break;
      case 'square':
        x = p < (l.duty ?? 0.5) ? 1 : -1;
        break;
      case 'saw':
        x = 2 * p - 1;
        break;
      case 'noise':
        x = rnd() * 2 - 1;
        break;
      case 'pluck': {
        const next = (ksAt + 1) % ks!.length;
        x = ks![ksAt]!;
        ks![ksAt] = 0.996 * 0.5 * (ks![ksAt]! + ks![next]!);
        ksAt = next;
        break;
      }
    }
    if (l.partials) for (const [ratio, level] of l.partials) x += level * Math.sin(TAU * ratio * phase);
    if (filter) x = filter.run(x, at(l.filter!.f, t, l.dur, true), rate);
    out[start + i]! += x * envelope(l, t, l.dur) * l.gain;
  }
}

/** Seconds an effect lasts, its tails and room included. */
export function effectSeconds(e: Effect): number {
  const end = Math.max(...e.layers.map((l) => l.at + l.dur + (l.r ?? 0.1)));
  return end + (e.space ? 0.45 : 0.01);
}

/** An effect as mono samples at `rate` Hz, peaking at its `peak`. */
export function renderEffect(e: Effect, rate: number): Float32Array {
  const out = new Float32Array(Math.ceil(effectSeconds(e) * rate));
  e.layers.forEach((l, i) => renderLayer(out, l, rate, 1013 * (i + 1) + e.id.length));
  if (e.space) {
    // Two short echoes, off near walls.
    const dry = Float32Array.from(out);
    for (const [s, g] of [
      [0.083, 0.22],
      [0.137, 0.14],
      [0.211, 0.08],
    ] as const) {
      const d = Math.round(s * rate);
      for (let i = 0; i + d < out.length; i++) out[i + d]! += g * dry[i]!;
    }
  }
  // A DC blocker: pulse waves and plucked noise lean to one side.
  for (let i = 0, x1 = 0, y1 = 0; i < out.length; i++) {
    const x = out[i]!;
    y1 = x - x1 + 0.995 * y1;
    x1 = x;
    out[i] = y1;
  }
  let max = 0;
  for (const s of out) max = Math.max(max, Math.abs(s));
  const g = max > 0 ? e.peak / max : 0;
  // A 5 ms fade at the very end, so nothing clicks off.
  const fade = Math.round(0.005 * rate);
  for (let i = 0; i < out.length; i++) out[i]! *= g * Math.min(1, (out.length - 1 - i) / fade);
  return out;
}
