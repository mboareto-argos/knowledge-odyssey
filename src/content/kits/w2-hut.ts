import { HUT_DATA } from '../hutData.data';
import type { PlaceKit, StudyKit } from './schema';
import { LA_GOLD, LA_SILVER, libraryCheck, shrineCheck } from './shared';

/**
 * The Hermit's Toadstool (ADR 0033, docs/proposals/w2-hut-adaptive.md):
 * World 02's side place. Text becomes numbers: UTF-8 bytes, merged by BPE into
 * tokens, tokens into ids, and ids into rows of an embedding table, where
 * nearness by cosine says something about meaning, and analogies sometimes
 * work.
 *
 * The hut opens after the shrine, like the tree, so it may come before the
 * tree and cannot count on PyTorch. Its kit adds only tiktoken; the GloVe
 * vectors are read with NumPy from gensim-data's file, since gensim itself
 * builds no wheel for Python 3.14 or newer (checked 2026-12-21 on 3.15).
 *
 * Checked on 2026-12-21 against the real file (glove-wiki-gigaword-50, Python
 * 3.15, NumPy 2.5): the nearest words to "word" are phrase, meaning and words;
 * king − man + woman gives king itself (0.885) before queen (0.852) unless the
 * question's words are left out.
 */

const GLOVE_URL = 'https://github.com/RaRe-Technologies/gensim-data/releases/download/glove-wiki-gigaword-50/glove-wiki-gigaword-50.gz';

const VALIDATION_CELL = `import gzip
import sys
import urllib.request
from pathlib import Path

import numpy as np
import tiktoken

print("Python     ", sys.version.split()[0])
print("Interpreter", sys.executable)
print("tiktoken   ", tiktoken.__version__)
print("NumPy      ", np.__version__)

enc = tiktoken.get_encoding("o200k_base")
ids = enc.encode("hello world")
print(ids, enc.decode(ids) == "hello world")

# GloVe, 50 dimensions, 400,000 words (Wikipedia 2014 + Gigaword 5, PDDL): about 66 MB, downloaded once.
URL = "${GLOVE_URL}"
path = Path("data/glove-wiki-gigaword-50.gz")
if not path.exists():
    path.parent.mkdir(exist_ok=True)
    urllib.request.urlretrieve(URL, path)

with gzip.open(path, "rt", encoding="utf-8") as f:
    n, d = map(int, f.readline().split())
    words, rows = [], []
    for line in f:
        w, *v = line.rstrip().split(" ")
        words.append(w)
        rows.append(v)
vectors = np.array(rows, dtype=np.float32)
index = {w: i for i, w in enumerate(words)}
print(vectors.shape)  # expected: (400000, 50)

unit = vectors / np.linalg.norm(vectors, axis=1, keepdims=True)
sims = unit @ unit[index["word"]]
print([words[i] for i in np.argsort(-sims)[1:4]])  # expected: ['phrase', 'meaning', 'words']`;

const ACTIVATE = { unix: 'source .venv/bin/activate', powershell: '.venv\\Scripts\\Activate.ps1', cmd: '.venv\\Scripts\\activate.bat' };
const POLICY_NOTE = { os: 'powershell', text: 'If activation is blocked by the execution policy, run Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass — it only affects this terminal window — or use CMD.' } as const;

const TIKTOKEN = { title: 'OpenAI — tiktoken', url: 'https://github.com/openai/tiktoken', kind: 'code', note: 'The fast BPE tokenizer of OpenAI’s models; o200k_base is the encoding this place compares yours with.' } as const;
const GLOVE = { title: 'gensim-data — glove-wiki-gigaword-50', url: 'https://github.com/piskvorky/gensim-data', kind: 'docs', note: 'Where the file comes from: Stanford’s GloVe vectors, trained on Wikipedia 2014 and Gigaword 5 (6 billion tokens, uncased), released under the PDDL, in gensim-data’s copy of about 66 MB. The cell reads it with NumPy; gensim itself is not needed.' } as const;
const VENV = { title: 'Python — Virtual Environments and Packages', url: 'https://docs.python.org/3/tutorial/venv.html', kind: 'docs', note: 'What a virtual environment is, and how to create and activate one.' } as const;

