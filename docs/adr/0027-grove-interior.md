# ADR 0027 — The Lantern Grove interior (w2-camp)

Status: accepted · implemented (stages 1–4) · 2026-12-07

## Context

`w2-camp` ("From Lines to Neurons") is the checkpoint of World 02 and the
first place after the Mathematical Guardian. As every checkpoint, it is the
world's way in: it reviews the world before (spaced, by recall) and teaches
the bridge to the new one — here, from logistic regression to the
perceptron, and from one neuron to the reason networks need layers and a
non-linearity (XOR). It had no interior, no study kit and no checks.

World 02 keeps World 01's full pattern (decided 2026-12-07): a proposal per
place, then four stages, each checked in the browser and approved before the
next. The work follows `docs/proposals/w2-camp-adaptive.md` (approved: three
widgets, the World 1 review ordered by the learner's own marks, no kit
point, the Lamplighter as mentor):

1. stage and blockout;
2. node content in parts, kit and prompts;
3. the generator and the widgets (the First Lantern, the Twin Lanterns and
   the Embers);
4. final art and closing.

The rules stay those of ADR 0014–0022:
- evolve the existing game;
- no second progress system, no new XP (a checkpoint stays 10 + 20 + 20 =
  50), no save change;
- no change to skills, node prerequisites, items, the Guardian or the
  Transformer Titan's requirements;
- nothing sent to AI services, no model trained inside the game;
- the World 01 rooms unchanged: content, art, IDs and positions.

## Stage 1: the stage and the blockout

### The stage (`interiors.ts`)

*The Lantern Grove*, 336 × 208, the size of the Standing Stones: a clearing
at the edge of the neural forest at dusk. Synapse trees close the north,
with the First Lantern and the Twin Lanterns among them; forest closes the
sides and the south, with four thickets rounding the clearing off and the
trail from the Guardian's gate opening in the middle (the exit, with the
spawn just inside it). The campfire sits in the centre.

- **Nine points,** one of each kind the World 01 rooms use except the kit,
  and three explorable:

  | Point | Kind | Where |
  | --- | --- | --- |
  | The Lamplighter | mentor | between the two lantern trees |
  | The First Lantern (`firstLantern`) | explorable | the tree line, left of centre |
  | The Twin Lanterns (`twinLanterns`) | explorable | the tree line, right of centre |
  | The Embers (`emberReview`) | explorable | the centre, the campfire |
  | Hollow Log | resources | the tree line, left corner |
  | Firefly Bench | lesson | the left side |
  | Stump Desk | practice | front left |
  | Echo Hollow | english | the tree line, right corner |
  | Camp Banner | archive | front right |

- **No kit point.** The perceptron needs only World 01's NumPy; the PyTorch
  setup belongs to `w2-tree`, where it is first needed.
- **A suggested route** through every point but the mentor: the Embers →
  First Lantern → Twin Lanterns → Hollow Log → Firefly Bench → Stump Desk →
  Echo Hollow → Camp Banner. Remember first, then see the limit, then study
  and record.
- **The Lamplighter** greets in three lines, the last the place's motto:
  *"Welcome to the Neural Universe, explorer. Before we light anything new,
  warm your hands on what you know."*, *"A lantern adds up what reaches it
  through its roots. Past the threshold, it lights."* and *"One lantern
  draws one line. To bend the world, light two."*
- **`WIDGETS` gains `firstLantern`, `twinLanterns` and `emberReview`.** They
  get their material in stage 3. Until then the three points open the shared
  "Nothing is laid out here yet." panel, as the stones' did.
- The node itself is unchanged in this stage: its steps, resources, XP and
  requirements are those of `journey.ts` before this ADR.

### The blockout (`art/v2/interiors/grove.ts`)

