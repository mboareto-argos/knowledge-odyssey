# ADR 0028 — The Perceptron Shrine interior (w2-shrine)

Status: accepted · implemented (stages 1–4) · 2026-12-07

## Context

`w2-shrine` ("Layers and Activations") is World 02's first main place, after
the Lantern Grove. Where the grove ended — two hidden lanterns bend the
space and XOR becomes separable — the shrine gives the layers a name, a
matrix form and an activation: a vectorised forward pass of any depth, the
four activations and their derivatives, saturation and dead units, and why
any depth without a non-linearity is one affine map. It had no interior, no
study kit and no checks, and its steps pointed at "D2L chapter 5", which the
book has since renumbered to 4.1.

The work follows `docs/proposals/w2-shrine-adaptive.md` (approved
2026-12-07: two widgets, D2L cited by section title, parts only in the
independent step, D2L 4.1 + CS231n + Colah as resources, exact GELU, no kit
point, the Shrinekeeper as mentor), in World 01's four stages, each checked
in the browser and approved before the next:

1. stage and blockout;
2. node content in parts, kit and prompts;
3. the generator and the widgets (the Folding Glass and the Four Flames);
4. final art and closing.

The rules stay those of ADR 0014–0027:
- evolve the existing game;
- no second progress system, no new XP (a main place stays 20 + 20 + 20 +
  20 = 80), no save change;
- no change to skills, node prerequisites, items, the Guardian or the
  Transformer Titan's requirements;
- nothing sent to AI services, no model trained inside the game;
- the grove and the World 01 rooms unchanged.

## Stage 1: the stage and the blockout

### The stage (`interiors.ts`)

*The Perceptron Shrine*, 320 × 200, the size of World 01's main rooms: an
open-roofed stone shrine deeper in the neural forest, at dusk. The back wall
closes the north, with the altar in the middle; three rows of four columns
stand in the centre, one row per layer, either side of an aisle that runs
from the south door straight to the altar. The signal enters at the front
row.

- **Eight points,** one of each kind the World 01 rooms use except the kit,
  and two explorable:

  | Point | Kind | Where |
  | --- | --- | --- |
  | The Shrinekeeper | mentor | behind the altar, at the head of the aisle |
  | The Folding Glass (`foldingGlass`) | explorable | the left side, facing the rows |
  | The Four Flames (`fourFlames`) | explorable | the right side, facing the rows |
  | Scroll Niche | resources | the back wall, left corner |
  | Reading Plinth | lesson | front left |
  | Rune Table | practice | front right |
  | Whispering Alcove | english | the back wall, right corner |
  | Layer Stele | archive | the back wall, left of the altar |

- **Columns are solid,** 6 × 6 each, with 16 px between the columns of a
  row and a 40 px aisle, so the rows can be walked between and the aisle is
  always clear from the door to the altar.
- **No kit point.** The forward pass needs only World 01's NumPy and
  Matplotlib; the PyTorch setup stays with `w2-tree`.
- **A suggested route** through every point but the mentor: the Folding
  Glass → Scroll Niche → Reading Plinth → Four Flames → Rune Table →
  Whispering Alcove → Layer Stele. See the signal change shape first, then
  study, then the flames and the evidence. (The proposal's §6 route left the
  Scroll Niche out; it goes before the lesson, as the resources do in the
  other rooms.)
- **The Shrinekeeper** greets in three lines, the last the place's motto:
  *"Welcome to the shrine, explorer. The signal enters at the front row.
  Watch what each row does to it."*, *"Tell me the shapes first. The numbers
  come after."* and *"Each layer bends the world a little. Without the bend,
  a hundred layers are one."*
- **`WIDGETS` gains `foldingGlass` and `fourFlames`.** They get their
  material in stage 3. Until then both points open the shared "Nothing is
  laid out here yet." panel.
- The node itself is unchanged in this stage: its steps, resources, XP and
  requirements are those of `journey.ts` before this ADR.

### The blockout (`art/v2/interiors/shrine.ts`)

