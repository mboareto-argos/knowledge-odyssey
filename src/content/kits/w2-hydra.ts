import { TITAN_DATA } from '../titanData.data';
import type { Duels, GuardianMap, PlaceKit, StudyKit, Tablets } from './schema';
import { BP_SILVER, hutCheck, NN_SILVER, shrineCheck, TF_SILVER, treeCheck, trialCheck, w2At, w2Evidence } from './shared';

/**
 * “Ready for the Titan?” for World 02 (ADR 0034, ADR 0036): which checks
 * speak to each of the Transformer Titan's criteria, and the point in the
 * Titan's hollow that prepares it. One source, read by the Owl Arbiter and by
 * the Titan.
 */
export const W2_TITAN: GuardianMap = {
  boss: 'w2-hydra',
  title: 'Ready for the Titan?',
  intro: 'What your checks across World 02 say about each of the Titan’s criteria.',
  note: 'This list adds no requirement and no XP; the Titan is scored by its own rubric.',
  criteria: [
    { id: 'explain', checks: [w2At('tree', 'explain'), w2At('shrine', 'no-bend'), w2At('hut', 'pipeline'), w2At('trial', 'presentation')], at: 'whispering-hollow' },
    { id: 'solve', checks: [w2At('tree', 'by-hand'), w2At('shrine', 'by-hand'), w2At('trial', 'attention'), w2At('trial', 'heads')], at: 'shed-scales' },
    { id: 'implement', checks: [w2At('tree', 'autograd'), w2At('trial', 'attention'), w2At('trial', 'heads'), w2At('trial', 'block')], at: 'regrowth-bed' },
    { id: 'analyse', checks: [w2At('tree', 'optimisers'), w2At('tree', 'init-norm'), w2At('shrine', 'activations'), w2At('trial', 'reading')], at: 'duelling-heads' },
    { id: 'justify', checks: [w2At('trial', 'mini-gpt'), w2At('tree', 'optimisers'), w2At('trial', 'presentation')], at: 'questioning-stump' },
  ],
};

/** The Shed Scales: the Titan's lists, and where each kind of problem was taught. */
const SHED_SCALES: Tablets = {
  title: 'Shed Scales',
  subject: 'how a transformer computes and learns, by hand',
  lists: TITAN_DATA.tablets,
  kinds: [
    { kind: 'forward', label: 'a forward pass with a ReLU', taught: 'the Shrine’s Folding Glass' },
    { kind: 'softmaxLoss', label: 'a softmax cross-entropy loss', taught: 'the Tree’s Roots of Blame' },
    { kind: 'logitGradient', label: 'a gradient at a logit', taught: 'the Tree’s Roots of Blame' },
    { kind: 'outputWeight', label: 'a gradient at an output weight', taught: 'the Tree’s Roots of Blame' },
    { kind: 'hiddenWeight', label: 'a gradient at a hidden weight', taught: 'the Tree’s Roots of Blame' },
    { kind: 'gate', label: 'blame through a ReLU', taught: 'the Shrine’s Four Flames and the Tree’s Roots of Blame' },
    { kind: 'attentionWeight', label: 'an attention weight', taught: 'the Trial’s Gazing Circle' },
    { kind: 'maskedWeight', label: 'attention with a mask', taught: 'the Trial’s Gazing Circle' },
    { kind: 'headsShape', label: 'the size of the scores', taught: 'the Trial’s Four Totems' },
    { kind: 'parameters', label: 'a parameter count', taught: 'the Trial’s Four Totems' },
  ],
  minutes: 25,
  text: {
    intro: 'Ten problems, one of each kind the Titan asks you to solve. Work on paper, with a calculator for the exponentials; type each answer, then check the whole list. No formula is shown until the end.',
    paper: 'Fractions such as 3/4 and decimals with a point or a comma are accepted. Give the decimals asked for. Rows and columns count from 1.',
    done: 'For every miss, go back to where it was taught and redo it on paper; only then copy the line.',
    evidence: 'Paste it into the fight’s evidence for the solve criterion.',
  },
  reference: { title: 'Dive into Deep Learning, Forward and Backward Propagation', url: 'https://d2l.ai/chapter_multilayer-perceptrons/backprop.html', kind: 'book', note: 'The same chain of gradients written out for one hidden layer, with exercises at the end.' },
};

