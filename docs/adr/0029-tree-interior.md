# ADR 0029 — The Great Neuron Tree interior (w2-tree)

Status: accepted · implemented (stages 1–4) · 2026-12-07

## Context

`w2-tree` ("Backpropagation", two weeks) is World 02's second main place,
after the Perceptron Shrine. The shrine sent a signal forward through given
weights and drew the activations' slopes without using them; here the error
travels back, every weight gets its share of the blame, and a network is
finally trained. The node had no interior, no study kit and no checks, cited
whole books and series as resources, and needs PyTorch, which no place
installs yet.

The work follows `docs/proposals/w2-tree-adaptive.md` (approved 2026-12-07:
two widgets, the shrine's 2-2-2 network reused, parts in both required
steps, a kit point for PyTorch, Fashion-MNIST, D2L by section title, the
Rootwarden as mentor), in four stages, each checked in the browser and
approved before the next:

1. stage and blockout;
2. node content in parts, kit (with the PyTorch setup) and prompts;
3. the generator and the widgets (the Roots of Blame and the Three Winds);
4. final art and closing.

The rules stay those of ADR 0014–0028:
- evolve the existing game;
- no second progress system, no new XP (a main place stays 80), no save
  change;
- no change to skills, node prerequisites, items, the Guardian or the
  Transformer Titan's requirements;
- nothing sent to AI services, no model trained inside the game;
- the other rooms unchanged: content, art, IDs and positions.

## Stage 1: the stage and the blockout

### The stage (`interiors.ts`)

*The Great Neuron Tree*, 320 × 200, the size of the other main rooms: a
clearing round a great tree at dusk. The trunk closes the middle of the
north under a crown that fills the sky; its roots spread over the floor in
two rings, both collision, the second open in the middle where the trail from
the south reaches the Rootwarden at the foot of the trunk. Forest closes the
sides and the south, with the trail opening in the middle (the exit, with the
spawn just inside it).

- **Nine points,** one of every kind, the kit included, and two explorable:

  | Point | Kind | Where |
  | --- | --- | --- |
  | The Rootwarden | mentor | at the foot of the trunk |
  | The Roots of Blame (`rootsOfBlame`) | explorable | the left side, a carved slab |
  | The Three Winds (`threeWinds`) | explorable | the right side, a sand tank |
  | Hollow Archive | resources | a hollow in the forest wall, left |
  | Bark Desk | lesson | front right |
  | Ring Stump | practice | front right corner |
  | The Knothole | english | a hollow in the forest wall, right |
  | Seed Shelf | archive | front left corner |
  | Potting Bench | kit | front left |

- **A kit point, the Potting Bench.** The tree is the first place that needs
  PyTorch. Its setup (stage 2) reuses the `setup` schema of the World 01
  camp's Outfitter's Table: the same environment, `torch` and `torchvision`
  added, and a validation cell. Until stage 2 the point opens the shared
  "Nothing is laid out here yet." panel, and the kit test exempts this one
  point, with a note, until its setup arrives.
- **A suggested route** through every point but the mentor, the kit first:
  Potting Bench → Roots of Blame → Hollow Archive → Bark Desk → Three Winds →
  Ring Stump → Knothole → Seed Shelf. The guided step's second part already
  runs code, so the environment comes before anything else.
- **The Rootwarden** greets in three lines, the last the place's motto:
  *"Welcome to the great tree, explorer. The signal climbs. The blame comes
  down. Same roots, both ways."*, *"Each knot only knows its own slope. That
  is enough."* and *"Every weight takes its share of the blame, and no more.
  Check the gradient before you trust it."*
- **`WIDGETS` gains `rootsOfBlame` and `threeWinds`.** They get their
  material in stage 3; until then both open "Nothing is laid out here yet.".
- The node itself is unchanged in this stage: its steps, resources, XP and
  requirements are those of `journey.ts` before this ADR.

### The blockout (`art/v2/interiors/tree.ts`)

