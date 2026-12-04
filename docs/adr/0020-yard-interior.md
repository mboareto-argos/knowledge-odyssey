# ADR 0020 — The Practice Pavilion interior (w1-yard)

Status: accepted · implemented (stages 1–4) · 2026-12-04

## Context

`w1-yard` ("Models from Scratch") is the challenge of World 01: Project 1,
linear and logistic regression built by hand, evaluated honestly, with
under- and overfitting shown and a model chosen by validation, then
presented in English. It needs the observatory and the cottage, and the
Guardian needs it. It had no interior, no study kit and no checks.

The work follows `docs/proposals/w1-yard-adaptive.md` (revision 2, approved
with option A, evidence in parts, and the default datasets Concrete
Compressive Strength and Breast Cancer Wisconsin (Diagnostic)). It comes in
four stages, each checked in the browser and approved before the next:

1. stage, blockout and the English contract;
2. checks in parts, kit, adaptation and "Ready for the Guardian?";
3. widgets (Curve Bench and Threshold Gate);
4. final art and closing.

The rules stay those of ADR 0014–0019:
- evolve the existing game;
- no second progress system, no new XP (the yard stays 30 + 30 = 60), no
  save change (format 4);
- no change to skills, node prerequisites or the Guardian's requirements;
- nothing sent to AI services, no model trained inside the game;
- the rooms already built unchanged: content, art, IDs and positions.

## Stage 1: the stage, the blockout and the English contract

### The stage (`interiors.ts`)

- **The Practice Pavilion**, 352 × 208 art pixels: an open timber pavilion
  in a training yard, in daylight, with a packed-earth floor, the
  chalkboard on the back wall, fences at the sides and the front, and the
  gate at the bottom. It is the first room without a closed roof.
- **One NPC, The Yard Master**, in the middle beside the Sealed Chest (the
  test set, a decoration). The three greeting lines frame the place:
  nothing new to learn here, today you build; *"Fit on the training
  ground. Choose in the ring. Open the chest once."*; a number without a
  baseline is a rumour.
- **Eight points:**

  | Point | Kind | Where |
  | --- | --- | --- |
  | The Yard Master | mentor | the middle, by the chest |
  | Curve Bench | explorable · `curveBench` | the Training Ground, left |
  | Threshold Gate | explorable · `thresholdGate` | the Sparring Ring, right |
  | Tool Rack | resources | back wall, left |
  | Planning Table | lesson | front, left |
  | Build Bench | practice | front, left of the gate |
  | Speaker's Stand | english | front, right |
  | Ribbon Post | archive | back wall, right |

- **A suggested route** through every point but the mentor: Curve Bench →
  Threshold Gate → Tool Rack → Planning Table → Build Bench → Speaker's
  Stand → Ribbon Post.
- **`WIDGETS` gains `curveBench` and `thresholdGate`.** They got their
  material in stage 3; until then both points opened the shared "Nothing is
  laid out here yet." panel, as the observatory's and the cottage's did.
- The node itself is unchanged in this stage.

### The blockout (`art/v2/interiors/yard.ts`)

- **Flat colours only**, to check the composition in the real game before
  the final art:
  - packed earth with darker and lighter patches;
  - the back wall in timber boards under a red eave, with posts and the
    chalkboard (a straight line, a parabola and a wiggly fit);
  - chalk lines for the Training Ground, a rope on four low posts for the
    Sparring Ring, a worn patch before the gate;
  - one block per piece of furniture, drawn at its point's box, with a hint
    of what it is; the Sealed Chest with its ribbon and wax seal.
- **Light:** open daylight, the sun from the front left and the sky over
  the yard, under a slightly warm grade.
- **The Yard Master** is a flat 18 × 28 stand-in with one frame (cap,
  whistle, leather apron, chalk behind the ear). Stage 4 brings four poses.

### The English contract (`balance.ts`, `panels.tsx`, `prompts.ts`)

A room's English point only knew `englishPractice`. The yard's English step
is `englishPresentation`, so its Speaker's Stand would have said "This place
has no English step", and the presentation would have shown at the Build
Bench.

- `ENGLISH_ACTIVITIES = ['englishPractice', 'englishPresentation']` and
  `isEnglish` in `balance.ts`.
