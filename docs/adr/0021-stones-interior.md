# ADR 0021 — The Standing Stones interior (w1-stones)

Status: accepted · implemented (stages 1–4) · 2026-12-04

## Context

`w1-stones` ("Clusters in the Stones") is the discovery of World 01:
unsupervised learning through clustering, with k-means as the method. It
opens after the library and only with the Vector Lens (`items.ts`, earned
with Linear Algebra Silver). As the place gear opens, it holds an optional
deep dive, never essential content: the Guardian does not need it. It can
be visited before the observatory, the cottage and the yard, so nothing in
it may rest on them. It had no interior, no study kit and no checks.

The work follows `docs/proposals/w1-stones-adaptive.md` (approved: the place
stays optional, the Sorting Ring and the Lens Stone read precomputed data,
and XP and the Guardian do not change). It comes in four stages, each checked
in the browser and approved before the next:

1. stage and blockout;
2. node content in parts, kit and prompts;
3. the generator and the widgets (Sorting Ring and Lens Stone);
4. final art and closing.

The rules stay those of ADR 0014–0020:
- evolve the existing game;
- no second progress system, no new XP (a discovery stays 10 + 20 + 20 =
  50), no save change (format 4);
- no change to skills, node prerequisites, items or the Guardian's
  requirements;
- nothing sent to AI services, no model trained inside the game;
- the rooms already built unchanged: content, art, IDs and positions.

## Stage 1: the stage and the blockout

### The stage (`interiors.ts`)

*The Standing Stones*, 336 × 208: the stone circle of the World 01 map at
dusk, the first room whose walls are the stones themselves. The far arc of
the circle closes the north, with the Lens Stone in the middle; the side
stones, the near stones and four corner stones close the rest, with the
opening to the south (the exit) and the spawn just inside it.

- **Eight points,** one of each kind the others use, and two explorable:

  | Point | Kind | Where |
  | --- | --- | --- |
  | The Stone Reader | mentor | by the Lens Stone, right |
  | The Sorting Ring (`sortingRing`) | explorable | the centre |
  | The Lens Stone (`lensStone`) | explorable | the far arc, middle |
  | Cairn of Tablets | resources | the far arc, left |
  | Lantern Stone | lesson | the far arc, right |
  | Survey Slab | practice | front left |
  | Message Stone | english | front right |
  | Memory Cairn | archive | the right side |

- **A suggested route** through every point but the mentor: Sorting Ring →
  Lens Stone → Cairn of Tablets → Lantern Stone → Survey Slab → Message
  Stone → Memory Cairn. Explore first, then study, then record.
- **The Stone Reader** greets in three lines, the last two the place's
  motto: *"The stones fall into groups. The names are ours — and we may be
  wrong."* and *"So: scale first, read the means, then name. And say what
  your groups cannot tell you."*
- **`WIDGETS` gains `sortingRing` and `lensStone`.** They get their material
  in stage 3. Until then both points open the shared "Nothing is laid out
  here yet." panel, as the yard's did.
- The node itself is unchanged in this stage: its steps, resources, XP and
  requirements are those of `journey.ts` before this ADR.

### The blockout (`art/v2/interiors/stones.ts`)

Flat colours only, to check the composition in the game before the final
art: a violet sky over a low orange band and the moon behind the far arc;
standing stones with gaps of sky; turf with patches of heather; pebbles in
three loose groups on the floor (the metaphor); a worn path from the
opening to the ring. Each piece of furniture is drawn at its point's box:
the Lens Stone as a trilithon with runes, a cairn with leaning tablets, a
hollowed stone with a lantern, the Sorting Ring as a round slab of pebbles
in three colours with three marker stones, the Survey Slab on two stones, a
Message Stone with a slate, and a Memory Cairn with ribbons. Moonlight from
the upper right, the runes' glow at the Lens Stone and the lantern's warm
light. The Stone Reader is an 18 × 28 stand-in (a violet wool cloak, the
Vector Lens on its cord, a lantern in hand); stage 4 brings four poses.

### Checked

- **Automatic:** the interiors test now also checks the stones' name, size,
  eight points and their kinds, the two widgets, the NPC and the route. The
  shared tests hold for the new room unchanged: each point in reach only at
  its own stand and none at the door; every route from the door with 3 px of
  clearance; no closed pocket of floor; furniture standing on solid rows; no
  objectives, tasks or links in the interior. 384 tests, `tsc -b` and
  `vite build`.
