/**
 * The game's music as data (docs/proposals/opening-audio.md,
 * docs/proposals/game-audio.md): loops, each a list of notes for a few
 * instruments. The synthesizer (`synth.ts`) turns a theme into samples;
 * nothing here makes a sound.
 */

export type Instrument = 'pad' | 'arp' | 'bass' | 'bell' | 'flute' | 'harpsichord' | 'strings' | 'choir' | 'organ' | 'pluck';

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

export interface Theme {
  readonly id: 'title' | 'prologue' | 'overworld' | 'world1' | 'camp1';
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

export const THEMES = { title: title(), prologue: prologue(), overworld: overworld(), world1: world1(), camp1: camp1() } as const;