- The practice point shows every step but the English one; the English
  point shows the place's English step, whichever it is, with its advice,
  checks and lesson context; `englishPrompt` quotes that step.
- The lesson point keeps offering the presentation as a lesson (a lesson to
  prepare it), as before.
- **No change in the rooms already built:** the English prompt and the
  current step were compared for every place before and after. Only the
  places with a presentation changed (w1-yard, w2-trial, w3-sphinx,
  w4-relay, w5-line, w6-stairs), none of which had a room.

### Checked

- **Automatic:**
  - `interiors.test.ts`, with the real `canStand`, `route` and
    `pointInReach`, now over the yard too: every point reachable from the
    gate and back out; at each stand only that point in reach, none at the
    gate; 3 px of clearance on every route; no closed pocket of floor;
    every prop standing on a solid row; no tasks or links in the stage. New
    lines check the name, size, eight points, their kinds, the two widgets,
    the one NPC and the route, and that every room shows its English step
    at its English point and the rest at its practice point.
  - `prompts.test.ts`: the yard's English prompt quotes its presentation;
    the four built rooms keep their practice step.
  - 346 tests, `tsc -b` and `vite build`.
- **In the browser,** with the mid-journey demo:
  - desktop (the room fits at 2×): entering, the eight points opened — the
    Yard Master's lines, two "Nothing is laid out here yet." panels, the
    Tool Rack's materials, the lesson prompt with both steps, the Build
    Bench with only the project, the Speaker's Stand with the
    presentation, the Ribbon Post's record;
  - 375 × 812: the camera follows the explorer, walking to the Speaker's
    Stand and opening it;
  - 812 × 375 and 667 × 375: Room only turns on by itself; the plate, the
    corner and one row of eight 44 px slots; walking at both sizes (the
    Build Bench blocks the way, the gate takes the explorer out); at
    667 × 375 the camera follows to the Speaker's Stand and its slot opens
    the panel beside the room, with the presentation and its +30.
  The real progress was restored afterwards and Map only left off.

## Stage 2: checks in parts, the kit, adaptation and "Ready for the Guardian?"

### Evidence in parts (option A)

- **`part` on checks** (`schema.ts`): the header of the evidence part a
  check reads. All the checks of an activity have a part, or none does, and
  no part is read twice. Only the yard's five project checks have one.
- **`domain/evidence.ts`** (pure): `partHeader`, `partsOf(node, activity)`,
  `joinParts`, `partsTemplate` and `evidenceParts(text, parts)`. It reads
  each part under its fixed header, in any order; text before the first
  header belongs to no part; with no header at all it returns null.
- **The rule in `check()`** (`journal.ts`): a check with a part needs its
  part, at least 30 characters, in the evidence. Evidence with no header
  predates the parts and is marked as before (see the ADR 0016 addendum).
- **The form** (`Panel.tsx`, shared by the map and the rooms): an activity
  with parts gets one field per part, at least 30 characters each, and
  *Copy template* for the README. It records one string under the headers.
  Recorded evidence shows part by part. Every other activity keeps its
  single field.
- **The checks** (`Checks.tsx`): each check shows its part beside it. A
  missing part disables its marks and says so. Evidence from before the
  parts gets *"Your evidence predates the parts: mark each check against
  the whole of it."*

### The node (`journey.ts`)

- The project step asks for five labelled parts, NumPy only for the
  models, on open datasets from the Tool Rack, split once.
- **Six checks:** `linear`, `logistic`, `evaluation`, `complexity` and
  `report` on the project, each with its part, and `presentation` on the
  English presentation, without one. Meets and strong as in the proposal
  (§9.2).
- **Four resources:** CS229 (the yard's own entry, with a note; the global
  one is untouched), MML, and Google's crash-course pages on overfitting and
  on thresholds. The L2 page is cited in unit 9's text.
- The completion says five parts. XP stays 30 + 30 = 60; skills,
  prerequisites, the boss and the save are unchanged.

### The kit (`studyKits.ts`)

- **Eight prerequisites**, a check first in each: `matrix-form`,
  `loss-gradients`, `descent`, `likelihood`, `describe`, `bayes`, `framing`
  and `english` (§3.1).