- **In the browser,** with the mid-journey demo, on desktop: entering the
  stones, the dock with the eight points, the Stone Reader's greeting, and
  the Sorting Ring and the Lens Stone each opening "Nothing is laid out here
  yet.". On phones (375 × 812, 812 × 375, 667 × 375): the room, the HUD and
  the dock fit, and the camera follows the explorer. The real progress was
  restored afterwards, Map only left off and the viewport back to desktop.

## Stage 2: the survey in parts, the checks, the kit and the prompts

### The node (`journey.ts`)

- **The `activeReview` step becomes *Survey the stones*,** recorded in four
  labelled parts with the yard's mechanism (ADR 0020): *Part 1 — K-means
  from scratch*, *Part 2 — Features and scale*, *Part 3 — Choosing K*,
  *Part 4 — Reading the groups*. NumPy for k-means itself; pandas and
  matplotlib only to load and plot; scikit-learn only to check. The other
  two steps (*Explain the geometry*, *Write a short post*) keep their text.
- **Kind, activities and XP unchanged:** a discovery, 10 + 20 + 20 = 50. The
  heavy step stays a 10 XP `activeReview`, as the proposal (§10) decided:
  activities are fixed by kind so that saves stay valid.
- **Six checks:** `lloyd`, `scale`, `choose-k` and `reading` on the survey,
  one per part; `geometry` on the explanation and `post` on the English
  post, without parts. Meets and Strong as in the proposal (§9).
- **Completion** names the four parts; mastery is unchanged.
- **Four resources, checked on 2026-12-04:** NumPy's absolute basics (the
  existing entry), a CS229 entry of its own with a note on k-means (the
  global `cs229`, still used by the Guardian, is untouched), Google's
  Clustering course and the scikit-learn User Guide on clustering (to check
  only).

### The kit (`studyKits.ts`)

- **Five prerequisites,** none from the yard: `framing` (camp check →
  Machine Learning Bronze → camp evidence), `vectors` (library's
  *similarity* check → Linear Algebra Silver), `describe` (cottage check →
  Probability Bronze → cottage evidence), `descent` (observatory check →
  Calculus Silver) and `english` (library and camp checks, then evidence).
- **Seven units:** six on the survey (*No answers to learn from*, *Pebbles
  as vectors*, *Scale decides the distance*, *Assign, then move*, *Inertia
  and restarts*, *Choosing K*) and *Reading the groups* on the explanation.
  Worked numbers checked by hand: the distance 10 between (12, 3) and
  (4, 9); the z-scores of 2, 4, 4, 6; Lloyd on 1, 2, 3, 8, 9, 10 from
  centres 1 and 4, converging to 2 and 9 with inertia 79, 29.5, 11.5, 4; a
  silhouette of 0.67 for a = 2 and b = 6.
- **One change from the proposal's table:** unit 1 has no `skimWith`. It is
  an introduction (`intro`) resting on `framing`, whose sources include
  Machine Learning Bronze, so a strong framing already suggests skimming it.
  With `skimWith` it would also be skimmed by the warm-up, whose questions
  are about distances, not about framing. Unit 2 is skimmed with Linear
  Algebra Gold; unit 3 with Probability Bronze.
- **A warm-up of four** (a distance, a z-score, which feature dominates, a
  mean) at Bronze: all right skims the unit on scale only, for the visit.
- **Datasets:** *Wholesale customers* by default (440 × 6 spending columns;
  Channel and Region hidden until Part 4), *Seeds* and *Wine* as
  alternatives, each CC BY 4.0 with the DOI its UCI page gives (C5030X,
  C5H30K, C5PC7J). Wine's citation year is 1992, as its page gives, not the
  1991 donation. A checklist for a dataset of one's own.
- **Six tutor rules** for the lesson and part-review prompts: lead without
  handing over code; ask for a prediction before every run (“Which points
  will move?”); scikit-learn only to check; an argument for every feature
  and every K; no name before the means; a limitation with every
  conclusion.
- **The widget prompts** (`sortingRingPrompt`, `lensStonePrompt`,
  `readingPrompt`) come with their widgets in stage 3. *Review my part*
  needs nothing new: it lists the four parts from the checks.

