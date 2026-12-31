/**
 * Record the Dice Rug's next-token scores (ADR 0037, docs/proposals/w3-camp-adaptive.md §7.2):
 * GPT-2 small on a few short beginnings. scripts/lib/gpt2.ts runs it and says which
 * two files it needs: scripts/caravan-data.ts reads the JSON this writes.
 *
 *   npx tsx scripts/dice-logits.ts <folder>            write scripts/data/dice-logits.json
 *   npx tsx scripts/dice-logits.ts <folder> --look     print candidates for other beginnings
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { drawAt, nucleusSize, softmax } from '../src/domain/sampling';
import { mulberry32 } from '../src/domain/stats';
import { GPT2, loadGpt2, sorted } from './lib/gpt2';

const TEMPERATURES = [0.5, 0.7, 1, 1.5, 2] as const;
const TOP_PS = [0.5, 0.9, 1] as const;
/** The scores kept for each beginning, the largest first; the rest are kept as one sum per temperature. */
const KEPT = 40;
/** Chosen from a few: the tail of an old, unfiltered model holds words that do not belong in this room. The chances do not depend on it. */
const SEED = 3;
const ROLLS = 10;

const PROMPTS = [
  { id: 'certain', text: 'The United States of' },
  { id: 'favourite', text: 'The traveller opened the' },
  { id: 'open', text: 'At night the desert is' },
] as const;

const { encode, logits, shown } = loadGpt2(process.argv[2]);

if (process.argv.includes('--look')) {
  for (const text of process.argv.slice(process.argv.indexOf('--look') + 1)) {
    const all = sorted(logits(encode(text)));
    const p = softmax(all.map((t) => t.score), 1);
    console.log(`${text} | ${TEMPERATURES.map((t) => nucleusSize(softmax(all.map((x) => x.score), t), 0.9)).join('/')} |`, all.slice(0, 9).map((t, i) => `${JSON.stringify(shown(t.id))} ${p[i]!.toFixed(3)}`).join(', '));
  }
} else {
  const prompts = PROMPTS.map(({ id, text }) => {
    const all = sorted(logits(encode(text)));
    const scores = all.map((t) => t.score);
    return {
      id,
      text,
      top: all.slice(0, KEPT).map((t) => ({ token: shown(t.id), score: Number(t.score.toFixed(4)) })),
      settings: TEMPERATURES.map((temperature) => {
        const p = softmax(scores, temperature);
        return {
          temperature,
          rest: Number(p.slice(KEPT).reduce((s, v) => s + v, 0).toFixed(6)),
          cups: TOP_PS.map((topP) => {
            // Every cup is rolled with the same draws, so only the chances differ.
            const rng = mulberry32(SEED);
            return { topP, size: nucleusSize(p, topP), rolls: Array.from({ length: ROLLS }, () => shown(all[drawAt(p, topP, rng())]!.id)) };
          }),
        };
      }),
    };
  });
  const out = fileURLToPath(new URL('./data/dice-logits.json', import.meta.url));
  writeFileSync(out, `${JSON.stringify({ about: { ...GPT2, seed: SEED }, prompts }, null, 1)}\n`);
  console.log(`Wrote ${out}`);
}
