import { TRIAL_DATA } from '../trialData.data';
import type { GuardianMap, PlaceKit, StudyKit } from './schema';
import { BP_SILVER, EMB_SILVER, hutCheck, LA_SILVER, libraryCheck, NN_SILVER, shrineCheck, treeCheck, yardCheck } from './shared';

/**
 * The Trial of Attention (ADR 0034, docs/proposals/w2-trial-adaptive.md):
 * World 02's challenge, Project 2. Everything the world built comes together:
 * the hut's embedding table, the shrine's layers, the tree's gradients and
 * PyTorch, into attention written by hand, a transformer block and a
 * character-level mini-GPT trained for real, then defended in English.
 *
 * The trial requires the tree, so PyTorch is already in the journey's
 * environment: the Torch Brazier installs nothing. Checked on 2026-12-21
 * (Python 3.13, PyTorch 2.16): the validation cell prints True and
 * 1115394 65; the small configuration (C = 128, 4 heads, 4 layers, context
 * 128) has 824,897 parameters and takes 45 ms a step at batch 32 on an Apple
 * M5's CPU (19 ms on its GPU, MPS); 5,000 steps at batch 32 with AdamW (lr
 * 1e-3) took 3.7 minutes and brought the validation loss from 4.36 to 1.54.
 *
 * The toy of the Gazing Circle: four tokens, "the owl saw it", keys in four
 * named dimensions (noun, verb, article, pronoun), √d = 2. "it" asks for the
 * noun, (2, 0, 0, 0): its scores are (0, 4, 0, 0) and its weights
 * (0.096, 0.711, 0.096, 0.096), 0.948 on owl without the scale.
 */

/** A check the Titan's list reads, by its World 02 room's short name. */
const w2 = (room: 'shrine' | 'tree' | 'hut' | 'trial', check: string) => ({ node: `w2-${room}`, check });

/**
 * “Ready for the Titan?” for World 02 (ADR 0034, docs/proposals/w2-trial-adaptive.md §13):
 * which checks across the world speak to each of the Transformer Titan's
 * criteria. Read only, shown by the Owl Arbiter, as the Yard Master shows the
 * Guardian's. The points that prepare each criterion in the Titan's own room
 * (`at`) come with that room, and the map
 * moves to the Titan's own kit then, as W1_GUARDIAN lives in the Guardian's.
 */
export const W2_TITAN: GuardianMap = {
  boss: 'w2-hydra',
  title: 'Ready for the Titan?',
  intro: 'What your checks across World 02 say about each of the Titan’s criteria.',
  note: 'This list adds no requirement and no XP; the Titan is scored by its own rubric.',
  criteria: [
    { id: 'explain', checks: [w2('tree', 'explain'), w2('shrine', 'no-bend'), w2('hut', 'pipeline'), w2('trial', 'presentation')] },
    { id: 'solve', checks: [w2('tree', 'by-hand'), w2('shrine', 'by-hand'), w2('trial', 'attention'), w2('trial', 'heads')] },
    { id: 'implement', checks: [w2('tree', 'autograd'), w2('trial', 'attention'), w2('trial', 'heads'), w2('trial', 'block')] },
    { id: 'analyse', checks: [w2('tree', 'optimisers'), w2('tree', 'init-norm'), w2('shrine', 'activations'), w2('trial', 'reading')] },
    { id: 'justify', checks: [w2('trial', 'mini-gpt'), w2('tree', 'optimisers'), w2('trial', 'presentation')] },
  ],
};

const CORPUS_URL = 'https://raw.githubusercontent.com/karpathy/ng-video-lecture/master/input.txt';

const VALIDATION_CELL = `import sys
import urllib.request
from pathlib import Path

import torch
import torch.nn.functional as F

print("Python     ", sys.version.split()[0])
print("Interpreter", sys.executable)
print("PyTorch    ", torch.__version__)
device = "cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu"
print("Device     ", device)

# A causal mask lets the first token see only itself: its output is its own value.
torch.manual_seed(0)
q, k, v = torch.randn(3, 1, 4, 8).unbind(0)
out = F.scaled_dot_product_attention(q, k, v, is_causal=True)
print(torch.allclose(out[0, 0], v[0, 0]))  # expected: True

# tiny Shakespeare, the corpus of Karpathy's lecture: about 1.1 MB, downloaded once.
URL = "${CORPUS_URL}"
path = Path("data/input.txt")
if not path.exists():
    path.parent.mkdir(exist_ok=True)
    urllib.request.urlretrieve(URL, path)
text = path.read_text(encoding="utf-8")
print(len(text), len(set(text)))  # expected: 1115394 65`;