### Checked

- **Automatic:** a new `stones.test.ts` (14 tests): kind, activities and
  50 XP; the six checks and their parts; the task's four parts and its
  scikit-learn rule; the four resources; a check refused when its part is
  missing, and evidence without headers marked as a whole; marks earn
  nothing; the kit valid with every source real; the warm-up skims only the
  unit on scale and Gold skims the vectors; a weak `describe` reinforces;
  a strong `descent` takes inertia further; the three datasets; the tutor
  rules in the lesson; a part review for each part. The shared tests now
  list the stones among the places with checks, parts and a warm-up. 398
  tests, `tsc -b` and `vite build`.
- **In the browser,** with the mid-journey demo: the Survey Slab with the
  demo's evidence marked as a whole (“Your evidence predates the parts”);
  with the stones' events removed from the demo copy, the four-field form
  with *Copy template*, *Record* held back while a part is short, and after
  recording each check showing its own part. The Lantern Stone with the
  tutor rules and *Review my part* for the four parts; the Cairn of Tablets
  with the four resources and the three datasets. At 375 × 812, 812 × 375
  and 667 × 375, nothing overflows. The real progress was restored
  afterwards, Map only left off and the viewport back to desktop.

## Stage 3: the generator and the two widgets

### The numbers (`domain/clusters.ts`, `scripts/stones-data.ts`)

- **Pure functions:** `assign` (nearest centre, a tie to the lower index),
  `inertia`, `means` (an empty group keeps its centre), `lloyd`,
  `silhouette` (as scikit-learn: 0 for a group of one, none for one group),
  `scalingOf` and `standardise` (σ dividing by n, as `np.std`), `bestOf`,
  `halfStep` and `crossTab`.
