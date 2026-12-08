/**
 * World 4's music for review (docs/proposals/game-audio.md §3.4, stage 5):
 *   npx tsx scripts/world4-preview.ts <out.wav>
 * "The six worlds" (Worlds 1–4 open) cross-fades into World 4's map for a
 * whole loop; then the Autonomous Overlord's fight, and back to the map, as
 * the game cross-fades them. Prints the times.
 */
import { writeFileSync } from 'node:fs';
import { loopSeconds, overworldWith, THEMES, type ThemeName } from '../src/audio/score';
import { renderTheme, wav } from '../src/audio/synth';

const out = process.argv[2];
if (!out) throw new Error('usage: world4-preview.ts <out.wav>');
const RATE = 44100;
/** The game's cross-fade (music.ts). */
const CROSSFADE = 1.5;
const n = (s: number) => Math.round(s * RATE);

type Track = ThemeName | 'overworld:1234';
const rendered = new Map<Track, Float32Array>();
const loop = (id: Track) => rendered.get(id) ?? (rendered.set(id, renderTheme(id === 'overworld:1234' ? overworldWith([1, 2, 3, 4]) : THEMES[id], RATE)), rendered.get(id)!);

/** In order: the track, the second of its loop it starts at, how long it plays, and what it is. */
const parts: [Track, number, number, string][] = [
  ['overworld:1234', 30, 8, '"The six worlds", Worlds 1–4 open (World 4\'s phrase)'],
  ['world4', 0, loopSeconds(THEMES.world4), '"Agentic Realms", World 4\'s map: the flute\'s motif and its answer; two steps higher at 0:24; the organ low at 0:36; the flute brings it home at 0:45'],
  ['overlord4', 0, 44, '"The Autonomous Overlord", the fight: its arms come in at 0:04, 0:12 and 0:21; the organ\'s motif at 0:08; the flute at 0:25 and 0:31'],
  ['world4', 0, 10, 'Back on World 4\'s map'],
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
