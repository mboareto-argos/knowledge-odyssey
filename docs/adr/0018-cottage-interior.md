# ADR 0018 — The Cartographer's Cottage interior (w1-cottage)

Status: accepted · implemented (stages 1–4) · 2026-12-04

## Context

`w1-cottage` ("Probability and Statistics") is a side quest of World 01, the
red-roofed cottage by the well. It had no interior, no study kit and no
checks. The work follows `docs/proposals/w1-cottage-adaptive.md` (revision 2,
approved) in four stages, each checked in the browser and approved before
the next:

1. stage and blockout;
2. checks, kit and adaptation;
3. widgets (Tally Board and Parcel Map);
4. final art (shown first as a PNG preview) and closing.

The rules stay those of ADR 0014–0017:
- evolve the existing game;
- no second progress system, no new XP, no save change (format 4);
- nothing sent to AI services;
- the other places unchanged: content, art, IDs and positions;
- the cottage can be visited before or after the observatory, with no new
  rule for it.

## Stage 1: the stage and the blockout

### The stage (`interiors.ts`)

- **The Cartographer's Cottage**, 320 × 208 art pixels: one timber-framed
  room on a rainy day, with a big rain-streaked window on the back wall, a
  hearth in the right corner and the door at the bottom.
- **One NPC, The Cartographer**, behind the drafting table. The three
  greeting lines frame the place: every map is wrong, the question is by how
  much; a bridge measured a hundred times gives a distribution; look at the
  Tally Board and the Parcel Map first.
- **Eight points:**

  | Point | Kind | Where |
  | --- | --- | --- |
  | The Cartographer | mentor | behind the drafting table |
  | Tally Board | explorable · `tallyBoard` | back wall, left |
  | Parcel Map | explorable · `parcelMap` | right, front |
  | Atlas Shelf | resources | left wall |
  | Drafting Desk | lesson | left, front |
  | Survey Ledger | practice | front, left of the door |
  | Fireside Chair | english | by the hearth |
  | Pigeonholes | archive | back wall, right |

- **A suggested route** through every point but the mentor: Tally Board →
  Parcel Map → Atlas Shelf → Drafting Desk → Survey Ledger → Fireside Chair
  → Pigeonholes.
- **`WIDGETS` gains `tallyBoard` and `parcelMap`.** They get their material
  in stage 3. Until then both points open the shared "Nothing is laid out
  here yet." panel, as the observatory's did.
- The six shared points read the node's own data. The node itself is
  unchanged in this stage.

### The blockout (`art/v2/interiors/cottage.ts`)

- **Flat colours only**, to validate the composition in the real game before
  the final art:
  - wide floorboards, a braided rug between the drafting table and the door,
    and a doormat;
  - the back wall in plaster between timbers, with the window, its rain
    streaks and a rain gauge on the sill;
  - one plain block per piece of furniture, drawn at its point's box; the
    Tally Board shows a pinned histogram and the Parcel Map a strip of
    parcels.
- **Lights:** grey daylight from the window over the drafting table and the
  hearth's fire, which flickers, under a slightly cool grade.
- **The Cartographer** is a flat 18 × 28 stand-in with one frame (eyeshade,
  shirt, waistcoat).
- Stage 4 replaced this painter and the sprite. The stage data stayed. The
  blockout survives only as `docs/proposals/w1-cottage-blockout.png`.

### Checked

- **Automatic** (`interiors.test.ts`), with the real `canStand`, `route` and
  `pointInReach`, now over the cottage too:
  - every point is reachable from the door and back out;
  - at each stand only that point is in reach, and none at the door;
  - every route keeps 3 px of clearance for the keys;
  - no closed pocket of floor;
  - every prop stands on a solid row;
  - no tasks or links in the stage.
  New lines check the name, size, eight points, their kinds, the two widgets,
  the one NPC and the route.