Flat colours only, to check the composition in the game before the final
art: a violet sky going rose at the horizon, with early stars, behind a dark
line of trunks and crowns; a dark forest floor with a worn trail from the
south opening to the fire, widening towards the exit; glowing cyan roots
(the axons of the World 02 map) running from the lantern trees along the
tree line and down to the fire. Each piece of furniture is drawn at its
point's box: the First Lantern as a synapse tree with one lit lantern on a
branch, the Twin Lanterns as a tree whose two lower lanterns feed a third,
the Embers as a ring of stones with crossed logs and a flame, Hollow Log as a
hollow trunk on its side holding books, Firefly Bench as a split-log bench
with a jar of fireflies, Stump Desk as a stump with an open journal and an
inkwell, Echo Hollow as a tree with a hollow in its trunk, and Camp Banner as
the checkpoint's pole with a violet flag and a cyan neuron. Dusk light over
the clearing, the fire's warm light (flickering) and the lanterns' cyan
glow. The Lamplighter is an 18 × 28 stand-in (a hooded violet cloak and a
lighting pole with a cyan tip) that stands and blinks; stage 4 brings four
poses.

`docs/proposals/w2-camp-blockout.png` is the blockout as the game composes
it (`scripts/interior-preview.ts w2-camp`).

### Checked

- **Automatic:** the interiors test now also checks the grove's name, size,
  nine points and their kinds, the three widgets, the NPC, the route, that
  its node is World 02's checkpoint and that it has no kit point; the grove
  joins the route test. The shared tests hold for the new room unchanged:
  each point in reach only at its own stand and none at the door; every
  route from the door with 3 px of clearance; no closed pocket of floor;
  furniture standing on solid rows; no objectives, tasks or links in the
  interior. 467 tests, `tsc -b`, `vite build`, `check:data` and the 13
  smoke tests.
- **In the browser,** with the mid-journey demo, on desktop: the place's
  panel offers *Enter The Lantern Grove*; inside, the dock lists the nine
  points, the Lamplighter says the three lines and then shows the place's
  objective and steps, and the First Lantern, the Twin Lanterns and the
  Embers each open "Nothing is laid out here yet.". On phones (375 × 812,
  812 × 375, 667 × 375): the room, the HUD and the dock fit with no sideways
  scroll, and the camera follows the explorer. The real progress was
  restored afterwards and the viewport set back to desktop.

## Stage 2: the first neuron in parts, the checks, the kit and the prompts

### The node (`journey.ts`)

- **The `activeReview` step becomes *Light the first neuron*,** recorded in
  three labelled parts with the yard's mechanism (ADR 0020): *Part 1 — World
  1 from memory*, *Part 2 — The perceptron rule*, *Part 3 — XOR, and why*.
  NumPy only. The XOR part asks for the geometric reason, the four
  inequalities a line would need, not just a run that does not converge.
- **The other two steps** keep their activities and English task; *Explain
  the limit* now names what to explain (the same score, a step instead of a
  sigmoid, an update only on mistakes; stacking with and without a
  non-linearity).
- **Five checks:** `recall-w1`, `perceptron` and `xor` read one part each;
  `limit` (explainWithoutNotes) and `review-talk` (englishPractice) read the
  whole evidence.
- **A third objective,** recalling World 1 from memory, and a completion
  criterion that names the three parts.
- **Three resources,** each a new entry with a note (the global `nn3b1b` and
  `d2l` stay for the places that use them):
  - Cornell CS4780, *Lecture 3: The Perceptron* (Weinberger): the hyperplane,
    the update seen geometrically, and the convergence proof;
  - D2L, *Multilayer Perceptrons*: *Limits of Linear Models: The XOR
    Problem* and *Hidden Layers*;
  - 3Blue1Brown, *But what is a neural network?*, the series' first lesson.

  **A change to the proposal:** it named chapter 1 of Nielsen's *Neural
  Networks and Deep Learning*. On 2026-12-07 the book's site redirects every
  chapter to a note that it has been taken down, so the Cornell notes take
  its place. A test keeps the address out of the journey.
- Kind, prerequisite (the Guardian), XP (10 + 20 + 20) and weeks (0.5) are
  unchanged.

### The kit (`content/kits/w2-camp.ts`)

