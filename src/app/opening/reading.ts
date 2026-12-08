/**
 * Reading the prologue (ADR 0030): a list of lines, each shown over a scene and
 * typed a letter at a time. A press completes the line being typed; on a
 * complete line it moves to the next, and past the last one the reading is over.
 */
export interface PrologueLine {
  /** The scene behind the line (0–5). */
  readonly scene: number;
  readonly text: string;
  /** The panel's number out of six, when the line is one of the prologue's panels. */
  readonly n?: number;
  /** The narrated line that speaks it (content/narration.ts), when the Chronicler says it aloud. */
  readonly voice?: string;
}

/** Typing without a voice: a letter every 28 ms, about 35 a second. */
export const TYPE_MS = 28;

/**
 * Letters shown `ms` after a line began. Alone, at the typing speed; with the
 * narrator speaking it over `seconds`, in step with the voice, so the last
 * letter comes with the last word.
 */
export function lettersAt(length: number, ms: number, seconds?: number): number {
  if (ms <= 0) return 0;
  const n = seconds && seconds > 0 ? Math.floor((length * ms) / (seconds * 1000)) : Math.floor(ms / TYPE_MS);
  return Math.min(length, n);
}

export interface Reading {
  /** The line on screen. */
  readonly at: number;
  /** How many of its letters are shown. */
  readonly shown: number;
}

/** The first line, typed from nothing, or whole when motion is reduced. */
export function startReading(lines: readonly PrologueLine[], whole: boolean): Reading {
  return { at: 0, shown: whole ? (lines[0]?.text.length ?? 0) : 0 };
}

export const typedOut = (r: Reading, lines: readonly PrologueLine[]) => r.shown >= (lines[r.at]?.text.length ?? 0);

/** One more letter (or `n`; none when `n` is not positive), never past the end of the line. */
export function tick(r: Reading, lines: readonly PrologueLine[], n = 1): Reading {
  const len = lines[r.at]?.text.length ?? 0;
  return r.shown >= len || n <= 0 ? r : { at: r.at, shown: Math.min(len, r.shown + n) };
}

/** Complete the line, or go on to the next one; null when the last line was already complete. */
export function press(r: Reading, lines: readonly PrologueLine[], whole: boolean): Reading | null {
  if (!typedOut(r, lines)) return { at: r.at, shown: lines[r.at]!.text.length };
  if (r.at + 1 >= lines.length) return null;
  const next = lines[r.at + 1]!;
  return { at: r.at + 1, shown: whole ? next.text.length : 0 };
}
