import { CARAVAN_DATA } from '../caravanData.data';
import type { PlaceKit, StudyKit } from './schema';
import { cottageCheck, EMB_SILVER, hutCheck, PROB_GOLD, PROB_SILVER, SPEAKING_BRONZE, TF_SILVER, titanDefeated, treeCheck, trialCheck } from './shared';

/**
 * The Caravan Rest (ADR 0037, docs/proposals/w3-camp-adaptive.md): World 03's
 * way in. A spaced review of World 02 by recall, then the bridge from a
 * transformer the learner built to one that belongs to somebody else: what a
 * call costs, how the next token is drawn, what the window holds, and how many
 * trials a claim about it needs.
 *
 * No provider is chosen here, no price is stated and no model is named: they
 * change too fast. Checked on 2026-12-30: several current hosted models refuse
 * temperature and top-p, so sampling is studied on logits the learner can see.
 * The game calls no model and never asks for a key.
 *
 * The sums: a conversation of n turns with 1,000 tokens of instructions,
 * questions of 200 and answers of 400 sends 1,200 + 600(i − 1) tokens on turn
 * i. The intervals are Clopper–Pearson at 95%, two-sided.
 */

const VALIDATION_CELL = `import os
import sys
import urllib.request

# Names only: a key's value must never reach a notebook, a log or a chat.
NAMES = ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY"]  # add your provider's
found = [name for name in NAMES if os.environ.get(name)]

# A local runtime needs no key. Ollama answers on this address by default.
try:
    with urllib.request.urlopen("http://localhost:11434/api/version", timeout=2) as reply:
        local = reply.status == 200
except OSError:
    local = False

print("Python       ", sys.version.split()[0])
print("Keys found   ", ", ".join(found) or "none")
print("Local runtime", local)
print("Ready        ", bool(found) or local)  # expected: True`;

const START = { title: 'Start JupyterLab from this terminal', detail: 'It sees the variables of the terminal that starts it. If you work in C#, run your program from this terminal instead.', commands: { all: 'python -m jupyter lab' } } as const;
const LIMIT = { title: 'Set a spending limit before the first call', detail: 'In your provider’s billing page. Learn whether it stops the calls or only sends an alert: some do one, some the other. A few coins are enough for this place.', commands: {} } as const;
const CLEAN = { title: 'Decide what never goes into a prompt', detail: 'No client data, nothing from work, no private notes: what you send leaves your machine. Everything here can be done with text you invent.', commands: {} } as const;
const KEY = {
  title: 'Put the key in an environment variable',
  detail: 'Replace YOUR_PROVIDER_API_KEY with the name your SDK reads: ANTHROPIC_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY. The command asks for the key, so it stays out of your shell history, and it lasts only for this terminal.',
  commands: {
    unix: 'read -rs KEY && export YOUR_PROVIDER_API_KEY="$KEY" && unset KEY',
    powershell: '$env:YOUR_PROVIDER_API_KEY = Read-Host "Key" -MaskInput',
    cmd: 'set /p YOUR_PROVIDER_API_KEY=Key: ',
  },
  note: { os: 'powershell', text: '-MaskInput needs PowerShell 7.1 or later. Without it the key shows on the screen as you paste it.' },
} as const;

