/**
 * Count the letter pairs of the Moonwell's two texts (ADR 0035), the only
 * thing its data needs from them: tiny Shakespeare (the old water) and Alice's
 * Adventures in Wonderland (the new). The texts themselves stay out of the
 * repository, and this script out of CI, since it needs the network.
 *
 *   npx tsx scripts/well-counts.ts                    download both, write scripts/data/well-counts.json
 *   npx tsx scripts/well-counts.ts <old.txt> <new.txt>  the same, from files already saved
 *
 * It stops if a text is not the one counted before (its SHA-256), so a revised
 * book never changes the numbers unseen.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { countPairs, foldText } from '../src/domain/bigram';

const SOURCES = {
  old: { url: 'https://raw.githubusercontent.com/karpathy/ng-video-lecture/master/input.txt', sha256: '86c4e6aa9db7c042ec79f339dcb96d42b0075e16b8fc2e86bf0ca57e2dc565ed' },
  fresh: { url: 'https://www.gutenberg.org/cache/epub/11/pg11.txt', sha256: '01b38ea4c710a84bc18d0bd41271a5a1a92b94e97b2812f4dece97d4a694725e' },
};
const DEPTHS = [100, 1000, 10_000, 100_000];
const CUPS = [200, 1000, 5000];

async function read(source: { url: string; sha256: string }, file?: string): Promise<string> {
  const bytes = file ? readFileSync(file) : Buffer.from(await (await fetch(source.url)).arrayBuffer());
  const hash = createHash('sha256').update(bytes).digest('hex');
  if (hash !== source.sha256) throw new Error(`${file ?? source.url} is not the text counted before (SHA-256 ${hash}).`);
  return bytes.toString('utf8').replace(/\r\n/g, '\n');
}

/** 90% to train on, the rest held out, and the pairs at the start of the training text for each size. */
function split(text: string, sizes: readonly number[]) {
  const cut = Math.floor(0.9 * text.length);
  const train = text.slice(0, cut);
  return { train: [...sizes, cut].map((letters) => ({ letters, pairs: countPairs(train.slice(0, letters)) })), held: countPairs(text.slice(cut)) };
}

const [oldFile, newFile] = process.argv.slice(2);
const old = await read(SOURCES.old, oldFile);
const book = await read(SOURCES.fresh, newFile);
const story = book.slice(book.indexOf('CHAPTER I.\n'), book.indexOf('*** END OF THE PROJECT'));
const out = fileURLToPath(new URL('./data/well-counts.json', import.meta.url));
mkdirSync(fileURLToPath(new URL('./data/', import.meta.url)), { recursive: true });
writeFileSync(out, `${JSON.stringify({ old: split(foldText(old), DEPTHS), fresh: split(foldText(story), CUPS) })}\n`);
console.log(`Wrote ${out}`);