/**
 * The Duelling Heads: five pairs trained by scripts/titan_duels.py. Every
 * number comes from the recorded runs, and src/domain/duels.test.ts holds the
 * facts each verdict rests on: train again, and a claim that no longer
 * follows fails there.
 */
const RUNS = TITAN_DATA.duels.variants;
const end = (variant: string): string => (RUNS[variant]!.finals.reduce((s, x) => s + x, 0) / RUNS[variant]!.finals.length).toFixed(3);
const time = (variant: string): string => `${RUNS[variant]!.seconds} s`;

const DUELLING_HEADS: Duels = {
  data: TITAN_DATA.duels,
  intro: 'Two small GPTs, one change between them, the same budget. Predict who ends lower, look at three seeds of each, then judge what that proves.',
  duels: [
    {
      id: 'residuals',
      label: 'Residuals',
      question: 'Four pre-LN layers. One model adds each part’s output to its input; the other passes on the output alone.',
      rounds: [{ id: 'four-layers', label: 'Four layers', a: { name: 'With residuals', variant: 'base' }, b: { name: 'Without', variant: 'noResiduals' }, note: `Without residuals the loss stops at ${end('noResiduals')}, about what letter frequencies alone give: nothing of the text’s order was learned.` }],
      claims: [
        { text: 'With four layers and this budget, residual connections made the difference between learning and not learning.', verdict: 'supported', why: 'One change, three seeds, and a gap many times wider than either range.' },
        { text: 'The model without residuals was slower, and would have caught up with a few hundred steps more.', verdict: 'contradicted', why: 'Its curve is flat from step 100 on: it was not catching up at all.' },
        { text: 'No deep network can be trained without residual connections.', verdict: 'not supported', why: 'One depth, one initialisation and one learning rate were tried. Other starts, or fewer layers, were not.' },
      ],
    },
    {
      id: 'positions',
      label: 'Positions',
      question: 'One model adds the fixed sines and cosines of the 2017 paper to its token embeddings; the other is told nothing about positions.',
      rounds: [
        { id: 'as-they-are', label: 'Added as they are', a: { name: 'Sinusoidal', variant: 'sinusoidal' }, b: { name: 'No positions', variant: 'noPositions' }, note: 'The embeddings start with a spread of 0.02, and waves as tall as 1 drown them. A causal mask alone tells a little about order, so the model without positions still learns.' },
        { id: 'scaled', label: 'Embeddings × √C', a: { name: 'Sinusoidal', variant: 'sinusoidalScaled' }, b: { name: 'No positions', variant: 'noPositions' }, note: `The paper multiplies the embeddings by √C before it adds the waves. With that one line, the sinusoidal model goes from ${end('sinusoidal')} to ${end('sinusoidalScaled')}.` },
        { id: 'learned', label: 'Against learned', a: { name: 'Sinusoidal', variant: 'sinusoidalScaled' }, b: { name: 'Learned', variant: 'base' }, note: `Scaled as in the paper, against a learned table of positions: ${end('sinusoidalScaled')} and ${end('base')}, with the ranges touching. It is a tie.` },
      ],
      claims: [
        { text: 'Added as they are, the sinusoidal positions did no better here than having none.', verdict: 'supported', why: `${end('sinusoidal')} against ${end('noPositions')}: the waves were there, and brought nothing at this budget.` },
        { text: 'Learned positions end clearly lower than sinusoidal ones, however these are added.', verdict: 'contradicted', why: 'With the embeddings scaled as in the paper, the two tie. What mattered here was the scale, not the kind of position.' },
        { text: 'On texts longer than the training context, the sinusoidal model would do better.', verdict: 'not supported', why: 'Both were trained and judged at 128 characters. That question needs another experiment, as in the paper below.' },
      ],
      reference: { title: 'The Impact of Positional Encoding on Length Generalization in Transformers (Kazemnejad et al.)', url: 'https://arxiv.org/abs/2305.19466', kind: 'paper', note: 'What several kinds of position, and none at all, do on sequences longer than those trained on.' },
    },
    {
      id: 'norm',
      label: 'Norm',
      question: 'The layer norm sits before each part (pre-LN) or after its residual sum (post-LN). The learning rate is 0.001 for both, with no warm-up.',
      rounds: [
        { id: 'slow', label: 'Rate 0.001', a: { name: 'Pre-LN', variant: 'base' }, b: { name: 'Post-LN', variant: 'postLn' }, note: 'Pre-LN wins at this rate. It was the rate chosen for the pre-LN model, though: try the other.' },
        { id: 'fast', label: 'Rate 0.003', a: { name: 'Pre-LN', variant: 'preLnFast' }, b: { name: 'Post-LN', variant: 'postLnFast' }, note: `Three times the rate turns it round: post-LN goes from ${end('postLn')} to ${end('postLnFast')}, and pre-LN from ${end('base')} to ${end('preLnFast')}.` },
      ],
      claims: [
        { text: 'At a learning rate of 0.001, the pre-LN model ended lower.', verdict: 'supported', why: 'Every seed of one ended below every seed of the other.' },
        { text: 'For this model, pre-LN is the better choice at any learning rate.', verdict: 'contradicted', why: 'At 0.003 the order turns round, with every seed. A comparison at one rate also compares how well that rate suits each side.' },
        { text: 'The paper that says pre-LN can do without a warm-up is wrong.', verdict: 'not supported', why: 'It speaks of deeper models, where post-LN is hard to train without one. Four layers are too few to test it.' },
      ],
      reference: { title: 'On Layer Normalization in the Transformer Architecture (Xiong et al.)', url: 'https://arxiv.org/abs/2002.04745', kind: 'paper', note: 'Why post-LN needs a warm-up and pre-LN does not, on models deeper than these.' },
    },
    {
      id: 'heads',
      label: 'Heads',
      question: 'The same width, 128: four heads of 32 numbers, or one head of 128. Both have the same number of parameters.',
      rounds: [{ id: 'small', label: 'Width 128', a: { name: 'Four heads', variant: 'base' }, b: { name: 'One head', variant: 'oneHead' }, note: `${end('oneHead')} against ${end('base')}: a small gap, the same way with all three seeds. Compare it with the gaps of the other duels before you lean on it.` }],
      claims: [
        { text: 'Four heads ended lower than one, as more heads should.', verdict: 'contradicted', why: 'One head ended lower with every seed. What should happen is a prediction, not a result.' },
        { text: 'At this size and budget, these runs show no gain from four heads.', verdict: 'supported', why: 'It says what was seen, and where: no gain shown, here.' },
        { text: 'Several heads are useless, and one is enough for a transformer.', verdict: 'not supported', why: 'One small model, one corpus, one short training and a small gap. It says nothing of larger ones.' },
      ],
      reference: { title: 'Are Sixteen Heads Really Better than One? (Michel, Levy, Neubig)', url: 'https://arxiv.org/abs/1905.10650', kind: 'paper', note: 'What happens when heads are removed from large trained models: many can go, and some cannot.' },
    },
    {
      id: 'depth',
      label: 'Depth',
      question: 'About 830,000 parameters, spent on eight layers of width 92 or on two layers of width 180.',
      rounds: [{ id: 'short', label: '1,000 steps', a: { name: 'Deep', variant: 'deep' }, b: { name: 'Wide', variant: 'wide' }, note: `The wide model ends lower, and trains in ${time('wide')} against ${time('deep')}: eight layers wait for each other, two wide ones share the work.` }],
      claims: [
        { text: 'Two models with the same number of parameters cost the same to train.', verdict: 'contradicted', why: `${time('wide')} against ${time('deep')} on the same machine. A budget in parameters is not a budget in time.` },
        { text: 'Wide models are better than deep ones.', verdict: 'not supported', why: 'Both curves are still falling at step 1,000: with more steps, more parameters or more text the order may change.' },
        { text: 'For 830,000 parameters and 1,000 steps on this corpus, the wide one is the better choice.', verdict: 'supported', why: 'Lower with every seed, and faster. This is how a choice is justified: with its budget stated.' },
      ],
    },
  ],
  reference: { title: 'Attention Is All You Need (Vaswani et al.)', url: 'https://arxiv.org/abs/1706.03762', kind: 'paper', note: 'Table 3 compares variations of the model one change at a time, as the duels do.' },
};

