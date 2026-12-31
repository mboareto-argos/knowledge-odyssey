/**
 * The game's music as data (docs/proposals/opening-audio.md,
 * docs/proposals/game-audio.md): loops, each a list of notes for a few
 * instruments. The synthesizer (`synth.ts`) turns a theme into samples;
 * nothing here makes a sound.
 */

export type Instrument = 'pad' | 'arp' | 'bass' | 'bell' | 'flute' | 'harpsichord' | 'strings' | 'choir' | 'organ' | 'pluck' | 'kick' | 'hat' | 'knock';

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
  /** The world whose motif it plays (1–6), on the overworld's theme. */
  readonly world?: number;
  /** Heard from afar: muffled and quieter (a locked world's motif). */
  readonly dim?: boolean;
}

/** A stretch of a theme in its own key: the overworld passes through each world's. */
export interface Section {
  readonly world: number;
  /** Start and end, in beats. */
  readonly from: number;
  readonly to: number;
  /** The section's scale, as pitch classes. */
  readonly scale: readonly number[];
}

export type ThemeName =
  | 'title'
  | 'prologue'
  | 'overworld'
  | 'world1'
  | 'camp1'
  | 'library1'
  | 'observatory1'
  | 'cottage1'
  | 'stones1'
  | 'yard1'
  | 'guardian1'
  | 'guardianFight1'
  | 'world2'
  | 'camp2'
  | 'shrine2'
  | 'tree2'
  | 'hut2'
  | 'trial2'
  | 'well2'
  | 'titan2'
  | 'hydra2'
  | 'world3'
  | 'camp3'
  | 'scriptorium3'
  | 'devourer3'
  | 'world4'
  | 'overlord4'
  | 'world5'
  | 'colossus5'
  | 'world6'
  | 'singularity6';

export interface Theme {
  readonly id: ThemeName;
  readonly name: string;
  readonly bpm: number;
  /** Length of the loop, in beats. */
  readonly beats: number;
  /** The scale every note belongs to, as pitch classes (0 = C); a section's own scale wins inside it. */
  readonly scale: readonly number[];
  readonly sections?: readonly Section[];
  readonly notes: readonly Note[];
  /** A fixed gain instead of normalising the peak, so a version with dimmed motifs is not turned up. */
  readonly gain?: number;
  /** Another theme this is a version of (the guardian's fight of its room's): one follows the other at the same point of the loop. */
  readonly versionOf?: ThemeName;
}

/** The scale a note at beat `at` belongs to. */
export const scaleAt = (t: Theme, at: number) => t.sections?.find((s) => at >= s.from && at < s.to)?.scale ?? t.scale;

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
 * a bell on each bar, no drums, no arpeggio: quiet under the Chronicler's pages.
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

/** Beats in each world's phrase of the overworld's theme: three bars of four. */
const PHRASE = 12;

/**
 * One world's phrase of "The six worlds": three chords for the pad and the
 * bass (always heard), and the world's motif on its own instrument, tagged
 * with the world so a locked one can be heard from afar.
 */
interface Phrase {
  readonly world: number;
  readonly scale: readonly number[];
  readonly chords: readonly Chord[];
  /** The pad's instrument under this world. */
  readonly pad: Instrument;
  /** [beat within the phrase, note, beats held, instrument?, loudness?] */
  readonly motif: readonly (readonly [number, string, number, Instrument?, number?])[];
  readonly lead: Instrument;
  /** A quiet figure under the motif, in eighths over each chord (the arpeggio's pattern). */
  readonly figure?: Instrument;
}

/**
 * The six worlds — the overworld. 72 bpm, six phrases of three bars (60 s),
 * one per world in its own key and timbre (docs/proposals/game-audio.md §3.4):
 *  1 · D major pentatonic, flute over a plucked figure (fields, morning)
 *  2 · E dorian, bells over a breathing pad (a living forest, fireflies)
 *  3 · G mixolydian, harpsichord over strings (a city of scribes)
 *  4 · A minor, flute and organ (an archipelago, ruins)
 *  5 · C minor, a pulsing bass and a quick arpeggio (an industrial city)
 *  6 · B lydian, choir and bells over a wide pad (floating islands, the cosmos)
 * B major turns to D major as the loop begins again.
 */
const PHRASES: readonly Phrase[] = [
  {
    world: 1,
    scale: [2, 4, 6, 9, 11],
    chords: [chord('D2', 'D3', 'F#3', 'A3'), chord('B1', 'B2', 'D3', 'F#3'), chord('A1', 'A2', 'B2', 'E3')],
    pad: 'pad',
    lead: 'flute',
    figure: 'arp',
    motif: [[0, 'A4', 1], [1, 'B4', 1], [2, 'D5', 2], [4, 'E5', 1], [5, 'D5', 1], [6, 'B4', 2], [8, 'A4', 1.5], [9.5, 'F#4', 0.5], [10, 'A4', 2]],
  },
  {
    world: 2,
    scale: [4, 6, 7, 9, 11, 1, 2],
    chords: [chord('E2', 'E3', 'G3', 'B3'), chord('A1', 'A2', 'C#3', 'E3'), chord('D2', 'D3', 'F#3', 'A3')],
    pad: 'pad',
    lead: 'bell',
    motif: [[0, 'E5', 1], [1, 'G5', 1], [2, 'B5', 2], [4, 'C#6', 1.5], [5.5, 'B5', 0.5], [6, 'A5', 2], [8, 'F#5', 1], [9, 'A5', 1], [10, 'E5', 2]],
  },
  {
    world: 3,
    scale: [7, 9, 11, 0, 2, 4, 5],
    chords: [chord('G2', 'G3', 'B3', 'D4'), chord('F2', 'F3', 'A3', 'C4'), chord('C2', 'C3', 'E3', 'G3')],
    pad: 'strings',
    lead: 'harpsichord',
    motif: [[0, 'G4', 0.5], [0.5, 'B4', 0.5], [1, 'D5', 1], [2, 'C5', 0.5], [2.5, 'B4', 0.5], [3, 'A4', 1], [4, 'F5', 1.5], [5.5, 'E5', 0.5], [6, 'D5', 0.5], [6.5, 'C5', 0.5], [7, 'A4', 1], [8, 'G4', 0.5], [8.5, 'C5', 0.5], [9, 'E5', 1], [10, 'D5', 0.5], [10.5, 'E5', 0.5], [11, 'G5', 1]],
  },
  {
    world: 4,
    scale: [9, 11, 0, 2, 4, 5, 7],
    chords: [chord('A1', 'A2', 'C3', 'E3'), chord('F2', 'F3', 'A3', 'C4'), chord('G2', 'G3', 'B3', 'D4')],
    pad: 'organ',
    lead: 'flute',
    motif: [[0, 'E5', 1.5], [1.5, 'D5', 0.5], [2, 'C5', 1], [3, 'A4', 1], [4, 'F5', 2], [6, 'E5', 1], [7, 'C5', 1], [8, 'D5', 1.5], [9.5, 'B4', 0.5], [10, 'G4', 1], [11, 'A4', 1]],
  },
  {
    world: 5,
    scale: [0, 2, 3, 5, 7, 8, 10],
    chords: [chord('C2', 'C3', 'Eb3', 'G3'), chord('Ab1', 'Ab2', 'C3', 'Eb3'), chord('Bb1', 'Bb2', 'D3', 'F3')],
    pad: 'strings',
    lead: 'arp',
    figure: 'harpsichord',
    motif: [[0, 'G5', 0.5], [0.5, 'Eb5', 0.5], [1, 'C5', 0.5], [1.5, 'Eb5', 0.5], [2, 'G5', 1], [3, 'F5', 1], [4, 'Eb5', 0.5], [4.5, 'C5', 0.5], [5, 'Ab4', 1], [6, 'C5', 1], [7, 'Eb5', 1], [8, 'D5', 0.5], [8.5, 'F5', 0.5], [9, 'Bb5', 1], [10, 'Ab5', 1], [11, 'G5', 1]],
  },
  {
    world: 6,
    scale: [11, 1, 3, 5, 6, 8, 10],
    chords: [chord('B1', 'B2', 'D#3', 'F#3'), chord('C#2', 'C#3', 'F3', 'G#3'), chord('B1', 'B2', 'D#3', 'F#3')],
    pad: 'choir',
    lead: 'bell',
    motif: [[0, 'F#5', 1], [1, 'G#5', 1], [2, 'A#5', 1], [3, 'B5', 1], [4, 'F5', 2, 'bell', 0.7], [6, 'D#5', 2], [8, 'C#5', 1], [9, 'D#5', 1], [10, 'F#5', 2]],
  },
];

function overworld(): Theme {
  const notes: Note[] = [];
  PHRASES.forEach((p, k) => {
    const start = k * PHRASE;
    p.chords.forEach((c, bar) => {
      const at = start + bar * 4;
      for (const t of c.tones) notes.push({ at, len: 4, midi: midi(t), inst: p.pad, vel: p.pad === 'pad' ? 0.65 : 0.6 });
      // World 5 pulses in eighths; the others hold a root and touch its octave.
      if (p.world === 5) for (let i = 0; i < 8; i++) notes.push({ at: at + i * 0.5, len: 0.4, midi: midi(c.bass), inst: 'bass', vel: i % 2 ? 0.5 : 0.8 });
      else {
        notes.push({ at, len: 2.5, midi: midi(c.bass), inst: 'bass', vel: 0.85 });
        notes.push({ at: at + 3, len: 1, midi: midi(c.bass) + 12, inst: 'bass', vel: 0.45 });
      }
      if (p.figure) {
        const up = [...c.tones.map(midi), midi(c.tones[0]!) + 12];
        [0, 1, 2, 3, 2, 1, 2, 3].forEach((i, e) => notes.push({ at: at + e * 0.5, len: 0.45, midi: up[i]! + 12, inst: p.figure!, vel: e % 2 ? 0.4 : 0.6, world: p.world }));
      }
    });
    for (const [at, n, len, inst, vel] of p.motif) notes.push({ at: start + at, len, midi: midi(n), inst: inst ?? p.lead, vel: vel ?? 0.85, world: p.world });
  });
  const sections = PHRASES.map((p, k) => ({ world: p.world, from: k * PHRASE, to: (k + 1) * PHRASE, scale: p.scale }));
  // Fixed so the whole theme peaks near 0.85; with motifs dimmed it is a little quieter, never louder.
  return { id: 'overworld', name: 'The six worlds', bpm: 72, beats: PHRASE * PHRASES.length, scale: [], sections, notes, gain: 1.65 };
}

/**
 * The overworld's theme as heard with these worlds open: each locked world's
 * motif is heard from afar, muffled and quieter; opening it plays it whole.
 */
export function overworldWith(open: readonly number[], theme: Theme = THEMES.overworld): Theme {
  return { ...theme, notes: theme.notes.map((n) => (n.world && !open.includes(n.world) ? { ...n, dim: true } : n)) };
}

/** D major pentatonic: World 1's scale. */
const W1_SCALE = [2, 4, 6, 9, 11];

/** World 1's motif, as "The six worlds" plays it: [beat, note, beats held]. */
const W1_MOTIF: readonly (readonly [number, string, number])[] = [[0, 'A4', 1], [1, 'B4', 1], [2, 'D5', 2], [4, 'E5', 1], [5, 'D5', 1], [6, 'B4', 2], [8, 'A4', 1.5], [9.5, 'F#4', 0.5], [10, 'A4', 2]];