- **Ten units**, nine in the project and `defend-it` in the presentation,
  with reinforce and stretch texts. `forward` is an introduction, skimmed
  with Linear Algebra at Silver; `mse-by-hand` is skimmed with Calculus at
  Silver. `honest-metrics` reinforces through the cottage's Parcel Map.
  `complexity` stretches to k-fold.
- **A five-question warm-up at Silver.** All right skims units 1 and 2. It
  is the first warm-up that speaks for two skills: its questions cover both
  (shapes and broadcasting; the MSE, its gradient and scaling). The content
  test that wanted one skill per warm-up now names each kit's skills.
- **`datasets`** (new slice): the seven-point checklist, the default pair
  (Concrete for Parts 1 and 4, Breast Cancer Wisconsin for Part 2) and three
  alternatives, each with rows, features, target, licence (CC BY 4.0), DOI,
  UCI link, citation and a note. Shown at the Tool Rack.
- **`guardian`** (new slice): the five criteria of the Guardian's rubric and
  the checks across World 01 that speak to each (§13). `unknownSources`
  checks the boss, its criteria and every check.
- **`tutor`** (new slice): the place's rules for lesson prompts. The tutor
  leads the derivations and never hands over finished code; never suggests
  scikit-learn for the model; asks for numerical gradient checks; asks
  *"What is your baseline?"* and *"When did you open the test set?"*

### Ready for the Guardian? and the prompts

- **`guardianReadiness(journey, ledger, map)`** (pure, `readiness.ts`):
  for each criterion, each check's state (Strong, Meets, Not yet,
  Recorded, not marked, No evidence yet), its place, and a one-line count.
  The Yard Master's panel shows it, read only, under the route, with the
  fixed line *"This list adds no requirement and no XP; the Guardian is
  scored by its own rubric."*
- **`lessonPrompt`** takes the kit's `tutor` rules. Without rules it is
  exactly as before; no other kit has any.
- **`partReviewPrompt`** (Planning Table, *Review my part*, shown whatever lesson is picked): one part
  against its check's meets and strong, with the tutor rules.