Flat colours only, to check the composition in the game before the final
art: a violet sky going rose at the horizon behind a dark forest wall; a
wide violet crown with a few amber leaves over the north; the trunk widening
to its foot; a dark forest floor with a trail from the south opening to the
Rootwarden. The two rings of roots are wood bands, each with a thin cyan line
(the signal) and a thin amber one (the blame), and roots run on from them
towards the slab and the tank. Each piece of furniture is drawn at its
point's box: the Hollow Archive as a hollow with shelves of rolled bark, the
Knothole as a hollow with a round knot, the Roots of Blame as a stone slab
carved with a small graph in amber, the Three Winds as a sand tank with
contour lines, three leaves and three wind vanes (orange, cyan, rose: SGD,
momentum, Adam), the Seed Shelf as shelves of seed boxes, the Potting Bench
as a bench with three pots and seedlings, the Bark Desk as a desk with an
open book, and the Ring Stump as a broad stump with its rings and a journal.
Dusk light over the clearing, an amber glow on the slab and a cyan one on the
inner ring. The Rootwarden is an 18 × 28 stand-in (a bark-brown mantle, a
moss hood and a root staff with an amber fruit) that stands and blinks;
stage 4 brings four poses.

`docs/proposals/w2-tree-blockout.png` is the blockout as the game composes
it (`scripts/interior-preview.ts w2-tree`).

### Checked

- **Automatic:** the interiors test now also checks the tree's name, size,
  nine points and their kinds (the kit among them), the two widgets, the NPC,
  the route with the kit first, that its node is a main place, that the trunk
  is solid and that the trail from the door to the Rootwarden is open; the
  tree joins the route test. The shared tests hold for the new room
  unchanged: each point in reach only at its own stand and none at the door;
  every route from the door with 3 px of clearance; no closed pocket of
  floor; furniture standing on solid rows; no objectives, tasks or links in
  the interior. 530 tests, `tsc -b`, `vite build`, `check:data` and the 13
  smoke tests.
- **In the browser,** with the mid-journey demo (which leaves the shrine in
  progress, so the tree was opened after the demo bar's *Complete current
  place*): inside, the dock lists the nine points, the Rootwarden says the
  first line, the Ring Stump shows the node's steps, and the Roots of Blame,
  the Three Winds and the Potting Bench each open "Nothing is laid out here
  yet.". On desktop and on phones (375 × 812, 812 × 375, 667 × 375) the
  room, the HUD and the dock fit and the camera follows the explorer. The
  real progress was restored afterwards and the viewport set back to
  desktop.

## Stage 2: the content in parts, the kit and the prompts

### The name

The room is *The Great Neuron Tree*, the name the World 02 map, the grove and
the shrine already give the place; the approved proposal called it the
Backpropagation Tree. The node's title, *Backpropagation*, is unchanged.

### The node (`journey.ts`)

Kind, requirement (`w2-shrine`), weeks (2), activities and XP (80) are
unchanged; only the text of the two required steps, the completion line, the
resources and the checks are new.

- **Both required steps are recorded in labelled parts,** the first room
  with parts in a guided step (proposal, decision 3): the parts mechanism
  (ADR 0020) reads the parts per activity, so nothing in the schema, the
  journal or the save changed.
  - *Derive the backward pass*: **Part 1 — Blame by hand** (D2L's
    *Backpropagation* by section title, then the shrine's network with
    x = (1, 2), a softmax and cross-entropy for class 0, from the output back)
    and **Part 2 — Your own autograd** (a scalar `Value` after micrograd,
    redoing part 1, and a central-difference check below 1e-6).
  - *Train with optimisers*: **Part 1 — The training loop** (Fashion-MNIST,
    following PyTorch's *Learn the Basics*), **Part 2 — Three optimisers**
    (SGD, momentum with β = 0.9 and Adam, same model, seed and epochs, a
    learning rate searched for each) and **Part 3 — Initialisation and
    normalisation** (5 to 8 layers, three weight scales, each layer's
    gradient norm on the first step, then batch normalisation).
  - "MNIST or Fashion-MNIST" became Fashion-MNIST only (decision 5).
- **Seven checks:** `by-hand`, `autograd`, `training-loop`, `optimisers`,
  `init-norm` (one per part), `explain` and `talk`.
- **Resources:** micrograd (now a `code` entry with a note to rebuild before
  reading `engine.py`), *Dive into Deep Learning — Backpropagation*
  (`d2lBackprop`, 4.3.1 and 4.3.2) and *PyTorch — Learn the Basics*
  (`pytorchBasics`, its four pages on data, model, autograd and the
  optimisation loop). The whole book and the whole 3Blue1Brown series left
  this node (decision 6); all three were fetched on 2026-12-07.
- The shrine needed no change: its code cites only *4.3.1 Computational
  Graphs*, which D2L kept when it renamed 4.3 to *Backpropagation*. The
  shrine's proposal carries a note.

### The kit (`kits/w2-tree.ts`)

- **The PyTorch setup** at the Potting Bench reuses the camp's `setup`
  schema: activate the journey's `.venv`, check the Python version (PyTorch
  builds exist for 3.10–3.14), `python -m pip install torch torchvision`,
  start JupyterLab, run the validation cell; or, for an existing
  environment, `pip show` and install only what is missing. The commands were
  read from PyTorch's own selector (stable 2.15): the default build on macOS
  and Windows, and on Linux, as a note, the CPU-only build from
  `download.pytorch.org/whl/cpu`, since the default Linux build brings the
  CUDA libraries. The validation cell prints the versions, the interpreter,
  the device found (cpu, cuda or mps) and `x.grad` for x³ at 2, `tensor(12.)`.
  The setup gained an optional `goal`, so the setup-help prompt asks for
  PyTorch here and keeps NumPy, JupyterLab and Matplotlib at the camp.