/** The chords World 1 moves through, all within its five notes (no G, no C#: open, unresolved, morning). */
const W1 = {
  D: chord('D2', 'D3', 'F#3', 'A3'),
  Bm: chord('B1', 'B2', 'D3', 'F#3'),
  A: chord('A1', 'A2', 'B2', 'E3'),
  E: chord('E2', 'E3', 'A3', 'B3'),
  Fm: chord('F#2', 'F#3', 'A3', 'E4'),
} as const;

/** A fingerpicked pattern over a chord: [eighth, which tone (0 = bass's octave), loudness]. */
const PICK: readonly (readonly [number, number, number])[] = [[0, 0, 0.8], [1, 2, 0.45], [2, 1, 0.55], [3, 3, 0.45], [4, 2, 0.6], [5, 3, 0.4], [6, 1, 0.5], [7, 2, 0.4]];

/** The pattern's notes over a chord: its root an octave up, then its tones and the root's octave above them. */
function picked(c: Chord, at: number, octave = 12, vel = 1, inst: Instrument = 'pluck'): Note[] {
  const tones = [midi(c.bass) + 12, ...c.tones.map((t) => midi(t) + octave)];
  return PICK.map(([e, k, v]) => ({ at: at + e * 0.5, len: 0.9, midi: tones[Math.min(k, tones.length - 1)]!, inst, vel: v * vel }));
}

/**
 * The Foundations — World 1's map. D major pentatonic at 80 bpm, sixteen
 * bars (48 s): fields in the morning, a day of study ahead. A plucked string
 * keeps time; the flute sings World 1's motif (the one "The six worlds"
 * passes through) and answers it; in the second half the harpsichord takes
 * the tune over the strings, and the flute comes back for the last bars.
 */
function world1(): Theme {
  const { D, Bm, A, E, Fm } = W1;
  const bars: Chord[] = [D, Bm, A, D, D, E, Bm, A, Bm, D, E, A, Fm, Bm, E, A];
  const notes: Note[] = [];
  bars.forEach((c, bar) => {
    const at = bar * 4;
    notes.push(...picked(c, at));
    notes.push({ at, len: 3, midi: midi(c.bass), inst: 'bass', vel: 0.75 });
    // The first half breathes on a pad; the second swells on strings.
    for (const t of c.tones) notes.push({ at, len: 4, midi: midi(t), inst: bar < 8 ? 'pad' : 'strings', vel: bar < 8 ? 0.5 : 0.42 });
  });
  const tune: [number, string, number, Instrument, number?][] = [
    // The motif, then its answer, rising to the high D and settling on A.
    ...W1_MOTIF.map(([at, n, len]): [number, string, number, Instrument] => [at, n, len, 'flute']),
    [16, 'D5', 1, 'flute'], [17, 'E5', 1, 'flute'], [18, 'F#5', 2, 'flute'], [20, 'A5', 1.5, 'flute'], [21.5, 'F#5', 0.5, 'flute'], [22, 'E5', 2, 'flute'],
    [24, 'D5', 1, 'flute'], [25, 'B4', 1, 'flute'], [26, 'D5', 1.5, 'flute'], [27.5, 'E5', 0.5, 'flute'], [28, 'A4', 4, 'flute'],
    // The harpsichord's turn: the motif in quick notes, as if copied out at a desk.
    [32, 'F#5', 0.5, 'harpsichord'], [32.5, 'E5', 0.5, 'harpsichord'], [33, 'D5', 1, 'harpsichord'], [34, 'B4', 0.5, 'harpsichord'], [34.5, 'D5', 0.5, 'harpsichord'], [35, 'F#5', 1, 'harpsichord'],
    [36, 'A5', 0.5, 'harpsichord'], [36.5, 'F#5', 0.5, 'harpsichord'], [37, 'D5', 0.5, 'harpsichord'], [37.5, 'F#5', 0.5, 'harpsichord'], [38, 'A5', 1, 'harpsichord'], [39, 'B5', 1, 'harpsichord'],
    [40, 'A5', 0.5, 'harpsichord'], [40.5, 'E5', 0.5, 'harpsichord'], [41, 'B4', 0.5, 'harpsichord'], [41.5, 'E5', 0.5, 'harpsichord'], [42, 'A5', 1, 'harpsichord'], [43, 'E5', 1, 'harpsichord'],
    [44, 'E5', 1, 'harpsichord'], [45, 'B4', 1, 'harpsichord'], [46, 'A4', 2, 'harpsichord'],
    // The flute again, the motif's last turn, ending open on E over A so the loop leans back into D.
    [48, 'F#5', 1.5, 'flute'], [49.5, 'E5', 0.5, 'flute'], [50, 'A4', 2, 'flute'],
    [52, 'B4', 1, 'flute'], [53, 'D5', 1, 'flute'], [54, 'F#5', 2, 'flute'],
    [56, 'E5', 1, 'flute'], [57, 'D5', 1, 'flute'], [58, 'B4', 2, 'flute'],
    [60, 'A4', 1.5, 'flute'], [61.5, 'B4', 0.5, 'flute'], [62, 'E5', 2, 'flute', 0.6],
  ];
  for (const [at, n, len, inst, vel] of tune) notes.push({ at, len, midi: midi(n), inst, vel: vel ?? (inst === 'flute' ? 0.8 : 0.75) });
  // As loud as "The six worlds" (about −15 dB RMS), so going from one map to the other does not jump.
  return { id: 'world1', name: 'The Foundations', bpm: 80, beats: 64, scale: W1_SCALE, notes, gain: 1.88 };
}

/**
 * By the fire — World 1's camp, a variation of the map's theme. Slower (66
 * bpm), twelve bars (44 s): the plucked string alone at first, low, picking
 * the chords; the flute plays the motif once, softly, an octave down; a warm
 * pad underneath. Room to read the camp's board and talk to the mentor.
 */
function camp1(): Theme {
  const { D, Bm, A, E } = W1;
  const bars: Chord[] = [D, D, Bm, A, D, E, Bm, A, Bm, D, E, A];
  const notes: Note[] = [];
  bars.forEach((c, bar) => {
    const at = bar * 4;
    notes.push(...picked(c, at, 0, bar < 4 ? 0.85 : 1));
    notes.push({ at, len: 4, midi: midi(c.bass), inst: 'bass', vel: 0.6 });
    if (bar >= 2) for (const t of c.tones) notes.push({ at, len: 4, midi: midi(t), inst: 'pad', vel: 0.4 });
  });
  // The motif an octave down, from bar 5; then the string answers it alone.
  for (const [at, n, len] of W1_MOTIF) notes.push({ at: 16 + at, len, midi: midi(n) - 12, inst: 'flute', vel: 0.7 });
  const answer: [number, string, number][] = [[32, 'F#4', 1], [33, 'A4', 1], [34, 'B4', 2], [36, 'A4', 1], [37, 'F#4', 1], [38, 'E4', 2], [40, 'D4', 1.5], [41.5, 'E4', 0.5], [42, 'A3', 2], [44, 'B3', 2], [46, 'E4', 2]];
  for (const [at, n, len] of answer) notes.push({ at, len, midi: midi(n), inst: 'pluck', vel: 0.9 });
  return { id: 'camp1', name: 'By the fire', bpm: 66, beats: 48, scale: W1_SCALE, notes, gain: 2.44 };
}

/** A note `k` steps up (or down) a scale (World 1's five notes unless another is given). */
function step(note: string, k: number, scale: readonly number[] = W1_SCALE): number {
  const m = midi(note);
  // Steps are counted within C-based octaves, so the scale is taken in ascending order from C.
  const up = [...scale].sort((a, b) => a - b);
  const i = up.indexOf(m % 12);
  if (i < 0) throw new Error(`${note} is not in the scale`);
  const j = i + k;
  const octave = Math.floor(j / up.length);
  const pc = up[((j % up.length) + up.length) % up.length]!;
  return m - (m % 12) + pc + octave * 12;
}

/** A tune: [beat, note, beats held] played on one instrument, from `from`, `k` steps up the scale. */
function tune(notes: Note[], inst: Instrument, vel: number, line: readonly (readonly [number, string, number])[], from = 0, k = 0, octave = 0, scale: readonly number[] = W1_SCALE): void {
  for (const [at, n, len] of line) notes.push({ at: from + at, len, midi: (k ? step(n, k, scale) : midi(n)) + octave * 12, inst, vel });
}

/** Each chord's tones held for a bar on an instrument. */
function held(notes: Note[], bars: readonly Chord[], inst: Instrument, vel: number, beats = 4, octave = 0): void {
  bars.forEach((c, bar) => {
    for (const t of c.tones) notes.push({ at: bar * beats, len: beats, midi: midi(t) + octave * 12, inst, vel });
  });
}

/** World 1's answer to its motif, as "The Foundations" sings it. */
const W1_ANSWER: readonly (readonly [number, string, number])[] = [[0, 'D5', 1], [1, 'E5', 1], [2, 'F#5', 2], [4, 'A5', 1.5], [5.5, 'F#5', 0.5], [6, 'E5', 2], [8, 'D5', 1], [9, 'B4', 1], [10, 'D5', 1.5], [11.5, 'E5', 0.5], [12, 'A4', 4]];

/**
 * The quiet stacks — the library. 84 bpm, sixteen bars (46 s): the
 * harpsichord alone in two voices, played softly, the motif above a walking
 * line; once through as written, once a step higher, once a step lower, and
 * home. A pad you barely hear.
 */
// The rooms' gains put them at about the maps' loudness (−15 dB RMS); the library a little under (restrained), the
// yard a little under too (its knocks would peak too high), the guardian's two versions one gain, so the drums add to it.
function library1(): Theme {
  const { D, Bm, A, E, Fm } = W1;
  const bars: Chord[] = [D, Bm, A, D, Bm, E, A, D, D, Bm, Fm, Bm, E, A, E, A];
  const notes: Note[] = [];
  bars.forEach((c, bar) => {
    const at = bar * 4;
    const [r, a, b] = [midi(c.bass) + 12, midi(c.tones[0]!), midi(c.tones[1]!)];
    [r, a, b, a].forEach((m, i) => notes.push({ at: at + i, len: 0.9, midi: m, inst: 'harpsichord', vel: i ? 0.38 : 0.5 }));
  });
  held(notes, bars, 'pad', 0.3);
  const run: [number, string, number][] = [[12, 'D5', 0.5], [12.5, 'E5', 0.5], [13, 'F#5', 0.5], [13.5, 'A5', 0.5], [14, 'B5', 0.5], [14.5, 'A5', 0.5], [15, 'F#5', 0.5], [15.5, 'E5', 0.5]];
  tune(notes, 'harpsichord', 0.6, [...W1_MOTIF, ...run]);
  tune(notes, 'harpsichord', 0.6, [...W1_MOTIF, ...run], 16, 1);
  tune(notes, 'harpsichord', 0.6, [...W1_MOTIF, ...run], 32, -1);
  tune(notes, 'harpsichord', 0.6, W1_ANSWER, 48);
  return { id: 'library1', name: 'The quiet stacks', bpm: 84, beats: 64, scale: W1_SCALE, notes, gain: 4 };
}

/**
 * Under the dome — the observatory. 58 bpm, twelve bars (50 s): a slow pad
 * and soft choir, the motif on high bells, and stars — single bells, high and
 * quiet, scattered over the bars.
 */