- **`panelPrompt`** (Speaker's Stand, *Face the panel*): a five-minute
  presentation, then two hard questions, answered without notes.

### Checked

- **Automatic** (`yard.test.ts`, new, and updated content tests):
  - the parts: reading, order, text before the first header, no headers,
    the round trip and the template;
  - the schema rule;
  - the journal rule: a missing part or a short one refused, evidence
    without headers marked, the presentation without a part, the replay
    with nothing ignored and 60 XP;
  - the node's checks, task and resources;
  - the kit: eight prerequisites (a check first), ten units, the Silver
    warm-up skimming exactly units 1 and 2, a weak sign reinforcing, five
    datasets with their DOIs;
  - the Guardian list: the five criteria, all five states, nothing changed
    by reading it, the mid-journey demo;
  - the prompts, and the rooms already built unchanged.
  - 368 tests, `tsc -b` and `vite build`.
- **In the browser,** with the mid-journey demo, on desktop:
  - the Yard Master's panel: the warm-up, what earlier places tell, the
    route, and "Ready for the Guardian?" with four of the five states;
  - the Build Bench with the demo's evidence, which has no headers: the
    "predates the parts" line, every check markable;
  - on a demo copy without the yard's events: the form with five fields,
    *Copy template* and the record button disabled until all five are
    ready; recorded, shown part by part; each check with its part; one
    mark kept.
  - The Tool Rack, the Planning Table and the Speaker's Stand, first from
    their rendered text, then in the room.
- **On phones,** with the page visible, walking to each point:
  - 375 × 812: the Yard Master's list, the Tool Rack's datasets and the
    five-field form, with no sideways overflow;
  - 812 × 375: the form beside the room, recorded there (+30 XP, the place
    completed, the Guardian unlocked), each check with its part;
  - 667 × 375: the Planning Table's *Review my part* (Part 4 chosen) and the
    Speaker's Stand's *Face the panel*.
  - One change came from it: *Review my part* now shows whatever lesson is
    picked. Once the project is recorded, the table opens on the
    presentation, and the review had vanished with it.
  The real progress was restored afterwards, with nothing from the demo
  copy in it, Map only left off and the viewport back to desktop.

## Stage 3: the generator, the Curve Bench and the Threshold Gate

### The numbers (`domain/models.ts`, `scripts/curve-bench.ts`)

- **Nothing is trained in the game.** `scripts/curve-bench.ts` (run with
  `npx tsx`) draws the four sets once from one seed and fits every degree
  and λ on the training set; it writes `content/curveBench.data.ts`, and
  `--check` fails when the file is not what it would write. The room only
  evaluates the stored coefficients.
- **The fit:** polynomials of one feature, x standardised and each power
  standardised again, always with the training set's statistics; the L2
  penalty in the closed form, `(XᵀX + nλI)·w = Xᵀ(y − ȳ)`, with `b = ȳ`
  not penalised. Gaussian elimination with partial pivoting.
- **The data:** seed 14, a hidden curve `1.2·sin(4.5x) + 0.8x`, noise 0.3,
  twelve points in each of training, validation, chest A and chest B;
  degrees 1–10, λ ∈ {0, 0.001, 0.01, 0.1}. The training x includes 0 and
  1, and every other x lies strictly inside, so nothing is extrapolated
  (the prototype's 13 000 at degree 12 came from that).
- **What it shows,** from the stored data: with λ = 0 the validation error
  is lowest at degree 5 (0.111) and 30.1 at degree 10; λ = 0.001 brings
  degree 10 down to 0.107. Choosing on chest A picks degree 3 (A 0.093,
  B 0.149); validation's degree 5 scores A 0.121, B 0.087.
- **The Threshold Gate** only counts: yes when p ≥ t, a t above 1 always
  says no; precision is "—" when nothing is called positive; the cheapest
  threshold on the grid breaks ties towards 0.5.

### The Curve Bench (`interior/CurveBench.tsx`)

Three stations, kept only for the visit:
- **Fit:** training points only, λ held at 0, a degree slider; the
  training error falls as the degree climbs.
- **Choose:** the validation points and the brake λ; the error plot caps
  at 0.6 and names what goes off it ("off the chart: degree 10 (30.1)"),
  a ‖w‖ meter on a log scale, and *Commit degree k, λ = …*.
- **Open the chest:** *Break the seal* only with a committed choice; the
  score is stored with that choice and never recomputed ("This is no
  longer a test — your test score was spent on …"). Once, a fresh chest
  for a different committed choice ("There is no third chest."). Then
  *What if you had tuned on the chest?*: the chest's own pick against
  validation's, on chest A and on the chest neither saw. "Each visit is a
  new study": the chest is sealed again on the next visit.

### The Threshold Gate (`interior/ThresholdGate.tsx`)

- **Twenty and twenty:** the proposal's forty probabilities on a strip,
  the gate as a line, a slider over 0.05–0.95, the confusion matrix,
  accuracy, precision, recall and the false-positive rate.
- **What a mistake costs:** 1:1 or *A miss costs 5×*, the cost at the
  gate and the cheapest gate, with *Move the gate there*.
- **Two in forty:** two positives among forty, the first row read before
  anything moves: *Always say no* is 95% accurate with recall 0.
- The Parcel Map keeps base rates; the gate shows what the threshold moves
  and that cost decides where to stop.

Both widgets end with a reference (Google's ML Crash Course) and a prompt
for an AI tutor, and record nothing.

### Checked

- **Automatic** (`models.test.ts`, new, and `yard.test.ts`,
  `studyKits.test.ts`):
  - the closed form against a hand-solved system and a straight line, the
    brake shrinking ‖w‖ without touching b;
  - the data's seven properties: training error never rising; validation
    lowest at a middle degree, degree 10 at least 5× it; some λ helping at
    degree 10; the choice blind to the chests; the chest flattering its own
    pick; the stored coefficients equal to the generator's within 1e-9; every
    x inside the training range;
  - the proposal's Threshold Gate tables, balanced and imbalanced, both
    costs, and p = t counted as yes;
  - the kit's bench and gate material and both prompts.
  - 383 tests, `tsc -b`, `vite build`, and `curve-bench.ts --check`.
- **In the browser,** mid-journey demo, desktop: Fit at degree 10 (training
  0.000); Choose at degree 10 (validation 30.149, off the chart, ‖w‖ 2109),
  then λ = 0.001 (0.107); the chest disabled before a commit; degree 5
  committed and opened (0.121); a fresh chest for degree 9, λ = 0.001
  (0.086) and then none; the gate at 0.5 (TP 14, FP 5, cost 11), *A miss
  costs 5×* moved to 0.15 (cost 16), two in forty and *Always say no*
  (95%, recall 0).
- **On phones** (375 × 812, 812 × 375, 667 × 375): no sideways overflow in
  either widget, except the *Always say no* table, 21 px too wide in the
  667 × 375 panel; it now uses a smaller type and tighter cells, and fits.
  The real progress was restored afterwards, Map only left off and the
  viewport back to desktop.

## Stage 4: the final art and the closing

### The preview

The final art was rendered outside the game with `scripts/interior-preview.ts`
(new: it composes a room as the game does, lit room, props in depth order
and people, or a person's distinct poses side by side):
- `docs/proposals/w1-yard-art.png`: the room with the Yard Master;
- `docs/proposals/w1-yard-master.png`: the four poses;
- `docs/proposals/w1-yard-blockout.png`: the blockout, for comparison.

### The room (`art/v2/interiors/yard.ts`)

Original art, following §5 of the proposal, painted in palette ramps only:
- **The pavilion:** red shingles and a beam under the eave, bunting between
  the posts, and the first interior with no closed back: the sky, far hills
  and a line of trees show between the eave and a low board wall.
- **The yard:** sun-baked packed earth with patches, grit and pebbles, the
  eave's shade along the back, a worn, paler path from the gate to the Yard
  Master with footprints, and grass where nobody walks. Rail fences on the
  sides with the meadow beyond; a picket fence at the front, with the gate's
  two leaves swung open.
- **The metaphor:** the Training Ground in smudged chalk with yard marks;
  the Sparring Ring in sawdust inside a hemp rope on four posts; the Sealed
  Chest, iron-banded, bound in red ribbon with the wax seal unbroken.
- **The chalkboard (Yard Notes):** the same points fitted three ways, a
  line, a gentle curve and a gold wiggle, and a tally of the three sets.
- **Furniture, each at its point's box:** the Tool Rack (a pegboard with a
  ruler, set square, mallet and saw; jars, twine and notebooks); the Curve
  Bench (a sawhorse bench with a slanted board of points and a fitted
  curve, a tray of pegs); the Threshold Gate (painted posts, a scale from 0
  to 1 with a brass slider at 0.5, a slatted half gate, a basket for yes and
  one for no); the Planning Table (a trestle table with the plan, a sketch
  of the five parts, a notebook and a stool); the Build Bench (a vice, the
  notebook open with a ribbon, parts, a hand plane, shavings and offcuts);
  and the Speaker's Stand (a lectern with a teal cloth, notes and a bell).
- **Light:** daylight from the front left over the whole yard and the sky's
  cool fill on the right; no ambient darkening and no flicker.
- **Motion:** two animated props: the clouds drifting between the posts
  (158 frames, 2 px every 450 ms, a loop of about 71 s) and the ribbons on
  the Ribbon Post streaming in the breeze (three frames, 260 ms). With
  reduced motion the engine shows their first frame, as for the other rooms.

### The Yard Master

An 18 × 28 character-grid sprite: short grey hair, chalk behind the ear, a
teal work shirt with rolled sleeves, a leather apron with straps, a whistle
on a hemp cord, dark trousers and boots. Nine idle frames with four poses:
standing, breathing, blinking, and blowing the whistle, the right hand at
the mouth.

### Review of stages 1–3

The stage (`interiors.ts`), the checks, the kit, `models.ts` and the
widgets did not change. Every prop still stands on a solid row, so the
navigation tests hold unchanged.

### Checked

- **Automatic:** the interiors test now also checks that the yard has two
  animated props whose frames all differ, no flicker and no ambient
  darkening, and a Yard Master of four different 18 × 28 poses that starts
  and ends standing. 384 tests, `tsc -b` (which covers `scripts/`) and
  `vite build`.
- **In the browser** (mid-journey demo): entering the yard on desktop; the
  clouds and the ribbons moving (the canvas changes in both regions over a
  second); the Threshold Gate opening over the new art; and the room at
  375 × 812, 812 × 375 and 667 × 375, the camera following the explorer, the
  HUD and dock over the art. No console errors. The real progress was
  restored afterwards, Map only left off and the viewport back to desktop.