- **Six prerequisites,** each read from a check that exists, then a skill:
  `chain`, `loss-grad` and `descent` (the Observatory), `forward` and
  `saturation` (the shrine, the first kit to read it) and `matmul` (the
  library).
- **Nine units,** with the numbers checked by calculation: the chain on a
  graph (L = (a·b + c)², −24, 16, 8), gates, blame through the shrine (the
  gradients of the proposal, §8.1), the engine (`+=`, not `=`), checking the
  gradient (and the kink: about −0.13 where the gradient is 0), the training
  loop (with the tree's own setup help when gradient descent is weak), three
  winds, roots that vanish (Xavier and He from D2L 4.4) and the blame
  explained. Unit 5 needs `chain`: the proposal's `derivatives` is not one of
  this kit's prerequisites, and `chain` reads the same check.
- **A Gold warm-up** of four questions skims only the unit on gates.
- **Tutor rules:** the shape of every gradient first, a prediction before a
  reveal, a numerical check for every gradient by hand, fair comparisons of
  optimisers.

### The prompts (`domain/prompts.ts`)

`rootsOfBlamePrompt` (graphs and a 2-2-2 network to backpropagate by hand,
a central-difference check after each, once at a kink) and
`threeWindsPrompt` (a quadratic valley: predict, then step by hand; the
learning-rate limit, momentum's memory, Adam's per-coordinate step). The
widgets that offer them arrive in stage 3. `partReviewPrompt` works for the
five parts unchanged.

### Checked

- **Automatic:** a new `domain/tree.test.ts` checks the node (kind,
  requirement, weeks, XP, step titles), the seven checks and their parts,
  D2L cited by section title, the shrine's network and Fashion-MNIST in the
  steps, the three resources, a part refused when missing in either step and
  no XP from marks, the nine units and that every prerequisite is read, the
  warm-up skimming only the gates, three reinforcements (a weak chain rule,
  weak saturation at the shrine, weak gradient descent with the tree's setup
  help), the PyTorch setup (commands, the Linux CPU note, the validation
  cell) and the prompts. The cross-room tests now list the tree's checks,
  parts and warm-up, and the kit test's exemption for the Potting Bench is
  gone. 547 tests, `tsc -b`, `vite build`, `check:data` and the 13 smoke
  tests; the link checker reaches the new links (its two failures are the
  assistants' pages, as before).
- **In the browser,** with the mid-journey demo and *Complete current
  place*: the room is titled *The Great Neuron Tree*; the Potting Bench shows
  the five steps with the Linux note; the Ring Stump shows the new steps, and
  recording the guided step offers the two parts; the Rootwarden's route
  lists the nine units with what earlier places say. On desktop and on
  phones (375 × 812, 812 × 375, 667 × 375) everything fits. The real
  progress was restored afterwards and the viewport set back to desktop.

## Stage 3: the functions, the data and the two widgets

### The functions (`domain/backprop.ts`)

Everything the widgets and the units state is computed in one module, and
nothing is trained:

- `chainGraph`: L = (a·b + c)² as knots L, u, m, c, a, b, each with its
  value and gradient (at 2, −3, 10: 8, 8, −24 and 16).
- `gateBack`: what add, multiply and max send back to each input.
- `blame`: the shrine's network (reused from the shrine's kit) forward and
  back for a softmax and cross-entropy, every intermediate and every
  gradient; `differences`, the central and forward differences for one
  parameter, and `relError`.
- `runOn`: SGD, momentum or Adam on f(x, y) = ½(a·x² + b·y²), step by step,
  until f < tol, f passes blowup or the steps run out; `sgdLimit` (2 / the
  steepest curvature) and `adamFirstStep`.

### The data (`scripts/tree-data.ts` → `content/treeData.data.ts`)

Runs and differences, rounded to four decimals and checked by `npm run
check:data`:

- **Valley:** SGD (η = 0.05), momentum (η = 0.005, β = 0.9) and Adam
  (η = 0.3) from (−4, 1) reach f < 10⁻³ in 88, 48 and 61 steps.
- **Too fast:** SGD at η = 0.02, 0.05, 0.07, 0.079, 0.081 and 0.09. The
  limit is 2/25 = 0.08: 0.079 still converges, rattling for 187 steps, and
  0.081 diverges at step 229 (0.09 at step 26). A diverging run is cut where
  |y| > 4, as the plot cannot show more.
- **Memory:** momentum at η = 0.005 with β = 0, 0.5, 0.9 and 0.99, for 200
  steps; only 0.9 reaches the floor.
- **Correction:** Adam's first 12 steps with and without the bias
  correction; the first step is 0.3 in each coordinate with it and 0.9487
  without.
- **Check:** W₁[1][0] at x = (2, 1), h from 10⁻¹ to 10⁻⁸. The proposal had
  x = (1, 2), but there p = (½, ½) and the loss is symmetric about the
  point, so the central difference is exact and shows nothing; at (2, 1) it
  falls as h² to about 4·10⁻¹¹ at h = 10⁻⁵, then rounding wins, while the
  forward one falls as h (7.5·10⁻², 7.3·10⁻³, …). The kink: W₁[0][0] at
  x = (1, 2) with h = 1.5 reads about −0.127 where the gradient is 0.

### The kit and the visit

The kit schema gains `roots` (the chain's numbers, a gate, the network, the
input and target, the generator's check, four stations, the texts and a
reference: CS231n's *Backpropagation, Intuitions*) and `winds` (the
generator's data, four stations, the texts and CS231n's *Neural Networks
Part 3*). The visit keeps each widget's station, the guesses, the chain's
progress, the chosen h, step, rate and β, and none of it is saved.

### The widgets

- **The Roots of Blame:** *Chain* asks for each knot's gradient before it
  is revealed, and says whether the guess was right; *Gates* switches the
  gate under the same gradient from above; *Blame* asks which row of W₁
  gets no blame before it shows the seven gradients, from the output back,
  with their shapes; *Check* picks h and plots both errors on log scales,
  then shows the kink.
- **The Three Winds:** *Valley* asks which wind reaches the floor first,
  then lets a slider step the three leaves down the contours, with the steps
  each took; *Too fast* and *Memory* pick a rate or a β and show the path
  and whether it reached the floor or diverged; *Correction* shows both
  paths and the first step's size in x and y.
- Both end with a reference, a prompt for the tutor and a link to the
  place's journal, record nothing, and tell colours apart by name too (the
  legends and tables). h is shown as a power of ten.