function observatory1(): Theme {
  const { D, Bm, A, E, Fm } = W1;
  const bars: Chord[] = [D, Bm, A, E, D, Fm, Bm, A, D, Bm, E, A];
  const notes: Note[] = [];
  held(notes, bars, 'pad', 0.55);
  held(notes, bars, 'choir', 0.35, 4, 1);
  bars.forEach((c, bar) => notes.push({ at: bar * 4, len: 4, midi: midi(c.bass), inst: 'bass', vel: 0.45 }));
  tune(notes, 'bell', 0.7, W1_MOTIF, 8, 0, 1);
  tune(notes, 'bell', 0.6, W1_MOTIF, 28, 1, 1);
  const stars = ['F#6', 'A6', 'B6', 'E6', 'D6'];
  for (let k = 0; k < 48; k++) if ((k * 7) % 5 < 2) notes.push({ at: k + ((k * 3) % 4) * 0.25, len: 0.5, midi: midi(stars[k % stars.length]!), inst: 'bell', vel: 0.22 + ((k * 13) % 5) * 0.03 });
  return { id: 'observatory1', name: 'Under the dome', bpm: 58, beats: 48, scale: W1_SCALE, notes, gain: 2.42 };
}

/**
 * Hearth — the cottage. 62 bpm, twelve bars (46 s): warm strings, the motif
 * low on them and then the answer higher, a plucked bass, and the fire
 * crackling softly all the while.
 */
function cottage1(): Theme {
  const { D, Bm, A, E, Fm } = W1;
  const bars: Chord[] = [D, A, Bm, Fm, D, E, A, A, Bm, D, E, A];
  const notes: Note[] = [];
  held(notes, bars, 'strings', 0.45);
  bars.forEach((c, bar) => {
    notes.push({ at: bar * 4, len: 2, midi: midi(c.bass) + 12, inst: 'pluck', vel: 0.7 });
    notes.push({ at: bar * 4 + 2, len: 2, midi: midi(c.tones[2]!), inst: 'pluck', vel: 0.45 });
  });
  tune(notes, 'strings', 0.7, W1_MOTIF, 0, 0, -1);
  tune(notes, 'strings', 0.65, W1_ANSWER, 24);
  tune(notes, 'flute', 0.45, [[40, 'B4', 2], [42, 'A4', 2], [44, 'F#4', 2], [46, 'E4', 2]]);
  // The fire: soft, uneven crackles.
  for (let k = 0; k < 96; k++) if ((k * 11) % 5) notes.push({ at: k * 0.5 + ((k * 13) % 7) / 14, len: 0.05, midi: midi('B6'), inst: 'hat', vel: 0.12 + ((k * 29) % 10) / 45 });
  return { id: 'cottage1', name: 'Hearth', bpm: 62, beats: 48, scale: W1_SCALE, notes, gain: 2.79 };
}

/**
 * The standing stones — mystery. 56 bpm, ten bars (43 s): a drone on B and
 * its fifth, a choir in open fourths and fifths, the motif's notes falling in
 * fourths on the flute, single bells. The same five notes, heard from B.
 */
function stones1(): Theme {
  const notes: Note[] = [];
  const open: [string, string][] = [['B2', 'F#3'], ['E3', 'B3'], ['A2', 'E3'], ['F#2', 'B2'], ['B2', 'F#3']];
  open.forEach(([a, b], k) => {
    const at = k * 8;
    notes.push({ at, len: 8, midi: midi('B1'), inst: 'bass', vel: 0.55 }, { at, len: 8, midi: midi('F#2'), inst: 'bass', vel: 0.3 });
    notes.push({ at, len: 8, midi: midi(a), inst: 'choir', vel: 0.6 }, { at, len: 8, midi: midi(b), inst: 'choir', vel: 0.5 });
    notes.push({ at, len: 8, midi: midi(a) + 12, inst: 'pad', vel: 0.35 });
  });
  tune(notes, 'flute', 0.7, [[4, 'B4', 2], [6, 'F#4', 2], [12, 'E5', 1], [13, 'B4', 1], [14, 'A4', 2], [20, 'D5', 3], [23, 'A4', 1], [24, 'E4', 4], [28, 'B4', 2], [30, 'E4', 2], [34, 'F#4', 4]]);
  tune(notes, 'bell', 0.4, [[0, 'B5', 2], [10, 'F#5', 2], [18, 'E5', 2], [26, 'A5', 2], [36, 'D5', 2]]);
  return { id: 'stones1', name: 'The standing stones', bpm: 56, beats: 40, scale: W1_SCALE, notes, gain: 2.05 };
}

/**
 * Workshop — the yard. 96 bpm, sixteen bars (40 s): a hammer on wood, a light
 * kick, the plucked string and a bass in eighths; the motif on the
 * harpsichord, answered on the flute, then a step higher, and the flute home.
 */
function yard1(): Theme {
  const { D, Bm, A, E } = W1;
  const bars: Chord[] = [D, Bm, A, D, D, E, Bm, A, Bm, D, E, A, D, Bm, E, A];
  const notes: Note[] = [];
  bars.forEach((c, bar) => {
    const at = bar * 4;
    notes.push(...picked(c, at, 12, 0.8));
    for (let i = 0; i < 8; i++) notes.push({ at: at + i * 0.5, len: 0.4, midi: midi(c.bass) + (i % 4 === 2 ? 12 : 0), inst: 'bass', vel: i % 2 ? 0.45 : 0.7 });
    for (const [b, v, n] of [[0, 0.9, 'A5'], [1.5, 0.5, 'E5'], [2, 0.7, 'A5'], [3, 0.8, 'E5'], [3.5, 0.5, 'E5']] as const) notes.push({ at: at + b, len: 0.1, midi: midi(n), inst: 'knock', vel: v });
    notes.push({ at, len: 0.3, midi: midi('D2'), inst: 'kick', vel: 0.45 }, { at: at + 2, len: 0.3, midi: midi('D2'), inst: 'kick', vel: 0.35 });
  });
  tune(notes, 'harpsichord', 0.7, W1_MOTIF);
  tune(notes, 'flute', 0.75, W1_ANSWER, 16);
  tune(notes, 'harpsichord', 0.7, W1_MOTIF, 32, 1);
  tune(notes, 'flute', 0.75, [[0, 'F#5', 1.5], [1.5, 'E5', 0.5], [2, 'A4', 2], [4, 'B4', 1], [5, 'D5', 1], [6, 'F#5', 2], [8, 'E5', 1], [9, 'D5', 1], [10, 'B4', 2], [12, 'A4', 1.5], [13.5, 'B4', 0.5], [14, 'E5', 2]], 48);
  return { id: 'yard1', name: 'Workshop', bpm: 96, beats: 64, scale: W1_SCALE, notes, gain: 1.7 };
}

/**
 * The guardian — World 1's boss. 102 bpm, twenty bars (47 s), in the same
 * five notes heard from B: a driving bass, string stabs, the motif a step
 * down on the organ (minor now), a call on the flute and a climb to the end.
 * The fight's version is the same with drums: a kick, a knock on two and
 * four, and hats in eighths.
 */
function guardian1(fight: boolean): Theme {
  const Bm = chord('B1', 'B2', 'D3', 'F#3');
  const A = chord('A1', 'A2', 'B2', 'E3');
  const E = chord('E2', 'E2', 'A2', 'B2');
  const Fs = chord('F#1', 'F#2', 'B2', 'E3');
  const D = chord('D2', 'D3', 'F#3', 'A3');
  const bars: Chord[] = [Bm, Bm, A, Fs, Bm, Bm, E, Fs, D, A, Bm, Fs, D, A, E, Fs, Bm, A, E, Fs];
  const notes: Note[] = [];
  bars.forEach((c, bar) => {
    const at = bar * 4;
    [0, 0, 1, 0, -1, 0, -2, -1].forEach((k, i) => notes.push({ at: at + i * 0.5, len: 0.4, midi: step(c.bass, k), inst: 'bass', vel: i % 2 ? 0.55 : 0.85 }));
    for (const t of c.tones) {
      notes.push({ at, len: 1.5, midi: midi(t) + 12, inst: 'strings', vel: 0.55 }, { at: at + 2.5, len: 1, midi: midi(t) + 12, inst: 'strings', vel: 0.45 });
      notes.push({ at, len: 4, midi: midi(t), inst: 'pad', vel: 0.3 });
    }
    if (!fight) return;
    for (const [b, v] of [[0, 0.7], [2, 0.6], [2.75, 0.4]] as const) notes.push({ at: at + b, len: 0.3, midi: midi('B1'), inst: 'kick', vel: v });
    for (const b of [1, 3]) notes.push({ at: at + b, len: 0.1, midi: midi('F#5'), inst: 'knock', vel: 0.65 });
    const hats = bar % 4 === 3 ? 16 : 8;
    for (let i = 0; i < hats; i++) notes.push({ at: at + (i * 4) / hats, len: 0.05, midi: midi('B6'), inst: 'hat', vel: i % 2 ? 0.35 : 0.6 });
  });
  for (const from of [16, 48]) {
    tune(notes, 'organ', 0.75, W1_MOTIF, from, -1);
    tune(notes, 'harpsichord', 0.45, W1_MOTIF, from, -1, 1);
  }
  tune(notes, 'flute', 0.8, [[0, 'B4', 2], [2, 'D5', 1], [3, 'E5', 1], [4, 'F#5', 3], [7, 'E5', 1], [8, 'D5', 2], [10, 'B4', 2], [12, 'A4', 4]], 32);
  tune(notes, 'organ', 0.75, [[0, 'B4', 2], [2, 'D5', 2], [4, 'E5', 2], [6, 'F#5', 2], [8, 'A5', 2], [10, 'B5', 2], [12, 'F#5', 4]], 64);
  const id = fight ? 'guardianFight1' : 'guardian1';
  return { id, name: fight ? 'The guardian, fighting' : 'The guardian', bpm: 102, beats: 80, scale: W1_SCALE, notes, gain: 1.45, ...(fight ? { versionOf: 'guardian1' as const } : {}) };
}

// World 2's gains put each theme near the maps' loudness (about −15 dB RMS), or lower where the bells or the drums
// would otherwise peak above 0.9.
/** E dorian: World 2's scale. */
const W2_SCALE = [4, 6, 7, 9, 11, 1, 2];

/** World 2's motif, as "The six worlds" plays it on its bells. */
const W2_MOTIF: readonly (readonly [number, string, number])[] = [[0, 'E5', 1], [1, 'G5', 1], [2, 'B5', 2], [4, 'C#6', 1.5], [5.5, 'B5', 0.5], [6, 'A5', 2], [8, 'F#5', 1], [9, 'A5', 1], [10, 'E5', 2]];
/** Its answer, falling back to E. */
const W2_ANSWER: readonly (readonly [number, string, number])[] = [[0, 'D6', 1], [1, 'B5', 1], [2, 'A5', 2], [4, 'G5', 1], [5, 'A5', 1], [6, 'B5', 2], [8, 'F#5', 1.5], [9.5, 'E5', 0.5], [10, 'E5', 2]];
/** The motif turned upside down about E, step for step: the backward pass. */
const W2_INVERTED: readonly (readonly [number, string, number])[] = [[0, 'E5', 1], [1, 'C#5', 1], [2, 'A4', 2], [4, 'G4', 1.5], [5.5, 'A4', 0.5], [6, 'B4', 2], [8, 'D5', 1], [9, 'B4', 1], [10, 'E5', 2]];

/** The chords World 2 moves through: E minor and A major make its dorian colour. */
const W2 = {
  Em: chord('E2', 'E3', 'G3', 'B3'),
  A: chord('A1', 'A2', 'C#3', 'E3'),
  D: chord('D2', 'D3', 'F#3', 'A3'),
  G: chord('G1', 'G2', 'B2', 'D3'),
  Bm: chord('B1', 'B2', 'D3', 'F#3'),
  Fm: chord('F#2', 'F#3', 'A3', 'C#4'),
} as const;