/**
 * The tests of a block written from memory (the Regrowth Bed). Run on
 * 2026-12-23 with Python 3.13, PyTorch 2.16 and tiny Shakespeare, on a right
 * block and on six broken ones: about four seconds each on an Apple M5's CPU.
 * The numbers in `broken` below are what they printed.
 */
const CHECK_BLOCK = `import sys
from pathlib import Path

import torch
import torch.nn as nn
import torch.nn.functional as F

from block import Block  # yours: Block(C, h)

torch.manual_seed(0)
C, h, T = 32, 4, 6
mine = Block(C, h).eval()
ref = nn.TransformerEncoderLayer(C, h, 4 * C, dropout=0.0, batch_first=True, norm_first=True).eval()

# The reference takes your weights, so any difference is in the arithmetic.
a = ref.self_attn
with torch.no_grad():
    a.in_proj_weight.copy_(torch.cat([mine.query.weight, mine.key.weight, mine.value.weight]))
    a.in_proj_bias.copy_(torch.cat([mine.query.bias, mine.key.bias, mine.value.bias]))
pairs = [(a.out_proj, mine.proj), (ref.linear1, mine.up), (ref.linear2, mine.down), (ref.norm1, mine.norm1), (ref.norm2, mine.norm2)]
for theirs, yours in pairs:
    theirs.load_state_dict(yours.state_dict())

x = torch.randn(2, T, C)
later = torch.triu(torch.ones(T, T, dtype=torch.bool), diagonal=1)
with torch.no_grad():
    y = mine(x)
    print("1. shape    ", tuple(y.shape) == (2, T, C))
    changed = x.clone()
    changed[:, -1] = torch.randn(2, C)
    print("2. no peek  ", (mine(changed)[:, :-1] - y[:, :-1]).abs().max().item() < 1e-6)
    gap = (y - ref(x, src_mask=later)).abs().max().item()
    print("3. reference", gap < 1e-5, f"{gap:.1e}")

# A short training: two of your blocks between an embedding and a head.
text = Path("data/input.txt").read_text(encoding="utf-8")
chars = sorted(set(text))
data = torch.tensor([chars.index(c) for c in text[:200_000]])
C, h, T = 64, 4, 64
tokens, places, head = nn.Embedding(len(chars), C), nn.Embedding(T, C), nn.Linear(C, len(chars))
body = nn.Sequential(Block(C, h), Block(C, h), nn.LayerNorm(C))
opt = torch.optim.AdamW([p for m in (tokens, places, body, head) for p in m.parameters()], lr=1e-3)
for step in range(301):
    i = torch.randint(len(data) - T, (16,))
    xb = torch.stack([data[j : j + T] for j in i])
    yb = torch.stack([data[j + 1 : j + T + 1] for j in i])
    loss = F.cross_entropy(head(body(tokens(xb) + places.weight)).flatten(0, 1), yb.flatten())
    opt.zero_grad()
    loss.backward()
    opt.step()
    if step in (0, 100, 300):
        print(f"4. step {step:3d}  loss {loss.item():.2f}")
print("PyTorch", torch.__version__, "Python", sys.version.split()[0])`;

