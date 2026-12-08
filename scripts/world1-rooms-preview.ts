/**
 * World 1's other rooms for review (docs/proposals/game-audio.md §3.4, stage 3):
 *   npx tsx scripts/world1-rooms-preview.ts <out.wav>
 * About half a minute of each room's theme, cross-faded one into the next as
 * the game does, then the guardian's: the room, the fight opening (the
 * version with drums takes over at the same point of the loop), and the
 * fight closing. Prints the times.
 */
import { writeFileSync } from 'node:fs';
import { THEMES, type ThemeName } from '../src/audio/score';
import { renderTheme, wav } from '../src/audio/synth';

const out = process.argv[2];
if (!out) throw new Error('usage: world1-rooms-preview.ts <out.wav>');
const RATE = 44100;
/** The game's cross-fade (music.ts). */
const CROSSFADE = 1.5;
const n = (s: number) => Math.round(s * RATE);

const rendered = new Map<ThemeName, Float32Array>();
const loop = (id: ThemeName) => rendered.get(id) ?? (rendered.set(id, renderTheme(THEMES[id], RATE)), rendered.get(id)!);

/** In order: the theme, the second of its loop it starts at, how long it plays, and what it is. */
const parts: [ThemeName, number, number, string][] = [
  ['library1', 0, 30, '"The quiet stacks", the library: the harpsichord alone, softly'],
  ['observatory1', 0, 32, '"Under the dome", the observatory: pad, choir, the motif on high bells and stars'],
  ['cottage1', 0, 30, '"Hearth", the cottage: strings, a plucked bass and the fire'],
  ['stones1', 0, 32, '"The standing stones": a drone on B, open fifths, the flute falling in fourths'],
  ['yard1', 0, 30, '"Workshop", the yard: the hammer, the plucked string, harpsichord then flute'],
  ['guardian1', 0, 22, '"The guardian", the room: driving bass, string stabs, the motif on the organ'],
  ['guardianFight1', 22, 29, 'The fight opens: the drums come in at the same point of the loop'],
  ['guardian1', 51, 10, 'The fight closes: back to the room'],
];
const total = parts.reduce((t, p) => t + p[2], 0) + CROSSFADE;
const mix = new Float32Array(n(total));
let t = 0;
const starts: number[] = [];
parts.forEach(([id, from, len], k) => {
  starts.push(t);
  const buf = loop(id);
  const last = k === parts.length - 1;
  const span = n(len + (last ? 0 : CROSSFADE));
  for (let i = 0; i < span; i++) {
    const s = i / RATE;
    const fadeIn = k > 0 ? Math.min(1, s / CROSSFADE) : 1;
    const fadeOut = last ? Math.min(1, (len - s) / 2) : Math.min(1, Math.max(0, (len + CROSSFADE - s) / CROSSFADE));
    mix[n(t) + i]! += buf[(n(from) + i) % buf.length]! * Math.max(0, fadeIn * fadeOut);
  }
  t += len;
});
writeFileSync(out, wav(mix, RATE));

const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
parts.forEach((p, k) => console.log(`  ${clock(starts[k]!)}  ${p[3]}`));
console.log(`  ${clock(total)}  end`);
let peak = 0;
for (const x of mix) peak = Math.max(peak, Math.abs(x));
console.log(`  peak ${peak.toFixed(2)}`);