const HUT: StudyKit = {
  setup: {
    intro: 'The hut needs a production tokenizer and a set of real word vectors. Add tiktoken to the environment you set up at the Outfitter’s Table, and download the GloVe vectors once; NumPy reads them, nothing else is needed.',
    goal: 'Python 3.11+ in the journey’s virtual environment, with tiktoken added to NumPy, JupyterLab and Matplotlib, installed with `python -m pip` into that environment, and the 50-dimensional GloVe vectors downloaded into a data folder.',
    fresh: [
      { title: 'Activate the journey’s environment', detail: 'The .venv you created at the Outfitter’s Table, in your study folder. If you never made one, go back there first: it takes two commands.', commands: ACTIVATE, note: POLICY_NOTE },
      { title: 'Install tiktoken into it', detail: 'A small package with ready-made builds for every recent Python.', commands: { all: 'python -m pip install tiktoken' }, link: TIKTOKEN },
      { title: 'Start JupyterLab', detail: 'From the same environment, so the notebook sees tiktoken.', commands: { all: 'python -m jupyter lab' } },
      { title: 'Run the validation cell', detail: 'Create a new notebook, 00-toadstool.ipynb, in your study folder and run the cell below in it. The first run downloads the GloVe vectors (about 66 MB) into data/; later runs read them from there.', commands: {} },
    ],
    existing: [
      { title: 'Activate the environment you already use', detail: 'Use its own activation command. For an environment named .venv:', commands: ACTIVATE, note: POLICY_NOTE },
      { title: 'See whether tiktoken is in it', detail: 'A package that is missing is listed under “Package(s) not found”.', commands: { all: 'python -m pip show tiktoken numpy' } },
      { title: 'Install only what is missing', detail: 'Replace the placeholder with the missing names, for example: python -m pip install tiktoken', commands: { all: 'python -m pip install <missing packages>' } },
      { title: 'Run the validation cell in your notebook', detail: 'No need to recreate anything: if the cell passes, your kit is ready. If you already have glove-wiki-gigaword-50.gz from gensim’s own downloader, copy it into data/.', commands: {} },
    ],
    check: {
      code: VALIDATION_CELL,
      expected: 'The Python, tiktoken and NumPy versions, the interpreter’s path, two token ids and True, (400000, 50), and [\'phrase\', \'meaning\', \'words\'].',
      why: 'If "hello world" comes back whole, tiktoken encodes and decodes. If the file loads into 400,000 rows of 50 numbers and the neighbours of "word" make sense, the vectors are real and your cosine works. gensim is not used: it builds no wheel for Python 3.14 or newer.',
      then: 'Copy the output to the top of your “Build a tokenizer” evidence, before Part 1.',
    },
    links: [TIKTOKEN, GLOVE, VENV],
  },
  prerequisites: [
    { id: 'numpy', label: 'Vectorised NumPy', sources: [libraryCheck('numpy'), { kind: 'skill', ...LA_SILVER }] },
    { id: 'matmul', label: 'A layer as a matrix product', sources: [shrineCheck('forward'), libraryCheck('by-hand'), { kind: 'skill', ...LA_SILVER }] },
    { id: 'similarity', label: 'Dot product and distance', sources: [libraryCheck('similarity'), { kind: 'skill', ...LA_SILVER }] },
  ],
  units: [
    {
      id: 'text-is-bytes',
      title: 'Text is bytes',
      text: 'A model never sees letters. Python’s "ação".encode("utf-8") gives six bytes, 97 195 167 195 163 111: a and o take one byte each, ç and ã two each. An emoji takes four. A tokenizer that starts from the 256 possible bytes can encode any text at all: in the worst case a word falls back to its bytes, and nothing is ever unknown. That is why GPT-2 and the models after it work on bytes, not characters.',
      step: 'guidedExercise',
      intro: true,
      needs: [],
      stretch: 'Count how many distinct characters Unicode defines (over 150,000) and say why a vocabulary of characters would still meet characters it never saw.',
    },
    {
      id: 'count-and-merge',
      title: 'Count and merge',
      text: 'BPE learns its vocabulary from a text. Count every pair of neighbouring tokens; merge the commonest pair everywhere into one new token; repeat until you have made as many merges as you wanted. Each merge shortens the text by one token for every place the pair is replaced. When two pairs tie, a rule decides: in minbpe it is whichever pair the counting met first. On the words word ×6, words ×4, weave ×5, weaver ×4, weaving ×3 and woven ×3, the first merge is w + o (13 times), the next w + e (12), then we + a and wea + v: 129 symbols become 47 in eight merges.',
      step: 'guidedExercise',
      needs: ['numpy'],
      reinforce: 'First train the Merge Loom by hand, merge by merge, predicting each one before it is made, then do three merges of "aaabdaaabac" on paper (aa, then ab, then aa + ab) and check them against minbpe’s README, which reaches XdXac.',
    },
    {
      id: 'encode-and-decode',
      title: 'Encode and decode',
      text: 'To encode new text, start from its bytes and apply the learned merges in the order they were learned. A word the tokenizer never saw still falls apart into pieces it knows: with the eight merges above, "sword" becomes s·word and "waver", which no merge touches, stays w·a·v·e·r. Decoding is the easy way back: join the bytes of every token and read them as UTF-8. Test it on text you did not train on: decode(encode(t)) must give back t exactly.',
      step: 'guidedExercise',
      needs: ['numpy'],
      stretch: 'Encode with your vocabulary only, longest token first, ignoring the order of the merges, and find a word where the two ways disagree.',
    },
    {
      id: 'split-first',
      title: 'Split first',
      text: 'Trained on running text, BPE happily merges across spaces: on "the weaver wove the words, and the words wove the weaver", the first merge is e plus a space, and by the fourth a token "the w" exists. GPT-2 split the text first, with a regular expression, into words, numbers, punctuation and spaces, and merged only inside each piece; GPT-4’s tokenizer keeps the idea. minbpe’s RegexTokenizer does the same with GPT-4’s pattern.',
      step: 'guidedExercise',
      needs: [],
      stretch: 'Read minbpe/regex.py and add special tokens to yours, like <|endoftext|>, that are never split or merged.',
    },
    {
      id: 'price-of-a-language',
      title: 'The price of a language',
      text: 'A tokenizer trained mostly on English text learns English words whole and cuts other languages into more pieces. The same paragraph can cost noticeably more tokens in Portuguese, and code has its own habits: indentation, brackets, long names. Tokens are what you pay for, what fills the context window, and what the model reasons over, so count them per word, not just in total, and look at the pieces.',
      step: 'guidedExercise',
      needs: [],
      reinforce: 'First count by hand the UTF-8 bytes of three Portuguese words with accents (for example coração, não, informação), then see how o200k_base splits each one.',
    },
    {
      id: 'the-table',
      title: 'The table',
      text: 'An embedding is a table: one row per token id, d numbers per row, V × d in all. The id picks a row, and that row is the token’s vector. Written as algebra, it is a one-hot vector times the table: one-hot(2) · E is E’s third row. A model learns this table like any other weights; here you use GloVe’s, already learned, 400,000 words by 50 numbers.',
      step: 'guidedExercise',
      needs: ['matmul'],
      reinforce: 'First go back to the Spore Field, at the Lookup station, and check that a one-hot vector times a small table picks a row; then write it in NumPy for a 4 × 3 table.',
    },
    {
      id: 'near-and-far',
      title: 'Near and far',
      text: 'Two vectors are near when they point the same way. The cosine, a·b / (|a||b|), measures only direction; the dot product, a·b, also grows with length, so a long vector can look close to everything. Rank neighbours by cosine. In GloVe 50, the nearest words to "word" are phrase, meaning and words. Analogies are arithmetic on directions: paris − france + italy lands nearest rome. But leave the question’s own words out: king − man + woman is nearest to king itself (0.885) before queen (0.852).',
      step: 'guidedExercise',
      needs: ['similarity'],
      skimWith: LA_GOLD,
      reinforce: 'First compute by hand the cosine and the dot product of (4, 0, 1, 0) with (3, 0, −1, 0) and with (4, 0, 1, 3), and say which is nearer by each measure.',
    },
    {
      id: 'string-to-vector',
      title: 'From string to vector',
      text: 'Without notes, tell it in order. The string becomes UTF-8 bytes. A split cuts them into pieces, and the learned merges, applied in order, turn each piece into tokens. Each token has an id in the vocabulary. Each id picks a row of the embedding table, and those rows, one per token, are what the first layer of the model reads.',
      step: 'activeReview',
      needs: [],
      reinforce: 'First go back to the Merge Loom’s Encode station and the Spore Field’s Lookup station, one after the other, and say each step aloud.',
    },
  ],
  loom: {
    data: HUT_DATA.loom,
    stations: [
      { id: 'bytes', label: 'Bytes', text: 'Before any merge, text is bytes. Guess how many bytes each string takes in UTF-8, then reveal.' },
      { id: 'merges', label: 'Merges', text: 'Six words with their counts: word ×6, words ×4, weave ×5, weaver ×4, weaving ×3, woven ×3. Each pull of the loom merges the commonest pair of neighbours everywhere. Which pair merges next?' },
      { id: 'encode', label: 'Encode', text: 'Four words the loom never saw, encoded by applying its eight merges in the order they were learned.' },
      { id: 'split', label: 'Split first', text: 'One sentence, trained as running text, then within the pieces of a split: letters with the space before them, punctuation apart.' },
    ],
    text: {
      bytes: 'A letter of English takes one byte, ç and ã two, an emoji four. A tokenizer that starts from the 256 bytes can encode any text: nothing is ever unknown.',
      merges: 'Each merge shortens the text by one token for every place the pair is replaced. When pairs tie, minbpe keeps the one its counting met first, so a pair earlier in the text wins.',
      encode: 'A word I have never seen still falls apart into threads I know. Waver gets no merge at all: w and a were never neighbours here, so it stays in letters.',
      split: 'Without a split, the threads cross the gaps between words: the fourth merge is already “the w”. Within the pieces of a split, a space only ever starts a token, and the vocabulary is spent on words.',
    },
    reference: { title: 'Hugging Face LLM Course — Byte-Pair Encoding tokenization', url: 'https://huggingface.co/learn/llm-course/chapter6/5', kind: 'course', note: "Read 'Training algorithm' and 'Tokenization algorithm': the same merges, by hand, on another corpus." },
  },
  spores: {
    data: HUT_DATA.field,
    stations: [
      { id: 'lookup', label: 'Lookup', text: 'Eight words, each a row of a table with four columns. A token’s id picks its row.' },
      { id: 'near', label: 'Near', text: 'Pick a word and rank the others by cosine or by dot product. Before you switch, guess: is the nearest the same?' },
      { id: 'analogy', label: 'Analogy', text: '“a is to b as c is to …?” is b − a + c, then the nearest word by cosine.' },
    ],
    text: {
      names: 'A toy: these four dimensions have names so the numbers fit in your head. The dimensions of a real embedding have no names; GloVe’s 50 are only directions learned from text.',
      lookup: 'Multiplying a one-hot vector by the table gives the row it picks, so a model does the lookup by indexing, never by the product. The table is learned like any other weight.',
      near: 'The dot product hears loudness; the cosine hears only direction. A vector with more of everything wins the dot product without pointing any closer.',
      analogy: 'The plural is one direction here, (0, 0, 0, 3), so adding it to river lands exactly on rivers.',
      fragile: 'Analogies are fragile: always leave the question’s own words out. Without that, the nearest to river − lantern + ember is river itself.',
    },
    reference: { title: 'Dive into Deep Learning — Word Similarity and Analogy', url: 'https://d2l.ai/chapter_natural-language-processing-pretraining/similarity-analogy.html', kind: 'book', note: "Read 'Applying Pretrained Word Vectors': the same neighbours and analogies, with GloVe's real vectors." },
  },
  warmup: {
    intro: 'Four quick questions, on paper, before the loom. Check each answer honestly. If all four are right, the unit on near and far is yours to skim today.',
    questions: [
      { q: 'How many bytes does "ação" take in UTF-8?', a: '6: a and o one each, ç and ã two each.' },
      { q: 'In "aaab", which pair of neighbours is commonest, and how often does it appear?', a: 'aa, twice (positions 1–2 and 2–3).' },
      { q: 'What is the cosine between (1, 0) and (3, 0)?', a: '1: they point the same way; length does not count.' },
      { q: 'An embedding table for 50,000 tokens with d = 64: how many numbers?', a: '50,000 × 64 = 3,200,000.' },
    ],
    level: 'gold',
  },
  tutor: [
    'Lead me through each step instead of giving it to me, and never hand me finished code: review the code I write.',
    'Ask me to predict before you reveal: “Which pair merges next?”, “How many bytes?”, “Which word is nearest?”',
    'Accept no tokenizer until decode(encode(t)) gives t back on a text it was not trained on.',
    'Accept no comparison of tokenizers that does not use the same text and count tokens per word, not just in total.',
    'Leave the question’s own words out of every analogy’s answers, and remind me why.',
  ],
};

export const PLACE_KIT: PlaceKit = { place: 'w2-hut', kit: HUT };