/**
 * The Hollow of Many Layers (ADR 0036, docs/proposals/w2-hydra-adaptive.md
 * §3, §4 and §9 to §11). As in the Guardian's hall, nothing new is taught:
 * each unit reviews one of the rubric's criteria, resting on the checks of the
 * rooms that taught it, and a weak check sends the learner back to that room.
 * Two rooms have a check called by-hand, so prerequisites carry the room's name.
 */
const TITAN: StudyKit = {
  prerequisites: [
    { id: 'tree-explain', label: 'Backpropagation without notes', sources: [treeCheck('explain'), { kind: 'skill', ...BP_SILVER }, w2Evidence('tree', 'explainWithoutNotes')] },
    { id: 'shrine-no-bend', label: 'Why a network needs its activations', sources: [shrineCheck('no-bend'), { kind: 'skill', ...NN_SILVER }, w2Evidence('shrine', 'explainWithoutNotes')] },
    { id: 'hut-pipeline', label: 'From text to vectors, from memory', sources: [hutCheck('pipeline'), w2Evidence('hut', 'activeReview')] },
    { id: 'trial-presentation', label: 'The block presented in English', sources: [trialCheck('presentation'), w2Evidence('trial', 'englishPresentation')] },
    { id: 'tree-by-hand', label: 'Gradients of a small network by hand', sources: [treeCheck('by-hand'), { kind: 'skill', ...BP_SILVER }, w2Evidence('tree', 'guidedExercise')] },
    { id: 'shrine-by-hand', label: 'A forward pass by hand', sources: [shrineCheck('by-hand'), { kind: 'skill', ...NN_SILVER }, w2Evidence('shrine', 'guidedExercise')] },
    { id: 'trial-attention', label: 'Attention by hand', sources: [trialCheck('attention'), { kind: 'skill', ...TF_SILVER }, w2Evidence('trial', 'practicalChallenge')] },
    { id: 'trial-heads', label: 'Heads, shapes and the mask', sources: [trialCheck('heads'), { kind: 'skill', ...TF_SILVER }, w2Evidence('trial', 'practicalChallenge')] },
    { id: 'tree-autograd', label: 'Your own autograd', sources: [treeCheck('autograd'), { kind: 'skill', ...BP_SILVER }, w2Evidence('tree', 'guidedExercise')] },
    { id: 'trial-block', label: 'The transformer block in code', sources: [trialCheck('block'), { kind: 'skill', ...TF_SILVER }, w2Evidence('trial', 'practicalChallenge')] },
    { id: 'tree-optimisers', label: 'Optimisers compared fairly', sources: [treeCheck('optimisers'), { kind: 'skill', ...NN_SILVER }, w2Evidence('tree', 'independentExercise')] },
    { id: 'tree-init-norm', label: 'Initialisation and normalisation', sources: [treeCheck('init-norm'), { kind: 'skill', ...NN_SILVER }, w2Evidence('tree', 'independentExercise')] },
    { id: 'shrine-activations', label: 'Activations compared', sources: [shrineCheck('activations'), { kind: 'skill', ...NN_SILVER }, w2Evidence('shrine', 'independentExercise')] },
    { id: 'trial-reading', label: 'An ablation on one budget', sources: [trialCheck('reading'), w2Evidence('trial', 'practicalChallenge')] },
    { id: 'trial-mini-gpt', label: 'A mini-GPT trained on a budget', sources: [trialCheck('mini-gpt'), { kind: 'skill', ...TF_SILVER }, w2Evidence('trial', 'practicalChallenge')] },
  ],
  units: [
    {
      id: 'how-it-judges',
      title: 'How the Titan judges',
      text: 'The Titan asks the Guardian’s five questions — explain, solve, implement, analyse, justify — about neural networks and transformers, and rates each one Not yet, Meets the bar, or Strong: could teach it. It falls when all five meet the bar, each backed by evidence of at least a few lines: a link, a number, what you did. All five strong masters it. A fight that fails costs nothing and stays in your history. You have built every piece of this once with a lesson open; here the lesson is closed.',
      step: 'bossPassed',
      intro: true,
      needs: [],
      skimWith: TF_SILVER,
    },
    {
      id: 'say-it',
      title: 'Say it without notes (explain)',
      text: 'Twenty minutes in English, no notes, in four blocks: how the blame for an error flows backwards through a network; why, without a bend between them, layers collapse into one; how a query, a key and a value become attention; and what the rest of a transformer block is for. Prepare it at the Whispering Hollow: one sentence per block first, then the whole, recorded once.',
      step: 'bossPassed',
      needs: ['tree-explain', 'shrine-no-bend', 'hut-pipeline', 'trial-presentation'],
      reinforce: 'A check behind this is Not yet: go back to its room first — the Great Neuron Tree’s Roots of Blame for backpropagation, the shrine’s Folding Glass and Four Flames for activations, the Toadstool’s Merge Loom and Spore Field for tokens and embeddings, the Gazing Circle for Query, Key and Value — and explain that one block aloud before the whole talk.',
      stretch: 'Give the talk to a colleague who knows machine learning but not transformers, and answer their questions without notes. Then cut it to five minutes without losing a block.',
    },
    {
      id: 'solve-it',
      title: 'Pass the blame by hand (solve)',
      text: 'With no reference open: the forward pass of a two-layer network, its loss, and the gradient of every weight from the output back; attention weights for one query, with the scale and with the mask; and the shape of every tensor in multi-head attention, from (B, T, C) through (B, h, T, d) and back. Paper first, then check. Every mistake is redone until it is right, and the redo is part of your evidence.',
      step: 'bossPassed',
      needs: ['tree-by-hand', 'shrine-by-hand', 'trial-attention', 'trial-heads'],
      reinforce: 'A check behind this is Not yet: redo that room’s exercise first — the shrine’s signal by hand, the Roots of Blame for gradients, the Gazing Circle for weights, the Four Totems for shapes — then take the timed set.',
      stretch: 'Derive the gradient of one attention output with respect to the scores, through the softmax, and check it with a central difference.',
    },
    {
      id: 'regrow-it',
      title: 'Grow a block from memory (implement)',
      text: 'Close everything. Write one pre-layer-norm transformer block with causal multi-head attention: no nn.MultiheadAttention, no scaled_dot_product_attention, no notes, no assistant. Then run the four tests at the Regrowth Bed: the shape, no peek at later tokens, PyTorch’s own layer with your weights, and a short training. A test that fails is a lead: say what it tells you before you change a line. If you had to look something up, note it, wait a day, and write the block again.',
      step: 'bossPassed',
      needs: ['tree-autograd', 'trial-attention', 'trial-heads', 'trial-block'],
      reinforce: 'A check behind this is Not yet: go back to that part of the Trial of Attention’s project — Part 1 for attention, Part 2 for the heads and the mask, Part 3 for the block — or to the tree’s own autograd, and redo it with the lesson open before you try from memory.',
      stretch: 'Write it in 45 minutes, start to passing tests, then add a key–value cache and prove that it gives the same outputs one token at a time.',
    },
    {
      id: 'judge-it',
      title: 'Judge two variants (analyse)',
      text: 'A comparison is fair when one thing changes: the same data, split, budget and seeds, and each side given its own fair learning rate. Compare two variants — where the layer norm sits, learned against sinusoidal positions, one head against four — and report the validation loss of several seeds, not of one. Then say three things: what the result supports, what it does not, and what you would run next. A small model trained briefly says little about a large one.',
      step: 'bossPassed',
      needs: ['tree-optimisers', 'tree-init-norm', 'shrine-activations', 'trial-reading'],
      reinforce: 'A check behind this is Not yet: go back to the tree’s Three Winds, where each optimiser needed its own learning rate, and to the ablation in Part 5 of the Trial of Attention, and rerun it with a second seed.',
      stretch: 'Run one comparison of your own with three seeds, and look for the condition that reverses the winner.',
    },
    {
      id: 'defend-it',
      title: 'Defend the budget (justify)',
      text: 'Given a budget — parameters, hours, one machine — choose the depth, the width, the heads, the context, the optimiser and the learning-rate schedule. For each, say what you chose, the number that supports it, and what you gave up. Then answer the hardest question: what would change your mind? Practise against the examiner at the Questioning Stump, which gives you the budget.',
      step: 'bossPassed',
      needs: ['trial-mini-gpt', 'tree-optimisers', 'trial-presentation'],
      reinforce: 'A check behind this is Not yet: go back to Part 4 of the Trial of Attention, and write down the configuration, the parameter count, the time per step and both loss curves: they are the numbers a defence needs.',
      stretch: 'Halve the budget and defend a second configuration; then argue for spending the whole budget on data instead. If you have been to the Moonwell, use its cost of a fresh start.',
    },
  ],
  warmup: {
    intro: 'Five quick questions, one per criterion, on paper. Check each answer honestly. If all five are right, how the Titan judges is yours to skim today.',
    questions: [
      { q: 'Explain: in two sentences, why does backpropagation start at the loss and go backwards?', a: 'Each weight’s gradient needs the gradient of what comes after it, so starting at the loss lets every layer reuse the one computed just before. One backward pass gives every gradient; going forwards would take a pass per weight.' },
      { q: 'Solve: a softmax gives (0.5, 0.5) and the first class is right. What is the gradient of the cross-entropy with respect to the two logits?', a: 'p − y = (−0.5, 0.5).' },
      { q: 'Implement: C = 128 and h = 4. What do you divide the scores by, and why?', a: 'By √32 ≈ 5.66: each head has d = C / h = 32 dimensions, and dividing by √d keeps the scores’ spread near 1, so the softmax does not saturate.' },
      { q: 'Analyse: with one seed, variant A ends 0.01 below variant B. What do you conclude?', a: 'Nothing yet: another seed may move the loss by more than that. Run several seeds of both and compare the ranges.' },
      { q: 'Justify: from step 2,000 the validation loss rises while the training loss falls, and half the budget is left. What do you do?', a: 'Stop at the best validation point: more steps only overfit. Spend what is left on more data, regularisation or a smaller model, and say which number would tell you it worked.' },
    ],
    level: 'silver',
  },
  guardian: W2_TITAN,
  tablets: SHED_SCALES,
  duels: DUELLING_HEADS,
  oral: {
    intro: 'The explain criterion is twenty minutes in English, without notes, from the gradients up. Say each block’s sentence first; then give the whole, and record it once.',
    minutes: 20,
    whole: 'how a transformer is built and learns',
    blocks: [
      { id: 'blame', title: 'Blame flows backwards', oneLine: 'Backpropagation is the chain rule run from the loss to the first layer: each step multiplies the blame that arrives by one local derivative.', covers: ['The computation graph, and the forward pass that keeps its values', 'Why a gradient adds up where a value is used twice', 'What makes gradients vanish or explode, and what the optimiser does with them'] },
      { id: 'bend', title: 'The bend', oneLine: 'Without a bend between them, any stack of layers is one matrix; the activation is what makes depth worth having.', covers: ['Two linear layers collapsing into one', 'ReLU against sigmoid: saturation and dead units', 'Where the bend sits inside a transformer block'] },
      { id: 'attention', title: 'Ask, answer, carry', oneLine: 'Each token asks with its query, is matched against every key, and carries away a mixture of the values.', covers: ['The scores, the scale by √d and the softmax', 'The causal mask, and what goes wrong without it', 'Why several heads, and the shapes on the way there and back'] },
      { id: 'block', title: 'The whole block', oneLine: 'Attention moves information between tokens, the MLP works on each token alone, and residuals and layer norms keep the whole trainable.', covers: ['What each residual connection does for the gradient', 'Where the layer norm sits, before or after, and what that changes', 'Why attention needs positions, and how a stack of blocks predicts the next token'] },
    ],
  },
  examiner: {
    defend:
      'I will defend a transformer trained on a budget. First invent a budget for me: a number of parameters, a training time, one machine and a text corpus of a given size. I will answer with a configuration: depth, width, heads, context, optimiser, learning rate and its schedule. Question each choice in turn: what I chose, the number that supports it, what I gave up for it, and what would change my mind.',
    hint: 'For the justify criterion: the examiner gives you a budget, and you defend an architecture and its training for it, with a number for each choice.',
    critique: 'comparison',
  },
  proof: {
    title: 'Prove the block you grew back',
    intro: 'Write block.py from memory, then run these tests beside it, in the journey’s environment. They read tiny Shakespeare from data/input.txt, which the Torch Brazier fetched. The block itself is not shown here: writing it is the task.',
    contract: [
      'block.py defines a module Block(C, h); forward takes and returns (B, T, C).',
      'Attention: four nn.Linear(C, C) with bias, named query, key, value and proj, with h heads and a causal mask inside.',
      'The MLP: up = nn.Linear(C, 4 * C), a ReLU, down = nn.Linear(4 * C, C).',
      'norm1 before the attention and norm2 before the MLP, both nn.LayerNorm(C), each part inside its own residual connection. No dropout.',
    ],
    file: 'check_block.py',
    code: CHECK_BLOCK,
    expected: 'Expected from a right block: True three times, the third with a gap near 1e-07, and a loss that starts near ln 65 ≈ 4.17 (4.30 here) and falls to about 2.4. It takes a few seconds on a CPU.',
    tests: [
      { name: 'Shape', text: 'The output has the input’s shape, or the blocks could not be stacked.' },
      { name: 'No peek', text: 'Change the last token: the outputs before it must not move. If they do, a token sees the future.' },
      { name: 'Reference', text: 'PyTorch’s nn.TransformerEncoderLayer, given your weights and a causal mask, must agree to within 1e-5.' },
      { name: 'Short training', text: 'Two of your blocks learn to predict the next character for 300 steps, and the loss falls.' },
    ],
    broken: [
      { defect: 'No mask', blind: false, gap: 0.73, loss: 0.55 },
      { defect: 'Softmax on the wrong axis', blind: false, gap: 0.96, loss: 2.22 },
      { defect: 'Heads split without a transpose', blind: false, gap: 1.0, loss: 2.23 },
      { defect: 'Scores divided by √C, not √d', blind: true, gap: 0.09, loss: 2.45 },
      { defect: 'A residual left out', blind: true, gap: 2.8, loss: 2.39 },
      { defect: 'Post-LN instead of pre-LN', blind: true, gap: 0.84, loss: 2.43 },
    ],
    lesson: 'A right block ended at 2.44, and every broken one trained too: a falling loss proves nothing. The block with no mask even looks best, because it reads the answer. Three defects pass the no-peek test, and only the reference catches all six.',
    checked: 'Measured once, with one seed, on 2026-12-23 (PyTorch 2.16, Python 3.13): your digits will differ a little, the pattern should not.',
  },
  tutor: [
    'Act as an examiner, not a teacher: ask one question at a time and wait for my answer.',
    'Never give me the answer, and never write the block or any part of it for me. When I am wrong, ask a question that shows me where.',
    'Ask for the shape of a tensor before any number in it.',
    'Accept no claim that one architecture is better than another without the budget, the seeds and the learning rate it was measured with.',
    'End every topic by asking: “What would change your mind?”',
    'Only at the end, rate me on the five criteria — explain, solve, implement, analyse, justify — as Not yet, Meets the bar or Strong, with one reason each.',
  ],
};

export const PLACE_KIT: PlaceKit = { place: 'w2-hydra', kit: TITAN };