/** The Dice Rug: GPT-2 small on three beginnings. src/domain/sampling.test.ts holds every sentence below to the recorded numbers. */
const DICE: StudyKit['dice'] = {
  data: CARAVAN_DATA,
  stations: [
    { id: 'heat', label: 'Temperature', text: 'The model scores every token it knows. Temperature divides the scores before they become chances. The order never changes; the gaps do.' },
    { id: 'cup', label: 'Top-p', text: 'Top-p fills the cup with the likeliest tokens, one by one, until their chances reach p. Only what is in the cup can be rolled.' },
    { id: 'roll', label: 'Roll', text: 'The chances are set. Now the draw: the same dice, ten times.' },
  ],
  answers: {
    heat: {
      certain: '“America” falls from 96.6% to 39.8%. It is still first, but the thousands behind it now hold more than it does.',
      favourite: '“door” falls from 44.5% to 6.1%. It is still first, and it would now be drawn about one time in sixteen.',
      open: '“full” falls from 7.5% to 1.7%. It had little to lose: here the model never had a favourite.',
    },
    cup: {
      certain: 'One. “America” reaches 0.9 alone, so the other tokens never enter the cup.',
      favourite: 'It takes 845. A clear favourite is not a short list: after “door” comes a long tail of things one can open.',
      open: 'It takes 850, almost as many as the sentence with a favourite: both have a long tail.',
    },
    roll: {
      certain: 'One answer, ten times. That is not a rule, only good odds: at 96.6% each, ten in a row happen about seven times in ten.',
      favourite: 'Six different answers. The favourite came four times, close to its 44.5%.',
      open: 'Nine different answers in ten. All of them came from the same sentence and the same chances.',
    },
  },
  closing: {
    heat: 'Low temperature sharpens, high temperature flattens. At T = 2 the unlikely tokens, tens of thousands of them, outweigh the sensible ones.',
    cup: 'The cup adapts: at the same p, it holds one token when the model is sure and hundreds when it is not. A hot temperature fills it with thousands, so the two settings work together: change one at a time.',
    roll: 'Many hosted models no longer let you load these dice. They still roll them. One answer is one roll, so test with many.',
  },
  text: {
    model: 'Real scores, recorded once from GPT-2 small, an open model from 2019. It shows how sampling works, not how a model of today would answer.',
    rolls: 'Rolled once, with the same ten draws for every setting. A token need not be a whole word, so some answers stop in the middle of one.',
  },
  reference: { title: 'Hugging Face — How to generate text', url: 'https://huggingface.co/blog/how-to-generate', kind: 'site', note: 'Temperature, top-k and top-p, with code.' },
};

/** The Toll Scale: only arithmetic, in example coins. src/domain/toll.test.ts holds the texts to it. */
const TOLL: StudyKit['toll'] = {
  talk: { instructions: 1000, question: 200, answer: 400, priceIn: 1, priceOut: 5, cacheRead: 0.1, cacheWrite: 1.25 },
  bills: [10, 20, 40],
  window: 32000,
  summary: 500,
  keep: 10,
  ways: {
    cut: { label: 'Drop the oldest', lost: 'The first turns go, and with them whatever was agreed there. The start changes on every turn, so a cached prefix is lost too.' },
    summary: { label: 'Summarise', lost: 'All but the last 10 turns become 500 tokens, for the price of one more call that reads them. What the summary leaves out is gone, and nothing tells you what that was.' },
    restart: { label: 'Start again', lost: 'Only the instructions stay. It is the cheapest and the clearest, if you carry over what still matters.' },
  },
  trials: [
    { hits: 1, tries: 1 },
    { hits: 5, tries: 5 },
    { hits: 10, tries: 10 },
    { hits: 20, tries: 20 },
    { hits: 45, tries: 50 },
  ],
  claim: 0.75,
  stations: [
    { id: 'receipt', label: 'The receipt', text: 'A conversation with 1,000 tokens of instructions. Every question has 200 tokens and every answer 400. The oracle remembers nothing between letters.' },
    { id: 'load', label: 'The load', text: 'The same conversation, and a window of 32,000 tokens. Everything the oracle must read has to fit in it, and so does what it writes.' },
    { id: 'proof', label: 'The proof', text: 'Five oracles were tested, each with a different number of questions. How far would you trust each result?' },
  ],
  text: {
    sent: 'You type 2,000 tokens of questions, but each turn sends the instructions and every earlier question and answer again.',
    parts: 'In tokens. Fixed: the instructions. History: every question and answer so far. New: this question.',
    bill: 'In example coins, 1 per million tokens in and 5 per million out. Twice the turns cost about three times as much, and the more turns, the worse it gets.',
    cache: 'Once: every text counted a single time. Real: as it is sent. Cached: supposes that every turn finds the previous one in the cache, read at 10% of the price and written at 125%. The rules and the prices change with the provider: check yours.',
    load: 'None of the three is free. Choose before the window is full, and write down what you leave behind.',
    proof: '20 of 20 leaves rates down to 83% standing. 10 of 10 still allows 69%, so it cannot support 75%. And 45 of 50, with five mistakes, supports it too.',
    trials: 'It holds only if the tries are independent: the same question asked ten times is not ten tries. The last column is the chance that a model right 80% of the time scores at least as well.',
  },
  reference: { title: 'Hugging Face LLM Course — Deep dive into Text Generation Inference', url: 'https://huggingface.co/learn/llm-course/chapter1/8', kind: 'course', note: 'Prefill, decode and the metrics that make a call slow or dear.' },
};

