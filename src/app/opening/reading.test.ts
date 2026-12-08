import { describe, expect, it } from 'vitest';

import { lettersAt, press, startReading, tick, TYPE_MS, typedOut, type PrologueLine } from './reading';

const LINES: PrologueLine[] = [
  { scene: 0, text: 'Beyond the gate.', n: 1 },
  { scene: 1, text: 'Six worlds.', n: 2 },
];

describe('reading the prologue', () => {
  it('types a line a letter at a time, never past its end', () => {
    let r = startReading(LINES, false);
    expect(r).toEqual({ at: 0, shown: 0 });
    r = tick(r, LINES);
    expect(r.shown).toBe(1);
    r = tick(r, LINES, 100);
    expect(r.shown).toBe(LINES[0]!.text.length);
    expect(typedOut(r, LINES)).toBe(true);
    expect(tick(r, LINES)).toBe(r);
    expect(tick({ at: 0, shown: 3 }, LINES, 0)).toEqual({ at: 0, shown: 3 });
  });

  it('a press completes the line, the next goes on, and past the last one the reading is over', () => {
    let r: ReturnType<typeof press> = startReading(LINES, false);
    r = press(r, LINES, false)!;
    expect(r).toEqual({ at: 0, shown: LINES[0]!.text.length });
    r = press(r, LINES, false)!;
    expect(r).toEqual({ at: 1, shown: 0 });
    r = press(r, LINES, false)!;
    expect(typedOut(r, LINES)).toBe(true);
    expect(press(r, LINES, false)).toBeNull();
  });

  it('with reduced motion every line is whole at once', () => {
    let r = startReading(LINES, true);
    expect(typedOut(r, LINES)).toBe(true);
    r = press(r, LINES, true)!;
    expect(r).toEqual({ at: 1, shown: LINES[1]!.text.length });
    expect(press(r, LINES, true)).toBeNull();
  });
});

describe('the typing’s pace', () => {
  it('types a letter every 28 ms on its own', () => {
    expect([lettersAt(100, 0), lettersAt(100, TYPE_MS * 10), lettersAt(100, TYPE_MS * 10 + 5), lettersAt(100, 60_000)]).toEqual([0, 10, 10, 100]);
  });

  it('keeps step with the narrator: half the line at half the voice, the last letter with the last word', () => {
    expect(lettersAt(120, 4000, 8)).toBe(60);
    expect(lettersAt(120, 7990, 8)).toBe(119);
    expect(lettersAt(120, 8000, 8)).toBe(120);
    expect(lettersAt(120, 20_000, 8)).toBe(120);
    expect(lettersAt(120, -5, 8)).toBe(0);
  });
});