- **Nothing is trained in the game** (option A of the proposal, §8, as the
  yard's Curve Bench). `scripts/stones-data.ts` draws every set from seed 5
  and runs Lloyd offline, writing `src/content/stonesData.data.ts`
  (`--check` fails when the file is out of date). The room only assigns
  each pebble to its nearest marker and sums the inertia: the equivalent of
  `predict`. The data hold:
  - sixty pebbles in three groups with different spreads (σ 0.6, 1.0, 0.8),
    an outlier, and four starts (*One in each group*, *Three pebbles at
    random*, *Spread apart (farthest first)*, *Two in one group*), each with
    Lloyd's path with and without the outlier;
  - the best of ten restarts for each K from 1 to 8 on the same pebbles;
  - fifty stones in height (cm) and weathering (0–1), with the K = 2
    centres in raw and in standardised units;
  - two rings (36 and 64 points), their hidden labels and the K = 2 centres.
- **The seed** is the fifth of a search from 1 to 12, the first whose data
  show every property. Seeds 1–4 kept the crowded start from a worse
  minimum, or put the random one there instead.

### The Sorting Ring (`sortingRing`)

Three stations. **Step:** one half-step at a time, *Assign* and *Move the
markers* in turn, from any of the four starts. It shows the inertia after
every half-step, how many pebbles changed colour (ringed on the plot), the
question “which pebbles will change colour?” before each assignment, and
“converged” when nothing changes. **Starts:** each start's final grouping,
and a table of moves and final inertia: three reach 74.4, *Two in one
group* stops at 375.0. **Outlier:** the first start with the far pebble on
or off. The groups keep their sizes; the marker moves 0.27 towards it,
drawn from a hollow diamond to the filled one.

### The Lens Stone (`lensStone`)

Three stations. **Scale:** two groups in raw units split by height alone;
standardised, they split by weathering. The stones' own μ and σ are shown.
**Choose K:** a slider from 1 to 8 over the same pebbles, with the inertia
(624 → 74.4 at K = 3) and the mean silhouette (0.713 at K = 3, the highest)
on one chart. **Shapes and names:** K = 2 cuts both rings in half. *Reveal
the hidden labels* draws the rings as circles and squares, with the
cross-tab (17/19 and 31/33) and the line on density-based methods.

### Prompts and state

- `sortingRingPrompt` gives steps by hand with a prediction first, a local
  minimum and an outlier. `lensStonePrompt` covers scale and K, with an
  argument and a limitation. `readingPrompt` is a sceptic who challenges
  every group name and never names one; the Lens Stone offers it at
  *Shapes and names*.
- The visit gains two slices, `ring` and `lens`, dropped on leaving. Nothing
  is recorded, and there is no XP.
- The kit gains `ring` and `lens`, which read the generated data as they
  are. Their references are among the node's checked resources.

### Checked

- **Automatic:**
  - `clusters.test.ts` (13 tests) covers:
    - the unit's six pebbles by hand (79 → 29.5 → 11.5 → 4);
    - the tie, the empty group and the silhouette;
    - standardising;
    - the properties: the inertia never rises on any path; *Two in one
      group* ends above three times the best, with a true group split;
      height decides in raw units and weathering once standardised (48 of
      50 or more); K = 3 has the highest silhouette; each ring falls more
      than 30% into each group;
    - the stored data are exactly what the generator writes.
  - `stones.test.ts` gains 3 tests: the widgets' material, the visit's
    slices and the prompts.
  - The shared widget test covers both new widgets. 414 tests, `tsc -b`
    and `vite build`.
- **In the browser,** with the mid-journey demo, on desktop: each station
  of both widgets; the random start run to convergence
  (870.6 → … → 74.4 → 74.4, “converged”); the starts table; the outlier on
  and off; raw against standardised; K from 1 to 8; the rings revealed.
  At 375 × 812, 812 × 375 and 667 × 375 nothing overflows except 2 px of
  the native K slider, the same as the yard's Curve Bench slider. The real
  progress was restored afterwards, Map only left off and the viewport
  back to desktop.

## Stage 4: the final art

The blockout gives way to the final art, with the layout, boxes and
collisions of stage 1 untouched. The previews were approved before closing:
[room](../proposals/w1-stones-art.png), [Stone Reader](../proposals/w1-stones-reader.png),
[blockout](../proposals/w1-stones-blockout.png).

- **Sky:** violet overhead, warming to orange at the horizon, with the
  bands dithered into each other. It has stars, low hills, and the moon up
  on the right. Moonlight comes from the upper right, so every stone is lit
  on its right side.
- **Stones** (`megalith`): rounded shoulders and a ragged outline,
  speckles, a crack, lichen and moss at the foot.
- **Ground:** turf in soft patches of three greens (smooth value noise),
  clumps of heather, and a worn path with ragged edges and flagstones to
  the Sorting Ring. The three pebble groups are each pebble lit with a
  shadow below, and soft shadows sit under the furniture.
- **Furniture:**
  - the Lens Stone, a trilithon with a ring of runes on the lintel and a
    column on each upright, and the Vector Lens hung in the open arch;
  - a cairn with two incised clay tablets;
  - the lantern in its niche;
  - the Sorting Ring, a slab with a lit rim, a carved channel, pebbles in
    three colours and three marker stones;
  - the Survey Slab, with a scatter sheet and a charcoal rubbing;
  - the Message Stone, with its slate;
  - the Memory Cairn, with ribbons.
- **Three things move:**
  - the runes pulse in 4 frames (340 ms);
  - fireflies drift over the far bank in 6 frames (240 ms), kept clear of
    the furniture there and never where anyone walks;
  - the lantern flickers (`flicker`).
- **The Stone Reader:** grey hair in a knot, a violet wool cloak with an
  ochre hem lit from the right, the Vector Lens as a gold ring, a lantern
  in hand. Four poses: standing, breathing, blinking, and kneeling to take
  a charcoal rubbing of a rune. An early pendant read as a cross and was
  redrawn as the ring.
- **`scripts/interior-preview.ts`** now compares poses before grading, so a
  dark room's sheet no longer repeats a pose.

### Checked

- **Automatic:** a stones art test checks:
  - two animated props whose frames all differ, the runes on the Lens
    Stone and the fireflies over the bank;
  - one flicker and ambient −1;
  - four distinct 18 × 28 poses, standing first and last.

  The shared tests (props on solid rows, reach, clearance) hold unchanged.
  415 tests, `tsc -b`, `vite build`, and `--check` for both generators.
- **In the browser,** with the mid-journey demo:
  - on desktop: the room as previewed, the runes changing between two
    captures, and the Stone Reader's greeting;
  - at 375 × 812, 812 × 375 and 667 × 375: the room, the HUD, the dock
    and the panel fit, with no overflow.

  The real progress was restored afterwards, Map only left off and the
  viewport back to desktop.