/** Fireflies: quick, quiet bells, high, two at a time, scattered over `beats`. */
function fireflies(notes: Note[], beats: number, density = 3): void {
  const lights = ['E6', 'B5', 'F#6', 'A5', 'D6', 'G5'];
  for (let k = 0; k < beats; k++) {
    if ((k * 5) % 7 >= density) continue;
    const at = k + ((k * 3) % 4) * 0.25;
    const n = midi(lights[k % lights.length]!);
    notes.push({ at, len: 0.25, midi: n, inst: 'bell', vel: 0.2 + ((k * 11) % 4) * 0.03 }, { at: (at + 0.25) % beats, len: 0.25, midi: step(lights[k % lights.length]!, k % 2 ? 1 : 2, W2_SCALE), inst: 'bell', vel: 0.14 });
  }
}

/**
 * The Neural Universe — World 2's map. E dorian at 76 bpm, sixteen bars
 * (51 s): a living forest at night. A breathing pad, a soft double pulse
 * like a heartbeat, fireflies; the motif on bells and its answer, then on the
 * harp a third higher, and the bells home.
 */
function world2(): Theme {
  const { Em, A, D, G, Bm } = W2;
  const bars: Chord[] = [Em, A, Em, A, D, G, Em, A, G, D, A, Em, Bm, A, D, A];
  const notes: Note[] = [];
  held(notes, bars, 'pad', 0.55);
  bars.forEach((c, bar) => {
    const at = bar * 4;
    for (const [b, v] of [[0, 0.7], [0.5, 0.4], [2, 0.6], [2.5, 0.35]] as const) notes.push({ at: at + b, len: 0.4, midi: midi(c.bass), inst: 'bass', vel: v });
    if (bar >= 8) {
      const up = [...c.tones.map(midi), midi(c.tones[0]!) + 12];
      [0, 1, 2, 3, 2, 1, 2, 3].forEach((i, e) => notes.push({ at: at + e * 0.5, len: 0.45, midi: up[i]! + 12, inst: 'arp', vel: e % 2 ? 0.3 : 0.4 }));
    }
  });
  fireflies(notes, 64);
  tune(notes, 'bell', 0.8, W2_MOTIF);
  tune(notes, 'bell', 0.75, W2_ANSWER, 16);
  tune(notes, 'pluck', 0.9, W2_MOTIF, 32, 2, -1, W2_SCALE);
  tune(notes, 'bell', 0.75, W2_ANSWER, 48);
  return { id: 'world2', name: 'The Neural Universe', bpm: 76, beats: 64, scale: W2_SCALE, notes, gain: 2.2 };
}

/**
 * Lanterns — the Lantern Grove, World 2's camp. 70 bpm, twelve bars (41 s):
 * the plucked string picking the chords, low bells playing the motif like
 * lanterns swaying, a warm pad, a few fireflies, the string's answer.
 */
function camp2(): Theme {
  const { Em, A, D, G } = W2;
  const bars: Chord[] = [Em, Em, A, A, D, G, Em, A, G, D, A, Em];
  const notes: Note[] = [];
  bars.forEach((c, bar) => {
    notes.push(...picked(c, bar * 4, 0, bar < 2 ? 0.85 : 1));
    notes.push({ at: bar * 4, len: 4, midi: midi(c.bass), inst: 'bass', vel: 0.55 });
    // The pad comes in on the third bar.
    if (bar >= 2) for (const t of c.tones) notes.push({ at: bar * 4, len: 4, midi: midi(t), inst: 'pad', vel: 0.4 });
  });
  tune(notes, 'bell', 0.6, W2_MOTIF, 8, 0, -1);
  tune(notes, 'pluck', 0.9, W2_ANSWER, 28, 0, -1);
  fireflies(notes, 48, 1);
  return { id: 'camp2', name: 'Lanterns', bpm: 70, beats: 48, scale: W2_SCALE, notes, gain: 2.27 };
}

/**
 * The shrine — the Perceptron Shrine. 64 bpm, twelve bars (45 s): a small
 * organ and a choir holding the chords, a low bell tolling each bar, the
 * motif on the organ at half speed, and the bells' answer.
 */
function shrine2(): Theme {
  const { Em, A, D, G, Bm } = W2;
  const bars: Chord[] = [Em, D, A, Em, G, D, Bm, A, Em, G, A, Em];
  const notes: Note[] = [];
  held(notes, bars, 'organ', 0.4);
  held(notes, bars, 'choir', 0.4, 4, 1);
  bars.forEach((c, bar) => notes.push({ at: bar * 4, len: 2, midi: midi(c.bass) + 24, inst: 'bell', vel: 0.45 }));
  for (const [at, n, len] of W2_MOTIF) notes.push({ at: 8 + at * 2, len: len * 2, midi: midi(n) - 12, inst: 'organ', vel: 0.7 });
  tune(notes, 'bell', 0.6, W2_ANSWER, 34);
  return { id: 'shrine2', name: 'The shrine', bpm: 64, beats: 48, scale: W2_SCALE, notes, gain: 2.41 };
}

/**
 * The great tree — the Great Neuron Tree. 72 bpm, fourteen bars (47 s):
 * strings holding the chords, a plucked figure growing louder through the
 * loop like signals rising through the branches; the motif on bells, then
 * turned upside down — the backward pass — on the strings.
 */
function tree2(): Theme {
  const { Em, A, D, G, Bm } = W2;
  const bars: Chord[] = [Em, G, D, A, Em, Bm, A, A, G, D, Em, Bm, A, A];
  const notes: Note[] = [];
  held(notes, bars, 'strings', 0.42);
  bars.forEach((c, bar) => {
    const at = bar * 4;
    notes.push({ at, len: 4, midi: midi(c.bass), inst: 'bass', vel: 0.55 });
    const up = [...c.tones.map(midi), midi(c.tones[0]!) + 12];
    const grow = 0.45 + (0.45 * bar) / (bars.length - 1);
    [0, 1, 2, 3, 2, 3, 1, 3].forEach((i, e) => notes.push({ at: at + e * 0.5, len: 0.8, midi: up[i]! + 12, inst: 'pluck', vel: grow * (e % 2 ? 0.7 : 1) }));
  });
  tune(notes, 'bell', 0.75, W2_MOTIF, 4);
  tune(notes, 'strings', 0.75, W2_INVERTED, 28);
  tune(notes, 'bell', 0.5, W2_INVERTED, 40, 0, 1);
  return { id: 'tree2', name: 'The great tree', bpm: 72, beats: 56, scale: W2_SCALE, notes, gain: 2.15 };
}

/** The Titan's chords, asleep and in the fight. */
const HYDRA_BARS: readonly Chord[] = [W2.Em, W2.Em, W2.D, W2.A, W2.Em, W2.Em, W2.G, W2.A, W2.Bm, W2.A, W2.G, W2.Fm, W2.Bm, W2.A, W2.G, W2.A, W2.Em, W2.D, W2.G, W2.A, W2.Em, W2.D, W2.A, W2.A];

/**
 * Word by word — the Token Weaver's Hut. A slow waltz at 92 bpm, twenty-four
 * bars of three (47 s), close and small: the plucked string by the fire, and
 * a music box that has the motif one bright word at a time; the string
 * answers, and the box joins it for the last lines.
 */
function hut2(): Theme {
  const { Em, A, D, G, Bm } = W2;
  const bars: Chord[] = [Em, G, D, Em, Em, A, D, Em, G, D, Em, A, G, Bm, A, Em, Em, A, D, Em, G, D, A, A];
  const notes: Note[] = [];
  /** The music box: a bell an octave up, quick, with the comb's own octave ringing under it. */
  const box = (at: number, n: number, len: number, vel: number) => notes.push({ at, len: Math.min(len, 1), midi: n + 12, inst: 'bell', vel: vel * 0.62 }, { at, len: 0.3, midi: n, inst: 'harpsichord', vel: vel * 0.3 });
  bars.forEach((c, bar) => {
    const at = bar * 3;
    const [r, a, b, e] = [midi(c.bass) + 12, ...c.tones.map((t) => midi(t) + 12)] as [number, number, number, number];
    for (const [t, n, v] of [[0, r, 0.95], [1, a, 0.5], [1.5, b, 0.4], [2, e, 0.5], [2.5, b, 0.35]] as const) notes.push({ at: at + t, len: 0.9, midi: n, inst: 'pluck', vel: v });
    notes.push({ at, len: 2.6, midi: midi(c.bass), inst: 'bass', vel: 0.42 });
    if (bar >= 8) for (const t of c.tones) notes.push({ at, len: 3, midi: midi(t), inst: 'pad', vel: 0.34 });
    // The box winds on between the tunes, two notes a bar.
    if (bar >= 12 && bar < 16) box(at + 0.5, a, 0.5, 0.5), box(at + 1.5, e, 0.5, 0.42);
  });
  for (const [at, n, len] of W2_MOTIF) box(12 + at, midi(n), len, 1);
  tune(notes, 'pluck', 1, W2_ANSWER, 24, 0, -1);
  for (const [at, n, len] of W2_MOTIF) box(48 + at, midi(n), len, 1);
  tune(notes, 'pluck', 0.75, W2_MOTIF, 48, -2, 0, W2_SCALE);
  for (const [at, n, len] of W2_ANSWER.slice(0, 6)) box(60 + at, midi(n), len, 0.85);
  return { id: 'hut2', name: 'Word by word', bpm: 92, beats: 72, scale: W2_SCALE, notes, gain: 2.55 };
}

/**
 * The circle — the Trial of Attention. 65 bpm, twelve bars (44 s), a
 * ceremony: one deep drum, slow; a flute asks with the motif's first half and
 * low strings answer with its second; then the choir stands up under the
 * whole of it.
 */
function trial2(): Theme {
  const { Em, A, D, G } = W2;
  const bars: Chord[] = [Em, A, D, Em, Em, A, G, A, Em, A, D, Em];
  const notes: Note[] = [];
  bars.forEach((c, bar) => {
    const at = bar * 4;
    notes.push({ at, len: 0.5, midi: midi('E2'), inst: 'kick', vel: 0.85 }, { at: at + 2.5, len: 0.4, midi: midi('E2'), inst: 'kick', vel: 0.4 }, { at: at + 3, len: 0.4, midi: midi('B1'), inst: 'kick', vel: 0.55 });
    if (bar % 4 === 3) notes.push({ at: at + 3.5, len: 0.3, midi: midi('B1'), inst: 'kick', vel: 0.4 });
    notes.push({ at, len: 4, midi: midi(c.bass), inst: 'bass', vel: 0.6 }, { at, len: 4, midi: midi(c.bass) + 12, inst: 'strings', vel: 0.4 });
    for (const t of c.tones) notes.push({ at, len: 4, midi: midi(t), inst: bar >= 4 ? 'choir' : 'pad', vel: bar >= 8 ? 0.6 : 0.45 });
    // A bell over the stones on every other bar.
    if (bar % 2 === 0) notes.push({ at: at + 3, len: 1, midi: midi(bar % 4 ? 'F#5' : 'B5'), inst: 'bell', vel: 0.3 });
  });
  const ask = W2_MOTIF.slice(0, 3);
  tune(notes, 'flute', 0.9, ask, 0);
  tune(notes, 'strings', 0.85, [[0, 'C#5', 1.5], [1.5, 'B4', 0.5], [2, 'A4', 2]], 4, 0, -1);
  tune(notes, 'flute', 0.9, [[0, 'F#5', 1], [1, 'A5', 1], [2, 'D6', 2]], 8);
  tune(notes, 'strings', 0.85, [[0, 'B4', 1.5], [1.5, 'G4', 0.5], [2, 'E4', 2]], 12, 0, -1);
  tune(notes, 'flute', 0.9, ask, 16, 2, 0, W2_SCALE);
  tune(notes, 'strings', 0.85, [[0, 'E5', 1.5], [1.5, 'C#5', 0.5], [2, 'A4', 2], [4, 'B4', 2], [6, 'D5', 1], [7, 'E5', 1], [8, 'C#5', 3]], 20, 0, -1);
  tune(notes, 'flute', 0.85, W2_MOTIF, 32);
  tune(notes, 'strings', 0.7, W2_MOTIF, 32, 0, -2);
  tune(notes, 'flute', 0.6, [[0, 'B5', 1], [1, 'G5', 1], [2, 'E5', 2]], 44);
  return { id: 'trial2', name: 'The circle', bpm: 65, beats: 48, scale: W2_SCALE, notes, gain: 1.6 };
}