- **In the browser:** with the mid-journey demo, in desktop (the room fits)
  and at 375 × 812 (the camera follows the explorer; the dock shows icons):
  - entering from the map and leaving with Back to the map;
  - walking with clicks or taps on the floor and with the dock;
  - opening each of the eight points: the Cartographer's three lines, the
    two "Nothing is laid out here yet." panels, study materials, the lesson
    prompt, the exercises, English practice and the record.
  The real progress was restored afterwards.

## Stage 2: checks, kit and adaptation

### The node (`journey.ts`)

- **Texts of §3.3:** the summary now names the cartographer (the old
  scholar is the library's NPC), a wider objective, four topics (the first
  is still *Probability*, the lesson prompt's subject) and three objectives.
- **Tasks with labelled parts.** The guided exercise asks for four labelled
  parts: *(1) Describe*, *(2) Bayes*, *(3) Distributions* and
  *(4) Likelihood*. The active review and the English step say exactly what
  to hand in. The English step stays centred on listening (the place's
  skill), and adds two unscripted minutes on probability versus likelihood.
- **Six checks:**

  | Check | Activity | Reads |
  | --- | --- | --- |
  | `describe` | guidedExercise | Part 1 |
  | `bayes` | guidedExercise | Part 2 |
  | `distributions` | guidedExercise | Part 3 |
  | `likelihood` | guidedExercise | Part 4 |
  | `recall` | activeReview | the review, a week later |
  | `listen-explain` | englishPractice | the lecture, the terms and the recording |

  Each *meets* line names its part, so one evidence text still serves four
  checks without a schema change (see the ADR 0016 addendum).
- **Four resources:** MML (unchanged), a new `cs229Probability` entry (the
  same official address, with this place's kind and note), *3Blue1Brown —
  Bayes' theorem* and *Seeing Theory* (Brown University). Both new addresses
  were checked (HTTP 200, the expected page). The global `cs229` entry used
  by the yard, the stones and the guardian is unchanged.
- **Unchanged:** id, kind (side), prerequisites, activities, XP (50), weeks,
  skills and their descriptors, and the boss.

### The kit (`studyKits.ts`)

- **Six prerequisites**, all from existing sources:

  | id | First source → fallbacks |
  | --- | --- |
  | `loop` | camp check `loop` → camp evidence |
  | `framing` | camp check `framing` → camp evidence |
  | `numpy` | library check `numpy` → library evidence |
  | `derivatives` | Calculus Bronze → observatory check `derivatives` → observatory evidence |
  | `loss-gradients` | observatory check `loss-gradients` → observatory evidence |
  | `english` | observatory `speaking` → library `math-reading` → camp `glossary` → English evidence of the three |

- **Nine units** in four movements (measure, believe, fit, doubt), with the
  proposal's texts. U1 and U2 are introductions that skim with Probability
  Bronze. No unit asks for Silver.
- **A five-question warm-up** with `level: 'bronze'`, so all right skims only
  U1 and U2.
- **Before or after the observatory, with no new rule.** Before it,
  `derivatives` (without the skill) and `loss-gradients` give no sign, so
  U6 and U7 stay core; their texts carry the little calculus they need.
- One formatting choice: U5's two paragraphs are joined into one, because
  unit texts render as a single paragraph.

### The demo (Q9)

The mid-journey demo now marks the observatory's `loss-gradients` as
*Strong*. The cottage's lesson prompt then shows a reason from the
observatory (*What I have already shown: Gradients of MSE and
cross-entropy*). The observatory's own route does not read its own checks,
so nothing else changes; its existing tests still pass.

### Checked

- **Automatic:**
  - `checks.test.ts`: the six checks on their activities; the four guided
    checks name Parts 1–4 and the task asks for them; checks are refused
    before the place opens and before their evidence, and accepted after
    the library alone; marks change no XP, level, status, skill or history;
    the demo's observatory mark.
  - `studyKits.test.ts`: the kit is valid with no unknown source; every
    `skimWith` is Probability Bronze; the node keeps its kind, activities and
    weeks; the four resources, with the global `cs229` unchanged elsewhere;
    the Normal written as `Normal(μ = …, σ = …)`; U8 compares by
    disagreements and never concludes the models are equal.
  - `readiness.test.ts`, the profiles of §7.1:

    | Profile | Route (U1…U9) |
    | --- | --- |
    | A · newcomer, observatory not started | C C C C C C C C C |
    | B · mid-journey demo | S S F R R F R F C |
    | C · before the observatory, framing strong | C C F C C C C F C |
    | D · strong observatory and loop | S S F F R F F F C |
    | E · warm-up all right | S S C C C C C C C |

    The lesson context is null without signs, and in the demo it lists what
    was shown, where to take care, what to skim and what to take further.
  - `prompts.test.ts`: the cottage's English prompt is byte-identical
    without a context.
- **In the browser** (mid-journey demo, desktop and 375 × 812):
  - the Cartographer's *What earlier places tell me* and the route with the
    B profile's advice and reasons;
  - the warm-up's five questions;
  - the Survey Ledger's reinforce and go-further lines, and *How did it go?*
    with the four Part-labelled checks (one mark made, with no XP change);
  - the Drafting Desk's guided lesson prompt with the four sections;
  - the Atlas Shelf's four links.
  The real progress was restored afterwards.

## Stage 3: the widgets

### The numbers (`domain/stats.ts`)

- **One pure module**, tested before the panels. The widgets only draw what
  it returns:
  - summaries: mean, median, the variance by n (the maximum-likelihood
    estimate) and by n − 1;
  - a seeded generator (mulberry32) and Box–Muller draws from
    `normal(rng, μ, σ)`, where σ is the standard deviation, as NumPy's
    `scale`;
  - the means of samples, and the standard error σ / √n;
  - the Gaussian log-likelihood, its estimates, the least-squares line, the
    correlation, and the Bernoulli negative log-likelihood beside binary
    cross-entropy;
  - Bayes by counts (in whole parcels, saying when one was rounded) and by
    the formula, the base rate for 50%, a second clue as an update, and the
    odds;
  - an accuracy's standard error, and the paired comparison from the
    disagreements.
- **`stats.test.ts`** fixes every number of the proposal's §6.6:
  - readings 42.0 / 42.0 / 0.02727 / 0.030, and 42.5 / 42.0 / 2.775 / 3.027
    with the misread;
  - the camp line w 1.48286, b 20.6, σ̂² = MSE 0.9143, correlation 0.9993,
    and errors −1, 1, … with mean 0 and variance 1;
  - Bernoulli −log L / n = BCE;
  - 18 / 67 = 0.26866 both ways, 0.05263 for 50%, the curve 0.0177 / 0.8182 /
    0.9474;
  - the second clue at 0.9 and 0.05, independent given the class:
    324 / 373 = 0.868633, also as 18 : 49 × 18 = 324 : 49;
  - standard errors 0.0252 and 0.0230; the paired comparison d̄ = 0.03,
    SE 0.0234, z ≈ 1.28 both ways, and ≈ 4.05 with ten times the examples.
- **Samples, two kinds of test:**
  - *determinism:* the kit's seed is 22, and Draw k uses seed + k − 1. The
    test fixes the first Draw's means for n = 1 (first, second, third and
    last) and the spread of the 200 for each n, to 12 decimals;
  - *statistics:* with 2,000 samples and the same seed, the spread is
    within 5% of σ / √n for n = 1, 4, 16 and 64 (at most 1.2%), and the
    mean within 3·σ/√(nN) of 42.
  Over 200 reference seeds the worst case was 4.9% with 2,000 samples and
  16% with 200, as the proposal found. The screen therefore shows the 200
  means' spread beside σ / √n with no tolerance and no verdict.

### The Tally Board (`TallyBoard.tsx`)

- **Readings:** the twelve readings as pins in 0.1 m bins, with the mean, the
  median and ±1 SD. The axis is to scale from 41.5 to 42.6 m, then breaks to
  show the misread at 48.0. *Include the misread* turns it on and off. A
  table shows both rows (n, mean, median, SD by n − 1 and by n).
- **Samples:** n ∈ {1, 4, 16, 64}. *Draw 200 samples* stacks the latest
  Draw's means in 0.02 m bins under Normal(μ = 42, σ = σ/√n). The x range is
  fixed, so the pile narrows as n grows. Below it, *the same idea for a
  metric*: one accuracy with its standard error, the paired 2 × 2 table, the
  22 disagreements (11 ± 2.35, ≈1.28 spreads, the same as the paired
  difference), the kit's line, and ≈4.05 with ten times the examples. No
  two intervals side by side, no p-value. The `claimsPrompt` starts with
  Gemini selected.
- **Likelihood:** the readings and Normal(μ, σ), with sliders for μ and σ
  (σ² shown beside it), ℓ(μ) below with σ held still, its peak at the mean,
  the most likely σ (by n) against the sample's (by n − 1), and *Set μ and σ
  to the most likely*. With the misread on, the peak moves to 42.5 and the
  kit's line explains why. Then the bridge to the camp's line. The
  `likelihoodLabPrompt` starts with Claude selected.

### The Parcel Map (`ParcelMap.tsx`)

- **Count:** a thousand parcels in a 40 × 25 grid, in blocks (fraud flagged,
  fraud missed, honest flagged, the rest). **First a guess** (≈10% to ≈90%),
  not saved or scored, then *Reveal the parcels*: 18 / 2 / 49 / 931, the
  2 × 2 table, P(fraud | flag) = 18 / 67 ≈ 26.9% beside the guess, the
  recall 18 / 20, and Bayes' rule with the same numbers. After the reveal
  come three controls (base rate, recall, false-positive rate). When a count
  is rounded to a whole parcel, the screen says so and gives the exact value.
- **Update:** the same three controls, P(fraud | flag) against the base rate
  on a log scale with the 50% point, and a table (0.1%, 2%, ≈5.26%, 20%,
  50%). Then **a second clue** with its own controls for sensitivity and
  false-positive rate, stated on screen with the independence assumption,
  and three lines: the Count's answer as the prior, Bayes with the second
  clue, and the same in odds (18 : 49 × 18 = 324 : 49, so 324 / 373 ≈
  86.86%; the first clue did 1 : 49 × 18 = 18 : 49). Then the warning when
  the clues share a signal, and the motto. The `bayesDrillPrompt` starts with
  ChatGPT selected.

### The rest

- **Prompts** (`prompts.ts`): `bayesDrillPrompt`, `likelihoodLabPrompt` and
  `claimsPrompt`, with the proposal's text. Each widget's picker starts on
  the suggested assistant and says why in a line; all three assistants
  work. `assistants.ts` and the shared panels are unchanged.
- **Kit** (`studyKits.ts`): new optional `tally` and `parcels` schemas, and
  the cottage's data. Each has a further-reading link checked at stage 3
  (HTTP 200, the expected page): D2L *Probability and Statistics* and
  Google's *Classification: accuracy, recall, precision*.
- **Visit** (`visit.ts`): the `tally` and `parcels` slices, at the kit's
  defaults on every visit, dropped on leaving, never saved or sent to the
  journal.
- **Styles** (`app.css`): pins, mean and median lines, the SD band,
  histogram bars, parcel colours with a legend, and controls with the label
  above the choices, so they read on a phone.

### Checked

- **Automatic:** `stats.test.ts` (17 tests), the widget material and the
  explorable points' material (`studyKits.test.ts`), the three prompts
  (`prompts.test.ts`) and the visit slices (`visit.test.ts`). 331 tests in
  all, `tsc -b` and `vite build`.
- **In the browser** (mid-journey demo, desktop and 375 × 812):
  - Readings with and without the misread;
  - Samples at n = 1 (0.1921 against 0.2000) and n = 64 (0.0246 against
    0.0250), the same numbers the test fixes;
  - Likelihood set to the most likely: 42.50, 1.666, σ² = 2.7750;
  - the Parcel Map's guess, reveal and counts; the rounding note at 0.1%
    (1 / 51, exact 1.77%); the curve; and the second clue at 86.86%, changed
    with the keyboard to 80% (288 / 337 ≈ 85.46%);
  - Claude pre-selected for the likelihood prompt;
  - on the phone, the panels, controls and dock fit, and taps work.
  The real progress was restored afterwards, with no console errors from
  the widgets.
- Fixed on the way: the mean label ran off the chart; the last tick labels
  were clipped; 0.001 showed as 0.00 in the Bayes line; and the controls'
  labels wrapped badly on a phone.

## Stage 4: the final art and the closing

### The preview

The final art was drawn first outside the game and shown as PNGs, then
integrated only after approval:
- `docs/proposals/w1-cottage-art.png`: the room with the Cartographer;
- `docs/proposals/w1-cottage-cartographer.png`: the four poses;
- `docs/proposals/w1-cottage-blockout.png`: the blockout, for comparison.

### The room (`art/v2/interiors/cottage.ts`)

Original art, following §4.1 of the proposal, painted in palette ramps only
and with nothing taken from the other rooms (no globe, telescope, tall
bookcase or neon):
- **Walls and floor:** dark timbers and braces over cream plaster, a low
  beam, wide floorboards with staggered joints, grain and nails, a braided
  oval rug in sealing-wax red, parchment and moss, and a fringed doormat.
- **The measuring metaphor:** plumb bobs hang from the beam, a surveyor's
  chain is coiled on a peg, a rain gauge on the sill holds today's water,
  and the drafting table's map has a dotted margin of error around a peak.
- **The window:** a prop with three frames of rain running down the glass
  over wet hills, crimson curtains, and the sill with the gauge, an inkwell
  and a folded chart.
- **The hearth:** a brick chimney breast with a mantel (a brass compass, a
  candle), logs and a fire in three frames, and a kettle on its hook.
- **Furniture, each at its point's box:** the Tally Board (cork, pins in a
  histogram, the lone misread pin far right, a bell curve in sepia, tally
  marks); the Pigeonholes (rolled charts, red and green seals); the Atlas
  Shelf; the Drafting Desk (an open notebook, a quill, field books); the
  Survey Ledger on its lectern; the Parcel Map's table (a ruled map, wax
  marks, a lens); and the moss-green Fireside Chair.
