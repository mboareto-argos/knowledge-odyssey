/**
 * Record the Stencil Press's chances (ADR 0038, docs/proposals/w3-scriptorium-adaptive.md §7.2):
 * what GPT-2 small would write after "City:", for a letter that names its city
 * and for one that does not, and the chance of each option of the form.
 * scripts/lib/gpt2.ts runs the model and says which two files it needs:
 * scripts/scriptorium-data.ts reads the JSON this writes.
 *
 *   npx tsx scripts/stencil-logits.ts <folder>         write scripts/data/stencil-logits.json
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { softmax } from '../src/domain/sampling';
import { GPT2, loadGpt2, sorted } from './lib/gpt2';

const LETTERS = [
  { id: 'named', text: 'The letter came from Rome on Monday. City:' },
  { id: 'empty', text: 'The letter came on Monday. City:' },
] as const;
const OPTIONS = [' Rome', ' Paris', ' London', ' Athens', ' unknown'] as const;
/** The favourites kept for each letter. */
const KEPT = 6;

const { encode, logits, shown } = loadGpt2(process.argv[2]);
const digits = (v: number) => Number(v.toPrecision(5));
const letters = LETTERS.map(({ id, text }) => {
  const all = sorted(logits(encode(text)));
  const p = softmax(all.map((t) => t.score), 1);
  return {
    id,
    text,
    favourites: all.slice(0, KEPT).map((t, i) => ({ token: shown(t.id), chance: digits(p[i]!) })),
    options: OPTIONS.map((token) => ({ token, chance: digits(p[all.findIndex((t) => t.id === encode(token)[0])]!) })),
  };
});
const out = fileURLToPath(new URL('./data/stencil-logits.json', import.meta.url));
writeFileSync(out, `${JSON.stringify({ about: GPT2, letters }, null, 1)}\n`);
console.log(`Wrote ${out}`);