const ACTIVATE = { unix: 'source .venv/bin/activate', powershell: '.venv\\Scripts\\Activate.ps1', cmd: '.venv\\Scripts\\activate.bat' };
const POLICY_NOTE = { os: 'powershell', text: 'If activation is blocked by the execution policy, run Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass — it only affects this terminal window — or use CMD.' } as const;

const SDPA = { title: 'PyTorch — torch.nn.functional.scaled_dot_product_attention', url: 'https://docs.pytorch.org/docs/stable/generated/torch.nn.functional.scaled_dot_product_attention.html', kind: 'docs', note: 'The reference your own attention is checked against in Part 1: its arguments, is_causal, and the plain-PyTorch version it is equivalent to.' } as const;
const CORPUS = { title: 'Karpathy — ng-video-lecture: input.txt', url: 'https://github.com/karpathy/ng-video-lecture', kind: 'code', note: 'tiny Shakespeare, the lecture’s corpus: 1,115,394 characters, 65 of them distinct. Shakespeare’s text is in the public domain.' } as const;
const VENV = { title: 'Python — Virtual Environments and Packages', url: 'https://docs.python.org/3/tutorial/venv.html', kind: 'docs', note: 'What a virtual environment is, and how to create and activate one.' } as const;

const TRIAL: StudyKit = {
  setup: {
    intro: 'Nothing new to install: the trial comes after the Great Neuron Tree, where PyTorch joined the journey’s environment. Check that it is still there, and fetch the corpus once.',
    goal: 'Python 3.11+ in the journey’s virtual environment, with PyTorch, NumPy, JupyterLab and Matplotlib, and tiny Shakespeare downloaded into a data folder.',
    fresh: [
      { title: 'Set up PyTorch at the Great Neuron Tree first', detail: 'Its Potting Bench adds PyTorch to the environment you made at the Outfitter’s Table. Come back here when its validation cell passes.', commands: {} },
      { title: 'Activate the journey’s environment', detail: 'The same .venv, in your study folder.', commands: ACTIVATE, note: POLICY_NOTE },
      { title: 'Start JupyterLab', detail: 'From the same environment, so the notebook sees PyTorch.', commands: { all: 'python -m jupyter lab' } },
      { title: 'Run the validation cell', detail: 'Create a new notebook, 00-trial.ipynb, in your study folder and run the cell below in it. The first run downloads the corpus (about 1.1 MB) into data/.', commands: {} },
    ],
    existing: [
      { title: 'Activate the environment you already use', detail: 'Use its own activation command. For an environment named .venv:', commands: ACTIVATE, note: POLICY_NOTE },
      { title: 'See whether PyTorch is in it', detail: 'A package that is missing is listed under “Package(s) not found”. If torch is missing, set it up at the Great Neuron Tree’s Potting Bench.', commands: { all: 'python -m pip show torch numpy' } },
      { title: 'Run the validation cell in your notebook', detail: 'No need to recreate anything: if the cell passes, your kit is ready. If you already have the lecture’s input.txt, copy it into data/.', commands: {} },
    ],
    check: {
      code: VALIDATION_CELL,
      expected: 'The Python and PyTorch versions, the interpreter’s path, the device found (cpu, cuda or mps), True, and 1115394 65.',
      why: 'With a causal mask the first token can attend only to itself, so its output must be its own value: if that prints True, PyTorch’s attention works as Part 1 will check yours against. 1,115,394 characters and 65 distinct ones mean the corpus arrived whole.',
      then: 'Copy the output to the top of your “Project 2” evidence, before Part 1.',
    },
    links: [SDPA, CORPUS, VENV],
  },
  prerequisites: [
    { id: 'table', label: 'The embedding table', sources: [hutCheck('embeddings'), hutCheck('pipeline'), { kind: 'skill', ...EMB_SILVER }] },
    { id: 'dot', label: 'Dot product and similarity', sources: [libraryCheck('similarity'), hutCheck('embeddings'), { kind: 'skill', ...LA_SILVER }] },
    { id: 'softmax', label: 'Softmax and cross-entropy by hand', sources: [treeCheck('by-hand'), { kind: 'skill', ...BP_SILVER }] },
    { id: 'matmul', label: 'A layer as a matrix product', sources: [shrineCheck('forward'), libraryCheck('by-hand'), { kind: 'skill', ...LA_SILVER }] },
    { id: 'norm', label: 'Initialisation and normalisation', sources: [treeCheck('init-norm'), { kind: 'skill', ...NN_SILVER }] },
    { id: 'autograd', label: 'Autograd', sources: [treeCheck('autograd'), { kind: 'skill', ...BP_SILVER }] },
    { id: 'loop', label: 'The training loop in PyTorch', sources: [treeCheck('training-loop'), { kind: 'skill', ...NN_SILVER }] },
    { id: 'optimisers', label: 'Optimisers and the learning rate', sources: [treeCheck('optimisers'), { kind: 'skill', ...NN_SILVER }] },
    {
      id: 'english',
      label: 'Technical English',
      sources: [treeCheck('talk'), shrineCheck('glossary'), hutCheck('summary'), yardCheck('presentation')],
    },
  ],
  units: [
    {
      id: 'tokens-in',
      title: 'Tokens in, vectors out',
      text: 'Here a token is one character: tiny Shakespeare has 65 of them, so the vocabulary is 65. Each id picks a row of the token table (65 × C), exactly as at the hut, and each position t picks a row of a second table, the position table (T × C). The model reads their sum: for a batch of B sequences of T characters, a tensor of shape (B, T, C). With C = 128 and T = 128, that is 8,320 numbers for the tokens and 16,384 for the positions, all learned.',
      step: 'practicalChallenge',
      intro: true,
      needs: ['table'],
      skimWith: EMB_SILVER,
      reinforce: 'First go back to the hut’s Spore Field, at the Lookup station, and check that an id picks a row; then build a 65 × 8 nn.Embedding and print the shape it returns for a batch of shape (4, 16).',
    },
    {
      id: 'asking-and-announcing',
      title: 'Asking and announcing',
      text: 'Each token makes three vectors from its own, by three learned matrices. Its query says what it is looking for; its key announces what it has; its value is what it hands over. The score between two tokens is the dot product of one’s query with the other’s key: large when the question and the announcement point the same way. In the Gazing Circle, “it” asks for the noun with the query (2, 0, 0, 0); the keys of the, owl, saw and it are (0, 0, 2, 0), (2, 0, 0, 0), (0, 2, 0, 0) and (0, 0, 0, 2), so its scores are (0, 4, 0, 0): only owl answers. For all tokens at once, the scores are one matrix product, QKᵀ, of shape T × T.',
      step: 'practicalChallenge',
      needs: ['dot'],
      reinforce: 'First go back to the Spore Field’s Near station: the dot product grows with length as well as direction. Then compute by hand the scores of the query (0, 0, 2, 0) against the four keys above.',
    },
    {
      id: 'scale-then-softmax',
      title: 'Scale, then softmax',
      text: 'The scores become weights with a softmax, row by row, so each row sums to 1. Divide them first by √d, the square root of the key’s length: with entries of variance 1, a dot product of d terms has a standard deviation of √d, and large scores push the softmax onto a single token, where its gradient all but vanishes. For “it”, (0, 4, 0, 0) / 2 gives the weights 0.096, 0.711, 0.096 and 0.096; without the scale, owl takes 0.948. Compute the softmax stably: subtract each row’s maximum before the exponential, which changes nothing but the overflow.',
      step: 'practicalChallenge',
      needs: ['softmax'],
      reinforce: 'First redo the tree’s softmax by hand: softmax(0, 2) = (0.119, 0.881). Then compute softmax(0, 2, 0, 0) and softmax(0, 4, 0, 0) and see the largest weight grow.',
      stretch: 'Draw 1,000 random queries and keys of length d = 4, 16, 64 and 256, and plot the standard deviation of the scores and the mean largest weight over eight keys, with and without the scale.',
    },
    {
      id: 'only-the-past',
      title: 'Only the past',
      text: 'A model that predicts the next character must not see it. The causal mask lets token t attend only to tokens 0 to t: set every score above the diagonal to −∞ before the softmax, so its weight comes out exactly 0 and the rest of the row still sums to 1. In the Gazing Circle, “the” then sees only itself (weight 1), “owl” gives 0.881 to “the”, and “saw” gives 0.787 to “owl”. Test it: change the last token of a sequence, and every earlier output must stay the same.',
      step: 'practicalChallenge',
      needs: [],
      stretch: 'Set the masked weights to zero after the softmax instead, and show why the rows no longer sum to 1.',
    },
    {
      id: 'many-heads',
      title: 'Many heads',
      text: 'One head looks for one thing. h heads of size d = C / h look for h things at once, for the same cost: project to (B, T, C), view it as (B, T, h, d), transpose to (B, h, T, d), attend in every head, transpose back, concatenate to (B, T, C) and project once more. With B = 4, T = 128, C = 128 and h = 4, the scores are (4, 4, 128, 128). In the Four Totems, one owl looks for the noun and another for the verb: concatenated, “it” carries both.',
      step: 'practicalChallenge',
      needs: ['matmul'],
      reinforce: 'First go back to the shrine’s forward pass and write the shape of every product, then reshape a (2, 3, 8) tensor to (2, 3, 2, 4) and transpose it to (2, 2, 3, 4), printing each shape.',
      stretch: 'Count the parameters of one attention layer by hand (query, key and value without bias, an output projection with bias): with C = 128, 4·128² + 128 = 65,664.',
    },
    {
      id: 'order',
      title: 'Order',
      text: 'Without a mask, attention does not see order at all: shuffle the tokens and the outputs are only shuffled the same way. In the Four Totems, with no mask and no positions, “the owl saw it” and “it saw the owl” give “it” the same output, (2.845, 0.385). A causal mask leaks a little order, since a later token sees more of them, but not which came first among those it sees. Positions say it outright. The lecture learns a position table; the original paper adds fixed sines and cosines of different frequencies. Either way the position is added to the token’s vector before the first block.',
      step: 'practicalChallenge',
      needs: [],
      stretch: 'Read about rotary embeddings (RoPE), which rotate the queries and keys by their position instead of adding to the input, and say what they keep that a learned table loses.',
    },
    {
      id: 'the-block',
      title: 'The block',
      text: 'A block is attention, where tokens talk, then an MLP, where each token thinks on its own, four times wider than C. Each is wrapped in a residual, x + f(x): the gradient has a straight road back through every block, as the tree’s gradient-norm plot told you it needs. Each also gets a layer norm, which normalises each token’s vector over its C features, not over the batch like batch norm. GPT-2 puts the norm first, x + attn(ln(x)), then x + mlp(ln(x)): pre-LN, steadier to train deep. Stack several, add a final layer norm and a linear head to 65 logits.',
      step: 'practicalChallenge',
      needs: ['norm', 'autograd'],
      reinforce: 'First go back to the tree’s Part 3 and say what batch normalisation changed in your gradient norms; then apply nn.LayerNorm(8) to a (2, 3, 8) tensor and check that each token’s 8 numbers have mean 0 and variance 1.',
      stretch: 'Read The Annotated Transformer’s encoder layer, which puts the norm after the residual (post-LN), and say what that changes for a deep stack.',
    },
    {
      id: 'train-it',
      title: 'Train it',
      text: 'Split once, 90/10: 1,003,854 characters to train on and 111,540 to validate. Before training, the loss should sit near ln 65 ≈ 4.17, the loss of a uniform guess over 65 characters; far above it means the initialisation is off. The lecture’s gpt.py (C = 384, 6 heads, 6 layers, context 256) has 10,788,929 parameters and wants a GPU. For a CPU, take C = 128, 4 heads, 4 layers, context 128: 824,897 parameters. On a recent laptop’s CPU, at batch 32 with AdamW and a learning rate of 1e-3, 5,000 steps took under 4 minutes and brought the validation loss from 4.36 to about 1.54; an older CPU may take a few times longer. Record the configuration, the device and the time; then sample 500 characters, one at a time, each fed back in.',
      step: 'practicalChallenge',
      needs: ['loop', 'optimisers'],
      reinforce: 'First go back to the tree’s training loop and name each line; then train the lecture’s bigram model (a single 65 × 65 table) and see where its validation loss stops.',
      stretch: 'Sample at temperatures 0.5, 1 and 1.5 and describe what each does to the text.',
    },
    {
      id: 'read-and-break',
      title: 'Read it, then break it',
      text: 'An attention map is one head’s weights over one sample: a T × T grid, dark above the diagonal. Pick a head and say, in one sentence, what it looks at (often the previous character, or the start of the word). Then break one thing and train again on the same budget, seed and split: remove the position table, or move the norms after the residuals. Plot the two validation curves together and explain the gap — the Titan will ask you to compare two variants.',
      step: 'practicalChallenge',
      needs: [],
      stretch: 'Try pre-LN and post-LN at two depths, 4 and 8 blocks, and see where post-LN starts to struggle.',
    },
    {
      id: 'present-the-block',
      title: 'Present the block',
      text: 'Five minutes in English: what a query, a key and a value are, how the scores become weights, why the mask, why many heads, and what the residuals and the norms are for. Show your attention map and your ablation. Use query, key, value, attention weights, scaled dot product, causal mask, head, residual connection, layer norm and ablation. Then take two questions.',
      step: 'englishPresentation',
      needs: ['english'],
      reinforce: 'First go back to the shrine’s glossary and add the ten words above, each with a one-line definition in English, then record one minute on the causal mask.',
      stretch: 'Give a two-minute version for a product manager: why a model that writes text can only look back, without the words “matrix” or “softmax”.',
    },
  ],
  warmup: {
    intro: 'Five quick questions, on paper, before the dais. Check each answer honestly. If all five are right, the unit on tokens in and vectors out is yours to skim today.',
    questions: [
      { q: 'An embedding table for 65 tokens with C = 128: what shape?', a: '65 × 128.' },
      { q: 'What is the dot product of (2, 0, 0, 0) and (2, 0, 0, 0)?', a: '4.' },
      { q: 'What is softmax(0, 2)?', a: '(0.119, 0.881): e⁰ and e² over their sum.' },
      { q: 'Q and K both have shape T × d. What shape is QKᵀ?', a: 'T × T: one score for every pair of tokens.' },
      { q: 'A model gives the same probability to each of 65 characters. What is its cross-entropy loss?', a: 'ln 65 ≈ 4.17.' },
    ],
    level: 'silver',
  },
  guardian: W2_TITAN,
  circle: {
    data: TRIAL_DATA,
    stations: [
      { id: 'scores', label: 'Scores', text: 'Four stones: the owl saw it. Each has a key, what it announces; one of them asks, with its query. Which stone will it look at?' },
      { id: 'scale', label: 'Scale', text: 'Divide the scores by √d, here √4 = 2, then a softmax turns them into weights that sum to 1.' },
      { id: 'mask', label: 'Mask', text: 'Every row is a token asking, every column a stone it may look at. The causal mask puts out the stones that come later.' },
      { id: 'mix', label: 'Mix', text: 'The output is the values, mixed by the weights: this is what the asking token takes away.' },
    ],
    text: {
      names: 'A toy: these four dimensions have names so you can do it by hand. In a trained head the queries, keys and values are learned, and their dimensions have no names.',
      scores: 'A score is a dot product: it is large where the query and the key point the same way. For every token at once, the scores are QKᵀ.',
      scale: 'Without the scale, the softmax picks one stone and stops listening, and the more dimensions, the worse it gets. Dividing by √d keeps the scores’ spread near 1 whatever d is.',
      mask: 'The mask sets a later stone’s score to −∞ before the softmax, so its weight is exactly 0 and each row still sums to 1.',
      mix: '“it” held nothing of its own, (0, 0). After attention it carries mostly the owl: that is how a pronoun can learn what it stands for.',
    },
    reference: { title: 'Dive into Deep Learning — Attention Scoring and Masking', url: 'https://d2l.ai/chapter_attention/attention-scoring.html', kind: 'book', note: 'The same scores, scale and masked softmax, in code.' },
  },
  totems: {
    data: TRIAL_DATA,
    stations: [
      { id: 'heads', label: 'Heads', text: 'Two owls watch the same four stones, each with its own queries. Pick the token that asks and compare what each owl brings back.' },
      { id: 'order', label: 'Order', text: 'The same four words in two orders, with no mask. “it” asks for the noun in both. Will it get the same output?' },
      { id: 'shapes', label: 'Shapes', text: 'Follow one batch from the ids to the logits. Say each shape before you reveal it.' },
    ],
    text: {
      heads: 'Each owl listens for something different. Their outputs are laid side by side, and one last matrix, the output projection, mixes them.',
      order: 'Shuffle the stones: without positions, nothing changes. The weights only follow the words to their new places. Once each place adds its own vector, here the paper’s sines and cosines added to the queries and keys, the two orders come apart.',
      mask: 'A causal mask, as in a GPT, leaks a little order, since a later token sees more stones. Positions are still what tells it which came first.',
      shapes: 'The heads share the width, d = C / h, so more heads add no parameters. The scores are the only tensor that grows with T²: that is the price of a longer context.',
    },
    reference: { title: 'Dive into Deep Learning — Self-Attention and Multiple Heads', url: 'https://d2l.ai/chapter_attention/multihead-attention.html', kind: 'book', note: 'The heads split, attended in parallel and concatenated, in code.' },
  },
  tutor: [
    'Lead me through each step instead of giving it to me, and never hand me finished code: review the code I write.',
    'Ask me for the shape of every tensor before any number.',
    'Ask me to predict before you reveal: “Which stone does it look at?”, “What does the mask hide?”',
    'Accept no attention of mine until it matches torch.nn.functional.scaled_dot_product_attention, with and without the mask.',
    'Accept no comparison of two variants without the same budget, the same seed and the same split.',
  ],
};

export const PLACE_KIT: PlaceKit = { place: 'w2-trial', kit: TRIAL };
