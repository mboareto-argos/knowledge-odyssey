/**
 * World 5's music for review (docs/proposals/game-audio.md §3.4, stage 5):
 *   npx tsx scripts/world5-preview.ts <out.wav>
 * "The six worlds" (Worlds 1–5 open) cross-fades into World 5's map for a
 * whole loop; then the Production Colossus's fight, and back to the map, as
 * the game cross-fades them. Prints the times.
 */
import { writeFileSync } from 'node:fs';
import { loopSeconds, overworldWith, THEMES, type ThemeName } from '../src/audio/score';
import { renderTheme, wav } from '../src/audio/synth';

const out = process.argv[2];
if (!out) throw new Error('usage: world5-preview.ts <out.wav>');
const RATE = 44100;
/** The game's cross-fade (music.ts). */
const CROSSFADE = 1.5;
const n = (s: number) => Math.round(s * RATE);

type Track = ThemeName | 'overworld:12345';
const rendered = new Map<Track, Float32Array>();
const loop = (id: Track) => rendered.get(id) ?? (rendered.set(id, renderTheme(id === 'overworld:12345' ? overworldWith([1, 2, 3, 4, 5]) : THEMES[id], RATE)), rendered.get(id)!);

/** In order: the track, the second of its loop it starts at, how long it plays, and what it is. */
const parts: [Track, number, number, string][] = [
  ['overworld:12345', 40, 8, '"The six worlds", Worlds 1–5 open (World 5\'s phrase)'],
  ['world5', 0, loopSeconds(THEMES.world5), '"The Production Empire", World 5\'s map: the arpeggio\'s motif and its answer; two steps higher at 0:20; the strings rise at 0:30 and take the motif at 0:40; the arpeggio closes at 0:47'],
  ['colossus5', 0, 46, '"The Production Colossus", the fight: the motif at 0:04, its answer at 0:15, the harpsichord at 0:23; the power fails at 0:31 and comes back at 0:35, the motif at full load at 0:37'],
  ['world5', 0, 10, 'Back on World 5\'s map'],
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