const CARAVAN: StudyKit = {
  dice: DICE,
  toll: TOLL,
  setup: {
    intro: 'To talk to an oracle you need an address, a key and a limit. Use any provider you like, in Python or C#. With no card, or no wish to use one, a small open model on your own machine answers the same questions for free.',
    goal: 'access to one LLM, hosted (its API key in an environment variable, a spending limit set) or local (a runtime such as Ollama), from the journey’s Python environment or from C#. Never ask me for the key itself, and remind me to hide it in any output I paste.',
    paths: { fresh: 'First access', existing: 'I already have a key' },
    fresh: [
      { title: 'Choose where the oracle lives', detail: 'A hosted provider, with an account and a key of your own; or a local runtime, such as Ollama, with a small open model and no key. If you go local, skip the three steps about the key and the limit.', commands: {} },
      LIMIT,
      KEY,
      { title: 'Keep the key out of your repository', detail: 'Never write it in code or in a notebook. If you use a .env file, add it to .gitignore before you create it. If a key ever reaches a commit, revoke it at the provider: deleting the commit is not enough.', commands: {} },
      { title: 'Install your provider’s SDK', detail: 'With python -m pip in the journey’s environment, or with NuGet for C#. The provider’s quickstart gives the package’s name. A plain HTTP client works too.', commands: {} },
      CLEAN,
      START,
      { title: 'Run the validation cell', detail: 'In a new notebook, 00-caravan.ipynb. It prints the names of the variables it finds, never their values.', commands: {} },
    ],
    existing: [
      LIMIT,
      { title: 'Check where the key lives', detail: 'In an environment variable, not in code. Search your repositories for it; if it was ever committed, revoke it and make a new one.', commands: {} },
      KEY,
      CLEAN,
      START,
      { title: 'Run the validation cell', detail: 'It prints the names of the variables it finds, never their values. If your provider uses another name, add it to the list.', commands: {} },
    ],
    check: {
      code: VALIDATION_CELL,
      expected: 'The Python version, the names of the variables found (or none), whether a local runtime answered, and Ready True.',
      why: 'Ready is true when there is a key in the environment or a runtime on your machine. It does not prove that the key works: your first call in Part 2 will.',
      then: 'Copy the output to the top of Part 2 of your evidence. Read it once more first: names only, no key.',
    },
    links: [
      { title: 'Anthropic — Streaming messages', url: 'https://platform.claude.com/docs/en/build-with-claude/streaming', kind: 'docs', note: 'The events of a stream; the usage arrives at the start and, cumulative, near the end.' },
      { title: 'OpenAI — Streaming API responses', url: 'https://developers.openai.com/api/docs/guides/streaming-responses', kind: 'docs', note: 'The events of a stream, and how to read the text as it arrives.' },
      { title: 'Google — Gemini API: tokens', url: 'https://aistudio.google.com/docs/tokens', kind: 'docs', note: 'How to count tokens before a call, and where the usage is after it.' },
      { title: 'Ollama — Usage', url: 'https://docs.ollama.com/api/usage', kind: 'docs', note: 'For a local model: the token counts and timings that come with the last chunk.' },
      { title: 'Ollama — Context length', url: 'https://docs.ollama.com/context-length', kind: 'docs', note: 'The default window depends on your graphics memory and may be small: check it before Part 4.' },
    ],
  },
  prerequisites: [
    { id: 'world2', label: 'World 2 behind you', sources: [titanDefeated] },
    { id: 'tokens', label: 'Tokens and tokenizers', sources: [hutCheck('production'), hutCheck('pipeline'), { kind: 'skill', ...EMB_SILVER }] },
    { id: 'generation', label: 'Generating text with a GPT', sources: [trialCheck('mini-gpt'), { kind: 'skill', ...TF_SILVER }] },
    { id: 'attention', label: 'Attention and the causal mask', sources: [trialCheck('attention'), { kind: 'skill', ...TF_SILVER }] },
    { id: 'uncertainty', label: 'How sure a sample makes you', sources: [cottageCheck('distributions'), { kind: 'skill', ...PROB_SILVER }] },
    { id: 'speaking', label: 'Speaking without a script', sources: [trialCheck('presentation'), treeCheck('talk'), { kind: 'skill', ...SPEAKING_BRONZE }] },
  ],
  units: [
    {
      id: 'back-at-the-fire',
      title: 'Back at the fire',
      text: 'Before you use a model you did not build, write from memory how the one you built works: text to tokens, tokens to vectors, positions, attention under a mask, the block, the softmax over the vocabulary; how the loss sends gradients back; and what pretraining teaches. Only then open your notes and mark what was missing. The Embers ask the questions in order, from the check you marked weakest.',
      step: 'activeReview',
      intro: true,
      needs: ['world2'],
      reinforce: 'Take the card you missed most clearly, go back to its room in World 2, redo the point that teaches it, and write the answer again from memory the next day.',
    },
    {
      id: 'a-message-and-its-receipt',
      title: 'A message and its receipt',
      text: 'A call sends messages and gets tokens back. The model first reads the whole prompt (the prefill), then writes one token at a time (the decode). So two times matter: the time to the first token, which grows with the prompt, and the time per token after it. Streaming does not make the model faster; it lets you read while it writes. The receipt is the usage: tokens in and tokens out, with a price for each, the output usually several times dearer. At 1 coin per million in and 5 out, a call with 1,200 in and 400 out costs 0.0012 + 0.0020 = 0.0032. If the model reasons before it answers, that text is usually billed as output, even when you do not see it.',
      step: 'activeReview',
      needs: ['tokens'],
      reinforce: 'First take one paragraph in English and the same in Portuguese, count both with a tokenizer as you did at the hut, and say which costs more to send.',
    },
    {
      id: 'the-oracle-forgets-you',
      title: 'The oracle forgets you',
      text: 'The model keeps nothing between calls. A conversation works because every turn sends all of it again: the instructions, your questions and the answers so far. (Some APIs store the history for you; the model still reads it all, and you still pay for it.) With 1,000 tokens of instructions, questions of 200 and answers of 400, the first turn sends 1,200 tokens and the tenth sends 6,600; the ten together send 39,000. Twenty turns send 138,000: twice the turns, 3.5 times the tokens. The window must hold the history, the new question and the answer. What does not fit must be cut, summarised or left behind, and that is your decision, not the model’s.',
      step: 'activeReview',
      needs: [],
      stretch: 'Many providers charge less for a prefix they have just read. Find your provider’s rule: how long the prefix must be, how long it is kept and what it costs. Then change one word at the start of your instructions and show in the usage what happens to the discount.',
    },
    {
      id: 'loaded-dice',
      title: 'Loaded dice',
      text: 'The model gives a score to every token; a softmax turns the scores into chances; a draw picks one. Temperature divides the scores before the softmax. For the scores (2, 1, 0) the chances are 0.665, 0.245 and 0.090 at T = 1; 0.867, 0.117 and 0.016 at T = 0.5; 0.506, 0.307 and 0.186 at T = 2. The order never changes, only the gaps. Top-p then keeps the smallest group of the likeliest tokens whose chances reach p, and shares the chances again: with p = 0.9 and T = 1 it keeps two of the three, now 0.731 and 0.269. As T goes to 0 the draw becomes the largest score, always: in code that is an argmax, since you cannot divide by zero.',
      step: 'activeReview',
      needs: ['generation'],
      reinforce: 'First do one softmax by hand: the scores (2, 1, 0) give 7.389, 2.718 and 1 after the exponential, 11.107 in all. Divide, and check 0.665, 0.245 and 0.090. Then halve every score and do it again.',
    },
    {
      id: 'how-much-proof',
      title: 'How much proof is enough',
      text: 'An oracle that is right 80% of the time still answers five questions in a row, all right, one time in three: 0.8⁵ = 0.33. So five out of five proves little. Give every count its interval, the true rates that could reasonably have produced it. At 95%: 5 of 5 means somewhere from 48% to 100%; 10 of 10, from 69%; 20 of 20, from 83%; 8 of 10, from 44% to 97%. Ten of ten and eight of ten overlap widely: ten trials do not tell them apart. Two rules keep the interval honest: each trial needs a new needle in new text, and you fix the number of trials before you look.',
      step: 'activeReview',
      intro: true,
      needs: ['uncertainty'],
      skimWith: PROB_GOLD,
      reinforce: 'First go back to the cottage’s Tally Board, at the samples station, and see how the spread of a mean shrinks with n. Then say how many trials you would need to halve an interval’s width.',
    },
    {
      id: 'lost-on-the-long-road',
      title: 'Lost on the long road',
      text: 'Fitting in the window is not the same as being used. In 2023, Liu and others hid the answer in one of twenty documents and moved it. GPT-3.5-Turbo was right 75.8% of the time with the answer in the first document, 53.8% with it in the tenth and 63.2% with it in the last; with no documents at all it got 56.1%. Attention can reach every token, but nothing makes a model use them all equally well. Newer models do far better at finding one planted sentence, and that is the catch: the RULER authors found near-perfect scores on it from models that fell on tasks with several facts to follow or count. Measure the model you use, on a task like yours.',
      step: 'activeReview',
      needs: ['attention'],
      reinforce: 'First go back to the trial’s Gazing Circle, at the mask station: the last token may look at every one before it. Then say why being allowed to look is not the same as looking.',
      stretch: 'Hide two needles that only answer the question together (a name in one, that name’s city in the other), run it again at your longest length, and compare with the single needle.',
    },
    {
      id: 'the-limits-aloud',
      title: 'The limits, aloud',
      text: 'Close everything and explain it to an engineer who has never called a model. What is in the window: instructions, history, documents, the question and the answer itself. Why cost grows: every token sent is paid for, and a conversation sends itself again on every turn. Why time grows: the prompt is read before the first token appears, and each new token attends to all those before it. Why the middle is easier to miss: it fits, but models have been measured using the ends better. Say which of these you measured and which you only read.',
      step: 'explainWithoutNotes',
      needs: ['speaking'],
      reinforce: 'First write four words, one for each part (window, cost, time, middle), and speak for thirty seconds on each. Only then say it all in one go.',
    },
  ],
  warmup: {
    intro: 'Four quick questions, on paper, before the road. Check each answer honestly. If all four are right, the unit on how much proof is enough is yours to skim today.',
    questions: [
      { q: 'What is softmax(0, 0)?', a: '(0.5, 0.5): equal scores, equal chances.' },
      { q: 'What does the causal mask stop a token from doing?', a: 'Attending to the tokens that come after it: their scores are set to −∞ before the softmax, so their weights are 0.' },
      { q: 'A model is right 80% of the time. How many of 10 questions do you expect it to get right, and how likely is it to get the first 5 all right?', a: '8 on average; 0.8⁵ ≈ 0.33, about one time in three.' },
      { q: 'You run 10 trials and all 10 succeed. Is the true rate 100%?', a: 'It could be, but rates down to about 69% are still compatible with it, at 95% confidence.' },
    ],
    level: 'gold',
  },
  embers: {
    subject: { world: 'World 2', topics: 'neural networks, backpropagation, tokens and embeddings, attention and the transformer' },
    intro: 'Questions from World 2, one at a time, starting from the checks you marked weakest. Answer each on paper first, then turn it over and say honestly whether you had it. What you miss shows where it was taught.',
    cards: [
      { id: 'xor', node: 'w2-camp', check: 'limit', point: 'twin-lanterns', q: 'Why can one neuron not learn XOR, and what do two hidden ones change?', a: 'One neuron draws one line, and no line separates the two mixed corners from the other two. The hidden units move the points into a space where one line is enough.' },
      { id: 'no-bend', node: 'w2-shrine', check: 'no-bend', point: 'folding-glass', q: 'What is a deep network without activations equal to, and why?', a: 'A single affine map: W₂(W₁x + b₁) + b₂ = (W₂W₁)x + (W₂b₁ + b₂), whatever the depth.' },
      { id: 'blame', node: 'w2-tree', check: 'by-hand', point: 'roots-of-blame', q: 'After a softmax and cross-entropy, what is the gradient of the loss with respect to the scores? And how does a layer turn it into ∂L/∂W?', a: 'The probabilities minus the one-hot target. Each layer multiplies the blame that reaches it by its input: ∂L/∂W = δhᵀ.' },
      { id: 'loop', node: 'w2-tree', check: 'training-loop', point: 'ring-stump', q: 'Say the training loop in PyTorch in order. What goes wrong without zero_grad?', a: 'Forward, loss, zero_grad, backward, step. Without zero_grad the gradients of earlier batches add up and every step uses their sum.' },
      { id: 'optimisers', node: 'w2-tree', check: 'optimisers', point: 'three-winds', q: 'What does momentum remember, and what does Adam adapt?', a: 'Momentum keeps a decaying average of past gradients, about 1/(1 − β) of them. Adam also divides each coordinate’s step by the recent size of its gradients.' },
      { id: 'tokens', node: 'w2-hut', check: 'production', point: 'merge-loom', q: 'Why does the same sentence often cost more tokens in Portuguese than in English?', a: 'The merges were learned mostly from English text, so English words are often one token and Portuguese ones are split into more pieces.' },
      { id: 'embeddings', node: 'w2-hut', check: 'embeddings', point: 'spore-field', q: 'What does an embedding table do with a token id, and how do you compare two of its rows?', a: 'The id picks a row, a learned vector. Cosine compares directions; the dot product also grows with the lengths.' },
      { id: 'attention', node: 'w2-trial', check: 'attention', point: 'gazing-circle', q: 'Write scaled dot-product attention, and say what each of Q, K and V is for.', a: 'softmax(QKᵀ/√d)V. The query asks, the key announces, the value is what is handed over. √d keeps the scores from saturating the softmax.' },
      { id: 'heads', node: 'w2-trial', check: 'heads', point: 'four-totems', q: 'Why several heads, and how would you test that the mask works?', a: 'Each head can look for a different thing, at the same total size. Change a later token: every output before it must stay the same.' },
      { id: 'block', node: 'w2-trial', check: 'block', point: 'proving-slab', q: 'What is in a pre-LN transformer block?', a: 'Layer norm, multi-head attention and a residual; then layer norm, a four-times MLP and a residual.' },
      { id: 'generate', node: 'w2-trial', check: 'mini-gpt', point: 'proving-slab', q: 'How does a trained GPT write text, one step at a time?', a: 'It reads the tokens so far, takes the scores at the last position, turns them into chances with a softmax, draws one token, appends it and starts again.' },
      { id: 'two-phases', node: 'w2-well', check: 'two-phases', point: 'moon-pool', q: 'What does pretraining learn from, and what does fine-tuning risk?', a: 'From the text itself: the next token is the label. Fine-tuning starts from those weights and may lose what the base knew: catastrophic forgetting.' },
    ],
    done: 'That is the round. Now write the page for Part 1 without the cards, then check it against your notes.',
  },
  tutor: [
    'Before any code that calls a model, ask me to predict the tokens and the cost; afterwards, ask me to compare them with the usage the API reports.',
    'Never ask me for an API key and never let me paste one: if I do, tell me to revoke it.',
    'Do not state a price, a context window or a supported parameter from memory: ask me to open the provider’s documentation and read it to you.',
    'Accept no claim about accuracy without the number of trials and an interval.',
    'Stay on calls, tokens, sampling, context and cost. Prompt design, structured outputs, tool calling and retrieval come later in this world.',
  ],
};

export const PLACE_KIT: PlaceKit = { place: 'w3-camp', kit: CARAVAN };