Flat colours only, to check the composition in the game before the final
art: a violet sky with early stars and the forest's crowns over a coursed
stone back wall; a flagstone floor with a violet runner up the aisle; cyan
roots on the floor joining every column of a row to every column of the
next (the dense network, seen) and the front row to the door. Each piece of
furniture is drawn at its point's box: the Scroll Niche as an arched niche
with shelves of scrolls, the Layer Stele as a carved stone with three bands
of runes, the Whispering Alcove as a deep alcove with a stone bench, the
Folding Glass as a pane in a stone frame with a bent grid on it, the Four
Flames as four braziers whose flames are orange, gold, rose and cyan (ReLU,
sigmoid, tanh and GELU), the Reading Plinth as a lectern with an open book
and a cushion, and the Rune Table as a long stone table with rune tiles and
a slate. Twelve short columns, each with a glowing rune, and the altar in
front of the Shrinekeeper. Dusk light from the open roof, the flames' warm
light (flickering) and a cyan glow over the rows. The Shrinekeeper is an
18 × 28 stand-in (a stone-coloured robe with a violet sash and a staff with
a small cyan flame) that stands and blinks; stage 4 brings four poses.

`docs/proposals/w2-shrine-blockout.png` is the blockout as the game
composes it (`scripts/interior-preview.ts w2-shrine`).

### Checked

- **Automatic:** the interiors test now also checks the shrine's name, size,
  eight points and their kinds, the two widgets, the NPC, the route, that
  its node is a main place, that it has no kit point, and that the aisle is
  clear from the door to the altar; the shrine joins the route test. The
  shared tests hold for the new room unchanged: each point in reach only at
  its own stand and none at the door; every route from the door with 3 px of
  clearance (between the columns too); no closed pocket of floor; furniture
  and columns standing on solid rows; no objectives, tasks or links in the
  interior. 500 tests, `tsc -b`, `vite build`, `check:data` and the 13 smoke
  tests.
- **In the browser,** with the mid-journey demo, on desktop: inside, the
  dock lists the eight points; the Shrinekeeper says the three lines and
  then shows the place's objective and steps; the explorer walks up the
  aisle and between the rows; the Folding Glass and the Four Flames each
  open "Nothing is laid out here yet.". On phones (375 × 812, 812 × 375,
  667 × 375): the room, the HUD and the dock fit with no sideways scroll,
  and the camera follows the explorer. No console errors. The real progress
  was restored afterwards and the viewport set back to desktop.

## Stage 2: the forward pass in parts, the checks, the kit and the prompts

### The node (`journey.ts`)

- **Dive into Deep Learning is cited by section title,** with the number in
  brackets, so that a new renumbering cannot break the instruction again:
  the guided step reads *'Hidden Layers' (4.1.2)* and *'Computational Graphs'
  (4.3.1)*, the English step *'Multilayer Perceptrons' (4.1)*. "Chapter 5"
  and "5.1" are gone; a test keeps them out. **A change to the proposal:** it
  named 4.3 *Forward Propagation*, but the page's 4.3.1 is *Computational
  Graphs* (its 4.3.1.2, *The Graph of an MLP*, lays the forward pass out on
  a minibatch), so that is the title cited.
- **The guided step** stays whole (one check, no parts) and gives the
  shrine's network in full, so the hand calculation and the Folding Glass
  share one answer: W₁ = [[1, −1], [2, 1]], b₁ = (0, −3), a ReLU, W₂ = [[1,
  1], [−1, 2]], b₂ = (1, 0), x = (1, 2) → (2, 2).
- **The independent step, *Build the forward pass*,** is recorded in three
  labelled parts with the yard's mechanism (ADR 0020): *Part 1 — The forward
  pass*, *Part 2 — Four activations*, *Part 3 — Saturation and dead units*.
  NumPy and Matplotlib only.
- **Six checks:** `by-hand` (guided), `forward`, `activations` and
  `saturation` (one part each), `no-bend` (explanation) and `glossary`
  (English), with the meets and strong of the proposal.
- **A third objective** (why depth needs a non-linearity) and a completion
  criterion that names the three parts.
- **Three resources:** D2L's *Multilayer Perceptrons* (the existing
  `d2lMlp`, with a note of its own here: 4.1.2, 4.1.3 with *Depth and
  Space Folding*, and 4.1.4; the grove keeps its note on the same page), and
  two new entries, CS231n's *Neural Networks Part 1* (`cs231nNn1`: the
  activation functions, the dying ReLU and the feed-forward example) and
  Colah's *Neural Networks, Manifolds, and Topology* (`colahManifolds`: the
  continuous view of layers and the topology of tanh layers). `R.d2l` and
  `R.nn3b1b` leave the shrine and stay with the tree. All three opened on
  2026-12-07 (HTTP 200) and the sections named were read.
- Kind, requirement (the grove), XP (20 + 20 + 20 + 20) and weeks (1.5) are
  unchanged.

