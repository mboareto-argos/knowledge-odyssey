/**
 * World 3's music for review (docs/proposals/game-audio.md §3.4, stage 5):
 *   npx tsx scripts/world3-preview.ts <out.wav>
 * "The six worlds" (Worlds 1–3 open) cross-fades into World 3's map for a
 * whole loop; then the Knowledge Devourer's fight, and back to the map, as
 * the game cross-fades them. Prints the times.
 */
import { writeFileSync } from 'node:fs';
import { loopSeconds, overworldWith, THEMES, type ThemeName } from '../src/audio/score';
import { renderTheme, wav } from '../src/audio/synth';

const out = process.argv[2];
if (!out) throw new Error('usage: world3-preview.ts <out.wav>');
const RATE = 44100;
/** The game's cross-fade (music.ts). */
const CROSSFADE = 1.5;
const n = (s: number) => Math.round(s * RATE);

type Track = ThemeName | 'overworld:123';
const rendered = new Map<Track, Float32Array>();
const loop = (id: Track) => rendered.get(id) ?? (rendered.set(id, renderTheme(id === 'overworld:123' ? overworldWith([1, 2, 3]) : THEMES[id], RATE)), rendered.get(id)!);

/** In order: the track, the second of its loop it starts at, how long it plays, and what it is. */
const parts: [Track, number, number, string][] = [
  ['overworld:123', 20, 8, '"The six worlds", Worlds 1–3 open (World 3\'s phrase)'],
  ['world3', 0, loopSeconds(THEMES.world3), '"The LLM Frontier", World 3\'s map: the harpsichord\'s running figure, the motif; the choir from 0:22 of it; two steps higher at 0:38'],
  ['devourer3', 0, 44, '"The Knowledge Devourer", the fight: the motif swallowed on the organ at 0:09, spat out backwards on the harpsichord at 0:18, dragged out by the choir at 0:31'],
  ['world3', 0, 10, 'Back on World 3\'s map'],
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
