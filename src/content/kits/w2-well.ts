import { WELL_DATA } from '../wellData.data';
import type { PlaceKit, StudyKit } from './schema';
import { hutCheck, libraryCheck, NN_SILVER, shrineCheck, TF_SILVER, treeCheck, trialCheck } from './shared';

/**
 * The Moonwell (ADR 0035, docs/proposals/w2-well-adaptive.md): World 02's
 * discovery. A trained model meets a second text: what pretraining gave it,
 * what fine-tuning changes, and what it forgets.
 *
 * The well opens with the Gradient Gauntlets (Backpropagation Silver), so
 * PyTorch is there, but the trial may not have been done: every visitor can
 * use its mini-GPT or the lecture's gpt.py as the base. For the same reason
 * no unit is skimmed on Backpropagation Silver, which everyone here holds.
 *
 * Measured on 2026-12-22 (Python 3.13, PyTorch 2.16, Apple M5; 824,897
 * parameters, batch 32, AdamW; three seeds): a
 * 5,000-step base reaches 1.56–1.58 on Shakespeare and 1.98–2.00 on Alice.
 * Fine-tuning at 3e-4 gives 1.48–1.49 on Alice after 50 steps, 1.34–1.35 after
 * 500 and 1.40–1.43 after 1,000, with Shakespeare up to 2.25–2.27; a fresh
 * start at 1e-3 reaches 1.52–1.55 in 1,000 steps; every other batch from
 * Shakespeare ends at 1.35–1.36 and 1.59. 40.5 ms a step on the CPU
 */

const VALIDATION_CELL = `import sys
import urllib.error
import urllib.request
from pathlib import Path

import torch

print("Python     ", sys.version.split()[0])
print("Interpreter", sys.executable)
print("PyTorch    ", torch.__version__)
device = "cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu"
print("Device     ", device)

def fetch(name, url):
    path = Path("data") / name
    if not path.exists():
        path.parent.mkdir(exist_ok=True)
        try:
            urllib.request.urlretrieve(url, path)
        except urllib.error.URLError as e:
            raise SystemExit(f"Could not download it ({e.reason}). Open {url} in your browser, save the page as {path}, and run this cell again.")
    return path.read_text(encoding="utf-8-sig")

# The deep water: tiny Shakespeare, about 1.1 MB. Its characters are the base's whole vocabulary.
old = fetch("input.txt", "https://raw.githubusercontent.com/karpathy/ng-video-lecture/master/input.txt")
vocabulary = set(old)
print(len(old), len(vocabulary))  # expected: 1115394 65

# The second water: Alice's Adventures in Wonderland, from Project Gutenberg, without its header and licence.
new = fetch("pg11.txt", "https://www.gutenberg.org/cache/epub/11/pg11.txt")
new = new[new.index("CHAPTER I.\\n"):new.index("*** END OF THE PROJECT")]
# Swap the signs the base has never seen for ones it knows, and drop the few that are left.
new = new.translate(str.maketrans({"“": "'", "”": "'", '"': "'", "‘": "'", "’": "'", "—": "--", "(": ",", ")": ",", "_": None}))
kept = "".join(c for c in new if c in vocabulary)
Path("data/alice.txt").write_text(kept, encoding="utf-8")
print(len(kept), len(new) - len(kept))  # expected: about 143777 and 65`;

const ACTIVATE = { unix: 'source .venv/bin/activate', powershell: '.venv\\Scripts\\Activate.ps1', cmd: '.venv\\Scripts\\activate.bat' };
const POLICY_NOTE = { os: 'powershell', text: 'If activation is blocked by the execution policy, run Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass — it only affects this terminal window — or use CMD.' } as const;

const ALICE = { title: 'Project Gutenberg — Alice’s Adventures in Wonderland', url: 'https://www.gutenberg.org/ebooks/11', kind: 'site', note: 'The second water: a short book in the public domain in the United States. The cell fetches its plain-text version once.' } as const;
const SAVING = { title: 'PyTorch — Save and Load the Model', url: 'https://docs.pytorch.org/tutorials/beginner/basics/saveloadrun_tutorial.html', kind: 'docs', note: 'Saving and loading a state_dict: the base must survive, so that every run starts from the same weights.' } as const;
const VENV = { title: 'Python — Virtual Environments and Packages', url: 'https://docs.python.org/3/tutorial/venv.html', kind: 'docs', note: 'What a virtual environment is, and how to create and activate one.' } as const;

