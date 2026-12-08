/**
 * Render the opening's two themes to WAV files for review (docs/proposals/opening-audio.md):
 *   npx tsx scripts/audio-preview.ts <out-dir> [loops]
 * Each file plays its loop `loops` times (2 by default), so the seam can be heard.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { THEMES } from '../src/audio/score';
import { renderTheme, wav } from '../src/audio/synth';

const [dir, loopsArg] = process.argv.slice(2);
if (!dir) throw new Error('usage: audio-preview.ts <out-dir> [loops]');
const loops = Number(loopsArg ?? 2);
const rate = 44100;
mkdirSync(dir, { recursive: true });
for (const theme of Object.values(THEMES)) {
  const t0 = performance.now();
  const one = renderTheme(theme, rate);
  const all = new Float32Array(one.length * loops);
  for (let k = 0; k < loops; k++) all.set(one, k * one.length);
  const file = join(dir, `opening-${theme.id}.wav`);
  writeFileSync(file, wav(all, rate));
  console.log(`${file}: ${theme.name}, ${(one.length / rate).toFixed(1)} s × ${loops}, rendered in ${Math.round(performance.now() - t0)} ms`);
}