### Checked

- **Automatic:** `domain/backprop.test.ts` (11 tests: the chain, the
  gates, the blame of the proposal, the blame against central differences
  for every parameter at three inputs, the errors falling as h² and h, the
  kink, the three winds' steps, the limit at 0.08 — 0.0799 converges and
  0.0801 diverges —, the memory, Adam's first step, and the data file equal
  to the generator), a kit test for the two slices, and the widget-to-slice
  coverage test. 559 tests, `tsc -b`, `vite build`, `check:data` and the
  13 smoke tests.
- **In the browser,** with the mid-journey demo and *Complete current
  place*: the Chain accepts a guess and reveals; the Check plots both
  errors; the Valley's slider moves the three leaves; Too fast reads
  223, 88, 62 and 187 steps, then divergence at 229 and 26; Memory reaches
  the floor only at β = 0.9; Correction shows 0.3 and 0.9487. On desktop
  and on phones (375 × 812, 812 × 375, 667 × 375) every station fits with
  no sideways scroll. The real progress was restored afterwards and the
  viewport set back to desktop.

## Stage 4: the final art

The blockout gives way to the final art, with the layout, boxes and
collisions of stage 1 untouched. The previews were approved before closing:
[room](../proposals/w2-tree-art.png), [Rootwarden](../proposals/w2-tree-rootwarden.png),
[blockout](../proposals/w2-tree-blockout.png).