- **Six prerequisites, every source in World 01:** the Guardian defeated
  (`world1`, its `bossPassed` evidence); the dot product and matrices as
  transformations (the library's `similarity` and `transform` checks, then
  Linear Algebra Silver); logistic regression (the yard's `logistic` check,
  Machine Learning Silver, then the yard's evidence); the gradients of the
  losses (the observatory's `loss-gradients`, then Calculus Silver); speaking
  without a script (the observatory's `speaking`, the cottage's
  `listen-explain`, then Speaking Bronze). It is the first room whose every
  sign comes from another world; the mechanism needed no change.
- **Seven units,** as the proposal lists them: *Back at the fire*, *One line
  that decides*, *Learning from mistakes*, *AND, OR — and XOR*, *Why no line
  exists* (in the active review), *Two lanterns bend the space* and *Without
  the bend* (in the explanation). Each names its needs; reinforcements are
  exercises by hand (a logistic step, the four inequalities of AND, the
  hidden coordinates, W₂W₁), and the stretches are the convergence bound
  (R/γ)² and three linear layers folded into one.
- **A Gold warm-up of four questions** (a dot product, σ(0), the sign of a
  score, the gradient of cross-entropy). All right skims *One line that
  decides* for the visit, the one unit that rests on Linear Algebra Gold.
- **The Embers' twelve cards** (a new `embers` slice in the kit schema): each
  asks one thing from memory and names the World 01 check that taught it —
  the camp's loop, the library's similarity and transform, the
  observatory's loss gradients, gradient and descent, the cottage's Bayes
  (the Parcel Map's 18 of 67) and likelihood, the yard's logistic,
  evaluation and complexity, and the stones' Lloyd. `unknownSources` now
  also refuses a card whose check does not exist. The widget that orders
  and turns them comes in stage 3.
- **Tutor rules:** lead without finished code; ask for a prediction before
  every step of the rule; accept no conclusion about XOR without a
  geometric argument; in a review, ask before explaining; no
  backpropagation yet.

### The prompts (`domain/prompts.ts`)

`firstLanternPrompt` (the rule by hand, predicting convergence, one
inseparable case proved with inequalities), `twinLanternsPrompt` (hidden
coordinates, the line in the hidden space, W₂W₁, choosing hidden weights by
hand, no backpropagation) and `emberReviewPrompt(missed)` (the questions
missed, asked again one at a time, never answered before an attempt; with
none missed, five harder questions that combine two topics). The lesson
prompts carry the tutor rules, and `partReviewPrompt` serves the three
parts unchanged.

### Checked

- **Automatic:** `grove.test.ts` (12 tests): the node's kind, prerequisite
  and 50 XP; the five checks and their parts; the task's three parts; a
  check refused when its part is missing; marks that earn nothing; the Gold
  warm-up skimming only *One line that decides*; a weak `loss-gradients`
  reinforcing *Learning from mistakes* with the logistic step by hand;
  strong logistic regression and gradients giving the convergence stretch;
  the tutor rules in the lesson; the part reviews; the three prompts. The
  kit tests check its sources (all in World 01), units, warm-up, the three
  resources, the twelve Embers on real checks (and a broken one caught), and
  the numbers the units state. 484 tests, `tsc -b`, `vite build`,
  `check:data`, the 13 smoke tests and the link checker (89 links: 88 ok,
  claude.ai unverified as before).
- **In the browser,** with the mid-journey demo: the Lamplighter's panel
  shows the new completion criterion, the warm-up, "What earlier places tell
  me" read from World 01's checks and evidence, and the route through the
  seven units; the Stump Desk shows the five checks (the demo's evidence
  predates the parts, so it is marked as a whole, as the stones' is); the
  Hollow Log lists the three resources. At 375 × 812, 812 × 375 and
  667 × 375 the panels fit with no sideways scroll. The real progress was
  restored and the viewport set back to desktop.

## Stage 3: the generator and the three widgets

### The neurons and the generator

- **`domain/perceptron.ts`,** pure: the score and the step (a lantern lights
  when w·x + b > 0), one step of the rule and one of logistic regression,
  `train` (zero weights, η = 1, the corners in the order the units state, until
  an epoch makes no mistake or would start with weights an earlier epoch
  started with), `sideBySide` (one epoch of both rules), and the 2-2-1 network
  with a step, without a bend (`folded`: W₂W₁ and W₂b₁ + b₂) or with a sigmoid
  of a given steepness.
- **`scripts/grove-data.ts`** writes `src/content/groveData.data.ts` (the
  three runs and the side-by-side epoch on AND, the regression's numbers to
  four decimals so the file is the same on every platform); `--check` joins
  `npm run check:data`. As ADR 0020 asks, nothing is trained in the game: the
  First Lantern only steps through the runs. The Twin Lanterns evaluate one
  fixed network, as the stones assign pebbles.
- **The facts the units state, tested:** AND makes no mistake in epoch 6 at
  w = (2, 1), b = −2; OR in epoch 4 at w = (1, 1), b = 0; XOR would start
  epoch 4 where epoch 3 began, at w = (−1, 0), b = 1. The hidden layer sends
  the corners to (0, 0), (1, 0), (1, 0), (1, 1); W₂W₁ = [0, 0]; a sigmoid of
  steepness 4 or 10 still draws XOR, and of steepness 1 does not.

### The widgets

- **The First Lantern** (`firstLantern`): *The rule* — a gate (AND, OR, XOR),
  the four corners (shape: what the gate wants; fill: what the lantern says)
  and the line w·x + b = 0; before each corner, *Will the weights change?*
  (Yes / No, the step then shown with its score, ŷ and y − ŷ), *Run to the
  end*, the mistakes per epoch and the predictions right. AND and OR end on
  the epoch without a mistake; XOR ends on *"These weights were here before.
  It will loop forever."* *Side by side* — one epoch of AND, the lantern's
  line and the regression's, and a table of both updates: the lantern moves
  once, the regression four times.
- **The Twin Lanterns** (`twinLanterns`): *Input space* (the OR and AND
  lanterns' lines), *Hidden space* (the corners at (h₁, h₂), "×2" where the
  mixed ones land together, the line h₁ − h₂ = 0.5 and a table), *Remove the
  bend* (W₂W₁ = [0, 0], the same output at every corner: *"Depth without a
  bend is one line"*) and *Soften* (steepness ×1, ×4, ×10).
- **The Embers** (`emberReview`): the cards in `domain/review.ts`'s order —
  from the weakest check to the strongest by the learner's own marks (no
  evidence, Not yet, Recorded not marked, Meets, Strong, with `STATE_RANK`
  now exported from `readiness.ts` and the check's state read by a shared
  `checkState`), the world's order breaking a tie. A card from a discovery
  (the stones) comes only when that place has evidence. Each card is answered
  on paper, turned over, and marked *Got it* or *Missed it*; a miss lists the
  point of the World 01 room that taught it — each card now names it
  (`point`), and a test checks it exists. The tutor prompt asks the missed
  questions again, or harder ones when none was missed.
- Each widget ends with a reference from the place's own resources (CS4780
  for the First Lantern, D2L for the Twin Lanterns; the Embers' references
  are the World 01 rooms), a prompt, the way to the Stump Desk and "Nothing
  here is recorded". The visit gains three slices (`lantern`, `twins`,
  `embers`); nothing is saved.
- **A change to the proposal:** the Embers' intro no longer says "twelve",
  since without the stones there are eleven.

### Checked

- **Automatic:** `perceptron.test.ts` (10 tests: the rule, the logistic step,
  the three runs, the chain of steps, the side-by-side epoch, the hidden
  coordinates, W₂W₁ and the steepnesses); `grove.test.ts` adds four on the
  Embers' order (world order when nothing is marked and no stones; weakest
  first and strongest last; the stones once they have evidence; every card's
  point real); the kit test checks the runs are the generator's, both
  references are the node's resources, and the stations; the material test
  now covers the three widgets. 499 tests, `tsc -b`, `npm run build`,
  `check:data` and the 13 smoke tests.
- **In the browser,** with the mid-journey demo: the three points open their
  widgets; the First Lantern counts predictions and stops XOR on the repeated
  weights; the Twin Lanterns' four stations and three steepnesses show the
  numbers above; the Embers start from the demo's *Not yet* and end with its
  *Strong* marks, and the misses list their rooms. At desktop, 375 × 812,
  812 × 375 and 667 × 375 no widget scrolls sideways (the side-by-side table
  scrolls inside itself on a phone). The real progress was restored and the
  viewport set back to desktop.

## Stage 4: the final art

The blockout gives way to the final art, with the layout, boxes and
collisions of stage 1 untouched. The previews were approved before closing:
[room](../proposals/w2-camp-art.png), [Lamplighter](../proposals/w2-camp-lamplighter.png),
[blockout](../proposals/w2-camp-blockout.png).

- **Sky:** violet overhead, going rose and then ember at the horizon, the
  bands dithered into each other, with stars and one bright one.
- **Forest:** two layers behind the points' trees — far crowns in dark
  violet, near pines darker still, trunks between them — and ferns at the
  foot of the tree line. Dense clumps of undergrowth close the sides, the
  south and the four thickets.
- **Floor:** moss in soft patches, lighter towards the middle of the
  clearing and darker under the forest, with leaf litter, a few fallen
  leaves and rings of faintly glowing mushrooms. The trail from the opening
  is trodden earth with ragged edges and flat stones.
- **Roots:** seven curved roots glowing cyan (the axons of the World 02
  map), from the two lantern trees, along the tree line from the Hollow Log
  and Echo Hollow, and from the bench, the desk and the banner to the fire,
  each with a synapse at both ends.
- **Furniture:**
  - the First Lantern, the Twin Lanterns and Echo Hollow as synapse trees:
    bark lit on the right, roots with a cyan thread, dendrite branches and a
    crown of violet clumps; one lantern on a branch, two lanterns feeding a
    third by glowing threads, and a hollow with the rings of a voice;
  - the Hollow Log seen end-on, its cut rings and a shelf of books inside,
    moss and a mushroom on top;
  - the Embers: an ash bed, crossed logs, the flames and sparks, in a ring
    of stones — the far half drawn behind the flames, the near half in front
    (an early version drew the whole ring last, so stones sat on the fire);
  - the Firefly Bench, a split log on two stumps with a jar of fireflies and
    a book; the Stump Desk, its rings on top, an open journal, the quill in
    the inkwell and a candle; the Camp Banner, a violet banner with a cyan
    neuron on a pole with a crossbar, stones at its foot.
- **Three things move:**
  - pulses run along the roots to the fire in 8 frames (160 ms), on the
    floor, under everything that stands;
  - fireflies drift along the tree line in 6 frames (240 ms), kept clear of
    the lanterns and never where anyone walks;
  - the fire burns in 4 frames (180 ms), and its light flickers (`flicker`).
- **The Lamplighter:** a hooded violet cloak with folds, its hem lit by the
  fire, the face in the hood's shadow, a cyan clasp, wicks hanging at the
  belt, the lighting pole with a cyan tip. Four poses: standing, breathing,
  blinking, and raising the pole to light a lantern, its tip bright with
  sparks.

### Checked

- **Automatic:** a grove art test checks three animated props whose frames
  all differ (the fire at the Embers, the pulses under the Lamplighter, the
  fireflies over the tree line), one flicker and ambient −1, and four
  distinct 18 × 28 poses, standing first and last. The shared tests (props
  on solid rows, reach, clearance) hold unchanged. 500 tests, `tsc -b`,
  `npm run build`, `check:data` and the 13 smoke tests.
- **In the browser,** with the mid-journey demo: on desktop, the room as
  previewed, its canvas changing between two captures; at 375 × 812,
  812 × 375 and 667 × 375 the room, the HUD and the dock fit with no
  sideways scroll. The real progress was restored afterwards and the
  viewport set back to desktop.