/**
 * Under the moon — the Moonwell. 59 bpm, twelve bars (49 s), almost still:
 * the motif on bells at half speed, each note echoed as if from down a well,
 * and under it, softer, the motif upside down: the moon in the water. A pad
 * and a far choir; no pulse at all.
 */
function well2(): Theme {
  const { Em, A, D, G, Bm } = W2;
  const bars: Chord[] = [Em, Em, A, D, Em, Em, G, D, Em, Bm, A, A];
  const notes: Note[] = [];
  held(notes, bars, 'pad', 0.5);
  bars.forEach((c, bar) => {
    notes.push({ at: bar * 4, len: 4, midi: midi(c.bass), inst: 'bass', vel: 0.45 });
    if (bar >= 4) notes.push({ at: bar * 4, len: 4, midi: midi(c.tones[2]!) + 12, inst: 'choir', vel: 0.5 }, { at: bar * 4, len: 4, midi: midi(c.tones[0]!) + 12, inst: 'choir', vel: 0.4 });
  });
  /** A bell, and what comes back up the shaft: twice, softer each time. */
  const drop = (at: number, n: number, len: number, vel: number) => {
    notes.push({ at, len, midi: n, inst: 'bell', vel });
    for (const [k, v] of [[1, 0.42], [2, 0.2]] as const) if (at + k * 0.75 < 48) notes.push({ at: at + k * 0.75, len: 0.5, midi: n, inst: 'bell', vel: vel * v });
  };
  for (const [at, n, len] of W2_MOTIF) {
    drop(at * 2, midi(n), len * 2, 0.8);
    if (at < 10) notes.push({ at: at * 2 + 1, len: len * 2, midi: midi(W2_INVERTED[W2_MOTIF.findIndex((m) => m[0] === at)]![1]) - 12, inst: 'bell', vel: 0.34 });
  }
  for (const [at, n, len] of W2_ANSWER) drop(24 + at * 2, midi(n), len * 2, 0.7);
  // Two single drops, high, where the tune rests.
  for (const [at, n] of [[22.5, 'B6'], [23.25, 'F#6'], [46.5, 'E6'], [47, 'B6']] as const) notes.push({ at, len: 0.4, midi: midi(n), inst: 'bell', vel: 0.16 });
  return { id: 'well2', name: 'Under the moon', bpm: 59, beats: 48, scale: W2_SCALE, notes, gain: 2.0 };
}

/**
 * The sleeping Titan — its hollow. The fight's twenty-four bars and chords at
 * the fight's own tempo, so one follows the other at the same point, but at
 * half its pace and with no drums: a root of bass under long low strings, and
 * the three heads asking in turn, the organ, the choir and the bells; then
 * all of the motif, slowly, far down on the strings.
 */
function titan2(): Theme {
  const notes: Note[] = [];
  HYDRA_BARS.forEach((c, bar) => {
    const at = bar * 4;
    notes.push({ at, len: 3.6, midi: midi(c.bass), inst: 'bass', vel: 0.8 });
    if (bar % 2) notes.push({ at: at + 2, len: 1.6, midi: midi(c.bass) + 12, inst: 'bass', vel: 0.35 });
    for (const t of c.tones) notes.push({ at, len: 4, midi: midi(t), inst: 'strings', vel: 0.36 }, { at, len: 4, midi: midi(t), inst: 'pad', vel: 0.32 });
    // Roots settling: a low string, plucked, now and then.
    if (bar % 3 === 0) notes.push({ at: at + 1, len: 2, midi: midi(c.bass) + 12, inst: 'pluck', vel: 0.6 }, { at: at + 1.5, len: 2, midi: midi(c.tones[2]!), inst: 'pluck', vel: 0.4 });
  });
  const heads: readonly (readonly [Instrument, number, readonly (readonly [number, string, number])[], number])[] = [
    ['organ', 0.75, [[0, 'E4', 2], [2, 'G4', 2], [4, 'B4', 4]], 16],
    ['choir', 1, [[0, 'G4', 2], [2, 'B4', 2], [4, 'C#5', 4]], 24],
    ['bell', 0.8, [[0, 'B4', 2], [2, 'D5', 2], [4, 'E5', 4]], 32],
    ['organ', 0.7, [[0, 'B4', 2], [2, 'A4', 2], [4, 'F#4', 4]], 40],
    ['choir', 1, [[0, 'D5', 2], [2, 'B4', 2], [4, 'C#5', 4]], 48],
    ['bell', 0.8, [[0, 'B4', 2], [2, 'D5', 2], [4, 'C#5', 4]], 56],
  ];
  for (const [inst, vel, line, from] of heads) tune(notes, inst, vel, line, from);
  for (const [at, n, len] of W2_MOTIF) notes.push({ at: 64 + at * 2, len: len * 2, midi: midi(n) - 24, inst: 'strings', vel: 0.85 }, { at: 64 + at * 2, len: len * 2, midi: midi(n) - 12, inst: 'choir', vel: 0.7 });
  tune(notes, 'bell', 0.45, [[0, 'E5', 2], [2, 'C#5', 2], [4, 'B4', 3]], 88);
  return { id: 'titan2', name: 'The sleeping Titan', bpm: 112, beats: 96, scale: W2_SCALE, notes, gain: 1.55 };
}

/**
 * The Titan — World 2's boss, many-headed. E dorian at 112 bpm, twenty-four
 * bars (51 s), drums throughout: a driving bass, string stabs; the heads
 * answer each other — the motif's opening on the organ, then the
 * harpsichord a third up, then the bells a fifth up — and join in unison;
 * then the flute takes the whole motif and its answer over them. It takes over
 * from its room's theme at the same point of the loop.
 */
function hydra2(): Theme {
  const bars = HYDRA_BARS;
  const notes: Note[] = [];
  bars.forEach((c, bar) => {
    const at = bar * 4;
    [0, 0, 2, 0, -1, 0, -3, -1].forEach((k, i) => notes.push({ at: at + i * 0.5, len: 0.4, midi: step(c.bass, k, W2_SCALE), inst: 'bass', vel: i % 2 ? 0.55 : 0.85 }));
    for (const t of c.tones) {
      notes.push({ at, len: 1.5, midi: midi(t) + 12, inst: 'strings', vel: 0.5 }, { at: at + 2.5, len: 1, midi: midi(t) + 12, inst: 'strings', vel: 0.4 });
      notes.push({ at, len: 4, midi: midi(t), inst: 'pad', vel: 0.3 });
    }
    for (const [b, v] of [[0, 0.7], [2, 0.6], [2.75, 0.4]] as const) notes.push({ at: at + b, len: 0.3, midi: midi('E2'), inst: 'kick', vel: v });
    for (const b of [1, 3]) notes.push({ at: at + b, len: 0.1, midi: midi('A5'), inst: 'knock', vel: 0.65 });
    const hats = bar % 4 === 3 ? 16 : 8;
    for (let i = 0; i < hats; i++) notes.push({ at: at + (i * 4) / hats, len: 0.05, midi: midi('B6'), inst: 'hat', vel: i % 2 ? 0.35 : 0.6 });
  });
  const head = W2_MOTIF.slice(0, 3);
  const rest = W2_MOTIF.slice(3).map(([at, n, len]) => [at - 4, n, len] as const);
  for (const [k, inst, from] of [[0, 'organ', 16], [2, 'harpsichord', 20], [4, 'bell', 24], [0, 'organ', 32], [2, 'harpsichord', 36], [4, 'bell', 40]] as const) tune(notes, inst, 0.7, head, from, k, -1, W2_SCALE);
  for (const inst of ['organ', 'harpsichord', 'bell'] as const) tune(notes, inst, 0.55, rest, 44, 0, -1);
  tune(notes, 'flute', 0.85, W2_MOTIF, 64, 0, -1);
  tune(notes, 'flute', 0.85, W2_ANSWER, 76, 0, -1);
  tune(notes, 'organ', 0.6, [[0, 'E4', 1], [1, 'F#4', 1], [2, 'G4', 1], [3, 'A4', 1], [4, 'B4', 2], [6, 'C#5', 2]], 88);
  return { id: 'hydra2', name: 'The Titan', bpm: 112, beats: 96, scale: W2_SCALE, notes, gain: 1.37, versionOf: 'titan2' };
}

// World 3's gains put both themes near the maps' loudness (about −15 dB RMS).
/** G mixolydian: World 3's scale. */
const W3_SCALE = [7, 9, 11, 0, 2, 4, 5];

/** World 3's motif, as "The six worlds" plays it on its harpsichord. */
const W3_MOTIF: readonly (readonly [number, string, number])[] = [
  [0, 'G4', 0.5], [0.5, 'B4', 0.5], [1, 'D5', 1], [2, 'C5', 0.5], [2.5, 'B4', 0.5], [3, 'A4', 1],
  [4, 'F5', 1.5], [5.5, 'E5', 0.5], [6, 'D5', 0.5], [6.5, 'C5', 0.5], [7, 'A4', 1],
  [8, 'G4', 0.5], [8.5, 'C5', 0.5], [9, 'E5', 1], [10, 'D5', 0.5], [10.5, 'E5', 0.5], [11, 'G5', 1],
];
/** The motif backwards, note for note and rhythm mirrored: the Devourer's confident nonsense. */
const W3_BACKWARDS = W3_MOTIF.map(([at, n, len]) => [12 - at - len, n, len] as const).sort((a, b) => a[0] - b[0]);

const W3 = {
  G: chord('G1', 'G2', 'B2', 'D3'),
  F: chord('F2', 'F3', 'A3', 'C4'),
  C: chord('C2', 'C3', 'E3', 'G3'),
  Am: chord('A1', 'A2', 'C3', 'E3'),
  Dm: chord('D2', 'D3', 'F3', 'A3'),
  Em: chord('E2', 'E3', 'G3', 'B3'),
} as const;

/**
 * The LLM Frontier — World 3's map. G mixolydian at 88 bpm, twenty bars
 * (55 s): a city of scribes. The harpsichord copies out a running figure in
 * eighths, like pens on paper, over strings; it plays the motif, then the
 * choir sings it slowly across the reading rooms, and the harpsichord takes it
 * up two steps higher before the strings bring it home.
 */