const WELL: StudyKit = {
  setup: {
    intro: 'Nothing new to install: the well opens after the Great Neuron Tree, where PyTorch joined the journey’s environment. Check that it is still there, and fetch the two texts once.',
    goal: 'Python 3.11+ in the journey’s virtual environment, with PyTorch, NumPy, JupyterLab and Matplotlib, and two texts in a data folder: tiny Shakespeare and Alice’s Adventures in Wonderland.',
    fresh: [
      { title: 'Set up PyTorch at the Great Neuron Tree first', detail: 'Its Potting Bench adds PyTorch to the environment you made at the Outfitter’s Table. Come back here when its validation cell passes.', commands: {} },
      { title: 'Activate the journey’s environment', detail: 'The same .venv, in your study folder.', commands: ACTIVATE, note: POLICY_NOTE },
      { title: 'Start JupyterLab', detail: 'From the same environment, so the notebook sees PyTorch.', commands: { all: 'python -m jupyter lab' } },
      { title: 'Run the validation cell', detail: 'Create a new notebook, 00-well.ipynb, in your study folder and run the cell below in it. The first run downloads the two texts (about 1.3 MB) into data/.', commands: {} },
    ],
    existing: [
      { title: 'Activate the environment you already use', detail: 'Use its own activation command. For an environment named .venv:', commands: ACTIVATE, note: POLICY_NOTE },
      { title: 'See whether PyTorch is in it', detail: 'A package that is missing is listed under “Package(s) not found”. If torch is missing, set it up at the Great Neuron Tree’s Potting Bench.', commands: { all: 'python -m pip show torch numpy' } },
      { title: 'Run the validation cell in your notebook', detail: 'If you did the Trial of Attention, tiny Shakespeare is already in data/input.txt and is not downloaded again.', commands: {} },
    ],
    check: {
      code: VALIDATION_CELL,
      expected: 'The Python and PyTorch versions, the interpreter’s path, the device found (cpu, cuda or mps), 1115394 65, and about 143777 65.',
      why: 'The first line of numbers is the deep water: its characters, and the 65 distinct ones the base will know. The second is the new text once every sign the base has never seen is swapped or dropped: its characters, and how many were dropped. Project Gutenberg may revise the book, so a small difference is fine. If Python cannot download a text, the cell says what to save, and where, from your browser.',
      then: 'Copy the output to the top of your “Pretrain, then adapt” evidence, before Part 1.',
    },
    links: [ALICE, SAVING, VENV],
  },
  prerequisites: [
    { id: 'loss', label: 'Cross-entropy by hand', sources: [treeCheck('by-hand')] },
    { id: 'loop', label: 'The training loop in PyTorch', sources: [treeCheck('training-loop'), { kind: 'skill', ...NN_SILVER }] },
    { id: 'optimisers', label: 'Optimisers and the learning rate', sources: [treeCheck('optimisers'), { kind: 'skill', ...NN_SILVER }] },
    { id: 'gpt', label: 'A mini-GPT of your own', sources: [trialCheck('mini-gpt'), { kind: 'skill', ...TF_SILVER }] },
    { id: 'english', label: 'Technical English', sources: [shrineCheck('glossary'), hutCheck('summary'), libraryCheck('math-reading')] },
  ],
  units: [
    {
      id: 'its-own-teacher',
      title: 'The text is its own teacher',
      text: 'A language model learns by guessing what comes next. Cut a text anywhere: the characters before the cut are the input, the one after it is the label. “the owl” already holds six examples (t → h, th → e, the → a space, and so on), and nobody had to write a single answer. This is why pretraining can drink from oceans of text: the labels come free with it. The loss is the cross-entropy you know: a blind guess over 65 characters costs ln 65 ≈ 4.17, and a loss of 1.57 means the model hesitates between about e^1.57 ≈ 4.8 characters, its perplexity.',
      step: 'activeReview',
      intro: true,
      needs: ['loss'],
      skimWith: TF_SILVER,
      reinforce: 'First go back to the tree and redo its cross-entropy by hand; then compute −ln 0.25 and −ln 0.9, and say which guess was the better one.',
    },
    {
      id: 'a-base-worth-keeping',
      title: 'A base worth keeping',
      text: 'Part 1 needs a trained model. If you did the Trial of Attention, use your mini-GPT. If not, take the lecture’s gpt.py and cut it down to C = 128, 4 heads, 4 layers and context 128: here the model is a tool, and the experiment is the work. Train it on tiny Shakespeare for 5,000 steps at batch 32 with AdamW and a learning rate of 1e-3 (about 3.5 minutes on a recent laptop’s CPU), then save its weights with torch.save(model.state_dict(), …): every run that follows starts from this file. Measure its validation loss on Shakespeare and on Alice before touching anything. Ours reached about 1.57 on the first and about 1.99 on the second: it has never read Alice, yet it does far better than a blind guess, because both are English.',
      step: 'activeReview',
      needs: ['loop', 'gpt'],
      reinforce: 'First go back to the tree’s training loop and name each line. If your mini-GPT did not train well, use the lecture’s gpt.py as the base and come back to yours later.',
      stretch: 'Save the weights at 500, 1,000 and 5,000 steps and fine-tune from each: how much of the advantage was already there early on?',
    },
    {
      id: 'same-weights-new-water',
      title: 'Same weights, new water',
      text: 'Fine-tuning is not a new algorithm. Load the saved weights, change the text, and keep training, usually with a lower learning rate (3e-4 here) so the first steps do not wash away what the base knows. One thing cannot change: the vocabulary. The base has one row in its table for each of its 65 characters and none for “—” or a curly quote, so the kit’s cell swaps those for signs it knows and drops the rest. Encode the new text with the base’s own character table, never with a new one: the same id must still mean the same character.',
      step: 'activeReview',
      needs: ['optimisers'],
      reinforce: 'First go back to the tree’s Three Winds and see what a learning rate that is too high does; then fine-tune for 100 steps at 1e-2 and at 3e-4, and compare.',
      stretch: 'Freeze everything but the last layer norm and the output head, fine-tune again and compare. In World 03, LoRA asks the same question: how few numbers do you need to change?',
    },
    {
      id: 'against-a-fresh-start',
      title: 'Against a fresh start',
      text: '“The loss went down” proves nothing: it goes down for a fresh model too. Train the same architecture from random weights on Alice, for the same number of steps, and measure both on the same held-out 10%. In our runs, 50 steps of fine-tuning reached about 1.48, already below where a fresh start stood after 1,000 (about 1.53, and still falling). Then the fine-tuned curve turned: its lowest value, about 1.34, came by step 500, and by step 1,000 it was back at about 1.42, learning Alice by heart. That is where you stop. Choosing the step on the validation set flatters it a little: say so in your notes.',
      step: 'activeReview',
      needs: [],
      stretch: 'Repeat both runs with only 5,000 characters of Alice. In a run of ours at a learning rate of 1e-3, the fine-tuned model was worse than the untouched base after 50 steps. Then read the Scaling Laws section of Dive into Deep Learning for what more text and a larger model buy.',
    },
    {
      id: 'what-the-well-forgets',
      title: 'What the well forgets',
      text: 'Go back and measure the first text again. While the loss on Alice fell, ours rose on Shakespeare from about 1.57 to about 2.26 after 1,000 steps: the same weights hold both, and the new gradients never ask about the old text. This is catastrophic forgetting. The plainest cure is to keep some old text in the mix: with every other batch from Shakespeare, the same 1,000 steps ended at about 1.35 on Alice and 1.59 on Shakespeare. The price is that half the steps go to the old text, and that you must still have it. Read the samples too: same prompt, same seed, before and after.',
      step: 'activeReview',
      needs: [],
      stretch: 'Mix in one old batch in four, then one in two, and plot both losses. Then read the abstract of Don’t Stop Pretraining (Gururangan et al., 2020) and say how its two kinds of extra pretraining compare with yours.',
    },
    {
      id: 'tell-the-two-phases',
      title: 'Tell the two phases',
      text: 'Without notes: where pretraining’s labels come from, what the base knows when it is done, what fine-tuning changes (the weights, not the architecture or the vocabulary), why it needs so little text, and what it can cost. Then place the names you will meet later: instruction tuning is fine-tuning on examples of requests and good answers; LoRA, in World 03, fine-tunes by training a few small matrices beside the frozen weights.',
      step: 'explainWithoutNotes',
      needs: [],
    },
    {
      id: 'open-a-paper',
      title: 'Open a paper',
      text: 'Read only the abstract and the introduction of the GPT-2 paper, twice: once for the shape of the argument, once with a pencil. Look for the sentence that states what the authors believe a language model can learn without being trained for the task, and for the words that soften or strengthen it (suggest, demonstrate, competitive). Then close it and write 150 words of English: the claim, the evidence they announce, and one question you are left with. Use zero-shot, language model, unsupervised, dataset and task.',
      step: 'englishPractice',
      needs: ['english'],
      reinforce: 'First go back to the shrine’s glossary and add the five words above, each with a one-line definition in English.',
      stretch: 'Do the same with the abstract of the BERT paper, and write one sentence on how its pretraining task differs from guessing the next word.',
    },
  ],
  warmup: {
    intro: 'Five quick questions, on paper, before you lean over the well. Check each answer honestly. If all five are right, the unit on where the labels come from is yours to skim today.',
    questions: [
      { q: 'A model guesses evenly among 65 characters. What is its cross-entropy loss?', a: 'ln 65 ≈ 4.17.' },
      { q: 'The training loss keeps falling while the validation loss rises. What is happening?', a: 'Overfitting: the model is learning the training text by heart.' },
      { q: 'A model reads “the ow” to predict one character. In the text “the owl”, what is the label?', a: 'l, the character that comes next.' },
      { q: 'You train for 100 steps with a learning rate of 0. What happens to the weights?', a: 'Nothing: every update is multiplied by 0.' },
      { q: 'A validation loss of 1.57: what perplexity is that?', a: 'e^1.57 ≈ 4.8, as if it hesitated between about five characters.' },
    ],
    level: 'silver',
  },
  pool: {
    data: WELL_DATA,
    stations: [
      { id: 'next', label: 'Next letter', text: 'The well has read almost a million letters of Shakespeare. Nobody labelled them: after every letter, the label is simply the next one. What did it learn to expect?' },
      { id: 'depth', label: 'Depth', text: 'Five wells of the same size, trained for the same number of steps, each on more text than the last. All are then tested on Shakespeare they have never read.' },
    ],
    text: {
      toy: 'A toy: this model is a table of 27 × 27 numbers that sees one letter back. Yours sees 128 characters. What you find here holds for both.',
      next: 'Nobody told the table that q wants u. It only lowered the loss on the next letter, over and over.',
      depth: 'A shallow well remembers; a deep one learns. The training loss alone would send you to the shallowest well, which is worse than a blind guess on anything new. Judge a base only on text it has not read.',
      perplexity: 'Perplexity is e to the loss: between how many letters, as if evenly, the model hesitates. A blind guess hesitates between all 27.',
    },
    reference: { title: 'Dive into Deep Learning — Language Models', url: 'https://d2l.ai/chapter_recurrent-neural-networks/language-model.html', kind: 'book', note: 'Next-token prediction and perplexity, in code.' },
  },
  cup: {
    data: WELL_DATA,
    stations: [
      { id: 'pour', label: 'Pour', text: 'Five thousand letters of Alice, poured step by step into two tables: the one that has read Shakespeare, and one that has read nothing.' },
      { id: 'size', label: 'Cup size', text: 'The same two tables, with less or more of Alice. Where does a trained start help most, and when should you not pour at all?' },
      { id: 'forget', label: 'Forget', text: 'Now the largest cup, into the table that knows Shakespeare, with both texts measured after every pour. Which loss will rise?' },
    ],
    text: {
      pour: 'The head start is large at first and almost gone by the end: a table this small can learn all it can hold from five thousand letters. A larger model cannot, so its base stays worth more.',
      size: 'The smaller the cup, the more the base is worth, and the sooner you must stop. With 200 letters every step made it worse: the best thing to do was not to pour. With the largest cup, a fresh start nearly catches up.',
      forget: 'Nothing in the new text asks about the old one, so nothing defends it. That is catastrophic forgetting. The rise is small here only because this table holds so little: our mini-GPT had far more to lose, and lost it.',
      mix: 'Old text in the mix protects what was there, at a price: this table has no room for both, so Alice suffers a little. In our mini-GPT, which has more room, half old text cost almost nothing on Alice after 1,000 steps. Later, in the archive, you will change far fewer numbers, and ask whether you should.',
    },
    reference: { title: 'Dive into Deep Learning — Fine-Tuning', url: 'https://d2l.ai/chapter_computer-vision/fine-tuning.html', kind: 'book', note: 'The same steps on images: copy the weights, then keep training on the small dataset.' },
  },
  tutor: [
    'Lead me through each step instead of giving it to me, and never hand me finished code: review the code I write.',
    'Accept no claim that fine-tuning helped until I show the same model trained from scratch on the same text.',
    'Whenever I give you a loss, ask which text it was measured on, and ask for the other one too.',
    'Ask me to predict each curve before I plot it: “Which line will rise, and when?”',
    'If I have not built a mini-GPT yet, accept the lecture’s gpt.py as the base, and do not turn this place into a lesson on attention.',
  ],
};

export const PLACE_KIT: PlaceKit = { place: 'w2-well', kit: WELL };
