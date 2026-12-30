/**
 * Record the Dice Rug's next-token scores (ADR 0037, docs/proposals/w3-camp-adaptive.md §7.2):
 * GPT-2 small, the smallest of the open models OpenAI released in 2019 (MIT
 * licence), run here in plain TypeScript on a few short beginnings.
 *
 * It needs two files from huggingface.co/openai-community/gpt2, revision
 * 607a30d783dfa663caf39e06633721c8d4cfcd7e, in one folder outside this
 * repository: model.safetensors (548 MB) and vocab.json (1 MB). So neither CI
 * nor `check:data` runs it: scripts/caravan-data.ts reads the JSON it writes.
 *
 *   npx tsx scripts/dice-logits.ts <folder>            write scripts/data/dice-logits.json
 *   npx tsx scripts/dice-logits.ts <folder> --look     print candidates for other beginnings
 *
 * It first checks itself on a published example: the greedy continuation of
 * "I enjoy walking with my cute dog" in Hugging Face's "How to generate text".
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawAt, nucleusSize, softmax } from '../src/domain/sampling';
import { mulberry32 } from '../src/domain/stats';

const [C, HEADS, LAYERS, VOCAB] = [768, 12, 12, 50257] as const;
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

const folder = process.argv[2];
if (!folder) throw new Error('Say which folder holds model.safetensors and vocab.json');

const file = readFileSync(join(folder, 'model.safetensors'));
const headerLength = Number(file.readBigUInt64LE(0));
const header = JSON.parse(file.subarray(8, 8 + headerLength).toString('utf8')) as Record<string, { dtype: string; shape: number[]; data_offsets: [number, number] }>;
/** One tensor, copied out so that it is aligned. */
const tensor = (name: string): Float32Array => {
  const t = header[name];
  if (!t || t.dtype !== 'F32') throw new Error(`No F32 tensor ${name}`);
  const start = 8 + headerLength;
  return new Float32Array(new Uint8Array(file.subarray(start + t.data_offsets[0], start + t.data_offsets[1])).buffer);
};
const vocab = JSON.parse(readFileSync(join(folder, 'vocab.json'), 'utf8')) as Record<string, number>;
const words = Object.fromEntries(Object.entries(vocab).map(([w, i]) => [i, w]));
/** The vocabulary writes a leading space as Ġ and a new line as Ċ. */
const shown = (id: number) => words[id]!.replaceAll('Ġ', ' ').replaceAll('Ċ', '\n');
/** Whole words only: each must be one entry of the vocabulary, which is then its token. */
const encode = (text: string): number[] =>
  text.split(/(?= )/).map((w) => {
    const id = vocab[w.replace(' ', 'Ġ')];
    if (id === undefined) throw new Error(`"${w}" is not one token`);
    return id;
  });

const wte = tensor('wte.weight');
const wpe = tensor('wpe.weight');
const layers = Array.from({ length: LAYERS }, (_, l) => {
  const pair = (n: string) => ({ w: tensor(`h.${l}.${n}.weight`), b: tensor(`h.${l}.${n}.bias`) });
  return { ln1: pair('ln_1'), qkv: pair('attn.c_attn'), out: pair('attn.c_proj'), ln2: pair('ln_2'), up: pair('mlp.c_fc'), down: pair('mlp.c_proj') };
});
const last = { w: tensor('ln_f.weight'), b: tensor('ln_f.bias') };

type Pair = { readonly w: Float32Array; readonly b: Float32Array };
const norm = (x: Float32Array, { w, b }: Pair) => {
  let mean = 0;
  for (const v of x) mean += v / C;
  let variance = 0;
  for (const v of x) variance += (v - mean) ** 2 / C;
  return x.map((v, i) => ((v - mean) / Math.sqrt(variance + 1e-5)) * w[i]! + b[i]!);
};
/** xW + b, with W stored as inputs × outputs. */
const linear = (x: Float32Array, { w, b }: Pair) => {
  const n = b.length;
  const y = Float64Array.from(b);
  for (let i = 0; i < x.length; i++) {
    const v = x[i]!;
    for (let j = 0, k = i * n; j < n; j++, k++) y[j]! += v * w[k]!;
  }
  return Float32Array.from(y);
};
const gelu = (v: number) => 0.5 * v * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (v + 0.044715 * v ** 3)));

function attend(xs: Float32Array[], l: (typeof layers)[number]): Float32Array[] {
  const d = C / HEADS;
  const qkv = xs.map((x) => linear(x, l.qkv));
  return xs.map((_, t) => {
    const y = new Float32Array(C);
    for (let h = 0; h < HEADS; h++) {
      const at = h * d;
      const scores = Array.from({ length: t + 1 }, (_, s) => {
        let dot = 0;
        for (let i = at; i < at + d; i++) dot += qkv[t]![i]! * qkv[s]![C + i]!;
        return dot / Math.sqrt(d);
      });
      softmax(scores, 1).forEach((p, s) => {
        for (let i = at; i < at + d; i++) y[i]! += p * qkv[s]![2 * C + i]!;
      });
    }
    return linear(y, l.out);
  });
}

/** The scores of every token of the vocabulary after these. */
function logits(ids: readonly number[]): number[] {
  let xs = ids.map((id, t) => wte.slice(id * C, (id + 1) * C).map((v, i) => v + wpe[t * C + i]!));
  for (const l of layers) {
    const a = attend(xs.map((x) => norm(x, l.ln1)), l);
    xs = xs.map((x, t) => x.map((v, i) => v + a[t]![i]!));
    xs = xs.map((x) => {
      const m = linear(linear(norm(x, l.ln2), l.up).map(gelu), l.down);
      return x.map((v, i) => v + m[i]!);
    });
  }
  const x = norm(xs.at(-1)!, last);
  return Array.from({ length: VOCAB }, (_, id) => {
    let dot = 0;
    for (let i = 0, k = id * C; i < C; i++, k++) dot += x[i]! * wte[k]!;
    return dot;
  });
}

const sorted = (z: readonly number[]) => z.map((score, id) => ({ id, score })).sort((a, b) => b.score - a.score);

// The published example, greedily.
const ids = encode('I enjoy walking with my cute dog');
let written = '';
for (let i = 0; i < 10; i++) {
  const next = sorted(logits(ids))[0]!.id;
  ids.push(next);
  written += shown(next);
}
if (!written.startsWith(", but I'm not sure if I'll")) throw new Error(`The check failed: "${written}"`);
console.log(`Checked against the published example: "…my cute dog${written}"`);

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
  writeFileSync(out, `${JSON.stringify({ about: { model: 'GPT-2 small', revision: '607a30d783dfa663caf39e06633721c8d4cfcd7e', vocabulary: VOCAB, seed: SEED }, prompts }, null, 1)}\n`);
  console.log(`Wrote ${out}`);
}