- **Light:** grey-blue daylight from the window across the drafting table
  and the rug, the hearth's warm light, which flickers, and a low ember
  glow; a slightly cool grade.
- **Motion:** the window and the hearth are animated props (240 ms and
  140 ms). With reduced motion the engine shows their first frame and no
  flicker, as for the other rooms.

### The Cartographer

An 18 × 28 character-grid sprite: a green drafting eyeshade, grey hair, a
pencil behind the ear, a cream shirt with rolled sleeves, a rust waistcoat
with brass buttons, ink on the fingers and a pair of dividers. Nine idle
frames with four poses: standing, breathing, blinking, and bending to
measure the map with the dividers.

### Review of stages 1–3

The stage (`interiors.ts`), the checks, the kit, `stats.ts` and the widgets
did not change. The new art keeps every prop on a solid row, so the
navigation tests hold unchanged.

### Checked

- **Automatic:** the interiors test now also checks that the cottage has two
  animated props whose frames all differ, a flickering light, and a
  Cartographer of four different 18 × 28 poses that starts and ends
  standing. 332 tests, `tsc -b` and `vite build`.
- **In the browser** (mid-journey demo, desktop and 375 × 812): entering the
  cottage from the map, the room with the rain and the fire moving, the
  Cartographer, and the Tally Board opening over the new art. The real
  progress was restored afterwards.
