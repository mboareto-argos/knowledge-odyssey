/**
 * The opening's music as data (docs/proposals/opening-audio.md): two short
 * loops, each a list of notes for a few instruments. The synthesizer
 * (`synth.ts`) turns a theme into samples; nothing here makes a sound.
 */

export type Instrument = 'pad' | 'arp' | 'bass' | 'bell';

export interface Note {
  /** Start, in beats from the start of the loop. */
  readonly at: number;
  /** How long it is held, in beats (the release rings on after it). */
  readonly len: number;
  /** MIDI note number (60 = middle C). */
  readonly midi: number;
  readonly inst: Instrument;
  /** Loudness, 0–1, before the instrument's own level. */
  readonly vel: number;
}

export interface Theme {
  readonly id: 'title' | 'prologue';
  readonly name: string;
  readonly bpm: number;
  /** Length of the loop, in beats. */
  readonly beats: number;
  /** The scale every note belongs to, as pitch classes (0 = C). */
  readonly scale: readonly number[];
  readonly notes: readonly Note[];
}

/** Seconds a theme's loop lasts. */
export const loopSeconds = (t: Theme) => (t.beats * 60) / t.bpm;

const NAMES: Readonly<Record<string, number>> = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };

/** "A3" → 57. */
export function midi(name: string): number {
  const m = /^([A-G][#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Bad note "${name}"`);
  return NAMES[m[1]!]! + (Number(m[2]) + 1) * 12;
}

/** A chord of the progression: its root for the bass, and the tones for the pad and arpeggio. */
interface Chord {
  readonly bass: string;
  readonly tones: readonly string[];
}

const chord = (bass: string, ...tones: string[]): Chord => ({ bass, tones });

/**
 * Six worlds at dusk — the title. A minor at 64 bpm, eight bars of four (30 s).
 * Pad and a slow arpeggio under a sparse bell melody; the phrase rises to E
 * major at the end and falls back to A minor as the loop begins again.
 */
function title(): Theme {
  const bars: Chord[] = [
    chord('A2', 'A3', 'C4', 'E4'),
    chord('F2', 'F3', 'A3', 'C4'),
    chord('C3', 'G3', 'C4', 'E4'),
    chord('G2', 'G3', 'B3', 'D4'),
    chord('A2', 'A3', 'C4', 'E4'),
    chord('F2', 'F3', 'A3', 'C4'),
    chord('D3', 'F3', 'A3', 'D4'),
    chord('E2', 'G#3', 'B3', 'E4'),
  ];
  const notes: Note[] = [];
  bars.forEach((c, bar) => {
    const at = bar * 4;
    for (const t of c.tones) notes.push({ at, len: 4, midi: midi(t), inst: 'pad', vel: 0.7 });
    notes.push({ at, len: 2.5, midi: midi(c.bass), inst: 'bass', vel: 0.9 });
    notes.push({ at: at + 3, len: 1, midi: midi(c.bass) + 12, inst: 'bass', vel: 0.5 });
    // The arpeggio climbs the chord and an octave above, in eighths, softer on the off-beats.
    const up = [...c.tones.map(midi), midi(c.tones[0]!) + 12];
    const pattern = [0, 1, 2, 3, 2, 1, 2, 3];
    pattern.forEach((k, i) => notes.push({ at: at + i * 0.5, len: 0.45, midi: up[k]! + 12, inst: 'arp', vel: i % 2 ? 0.45 : 0.7 }));
  });
  // The melody, on the bell, answers itself across the eight bars.
  const melody: [number, string, number][] = [
    [0, 'E5', 2], [2, 'C5', 1], [3, 'D5', 1],
    [4, 'C5', 3],
    [8, 'G5', 2], [10, 'E5', 2],
    [12, 'D5', 3], [15, 'B4', 1],
    [16, 'E5', 2], [18, 'A5', 2],
    [20, 'F5', 3], [23, 'E5', 1],
    [24, 'D5', 2], [26, 'F5', 2],
    [28, 'E5', 2], [30, 'G#5', 2],
  ];
  for (const [at, n, len] of melody) notes.push({ at, len, midi: midi(n), inst: 'bell', vel: 0.8 });
  return { id: 'title', name: 'Six worlds at dusk', bpm: 64, beats: 32, scale: [9, 11, 0, 2, 4, 5, 7, 8], notes };
}

/**
 * The journal — the prologue. D minor at 60 bpm, eight bars (32 s): a pad and
 * a bell on each bar, no drums, no arpeggio, room for the narrator's voice.
 */
function prologue(): Theme {
  const bars: Chord[] = [
    chord('D2', 'D3', 'F3', 'A3'),
    chord('Bb1', 'D3', 'F3', 'Bb3'),
    chord('F2', 'C3', 'F3', 'A3'),
    chord('C2', 'C3', 'E3', 'G3'),
    chord('D2', 'D3', 'F3', 'A3'),
    chord('G1', 'D3', 'G3', 'Bb3'),
    chord('Bb1', 'D3', 'F3', 'Bb3'),
    chord('A1', 'C#3', 'E3', 'A3'),
  ];
  const bells = ['A4', 'F4', 'C5', 'G4', 'D5', 'Bb4', 'F4', 'E4'];
  // On every other bar, a softer second bell answers the first.
  const answers: Readonly<Record<number, string>> = { 1: 'D5', 3: 'E5', 5: 'F5', 7: 'C#5' };
  const notes: Note[] = [];
  bars.forEach((c, bar) => {
    const at = bar * 4;
    for (const t of c.tones) notes.push({ at, len: 4, midi: midi(t), inst: 'pad', vel: 0.6 });
    notes.push({ at, len: 4, midi: midi(c.bass) + 12, inst: 'bass', vel: 0.55 });
    notes.push({ at, len: 2, midi: midi(bells[bar]!), inst: 'bell', vel: 0.7 });
    const answer = answers[bar];
    if (answer) notes.push({ at: at + 2.5, len: 1, midi: midi(answer), inst: 'bell', vel: 0.4 });
  });
  return { id: 'prologue', name: 'The journal', bpm: 60, beats: 32, scale: [2, 4, 5, 7, 9, 10, 0, 1], notes };
}

export const THEMES = { title: title(), prologue: prologue() } as const;