- **Sky and forest:** violet overhead going rose and then ember at the
  horizon, the bands dithered into each other, stars and one bright one; a
  far layer of violet crowns, a near one of dark pines with trunks, and ferns
  at the foot of the forest.
- **The great tree:** a trunk of bark in plates, lit on the west by the dusk,
  with knots and moss, flaring into its roots; branches forking into a wide
  violet crown of clumps, shaded underneath, with cyan buds (the output) and
  leaves turning amber. Two grooves run up the trunk, cyan on the west and
  amber on the east.
- **Roots:** the two raised rings of stage 1, now roots that thicken towards
  the tree, lit along their top, shaded underneath, a shadow on the moss,
  each with a cyan groove above its middle and an amber one below. Thinner
  roots wind over the moss from the two old trunks, the slab, the tank, the
  Potting Bench and the Bark Desk into the rings, and up to the trunk. One
  root on the west never lit: grey-violet, with no grooves and no pulses —
  *a root that never lit gets no blame*.
- **Floor:** moss and leaf litter in soft patches, violet leaves and a few
  amber ones, glowing mushrooms, and a trail of trodden earth with flat
  stones from the south opening to the Rootwarden.
- **Furniture:**
  - the Hollow Archive: an old trunk in the forest wall, hollowed out, with
    shelves of rolled bark and books and a candle; the Knothole: an old
    trunk with a great knot, its rings round a dark hole and rings of a voice
    coming back out;
  - the Roots of Blame: a carved slab with moss on top, the graph of
    L = (a·b + c)² inlaid in amber, on a plinth with roots climbing its
    corners;
  - the Three Winds: a sand tank with the valley raked into rings of equal
    height, and three vanes behind it in the winds' colours (molten, cyan,
    rose for SGD, momentum and Adam);
  - the Seed Shelf (jars of seeds, a sprout in a pot), the Potting Bench
    (pots of seedlings, a watering can, a sack of soil, a lantern with an
    ember flame), the Bark Desk (a split log on two stumps, sheets of bark,
    an inkwell and quill, a candle) and the Ring Stump (a broad stump with its
    rings, roots at its foot, an open journal with a ribbon).
- **Five things move:**
  - pulses run along every live root and the trunk in 8 frames (170 ms):
    cyan from the edges up to the crown, amber from the crown back down,
    drawn on the floor under everything that stands;
  - leaves fall slowly from the crown, swaying, in 12 frames (240 ms), and
    fireflies drift at the forest's edge in 6 (260 ms), both behind
    everything that stands;
  - on the slab, the blame comes down the graph one level at a time from the
    loss, in 5 frames (420 ms), and its glow flickers (`flicker`);
  - in the tank, three leaves go down the sand on the runs of
    `TREE_DATA.winds` (the 88, 48 and 61 steps of the Valley station),
    leaving a short trail, while the pennants flap, in 10 frames (320 ms).
- **The Rootwarden:** a moss hood over a grey beard, a bark-brown mantle
  bound with a cord, an amber clasp, and a staff of root with an amber
  fruit. Four poses: standing, breathing, blinking, and planting the staff,
  the fruit bright and amber sparks where it meets the roots.

Changed from the proposal: it spoke of three rings of roots; stage 1 laid
two raised rings as collision, and the third is the ring of thin roots on
the moss that joins the furniture to them.

### Checked

- **Automatic:** a tree art test checks five animated props whose frames all
  differ (the slab and the tank at their points; the pulses, the leaves and
  the fireflies behind everything that stands), one flicker and ambient −1,
  and four distinct 18 × 28 poses, standing first and last. The shared tests
  (props on solid rows, reach, clearance) hold, and the stage tests are
  unchanged. 560 tests, `tsc -b`, `vite build`, `check:data` and the 13
  smoke tests.
- **In the browser,** with the mid-journey demo and *Complete current
  place*: on desktop, the room as previewed, the slab, the pulses and the
  tank changing between two captures; at 375 × 812, 812 × 375 and 667 × 375
  the room, the HUD and the dock fit with no sideways scroll, the camera
  following the explorer. The real progress was restored afterwards and the
  viewport set back to desktop.
