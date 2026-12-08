/**
 * Render the game's sound effects to one WAV for review (docs/proposals/game-audio.md §3.2):
 *   npx tsx scripts/sfx-preview.ts <out.wav>
 * Each effect plays once after a short pause (the steps as a little walk), and
 * the list of when each one starts is printed.
 */
import { writeFileSync } from 'node:fs';
import { EFFECT_IDS, SFX, renderEffect, type EffectId } from '../src/audio/sfx';
import { wav } from '../src/audio/synth';

const [file] = process.argv.slice(2);
if (!file) throw new Error('usage: sfx-preview.ts <out.wav>');
const rate = 44100;
const GAP = 0.9;
const parts: Float32Array[] = [new Float32Array(Math.round(0.5 * rate))];
let t = 0.5;
const rows: string[] = [];
const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const isStep = (id: EffectId) => id.startsWith('step');
for (const id of EFFECT_IDS) {
  const one = renderEffect(SFX[id], rate);
  rows.push(`${fmt(t)}  ${id.padEnd(11)} ${SFX[id].name}`);
  // A step is heard as a short walk: six of them, a little apart.
  const times = isStep(id) ? 6 : 1;
  const spacing = Math.round(0.27 * rate);
  const len = isStep(id) ? spacing * (times - 1) + one.length : one.length;
  const seg = new Float32Array(len);
  for (let k = 0; k < times; k++) seg.set(one, k * spacing);
  parts.push(seg, new Float32Array(Math.round(GAP * rate)));
  t += len / rate + GAP;
}
const all = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
let o = 0;
for (const p of parts) {
  all.set(p, o);
  o += p.length;
}
writeFileSync(file, wav(all, rate));
console.log(rows.join('\n'));
console.log(`${file}: ${fmt(all.length / rate)}`);
