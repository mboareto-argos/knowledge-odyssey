/**
 * World 1's music for review (docs/proposals/game-audio.md §3.4, stage 3):
 *   npx tsx scripts/world1-preview.ts <out.wav>
 * Walks the way a player does: "The six worlds" (World 1 open) cross-fades
 * into World 1's map, "The Foundations", for a whole loop; the camp's "By the
 * fire" follows for a whole loop; then back out to the map. Prints the times.
 */
import { writeFileSync } from 'node:fs';
import { loopSeconds, overworldWith, THEMES } from '../src/audio/score';
import { renderTheme, wav } from '../src/audio/synth';

const out = process.argv[2];
if (!out) throw new Error('usage: world1-preview.ts <out.wav>');
const RATE = 44100;
/** The game's cross-fade (music.ts). */
const CROSSFADE = 1.5;
const n = (s: number) => Math.round(s * RATE);

const over = renderTheme(overworldWith([1]), RATE);
const map = renderTheme(THEMES.world1, RATE);
const camp = renderTheme(THEMES.camp1, RATE);
const mapLoop = loopSeconds(THEMES.world1);
const campLoop = loopSeconds(THEMES.camp1);

/** Segments in order: [samples, where in its loop it starts (s), how long it plays (s)]. */
const LEAD = 8;
const BACK = 14;
const parts: [Float32Array, number, number][] = [
  [over, 0, LEAD],
  [map, 0, mapLoop],
  [camp, 0, campLoop],
  [map, 0, BACK],
];
const total = parts.reduce((t, p) => t + p[2], 0) + CROSSFADE;
const mix = new Float32Array(n(total));
const starts: number[] = [];
let t = 0;
parts.forEach(([buf, from, len], k) => {
  starts.push(t);
  const first = k > 0;
  const last = k === parts.length - 1;
  const span = n(len + (last ? 0 : CROSSFADE));
  for (let i = 0; i < span; i++) {
    const s = i / RATE;
    const fadeIn = first ? Math.min(1, s / CROSSFADE) : 1;
    const fadeOut = last ? Math.min(1, (len - s) / 2) : Math.min(1, Math.max(0, (len + CROSSFADE - s) / CROSSFADE));
    mix[n(t) + i]! += buf[(n(from) + i) % buf.length]! * fadeIn * fadeOut;
  }
  t += len;
});
writeFileSync(out, wav(mix, RATE));

const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const label = ['"The six worlds", World 1 open (the map of all worlds)', '"The Foundations", World 1\'s map (the motif on the flute; harpsichord from 0:24 of it)', '"By the fire", the camp (flute from 0:14 of it, the string answers at 0:29)', 'Back out to World 1\'s map'];
starts.forEach((s, k) => console.log(`  ${clock(s)}  ${label[k]}`));
console.log(`  ${clock(total)}  end`);