function world3(): Theme {
  const { G, F, C, Am, Dm, Em } = W3;
  const bars: Chord[] = [G, F, C, G, Am, F, Dm, G, C, F, G, Em, Am, Dm, F, G, C, Am, F, G];
  const notes: Note[] = [];
  held(notes, bars, 'strings', 0.4);
  bars.forEach((c, bar) => {
    const at = bar * 4;
    notes.push({ at, len: 2, midi: midi(c.bass), inst: 'bass', vel: 0.75 }, { at: at + 2, len: 2, midi: midi(c.bass) + 12, inst: 'bass', vel: 0.45 });
    const up = [...c.tones.map(midi), midi(c.tones[0]!) + 12];
    [0, 2, 1, 3, 2, 1, 3, 2].forEach((i, e) => notes.push({ at: at + e * 0.5, len: 0.45, midi: up[i]! + 12, inst: 'harpsichord', vel: e % 2 ? 0.28 : 0.38 }));
  });
  tune(notes, 'harpsichord', 0.75, W3_MOTIF);
  tune(notes, 'harpsichord', 0.7, [[0, 'A5', 0.5], [0.5, 'G5', 0.5], [1, 'F5', 0.5], [1.5, 'E5', 0.5], [2, 'D5', 1], [3, 'B4', 1]], 12);
  for (const [at, n, len] of W3_MOTIF) notes.push({ at: 32 + at * 2, len: len * 2, midi: midi(n), inst: 'choir', vel: 0.75 });
  tune(notes, 'harpsichord', 0.75, W3_MOTIF, 56, 2, 0, W3_SCALE);
  tune(notes, 'strings', 0.7, [[0, 'E5', 2], [2, 'D5', 2], [4, 'C5', 2], [6, 'A4', 2], [8, 'B4', 4]], 68);
  return { id: 'world3', name: 'The LLM Frontier', bpm: 88, beats: 80, scale: W3_SCALE, notes, gain: 2.2 };
}

/**
 * The oracles' road — the Caravan Rest. G mixolydian at 74 bpm, sixteen bars
 * (52 s): the last hour of sun, by the fire. A plucked string alone, then a
 * soft hand drum under it; the flute sings World 3's motif at half its pace,
 * the string answers with a turn on its long notes, and the flute goes home by
 * the flat seventh, left open for the loop to begin again.
 */
function camp3(): Theme {
  const { G, F, C, Am, Dm } = W3;
  const bars: Chord[] = [G, F, G, Am, F, Dm, C, G, C, F, Am, G, F, C, Dm, F];
  const notes: Note[] = [];
  bars.forEach((c, bar) => {
    const at = bar * 4;
    notes.push(...picked(c, at, 12, bar < 2 ? 0.95 : 0.7), { at, len: 4, midi: midi(c.bass), inst: 'bass', vel: 0.55 });
    if (bar >= 2) for (const t of c.tones) notes.push({ at, len: 4, midi: midi(t), inst: 'strings', vel: 0.2 });
    // The hand drum: low, then fingertips on the rim, resting in one bar of four.
    if (bar >= 2 && bar < 15) {
      for (const [b, v] of [[0, 0.42], [2, 0.3]] as const) notes.push({ at: at + b, len: 0.3, midi: midi('G1'), inst: 'kick', vel: v });
      if (bar % 4 !== 1) for (const [b, v] of [[0.5, 0.2], [1.5, 0.3], [3, 0.26], [3.5, 0.14]] as const) notes.push({ at: at + b, len: 0.2, midi: midi('D4'), inst: 'knock', vel: v });
    }
  });
  for (const [at, n, len] of W3_MOTIF) notes.push({ at: 8 + at * 2, len: len * 2, midi: midi(n), inst: 'flute', vel: 0.72 });
  tune(notes, 'pluck', 0.95, [
    [0, 'E5', 1], [1, 'G5', 0.5], [1.5, 'F5', 0.25], [1.75, 'E5', 0.25], [2, 'D5', 1], [3, 'C5', 1],
    [4, 'A4', 1], [5, 'C5', 0.5], [5.5, 'D5', 0.25], [5.75, 'C5', 0.25], [6, 'A4', 2],
    [8, 'C5', 1], [9, 'E5', 0.5], [9.5, 'D5', 0.25], [9.75, 'C5', 0.25], [10, 'B4', 1], [11, 'A4', 1],
    [12, 'B4', 1.5], [13.5, 'A4', 0.5], [14, 'G4', 2],
  ], 32);
  tune(notes, 'flute', 0.62, [[0, 'A4', 1.5], [1.5, 'C5', 0.5], [2, 'F5', 2], [4, 'E5', 1.5], [5.5, 'D5', 0.5], [6, 'C5', 2], [8, 'D5', 1.5], [9.5, 'C5', 0.5], [10, 'A4', 2], [12, 'C5', 2], [14, 'A4', 2]], 48);
  return { id: 'camp3', name: 'The oracles’ road', bpm: 74, beats: 64, scale: W3_SCALE, notes, gain: 2.3 };
}

/**
 * The copyists' canon — the Scriptorium. G mixolydian at 78 bpm, sixteen bars
 * (49 s): quiet eighths on the harpsichord are the pens, low strings the hall.
 * One hand writes World 3's motif; a plucked string copies it a bar later, ten
 * steps lower, twice, the second time from C. A flute sings between them, and
 * a dull knock seals the sheet at the end of every fourth bar.
 */
function scriptorium3(): Theme {
  const { G, F, C, Am, Dm } = W3;
  const bars: Chord[] = [G, F, G, Dm, C, G, F, G, C, G, F, C, Am, Dm, F, G];
  const notes: Note[] = [];
  held(notes, bars, 'strings', 0.34);
  bars.forEach((c, bar) => {
    const at = bar * 4;
    const canon = (bar >= 2 && bar < 6) || (bar >= 8 && bar < 12);
    notes.push({ at, len: 3.6, midi: midi(c.bass), inst: 'bass', vel: 0.55 });
    // The pens: seven strokes, then the hand lifts. Softer under the canon.
    const up = [...c.tones.map(midi), midi(c.tones[0]!) + 12];
    [0, 1, 2, 3, 2, 1, 2].forEach((i, e) => notes.push({ at: at + e * 0.5, len: 0.4, midi: up[i]! + 12, inst: 'harpsichord', vel: (canon ? 0.17 : 0.32) * (e % 2 ? 0.8 : 1) }));
    if (bar % 4 === 3) notes.push({ at: at + 3, len: 0.3, midi: midi('G1'), inst: 'kick', vel: 0.28 }, { at: at + 3, len: 0.1, midi: midi('D4'), inst: 'knock', vel: 0.3 });
  });
  for (const [from, k] of [[8, 0], [32, 3]] as const) {
    tune(notes, 'harpsichord', 0.72, W3_MOTIF, from, k, 0, W3_SCALE);
    tune(notes, 'pluck', 0.85, W3_MOTIF, from + 4, k - 10, 0, W3_SCALE);
  }
  tune(notes, 'flute', 0.42, [[0, 'A4', 2], [2, 'C5', 2], [4, 'B4', 3]], 24);
  tune(notes, 'flute', 0.5, [[0, 'E5', 2], [2, 'C5', 2], [4, 'D5', 1.5], [5.5, 'F5', 0.5], [6, 'A4', 2], [8, 'C5', 2], [10, 'A4', 2], [12, 'B4', 3]], 48);
  return { id: 'scriptorium3', name: 'The copyists’ canon', bpm: 78, beats: 64, scale: W3_SCALE, notes, gain: 2.4 };
}

/**
 * The Knowledge Devourer — World 3's boss. The same seven notes heard from E
 * (phrygian, darker), 108 bpm, twenty-four bars (53 s), drums throughout: a
 * bass that sinks, a low choir, string stabs; the motif swallowed — two steps
 * down on the organ — then spat out backwards on the harpsichord, loud and
 * sure of itself; the choir drags it out, and the organ and harpsichord end
 * together.
 */
function devourer3(): Theme {
  const { G, F, C, Am, Dm, Em } = W3;
  const bars: Chord[] = [Em, Em, F, Em, Em, Em, Dm, F, Am, F, G, Em, Am, F, Dm, Em, C, G, F, Em, F, Em, F, Em];
  const notes: Note[] = [];
  bars.forEach((c, bar) => {
    const at = bar * 4;
    [0, 0, 1, 0, -1, 0, -2, -1].forEach((k, i) => notes.push({ at: at + i * 0.5, len: 0.4, midi: step(c.bass, k, W3_SCALE), inst: 'bass', vel: i % 2 ? 0.55 : 0.85 }));
    for (const t of c.tones) {
      notes.push({ at, len: 1.5, midi: midi(t) + 12, inst: 'strings', vel: 0.5 }, { at: at + 2.5, len: 1, midi: midi(t) + 12, inst: 'strings', vel: 0.4 });
      notes.push({ at, len: 4, midi: midi(t), inst: 'choir', vel: 0.45 });
    }
    for (const [b, v] of [[0, 0.7], [1.5, 0.45], [2, 0.6], [3.5, 0.4]] as const) notes.push({ at: at + b, len: 0.3, midi: midi('E2'), inst: 'kick', vel: v });
    for (const b of [1, 3]) notes.push({ at: at + b, len: 0.1, midi: midi('B5'), inst: 'knock', vel: 0.65 });
    const hats = bar % 4 === 3 ? 16 : 8;
    for (let i = 0; i < hats; i++) notes.push({ at: at + (i * 4) / hats, len: 0.05, midi: midi('B6'), inst: 'hat', vel: i % 2 ? 0.35 : 0.6 });
  });
  tune(notes, 'organ', 0.75, W3_MOTIF, 16, -2, 0, W3_SCALE);
  tune(notes, 'harpsichord', 0.9, W3_BACKWARDS, 32);
  tune(notes, 'harpsichord', 0.9, W3_BACKWARDS, 44, -2, 0, W3_SCALE);
  for (const [at, n, len] of W3_MOTIF) notes.push({ at: 56 + at * 2, len: len * 2, midi: step(n, -2, W3_SCALE), inst: 'choir', vel: 0.8 });
  tune(notes, 'organ', 0.7, W3_MOTIF, 84, -2, 0, W3_SCALE);
  tune(notes, 'harpsichord', 0.6, W3_MOTIF, 84, -2, 1, W3_SCALE);
  return { id: 'devourer3', name: 'The Knowledge Devourer', bpm: 108, beats: 96, scale: W3_SCALE, notes, gain: 1.52 };
}

// World 4's gains put both themes near the maps' loudness (about −15 dB RMS).
/** A natural minor: World 4's scale. */
const W4_SCALE = [9, 11, 0, 2, 4, 5, 7];

/** World 4's motif, as "The six worlds" plays it on its flute. */
const W4_MOTIF: readonly (readonly [number, string, number])[] = [[0, 'E5', 1.5], [1.5, 'D5', 0.5], [2, 'C5', 1], [3, 'A4', 1], [4, 'F5', 2], [6, 'E5', 1], [7, 'C5', 1], [8, 'D5', 1.5], [9.5, 'B4', 0.5], [10, 'G4', 1], [11, 'A4', 1]];
/** Its answer, from the top down. */
const W4_ANSWER: readonly (readonly [number, string, number])[] = [[0, 'A5', 1.5], [1.5, 'G5', 0.5], [2, 'F5', 1], [3, 'D5', 1], [4, 'E5', 2], [6, 'C5', 1], [7, 'D5', 1], [8, 'B4', 1.5], [9.5, 'C5', 0.5], [10, 'A4', 2]];

const W4 = {
  Am: chord('A1', 'A2', 'C3', 'E3'),
  F: chord('F2', 'F3', 'A3', 'C4'),
  G: chord('G2', 'G3', 'B3', 'D4'),
  C: chord('C2', 'C3', 'E3', 'G3'),
  Dm: chord('D2', 'D3', 'F3', 'A3'),
  Em: chord('E2', 'E3', 'G3', 'B3'),
} as const;

