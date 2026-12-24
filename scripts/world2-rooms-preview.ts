/**
 * World 2's four later rooms for review (docs/proposals/w2-hydra-adaptive.md §13):
 *   npx tsx scripts/world2-rooms-preview.ts <out.wav>
 * The hut, the trial, the well and the Titan's hollow, cross-faded as the
 * game does, then the Titan's fight at the same point of its room's loop.
 * Prints the times.
 */
import { writeFileSync } from 'node:fs';
import { THEMES, type ThemeName } from '../src/audio/score';
import { renderTheme, wav } from '../src/audio/synth';

const out = process.argv[2];
if (!out) throw new Error('usage: world2-rooms-preview.ts <out.wav>');
const RATE = 44100;
/** The game's cross-fade (music.ts). */
const CROSSFADE = 1.5;
const n = (s: number) => Math.round(s * RATE);

const rendered = new Map<string, Float32Array>();
const loop = (id: ThemeName) =>
  rendered.get(id) ?? (rendered.set(id, renderTheme(THEMES[id], RATE)), rendered.get(id)!);

/** In order: the track, the second of its loop it starts at, how long it plays, and what it is. */
const parts: [ThemeName, number, number, string][] = [
  ['hut2', 0, 45, '"Word by word", the hut: a small waltz, the plucked string and a music box'],
  ['trial2', 0, 42, '"The circle", the trial: a slow deep drum, the flute asking and the strings answering, then the choir'],
  ['well2', 0, 48, '"Under the moon", the well: the motif at half speed on echoing bells, and upside down under it'],
  ['titan2', 0, 46, '"The sleeping Titan", its room: the fight without its drums, low and slow'],
  ['hydra2', 46, 22, '"The Titan", the fight, from the same point of the loop'],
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
    const fadeIn = k > 0 ? Math.min(1, s / CROSSFADE) : Math.min(1, s / 2);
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
