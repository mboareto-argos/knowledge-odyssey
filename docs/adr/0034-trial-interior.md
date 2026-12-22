# ADR 0034 — The Trial of Attention interior (w2-trial)

Status: accepted · implemented (stages 1–4) · 2026-12-21

## Context

`w2-trial` ("Attention, Built by Hand", two weeks) is World 02's challenge:
Project 2, a didactic transformer built by hand and presented in English. It is
the second of the four World 02 places still without a room (hut ✅, trial,
well, hydra). It requires the tree and the hut, so it can count on PyTorch (the
tree's kit) and on the embedding table (the hut). The node had no interior, no
study kit and no checks; its practical step held five deliverables in one, and
one of its resources, nanoGPT, now declares itself deprecated.

The work follows `docs/proposals/w2-trial-adaptive.md` (approved 2026-12-21:
two widgets, the practical step in five parts with an ablation in the last,
a kit point with nothing to install, the *tiny Shakespeare* corpus, a small
CPU configuration of 824,897 parameters as the default, Karpathy's *Let's build
GPT* lecture and its repository instead of nanoGPT, "Ready for the Titan?" in
the mentor's panel, the map label renamed from *The Trial of Gradients* to
*The Trial of Attention*, and the room keeping World 02's map theme until the
four new rooms get their variations together), in four stages, each checked in
the browser and approved before the next:

1. stage and blockout;
2. node content in parts, kit (with the setup) and prompts;
3. the generator and the widgets (the Gazing Circle and the Four Totems);
4. final art and closing.

The rules stay those of ADR 0014–0033:
- evolve the existing game;
- no second progress system, no new XP, no save change;
- no change to skills, node prerequisites, items, the Guardian or the
  Transformer Titan's requirements;
- nothing sent to AI services, nothing trained inside the game;
- the other rooms unchanged: content, art, IDs and positions.

## Stage 1: the stage and the blockout

### The stage (`interiors.ts`)

*The Trial of Attention*, 352 × 208, the size of the yard, World 01's
challenge: the owls' dais of the map, at night in a clearing of the neuron
forest. The treeline closes the north; the stone dais (two solid slabs that
follow its ellipse) fills the middle, with the Owl Arbiter north of it; the
four owl totems stand in an arc on the east side, facing the dais; a trail of
packed earth runs from the south exit (with the spawn just inside it) up to
the dais.

- **Nine points,** one of every kind, the kit included, and two explorable:

  | Point | Kind | Where |
  | --- | --- | --- |
  | The Owl Arbiter | mentor | north of the dais |
  | The Gazing Circle (`gazingCircle`) | explorable | the dais itself |
  | The Four Totems (`fourTotems`) | explorable | the east side, an arc of four totems |
  | Scroll Cairn | resources | against the treeline, left |
  | Lantern Lectern | lesson | front left corner |
  | Proving Slab | practice | front left, by the trail |
  | Herald's Rostrum | english | front right corner |
  | Feather Ledger | archive | against the treeline, right |
  | Torch Brazier | kit | the west side |

- **A kit point, the Torch Brazier.** Nothing to install: its setup (stage 2)
  activates the environment, checks one's own attention against
  `F.scaled_dot_product_attention` and fetches the corpus once. Until stage 2
  the point opens the shared "Nothing is laid out here yet." panel, and the kit
  test exempts this one point, with a note, until its setup arrives.
- **A suggested route** through every point but the mentor, the kit first:
  Torch Brazier → Gazing Circle → Scroll Cairn → Lantern Lectern → Four
  Totems → Proving Slab → Herald's Rostrum → Feather Ledger.
- **The Owl Arbiter** greets in three lines: *"Welcome to the dais. Here every
  word must ask, and every word must answer."*, *"Show me the weights before
  you show me the words."* and *"An owl that sees the future is a cheat. Mask
  it."*
- **`WIDGETS` gains `gazingCircle` and `fourTotems`.** They get their material
  in stage 3; until then both open "Nothing is laid out here yet.".
- **The map label** of the place becomes *The Trial of Attention*
  (`art/v2/regions/w2.ts`, and the World 02 row of `docs/ART_DIRECTION.md`).
  The node itself is unchanged in this stage.

### The blockout (`art/v2/interiors/trial.ts`)

Flat colours only, to check the composition in the game before the final art:
a strip of violet night sky over a treeline of dark pines, mossy ground, and a
trail of packed earth from the south up to the dais. The dais is an ellipse of
stone with a cyan rune ring and four rune stones, one per token of *the owl saw
it*, the owl's lit brighter. Each piece of furniture is drawn at its point's
box: the Four Totems as four carved posts with gold owl eyes and cloth caps,
the Torch Brazier as an iron bowl of fire on a tripod, the Scroll Cairn as a
heap of stones with scrolls, the Feather Ledger as a stump with an open ledger
and a quill, the Lantern Lectern with a lantern on a hook, the Proving Slab as
a long flat stone with chalk marks, and the Herald's Rostrum as a low platform
with a crimson banner. Light: the moon over the clearing, the rune ring's cold
glow, and the brazier, which flickers. The Owl Arbiter is an 18 × 28 stand-in
(an owl mask raised over the brow, a violet cloak of feathers) that stands and
blinks; stage 4 brings four poses.

`docs/proposals/w2-trial-blockout.png` is the blockout as the game composes it
(`scripts/interior-preview.ts w2-trial`).

### Checked

- **Automatic:** the interiors test now also checks the trial's name, size,
  nine points and their kinds (the kit among them), the two widgets, the NPC,
  the route with the kit first, that its node is the challenge, that the dais
  is solid, and that the trail from the door to the Gazing Circle and the way
  round the dais to the Owl Arbiter stay open; the trial joins the route test.
  The shared tests hold for the new room unchanged: each point in reach only
  at its own stand and none at the door; every route from the door with 3 px
  of clearance; no closed pocket of floor; furniture standing on solid floor.
- **In the browser** (demo progress, then the real progress restored): the map
  label and the enter button read *The Trial of Attention*; the room, its
  panels (the Owl Arbiter's greeting, both widgets and the kit point showing
  "Nothing is laid out here yet.") at desktop, 375 × 812, 812 × 375 and
  667 × 375, with no sideways scroll and no console errors.

## Stage 2: the content in parts, the kit and the prompts

### Measured, not guessed

The proposal left the training time of the small configuration open: there
was no PyTorch on the development machine. On 2026-12-21 a throwaway
environment (Python 3.13, PyTorch 2.16, Apple M5) ran the kit's validation
cell (True, then 1115394 65) and trained a pre-LN mini-GPT written for the
check, not copied from the lecture: C = 128, 4 heads, 4 layers, context 128,
**824,897 parameters** (as computed in the proposal), batch 32, AdamW at
1e-3. On the CPU, 45 ms a step; 5,000 steps took **3.7 minutes** and brought
the validation loss from 4.36 (near ln 65 ≈ 4.17) to **1.54**. On the GPU
(MPS), 19 ms a step. So the small configuration stays the default, and the
unit says an older CPU may take a few times longer.

### The node (`journey.ts`)

Kind, requirements (`w2-tree`, and `w2-hut` by `extra`), weeks (2),
activities and XP (60) are unchanged, and the Titan still requires the trial.
Only the text of the steps, the completion line, the resources and the checks
are new.

- **Project 2 — A didactic transformer** (practical) is recorded in five
  labelled parts: (1) attention by hand, checked against
  `scaled_dot_product_attention` with and without a causal mask (largest
  difference under 1e-5), with *the owl saw it* redone; (2) heads and the mask,
  shapes printed at every step and a causality test; (3) the block, pre-LN, with
  the parameter count checked by hand; (4) a character-level mini-GPT with a
  90/10 split, the starting loss against ln(vocabulary size), the configuration,
  device and time, and 500 sampled characters; (5) reading and breaking it, an
  attention map and one ablation on the same budget, seed and split.
- **Present the block in English** adds the Part 5 ablation as an example and
  two hard questions at the end.
- **Checks:** `attention`, `heads`, `block`, `mini-gpt` and `reading` (one per
  part) and `presentation`.
- **Resources:** Karpathy's *Let's build GPT* (new `buildGpt`) and its
  repository `ng-video-lecture` (new `ngLecture`, "write your own first, then
  compare with gpt.py") replace nanoGPT, which now calls itself deprecated and
  leaves the journey; Dive into Deep Learning's attention chapter by section
  title (new `d2lAttention`); *The Illustrated Transformer*, now with a kind
  and a note. *Attention Is All You Need* leaves the trial and stays with the
  Titan.

### The kit (`content/kits/w2-trial.ts`)

- **Setup:** nothing to install. A fresh start is sent to the Great Neuron
  Tree's Potting Bench first; then activate the environment, start JupyterLab
  and run `00-trial.ipynb`'s cell. The existing path checks `torch` and
  `numpy`. The cell prints the versions and the device, checks that with a
  causal mask PyTorch's attention gives the first token its own value, and
  downloads tiny Shakespeare once into `data/` (1115394 characters, 65
  distinct). The guides: PyTorch's `scaled_dot_product_attention` page, the
  corpus and Python's virtual environments.
- **Prerequisites:** `table` (the hut's embeddings, then its pipeline),
  `dot` (the library's similarity, then the hut's embeddings), `softmax` (the
  tree's blame by hand), `matmul` (the shrine's forward pass, then the
  library's by hand), `norm`, `autograd`, `loop` and `optimisers` (the tree's
  checks), each falling back to a Silver skill (embeddings, linear algebra,
  backpropagation, neural networks), and `english` (the tree's talk, the
  shrine's glossary, the hut's summary, the yard's presentation). The shared
  helpers gain `treeCheck`, `hutCheck`, `NN_SILVER`, `BP_SILVER` and
  `EMB_SILVER`.
- **Ten units:** tokens in, vectors out; asking and announcing (the scores
  (0, 4, 0, 0)); scale, then softmax (0.711 with the scale, 0.948 without);
  only the past (0.881 and 0.787 under the mask); many heads; order (the same
  output, (2.845, 0.385), in both orders without positions); the block (pre-LN,
  layer norm against batch norm); train it (the split, ln 65, the two
  configurations and the measured time); read it, then break it; and present
  the block.
- **Warm-up:** five questions at Embeddings Silver (a table's shape, a dot
  product, softmax(0, 2), the shape of QKᵀ, the loss of a uniform guess); all
  five right skim only *tokens in, vectors out*.
- **Tutor rules:** lead, never hand over code; the shape of every tensor
  first; predict before revealing; no attention accepted until it matches
  PyTorch's; no comparison without the same budget, seed and split.

### Ready for the Titan? (`W2_TITAN`)

The trial's kit carries `W2_TITAN`, the same kind of map as `W1_GUARDIAN`:
each of the Titan's five criteria read from World 02 checks (the tree's, the
shrine's, the hut's and the trial's own), with no `at` until the Titan's room
exists; the map moves to the Titan's own kit then. The map gains a `title`
("Ready for the Guardian?", "Ready for the Titan?"), which the mentor's panel
now shows instead of a fixed heading. It lives in `w2-trial.ts` because every
`kits/w*-*.ts` file is a place's kit.

### The prompts (`domain/prompts.ts`)

`gazingCirclePrompt` (one head by hand: the shape of QKᵀ, a prediction, the
scores, the weights with and without the scale, the output, and why the mask
goes before the softmax) and `fourTotemsPrompt` (the shapes of multi-head
attention, the parameter count, and a sequence against its reversal with and
without positions). The widgets use them in stage 3. `partReviewPrompt`, the
presentation's and the kit's setup help are reused.

### Long names in narrow panels

At 667 × 375 the kit's guide *torch.nn.functional.scaled_dot_product_attention*
and the same name in the project's text were single unbreakable words that
widened the panel past its column. Resource cards (`min-width: 0` and
`overflow-wrap: anywhere` on their titles), step texts and their criteria now
break such a word instead.

### Checked

- **Automatic:** a new `domain/trial.test.ts` checks the node (kind,
  requirements, the Titan's need of it, weeks, steps, 60 XP), the six checks
  and their parts, the text of the steps, the four resources (nanoGPT gone, the
  paper kept by the Titan), a part check refused when its part is missing, that
  marks earn nothing, the ten units and that every prerequisite is read, the
  Silver warm-up skimming only *tokens in*, two reinforcements (a weak softmax
  at the tree, a weak table at the hut), the units' numbers recomputed (the
  softmaxes, the output of "it", both parameter counts, ln 65), the kit (no
  install, a fresh start sent to the tree, its cell), the Titan's list (every
  criterion of the rubric, World 02 checks only, the trial's own checks read as
  they are marked), the tutor rules in the lesson, a part review per part and
  the two prompts. The registry tests now list the trial; the kit test no
  longer exempts the Torch Brazier. 769 tests, `tsc -b`, `vite build`,
  `check:data` and the 29 smoke tests. The kit's three guides answer HTTP 200.
- **In the browser,** with the mid-journey demo and *Complete current place*
  up to the trial: the map card shows the new steps, completion and four
  resources; the Torch Brazier the kit with its four steps and the cell; the
  Proving Slab the five parts; the Lantern Lectern both steps; and the Owl
  Arbiter, after its three lines, the steps, the warm-up, what earlier places
  say (the library's dot product strong, so *asking and announcing* goes
  further), the route of ten units and "Ready for the Titan?" with its five
  criteria and the fixed note. Every panel of the room fits at 375 × 812,
  812 × 375 and 667 × 375 after the wrap fix, with no console errors; the real
  progress was restored.

## Stage 3: the generator and the widgets

### The arithmetic (`domain/attention.ts`) and the generator (`scripts/trial-data.ts`)

Pure functions: a stable softmax, attention with or without the scale and the
causal mask, heads side by side, the original paper's sinusoidal positions,
the shapes and the parameter count of a small GPT, and the spread of random
scores as d grows. The generator writes `content/trialData.data.ts`, and
`check:data` fails when the file is not what it writes. The toy numbers are
kept to six decimals: the panels show three, and rounding again from four
showed 0.10651 as 0.106.

### The Gazing Circle

One head over *the owl saw it*, in four named dimensions the panel calls a toy.

- **Scores:** pick the asking token, guess the stone it looks at, then see its
  row of QKᵀ ("it": 0, 4, 0, 0). "the" asks for nothing, and says so.
- **Scale:** the weights with √d (0.711) and without (0.948), and a table of
  random queries and keys of variance 1 (8 keys, 2,000 draws, seeded): from
  d = 4 to 256 the unscaled top weight climbs from 0.53 to 0.93, and the
  scaled one stays between 0.34 and 0.36.
- **Mask:** the 4 × 4 weights with the causal mask on or off.
- **Mix:** the values mixed by the weights; "it" gets (2.845, 0.385).

### The Four Totems

- **Heads:** a second head that asks for the verb; side by side, "it" gets
  (2.845, 0.385, 0.385, 2.845).
- **Order:** guess whether "it" gets the same output in *the owl saw it* and
  *it saw the owl*, with no mask. It does, until positions are added to the
  queries and keys: (2.785, 0.210) and (1.040, 1.657). The panel adds that a
  causal mask leaks a little order; the *order* unit now says "no mask" too.
- **Shapes:** a batch from the ids to the logits, revealed shape by shape, then
  the parameters part by part, for the small configuration (824,897) and the
  lecture's `gpt.py` (10,788,929).

Both end with a reference and the tutor prompt of stage 2, and record nothing.

### Checked

- **Automatic:** `domain/attention.test.ts` holds the properties on random
  inputs: rows that sum to 1; exact zeros above the diagonal, and earlier
  outputs unmoved by a new last token, under the mask; softmax unmoved by a
  constant; attention equal to the formula written out; shuffled tokens giving
  shuffled outputs without positions and not with them; the spread near √d; and
  both parameter counts. `trial.test.ts` holds the data to the generator and to
  the proposal's numbers.
- **In the browser:** every station of both widgets at 1280 × 900, 375 × 812,
  812 × 375 and 667 × 375: no panel wider than its column (a wide table scrolls
  in its own box) and no console errors.

## Stage 4: the final art

The previews `docs/proposals/w2-trial-art.png`, `w2-trial-dais.png` and
`w2-trial-owlarbiter.png` were approved before the art went into the game.

- **The gate and the forest:** a full moon in a gate of three great stones, an
  owl's face cut in the lintel, over a far ridge; pines in two depths with mist
  between them. World 02's other night clearing, the grove, has violet crowns
  and glowing roots; here it is pines, moonlight and stone.
- **The ground:** cracked flagstones, whole round the dais and broken further
  out, moss between them, and a paved trail from the south.
- **The furniture:** scrolls in the gaps of a cairn; a stump with the ledger, a
  quill and a small owl on a snag; a lectern under a lantern; a slab with the
  causal mask chalked on it, each row's largest weight in gold; two steps, a
  speaking stand and a banner with the owl's eyes.
- **What moves:** on the dais each stone asks in turn (12 frames, three per
  token) and threads run to the stones it may see, thick for the largest weight
  and dotted for the rest, read from the kit's own data; masked runes are dark.
  The totems open their eyes one after another (4), the brazier burns (6) and
  its light flickers, the banner stirs (6).
- **The Owl Arbiter** (18 × 28): an owl mask raised over the brow, silver hair,
  a cloak of violet feathers; standing, breathing, blinking, and the mask
  lowered with its eyes alight.
- **Light:** the moon, the ring of runes, the brazier, the lantern and the
  totems' eyes; the room a step darker, tinted cold.

### Checked

- **Automatic:** a new test in `interiors.test.ts`: four animated props, every
  frame of each different, the props at their points' boxes, one flickering
  light, and four different poses of 18 × 28, standing first and last.
- **In the browser:** the room, both widgets over the art and the points'
  panels at 1280 × 900, 375 × 812, 812 × 375 and 667 × 375, with no panel wider
  than its column and no console errors.