/**
 * Agentic Realms — World 4's map. A minor at 80 bpm, eighteen bars (54 s):
 * an archipelago of outposts. The organ holds the chords like a sea, the bass
 * rows on one and three, oars knock and a shaker hisses; a harp picks between
 * the islands. The flute plays the motif and its answer, then the motif two
 * steps higher; the organ takes it down low, and the flute brings it home.
 */
function world4(): Theme {
  const { Am, F, G, C, Dm, Em } = W4;
  const bars: Chord[] = [Am, F, G, Am, Dm, F, G, Am, F, C, G, Am, Am, F, G, Dm, Em, Em];
  const notes: Note[] = [];
  held(notes, bars, 'organ', 0.32);
  bars.forEach((c, bar) => {
    const at = bar * 4;
    notes.push({ at, len: 1.5, midi: midi(c.bass), inst: 'bass', vel: 0.7 }, { at: at + 2, len: 1.5, midi: midi(c.bass), inst: 'bass', vel: 0.5 });
    notes.push(...picked(c, at, 12, 0.5));
    for (const b of [1.5, 3.5]) notes.push({ at: at + b, len: 0.1, midi: midi('E5'), inst: 'knock', vel: 0.3 });
    for (let i = 0; i < 8; i++) notes.push({ at: at + i * 0.5, len: 0.05, midi: midi('B6'), inst: 'hat', vel: i % 2 ? 0.14 : 0.24 });
  });
  tune(notes, 'flute', 0.8, W4_MOTIF);
  tune(notes, 'flute', 0.8, W4_ANSWER, 16);
  tune(notes, 'flute', 0.8, W4_MOTIF, 32, 2, 0, W4_SCALE);
  tune(notes, 'organ', 0.65, W4_MOTIF, 48, 0, -1);
  tune(notes, 'flute', 0.75, [[0, 'F5', 2], [2, 'E5', 1], [3, 'D5', 1], [4, 'E5', 3], [7, 'D5', 0.5], [7.5, 'C5', 0.5], [8, 'B4', 4]], 60);
  return { id: 'world4', name: 'Agentic Realms', bpm: 80, beats: 72, scale: W4_SCALE, notes, gain: 2.22 };
}

/**
 * The Autonomous Overlord — World 4's boss. A minor at 116 bpm, twenty-six
 * bars (54 s), drums throughout: a driving bass, string stabs over a deep
 * organ. Its arms come in one by one, each looping on its own count — three,
 * five and seven eighths — so they never line up the same way twice. The organ
 * plays the motif low; the flute takes it and its answer over the arms, and
 * the organ and flute end together two steps higher.
 */
function overlord4(): Theme {
  const { Am, F, G, Dm, Em } = W4;
  const bars: Chord[] = [Am, Am, F, Em, Am, F, G, Em, Dm, Am, F, Em, Am, F, G, Dm, F, G, Am, Em, Am, F, G, Dm, F, Em];
  const notes: Note[] = [];
  const beats = bars.length * 4;
  bars.forEach((c, bar) => {
    const at = bar * 4;
    [0, 0, 2, 0, 0, -1, 0, -2].forEach((k, i) => notes.push({ at: at + i * 0.5, len: 0.4, midi: step(c.bass, k, W4_SCALE), inst: 'bass', vel: i % 2 ? 0.55 : 0.85 }));
    for (const t of c.tones) {
      notes.push({ at, len: 1.5, midi: midi(t) + 12, inst: 'strings', vel: 0.5 }, { at: at + 2.5, len: 1, midi: midi(t) + 12, inst: 'strings', vel: 0.4 });
      notes.push({ at, len: 4, midi: midi(t), inst: 'organ', vel: 0.3 });
    }
    for (const [b, v] of [[0, 0.7], [0.75, 0.4], [2, 0.6], [3.5, 0.4]] as const) notes.push({ at: at + b, len: 0.3, midi: midi('E2'), inst: 'kick', vel: v });
    for (const b of [1, 3]) notes.push({ at: at + b, len: 0.1, midi: midi('A5'), inst: 'knock', vel: 0.65 });
    const hats = bar % 4 === 3 ? 16 : 8;
    for (let i = 0; i < hats; i++) notes.push({ at: at + (i * 4) / hats, len: 0.05, midi: midi('B6'), inst: 'hat', vel: i % 2 ? 0.35 : 0.6 });
  });
  // The arms: [first bar, instrument, octaves up, its figure over the chord's tones (3 is the root an octave up)].
  const arms = [
    [2, 'pluck', 2, [0, 2, 1]],
    [6, 'harpsichord', 1, [3, 1, 2, 0, 2]],
    [10, 'arp', 1, [0, 2, 1, 3, 2, 1, 2]],
  ] as const;
  for (const [first, inst, octave, figure] of arms) {
    for (let e = 0; first * 4 + e * 0.5 < beats; e++) {
      const at = first * 4 + e * 0.5;
      const c = bars[Math.floor(at / 4)]!;
      const up = [...c.tones.map(midi), midi(c.tones[0]!) + 12];
      notes.push({ at, len: 0.4, midi: up[figure[e % figure.length]!]! + octave * 12, inst, vel: e % figure.length ? 0.3 : 0.42 });
    }
  }
  tune(notes, 'organ', 0.75, W4_MOTIF, 16, 0, -1);
  tune(notes, 'flute', 0.9, W4_MOTIF, 48);
  tune(notes, 'flute', 0.9, W4_ANSWER, 60);
  tune(notes, 'organ', 0.7, W4_MOTIF, 80, 2, 0, W4_SCALE);
  tune(notes, 'flute', 0.75, W4_MOTIF, 80, 2, 0, W4_SCALE);
  return { id: 'overlord4', name: 'The Autonomous Overlord', bpm: 116, beats: 104, scale: W4_SCALE, notes, gain: 1.37 };
}

// World 5's gains put both themes near the maps' loudness (about −15 dB RMS).
/** C natural minor: World 5's scale. */
const W5_SCALE = [0, 2, 3, 5, 7, 8, 10];

/** World 5's motif, as "The six worlds" plays it on its arpeggio. */
const W5_MOTIF: readonly (readonly [number, string, number])[] = [
  [0, 'G5', 0.5], [0.5, 'Eb5', 0.5], [1, 'C5', 0.5], [1.5, 'Eb5', 0.5], [2, 'G5', 1], [3, 'F5', 1],
  [4, 'Eb5', 0.5], [4.5, 'C5', 0.5], [5, 'Ab4', 1], [6, 'C5', 1], [7, 'Eb5', 1],
  [8, 'D5', 0.5], [8.5, 'F5', 0.5], [9, 'Bb5', 1], [10, 'Ab5', 1], [11, 'G5', 1],
];
/** Its answer, over F minor, A flat and B flat. */
const W5_ANSWER: readonly (readonly [number, string, number])[] = [
  [0, 'C6', 0.5], [0.5, 'Ab5', 0.5], [1, 'F5', 0.5], [1.5, 'Ab5', 0.5], [2, 'C6', 1], [3, 'Bb5', 1],
  [4, 'Ab5', 0.5], [4.5, 'Eb5', 0.5], [5, 'C5', 1], [6, 'Eb5', 1], [7, 'Ab5', 1],
  [8, 'F5', 0.5], [8.5, 'D5', 0.5], [9, 'Bb4', 1], [10, 'D5', 1], [11, 'F5', 1],
];

const W5 = {
  Cm: chord('C2', 'C3', 'Eb3', 'G3'),
  Ab: chord('Ab1', 'Ab2', 'C3', 'Eb3'),
  Bb: chord('Bb1', 'Bb2', 'D3', 'F3'),
  Fm: chord('F2', 'F3', 'Ab3', 'C4'),
  Eb: chord('Eb2', 'Eb3', 'G3', 'Bb3'),
  Gm: chord('G2', 'G3', 'Bb3', 'D4'),
} as const;

/** One bar of World 5's machinery: the bass pulsing in eighths and the harpsichord's figure over the chord. */
function machinery(notes: Note[], c: Chord, at: number, vel: number): void {
  [0, 0, 12, 0, 0, 12, 0, 12].forEach((o, i) => notes.push({ at: at + i * 0.5, len: 0.4, midi: midi(c.bass) + o, inst: 'bass', vel: (i % 2 ? 0.5 : 0.8) * vel }));
  const up = [...c.tones.map(midi), midi(c.tones[0]!) + 12];
  [0, 1, 2, 1, 3, 2, 1, 2].forEach((i, e) => notes.push({ at: at + e * 0.5, len: 0.4, midi: up[i]! + 12, inst: 'harpsichord', vel: (e % 2 ? 0.25 : 0.33) * vel }));
}

/**
 * The Production Empire — World 5's map. C minor at 96 bpm, twenty-two bars
 * (55 s): an industrial city. The bass pulses in eighths, the harpsichord
 * turns like a machine, hammers strike on two and four over a quiet kick and
 * a ticking hat. The arpeggio plays the motif and its answer, then the motif
 * two steps up; the strings rise through the halls, take the motif low, and
 * the arpeggio closes the shift.
 */
function world5(): Theme {
  const { Cm, Ab, Bb, Fm, Eb, Gm } = W5;
  const bars: Chord[] = [Cm, Ab, Bb, Cm, Fm, Ab, Bb, Cm, Ab, Eb, Bb, Cm, Fm, Gm, Ab, Bb, Cm, Ab, Bb, Fm, Ab, Bb];
  const notes: Note[] = [];
  held(notes, bars, 'strings', 0.3);
  bars.forEach((c, bar) => {
    const at = bar * 4;
    machinery(notes, c, at, 1);
    for (const b of [0, 2]) notes.push({ at: at + b, len: 0.3, midi: midi('C2'), inst: 'kick', vel: 0.4 });
    for (const b of [1, 3]) notes.push({ at: at + b, len: 0.1, midi: midi('G5'), inst: 'knock', vel: 0.4 });
    for (let i = 0; i < 16; i++) notes.push({ at: at + i * 0.25, len: 0.05, midi: midi('C7'), inst: 'hat', vel: i % 2 ? 0.1 : 0.18 });
  });
  tune(notes, 'arp', 0.8, W5_MOTIF);
  tune(notes, 'arp', 0.8, W5_ANSWER, 16);
  tune(notes, 'arp', 0.8, W5_MOTIF, 32, 2, 0, W5_SCALE);
  tune(notes, 'strings', 0.65, [[0, 'C5', 4], [4, 'D5', 4], [8, 'Eb5', 4], [12, 'F5', 2], [14, 'D5', 2]], 48);
  tune(notes, 'strings', 0.7, W5_MOTIF, 64, 0, -1);
  tune(notes, 'arp', 0.75, [[0, 'C5', 1], [1, 'Eb5', 1], [2, 'F5', 2], [4, 'Eb5', 1], [5, 'C5', 1], [6, 'Ab4', 2], [8, 'Bb4', 2], [10, 'D5', 2]], 76);
  return { id: 'world5', name: 'The Production Empire', bpm: 96, beats: 88, scale: W5_SCALE, notes, gain: 1.9 };
}

/**
 * The Production Colossus — World 5's boss. C minor at 124 bpm, twenty-eight
 * bars (54 s): the machine that runs the whole empire, on a kick in every
 * beat. The arpeggio plays the motif and its answer, the harpsichord the motif
 * two steps up; then the power fails — two bars of an alarm and a ticking
 * clock — and the Colossus comes back up at full load, the motif on the
 * arpeggio and the strings together.
 */
