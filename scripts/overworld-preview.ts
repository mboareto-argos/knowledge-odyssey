/**
 * The overworld's theme for review (docs/proposals/game-audio.md §3.3):
 *   npx tsx scripts/overworld-preview.ts <out.wav>
 * Plays the end of the title's theme cross-fading into "The six worlds" with
 * every world open, then the theme again as heard with World 1 alone open
 * (the other five motifs from afar). Prints where each world's phrase starts.
 */
import { writeFileSync } from 'node:fs';
import { loopSeconds, overworldWith, THEMES } from '../src/audio/score';
import { renderTheme, wav } from '../src/audio/synth';

const out = process.argv[2];
if (!out) throw new Error('usage: overworld-preview.ts <out.wav>');
const RATE = 44100;
/** The game's cross-fade (music.ts). */
const CROSSFADE = 1.5;
const LEAD = 6;
const GAP = 2;

const title = renderTheme(THEMES.title, RATE);
const all = renderTheme(overworldWith([1, 2, 3, 4, 5, 6]), RATE);
const one = renderTheme(overworldWith([1]), RATE);
const n = (s: number) => Math.round(s * RATE);
const loop = loopSeconds(THEMES.overworld);
const mix = new Float32Array(n(LEAD + loop + GAP + loop + 1));
// The title's last seconds, then a linear cross-fade into the overworld from its start, as the game does.
const from = title.length - n(LEAD);
for (let i = 0; i < n(LEAD) + n(CROSSFADE); i++) {
  const fade = Math.min(1, Math.max(0, (i - n(LEAD)) / n(CROSSFADE)));
  mix[i]! += title[(from + i) % title.length]! * (1 - fade);
}
for (let i = 0; i < all.length; i++) mix[n(LEAD) + i]! += all[i]! * Math.min(1, i / n(CROSSFADE));
const second = n(LEAD + loop + GAP);
mix.set(one, second);
writeFileSync(out, wav(mix, RATE));

const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const phrase = loop / 6;
const worlds = THEMES.overworld.sections!.map((s) => s.world);
console.log('The title fades into "The six worlds", every world open:');
worlds.forEach((w, k) => console.log(`  ${clock(LEAD + k * phrase)}  World ${w}`));
console.log('Again, with World 1 alone open (the others heard from afar):');
worlds.forEach((w, k) => console.log(`  ${clock(LEAD + loop + GAP + k * phrase)}  World ${w}${w === 1 ? '' : ' (locked)'}`));
console.log(`  ${clock(mix.length / RATE)}  end`);
