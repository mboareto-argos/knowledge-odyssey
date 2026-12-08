/**
 * World 2's music for review (docs/proposals/game-audio.md §3.4, stage 4):
 *   npx tsx scripts/world2-preview.ts <out.wav>
 * "The six worlds" (Worlds 1 and 2 open) cross-fades into World 2's map; then
 * each of its rooms in turn, the Titan's fight, and back to the map, as the
 * game cross-fades them. Prints the times.
 */
import { writeFileSync } from 'node:fs';
import { overworldWith, THEMES, type ThemeName } from '../src/audio/score';
import { renderTheme, wav } from '../src/audio/synth';

const out = process.argv[2];
if (!out) throw new Error('usage: world2-preview.ts <out.wav>');
const RATE = 44100;
/** The game's cross-fade (music.ts). */
const CROSSFADE = 1.5;
const n = (s: number) => Math.round(s * RATE);

const rendered = new Map<string, Float32Array>();
const loop = (id: ThemeName | 'overworld:12') =>
  rendered.get(id) ?? (rendered.set(id, renderTheme(id === 'overworld:12' ? overworldWith([1, 2]) : THEMES[id], RATE)), rendered.get(id)!);

/** In order: the track, the second of its loop it starts at, how long it plays, and what it is. */
const parts: [ThemeName | 'overworld:12', number, number, string][] = [
  ['overworld:12', 12, 8, '"The six worlds", Worlds 1 and 2 open (World 2\'s phrase)'],
  ['world2', 0, 40, '"The Neural Universe", World 2\'s map: pad, heartbeat, fireflies, the motif on bells; the harp from 0:25 of it'],
  ['camp2', 0, 30, '"Lanterns", the Lantern Grove: the plucked string, low bells with the motif, fireflies'],
  ['shrine2', 0, 32, '"The shrine", the Perceptron Shrine: organ and choir, a tolling bell, the motif at half speed'],
  ['tree2', 0, 34, '"The great tree": strings, a plucked figure growing, the motif on bells, then upside down on the strings'],
  ['hydra2', 0, 40, '"The Titan", the fight: drums, the heads answering each other from 0:09, the flute from 0:34'],
  ['world2', 40, 10, 'Back on World 2\'s map'],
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