### The kit (`content/kits/w2-shrine.ts`)

- **Six prerequisites:** matrix products (the library's `numpy`, then
  `by-hand`, then Linear Algebra Silver); matrices as transformations (the
  library's `transform`); derivatives (the observatory's `derivatives`, then
  Calculus Silver); the sigmoid (the yard's `logistic`, then Machine Learning
  Silver); XOR and the bend (the grove's `limit`, then `xor`, then Neural
  Networks Bronze); reading technical English (the library's
  `math-reading`, the camp's `glossary`, then Technical Reading Bronze). It
  is the first room to read a World 02 check; the mechanism needed no
  change. `shared.ts` gains `groveCheck`, `NN_BRONZE` and `READING_BRONZE`.
- **Eight units,** as the proposal lists them: *Follow the signal* and *A
  batch is a matrix* (guided), *Any depth*, *Four flames*, *When the flame
  goes flat* and *Dead lanterns* (the three parts), *Each layer bends the
  space* and *Without the bend* (the explanation). Every number they state
  is computed in a test: the trace (−1, 1) → (0, 1) → (2, 2), the collapse
  W₂W₁ = [[3, 0], [3, 3]], (−2, −6) → (1, 3), the batch form with W = W₁ᵀ,
  det W₁ = 3, σ′ and tanh′ at 0, 3 and 5, the tent and 4⁻⁵. Reinforcements
  are exercises by hand, two of them back at the grove's Twin Lanterns; the
  stretches are Colah's tanh topology, 4⁻ᴷ, CS231n's 40% and three layers
  folded into one.
- **A Gold warm-up of four questions** (the shape of X @ W, two ReLUs, σ′(0)
  and the shrine's W₂W₁). All right skims *A batch is a matrix* for the
  visit, the one unit that rests on Linear Algebra Gold.
- **Tutor rules:** lead without finished code; shapes before numbers;
  predict before reveal; no claim about an activation without a derivative
  or a plot; no backpropagation yet.

### The prompts (`domain/prompts.ts`)

- `foldingGlassPrompt`: small networks by hand, shapes first, which units
  stay dark, then the collapse W₂W₁ and W₂b₁ + b₂.
- `fourFlamesPrompt`: where each derivative is near zero, how much of a
  layer saturates and how to fix it, and which ReLU units are dark for one
  input and which are dead.

Both are for the widgets of stage 3; `partReviewPrompt` and the lesson
prompt are reused with the kit's tutor rules.

### Checked

- **Automatic:** a new `domain/shrine.test.ts` checks the node (kind,
  requirement, activities, weeks, 80 XP, the six checks and their parts, D2L
  cited by title and never by the old number, the shrine's network in the
  guided step, the three resources, the grove keeping its own note); a check
  with a part marked only when its part is there; marks earning nothing; the
  Gold warm-up skimming only *A batch is a matrix*; a weak derivative
  reinforcing *Four flames*; a weak and a strong grove `limit` reinforcing
  and stretching *Without the bend*; the lesson's tutor rules, the part
  review for each part and the two new prompts. The kit test checks its
  sources (World 01 and the grove only), units, warm-up and every number the
  units state. The checks and parts tests now list the shrine. 516 tests,
  `tsc -b`, `vite build`, `check:data` and the 13 smoke tests.
- **In the browser,** with the mid-journey demo, on desktop: the
  Shrinekeeper shows the objective, the four steps, "What earlier places
  tell me" for the six prerequisites, the route with its reinforcements and
  stretches, and the four warm-up questions; the Rune Table shows the
  guided check, the three part fields of *Build the forward pass* and the
  adaptive notes; the Scroll Niche lists the three resources with their
  notes. On phones (375 × 812, 812 × 375, 667 × 375): no sideways scroll with
  the mentor's and the Rune Table's panels open. The real progress was
  restored afterwards and the viewport set back to desktop.

## Stage 3: the functions, the data and the two widgets

### The functions (`domain/activations.ts`)

Everything the widgets and the units state is computed in one module, and
nothing is trained: the four activations (GELU is the exact z·Φ(z), with
Φ from an erf good to about 1e-7) and their slopes (ReLU's is 0 at 0, by
convention); a layer `{W, b}` and the forward pass of any depth, the last
layer left affine, refusing a layer whose shape does not fit; `collapse`,
the one affine map the layers fold into without their activations;
`bendPoint`, one layer applied to a point of the plane; and D2L's tent,
g(z) = 2·ReLU(z) − 4·ReLU(z − ½), composed m times, with its linear pieces
counted on a grid of 2¹² cells.

### The data (`scripts/shrine-data.ts` → `content/shrineData.data.ts`)

Two samples, drawn once with fixed seeds and checked by `npm run
check:data` like the other places' data:

- **Saturation** (seed 28): a sigmoid layer of 16 units with d = 100
  inputs, on 256 inputs from Normal(0, 1), weights from Normal(0, s), no
  bias, for s = 1, 0.3 and 0.1 = 1/√d. For each: the spread measured, the
  fraction past |z| > 3 (75.4%, 30.0%, 0.17%) beside what a Normal of
  spread s√d gives (76.4%, 31.7%, 0.27%), and a histogram in bins one unit
  wide from −12 to 12 — so |z| = 3 falls on a bin edge and a bar is either
  flat or not — with the tails clipped into the end bins.
- **Dead units** (seed 3): eight ReLU units with four inputs on 64 inputs,
  biases from Normal(0, 0.5), each bias pushed down by 0 to 5; on how many
  inputs each unit lights. The dead count goes 0, 0, 1, 2, 3, 5: none
  revives, some but not all die.

### The kit and the visit

The kit schema gains `glass` (the network — at least two layers, each
taking what the one before gives — the input, four stations, their texts
and a reference) and `flames` (the data, three stations, four texts and a
reference). The shrine's kit fills them: the glass's network is the one
in the guided step, x = (1, 2), and its reference is Colah's post; the
flames' reference is CS231n's notes, both already the node's resources. The
visit keeps each widget's station and controls until the room is left;
nothing is recorded.

### The Folding Glass (`app/interior/FoldingGlass.tsx`)

- **Trace:** guess first which hidden unit stays dark (h₁, h₂ or neither),
  then the forward pass row by row with shapes: z₁ = (−1, 1), h = (0, 1),
  out = (2, 2). The first unit is dark for this input, not dead: it lights
  for x = (2, 0).
- **Bend:** the grid of the square [−2, 2]² through the first layer and an
  activation of five (none, ReLU, sigmoid, tanh, GELU), drawn at equal
  aspect with the range it lands in and the dot for x. ReLU lays regions on
  the axes; sigmoid and tanh squeeze without folding; GELU dips to −0.17.
- **Stack:** gᵐ for m = 1 to 4, with 2, 4, 8, 16 linear pieces from 2m
  units.
- **Flat:** the same network without its ReLUs gives (1, 3), the same as
  one layer [[3, 0], [3, 3]]·x + (−2, −6).

### The Four Flames (`app/interior/FourFlames.tsx`)

- **Curves:** φ and φ′ of the four activations over [−6, 6], clipped to the
  plot (a curve leaves the top, it does not flatten), dotted lines at
  |z| = 3, a z slider and a table that marks a slope below 0.05.
- **Saturation:** the histogram for each spread, the bars past |z| = 3 in
  rose, the measured and expected fractions.
- **Dead units:** a slider pushing every bias down, the eight units as
  lanterns (lit, or dead), and a Leaky ReLU switch that turns the dead ones
  into "dark, still learning".

Each has its tutor prompt from stage 2, a link to its reference and the
way to the Rune Table. Choices are made with the shared segmented control;
where its label would squeeze it, the label sits above it.

### Checked

- **Automatic:** a new `domain/activations.test.ts` (12 tests) checks erf
  and Φ, every slope against a finite difference, σ′ ≤ ¼, tanh′ ≤ 1,
  GELU′(0) = ½ and the flat tails at 3 and 5, GELU's minimum and its gap to
  the tanh approximation, the trace and the collapse of the shrine's
  network (and that it is the kit's), any depth and the shape error, the
  tent's pieces, and the data: what the generator writes, saturation
  falling within 0.03 of the Normal's, spreads within 10% of s√d, and dead
  units never reviving. The kit test checks both widgets' stations, the
  guided step's input, the data and that both references are the node's
  resources. 529 tests, `tsc -b`, `vite build`, `check:data` (now with the
  shrine's data) and the 13 smoke tests.
- **In the browser,** with the mid-journey demo, on desktop: every station
  of both widgets — the guess and the trace, the five bends with their
  ranges (none: h₁ from −4 to 4, h₂ from −9 to 3; tanh: ±1; GELU from
  −0.17), the tent at m = 4 (16 pieces), the flat comparison; the curves at
  z = 3 (σ′ 0.045, tanh′ 0.010, GELU′ 1.012), the three spreads, the biases
  at −5 (5 of 8 dead) and the leaky switch. On phones (375 × 812, 812 × 375,
  667 × 375): no sideways scroll, nothing outside the panel and no clipped
  button at any station. Fixed on the way: the curves were clamped at the
  plot's top, which drew ReLU and GELU flat past z = 3; the y labels were
  cut off; the activation choices wrapped GELU onto its own row; the
  leaky summary still said "dead". The browser pane throttled the room's
  frames, so the explorer walked slowly; that is the pane, not the room.
  The real progress was restored afterwards and the viewport set back to
  desktop.

## Stage 4: the final art

The blockout gives way to the final art, with the layout, boxes and
collisions of stage 1 untouched. The previews were approved before closing:
[room](../proposals/w2-shrine-art.png), [Shrinekeeper](../proposals/w2-shrine-keeper.png),
[blockout](../proposals/w2-shrine-blockout.png).

- **Sky:** violet overhead going rose at the horizon, the bands dithered
  into each other, stars and one bright one, and the forest's crowns over
  the wall in two violet layers.
- **Back wall:** a cornice lit on top, a frieze of carved neurons each
  joined to the next with a cyan nucleus, ashlar courses of blocks of their
  own shade, a plinth, and ivy hanging in a few places.
- **Floor:** flagstones in a running bond, each its own quiet shade, darker
  towards the walls, with moss in the joints near them and a few cracks. The
  altar stands on a raised dais with a lit step; a violet runner with a
  border of gold diamonds runs from the door to the dais, and the door opens
  on steps down to the forest.
- **Roots:** thin cyan roots join the door to every column of the front
  row, every column of a row to every column of the next, and the back row
  to the altar, with a synapse where they gather.
- **Columns:** fluted, lit from the left, with a capital and a base a pixel
  wider than the shaft and a small cyan neuron carved halfway up; some carry
  ivy. They stay 19 tall, so a column never hides the one behind it.
- **Furniture:**
  - the altar: a carved block with a cyan neuron in its front panel and a
    candle with a cyan flame on each corner;
  - the Scroll Niche and the Whispering Alcove as arched recesses with a
    keystone rune: shelves of scrolls seen end-on, books and a candle; a
    shell of rings behind a bench, curtains tied back;
  - the Layer Stele: a rounded stone with a small 2–4–2 network lit in it;
  - the Folding Glass: a pane in a carved frame on a plinth, its grid flat on
    the left and folding in towards the right past a bright fold line;
  - the Four Flames: four braziers on tripods, the flames in molten, gold,
    rose and cyan for ReLU, sigmoid, tanh and GELU;
  - the Reading Plinth: a stone lectern with an open book, a candle on a
    stand and a cushion; the Rune Table: rune tiles, a slate with a matrix
    in chalk between brackets, a scroll and an inkwell with its quill.
- **Three things move:**
  - pulses climb the roots in 8 frames (160 ms), from the door through each
    row in turn to the altar — the forward pass — drawn on the floor under
    everything that stands;
  - the four flames burn in 4 frames (180 ms), each with its own sway, and
    their light flickers (`flicker`);
  - motes drift up in the dusk over the back of the shrine in 6 frames
    (260 ms).
- **The Shrinekeeper:** dark hair in a knot, a long stone-coloured robe with
  a violet stole and sash, a cyan clasp, and a staff with a small cyan
  flame. Four poses: standing, breathing, blinking, and raising the staff
  with sparks to light the next row.

Changed from the proposal: it asked for one of the four flames almost out,
for the dead unit. The four flames are the four activations and all of them
work, so all four burn; the dead unit lives in the Four Flames' lanterns.

### Checked

- **Automatic:** a shrine art test checks three animated props whose frames
  all differ (the flames at the Four Flames, the pulses and the motes behind
  everything that stands), one flicker and ambient −1, and four distinct
  18 × 28 poses, standing first and last. The shared tests (props on solid
  rows, reach, clearance) hold, and `interiors.test.ts`'s stage tests are
  unchanged. 530 tests, `tsc -b`, `vite build`, `check:data` and the 13 smoke
  tests.
- **In the browser,** with the mid-journey demo: on desktop, the room as
  previewed, its canvas changing between two captures; at 375 × 812,
  812 × 375 and 667 × 375 the room, the HUD and the dock fit with no sideways
  scroll. The real progress was restored afterwards and the viewport set back
  to desktop.