function colossus5(): Theme {
  const { Cm, Ab, Bb, Fm, Eb } = W5;
  const bars: Chord[] = [Cm, Cm, Cm, Ab, Bb, Cm, Ab, Bb, Fm, Ab, Bb, Cm, Ab, Eb, Bb, Cm, Cm, Cm, Cm, Ab, Bb, Cm, Fm, Ab, Bb, Cm, Ab, Bb];
  /** The outage: bars 16 and 17. */
  const down = (bar: number) => bar === 16 || bar === 17;
  const notes: Note[] = [];
  bars.forEach((c, bar) => {
    const at = bar * 4;
    if (down(bar)) {
      for (let b = 0; b < 4; b++) notes.push({ at: at + b, len: 0.05, midi: midi('C7'), inst: 'hat', vel: 0.4 });
      notes.push({ at, len: 2, midi: midi('G5'), inst: 'bell', vel: 0.55 }, { at: at + 2, len: 2, midi: midi('Ab5'), inst: 'bell', vel: 0.55 });
      for (const t of c.tones) notes.push({ at, len: 4, midi: midi(t), inst: 'strings', vel: 0.3 });
      return;
    }
    machinery(notes, c, at, 1.1);
    for (const t of c.tones) notes.push({ at, len: 1.5, midi: midi(t) + 12, inst: 'strings', vel: 0.5 }, { at: at + 2.5, len: 1, midi: midi(t) + 12, inst: 'strings', vel: 0.4 });
    for (let b = 0; b < 4; b++) notes.push({ at: at + b, len: 0.3, midi: midi('C2'), inst: 'kick', vel: b % 2 ? 0.5 : 0.7 });
    for (const b of [1, 3]) notes.push({ at: at + b, len: 0.1, midi: midi('G5'), inst: 'knock', vel: 0.65 });
    const hats = bar % 4 === 3 ? 16 : 8;
    for (let i = 0; i < hats; i++) notes.push({ at: at + (i * 4) / hats, len: 0.05, midi: midi('C7'), inst: 'hat', vel: i % 2 ? 0.35 : 0.6 });
  });
  tune(notes, 'arp', 0.85, W5_MOTIF, 8);
  tune(notes, 'arp', 0.85, W5_ANSWER, 32);
  tune(notes, 'harpsichord', 0.85, W5_MOTIF, 48, 2, 0, W5_SCALE);
  tune(notes, 'arp', 0.9, W5_MOTIF, 76);
  tune(notes, 'strings', 0.75, W5_MOTIF, 76, 0, -1);
  tune(notes, 'arp', 0.85, W5_ANSWER, 88);
  tune(notes, 'harpsichord', 0.6, W5_ANSWER, 88, 0, -1);
  tune(notes, 'strings', 0.7, [[0, 'Eb5', 2], [2, 'F5', 2], [4, 'G5', 2], [6, 'D5', 2]], 104);
  return { id: 'colossus5', name: 'The Production Colossus', bpm: 124, beats: 112, scale: W5_SCALE, notes, gain: 1.49 };
}

// World 6's gains put both themes near the maps' loudness (about −15 dB RMS).
/** B lydian: World 6's scale. */
const W6_SCALE = [11, 1, 3, 5, 6, 8, 10];

/** World 6's motif, as "The six worlds" plays it on its bells. */
const W6_MOTIF: readonly (readonly [number, string, number])[] = [[0, 'F#5', 1], [1, 'G#5', 1], [2, 'A#5', 1], [3, 'B5', 1], [4, 'F5', 2], [6, 'D#5', 2], [8, 'C#5', 1], [9, 'D#5', 1], [10, 'F#5', 2]];

const W6 = {
  B: chord('B1', 'B2', 'D#3', 'F#3'),
  Cs: chord('C#2', 'C#3', 'F3', 'G#3'),
  Ds: chord('D#2', 'D#3', 'F#3', 'A#3'),
  Gs: chord('G#1', 'G#2', 'B2', 'D#3'),
  Fs: chord('F#1', 'F#2', 'A#2', 'C#3'),
  As: chord('A#1', 'A#2', 'C#3', 'F3'),
} as const;

/**
 * A melody heard again in B lydian: each note keeps its step of its own scale
 * counted from its key's first note (a five-note scale's steps as 1 2 3 5 6),
 * moved to the nearest B.
 */
function inB(line: readonly (readonly [number, string, number])[], tonic: number, scale: readonly number[]): [number, number, number][] {
  const own = scale.map((pc) => (pc - tonic + 12) % 12).sort((a, b) => a - b);
  const to = W6_SCALE.map((pc) => (pc - 11 + 12) % 12).sort((a, b) => a - b);
  const pentatonic = [0, 1, 2, 4, 5];
  const base = 11 - tonic > 6 ? -1 : 11;
  return line.map(([at, n, len]) => {
    const m = midi(n);
    const d = own.indexOf((((m - tonic) % 12) + 12) % 12);
    if (d < 0) throw new Error(`${n} is not in its scale`);
    const octave = Math.floor((m - tonic) / 12);
    return [at, base + octave * 12 + to[own.length === 5 ? pentatonic[d]! : d]!, len];
  });
}

/** Each chord's tones on the choir and the wide pad an octave above, and its root on the bass. */
function sky(notes: Note[], bars: readonly Chord[], vel = 1): void {
  bars.forEach((c, bar) => {
    const at = bar * 4;
    notes.push({ at, len: 4, midi: midi(c.bass), inst: 'bass', vel: 0.55 * vel });
    for (const t of c.tones) notes.push({ at, len: 4, midi: midi(t), inst: 'choir', vel: 0.32 * vel }, { at, len: 4, midi: midi(t) + 12, inst: 'pad', vel: 0.3 * vel });
  });
}

/**
 * Beyond Intelligence — World 6's map. B lydian at 68 bpm, sixteen bars
 * (56 s): floating islands and cosmic structures. The choir and a wide pad
 * hold the chords, bells sparkle two octaves up; the bells play the motif, the
 * choir sings it slowly across the sky, the bells take it two steps up, and a
 * rising line brings it home.
 */
function world6(): Theme {
  const { B, Cs, Ds, Gs, Fs } = W6;
  const bars: Chord[] = [B, Cs, B, B, Gs, Cs, Ds, B, B, Cs, Fs, Gs, Ds, Cs, Fs, Cs];
  const notes: Note[] = [];
  sky(notes, bars);
  bars.forEach((c, bar) => {
    const up = [...c.tones.map(midi), midi(c.tones[0]!) + 12];
    [[1.5, 3], [2.5, 1], [3.5, bar % 2 ? 2 : 0]].forEach(([b, i]) => notes.push({ at: bar * 4 + b!, len: 1, midi: up[i!]! + 24, inst: 'bell', vel: 0.22 }));
  });
  tune(notes, 'bell', 0.75, W6_MOTIF);
  for (const [at, n, len] of W6_MOTIF) notes.push({ at: 16 + at * 2, len: len * 2, midi: midi(n), inst: 'choir', vel: 0.75 });
  tune(notes, 'bell', 0.75, W6_MOTIF, 40, 2, 0, W6_SCALE);
  tune(notes, 'choir', 0.7, [[0, 'G#5', 2], [2, 'F5', 2], [4, 'F#5', 2], [6, 'A#5', 2], [8, 'G#5', 4]], 52);
  return { id: 'world6', name: 'Beyond Intelligence', bpm: 68, beats: 64, scale: W6_SCALE, notes, gain: 2.27 };
}

/**
 * The Final Intelligence — World 6's boss, the last. B lydian at 120 bpm,
 * twenty-eight bars (56 s), drums throughout. It asks what you can discover,
 * and answers with the journey: each world's motif comes back on that world's
 * instrument, heard in B lydian — the flute's fields, the forest's bells, the
 * scribes' harpsichord, the archipelago's organ, the factory's arpeggio — and
 * then World 6's own on the choir and bells; at last everything plays it
 * together, two steps up.
 */
function singularity6(): Theme {
  const { B, Cs, Ds, Gs, Fs, As } = W6;
  const bars: Chord[] = [
    B, Cs, B, Cs,
    B, Gs, Fs, Gs, Cs, Fs, B, Fs, Cs, B, Gs, As, Ds, B, Cs,
    B, Cs, B,
    Ds, Gs, Fs, Cs, Fs, Cs,
  ];
  const notes: Note[] = [];
  sky(notes, bars, 0.9);
  bars.forEach((c, bar) => {
    const at = bar * 4;
    [0, 0, 7, 0, 0, 7, 12, 7].forEach((o, i) => notes.push({ at: at + i * 0.5, len: 0.4, midi: midi(c.bass) + o, inst: 'bass', vel: i % 2 ? 0.45 : 0.7 }));
    for (const t of c.tones) notes.push({ at, len: 1.5, midi: midi(t) + 12, inst: 'strings', vel: 0.45 }, { at: at + 2.5, len: 1, midi: midi(t) + 12, inst: 'strings', vel: 0.35 });
    for (const [b, v] of [[0, 0.7], [1.5, 0.4], [2.5, 0.6]] as const) notes.push({ at: at + b, len: 0.3, midi: midi('B1'), inst: 'kick', vel: v });
    for (const b of [1, 3]) notes.push({ at: at + b, len: 0.1, midi: midi('F#5'), inst: 'knock', vel: 0.6 });
    const hats = bar % 4 === 3 ? 16 : 8;
    for (let i = 0; i < hats; i++) notes.push({ at: at + (i * 4) / hats, len: 0.05, midi: midi('A#6'), inst: 'hat', vel: i % 2 ? 0.3 : 0.55 });
  });
  const memories = [
    [PHRASES[0]!, 2, 'flute'],
    [PHRASES[1]!, 4, 'bell'],
    [PHRASES[2]!, 7, 'harpsichord'],
    [PHRASES[3]!, 9, 'organ'],
    [PHRASES[4]!, 0, 'arp'],
  ] as const;
  memories.forEach(([p, tonic, inst], k) => {
    for (const [at, m, len] of inB(p.motif.map(([a, n, l]) => [a, n, l] as const), tonic, p.scale)) notes.push({ at: 16 + k * 12 + at, len, midi: m, inst, vel: 0.85 });
  });
  tune(notes, 'choir', 0.8, W6_MOTIF, 76);
  tune(notes, 'bell', 0.7, W6_MOTIF, 76);
  for (const inst of ['flute', 'bell', 'organ', 'choir'] as const) tune(notes, inst, inst === 'choir' ? 0.75 : 0.5, W6_MOTIF, 88, 2, 0, W6_SCALE);
  tune(notes, 'choir', 0.75, [[0, 'G#5', 4], [4, 'A#5', 4], [8, 'F5', 4]], 100);
  return { id: 'singularity6', name: 'The Final Intelligence', bpm: 120, beats: 112, scale: W6_SCALE, notes, gain: 1.35 };
}

export const THEMES = {
  title: title(),
  prologue: prologue(),
  overworld: overworld(),
  world1: world1(),
  camp1: camp1(),
  library1: library1(),
  observatory1: observatory1(),
  cottage1: cottage1(),
  stones1: stones1(),
  yard1: yard1(),
  guardian1: guardian1(false),
  guardianFight1: guardian1(true),
  world2: world2(),
  camp2: camp2(),
  shrine2: shrine2(),
  tree2: tree2(),
  hut2: hut2(),
  trial2: trial2(),
  well2: well2(),
  titan2: titan2(),
  hydra2: hydra2(),
  world3: world3(),
  camp3: camp3(),
  scriptorium3: scriptorium3(),
  devourer3: devourer3(),
  world4: world4(),
  overlord4: overlord4(),
  world5: world5(),
  colossus5: colossus5(),
  world6: world6(),
  singularity6: singularity6(),
} as const;
