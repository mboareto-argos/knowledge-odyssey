# ADR 0022 — The Guardian's Gate interior (w1-guardian)

Status: accepted · done · 2026-12-05

## Context

`w1-guardian` is the boss of World 01, *The Mathematical Guardian*. It opens
when the library, the observatory and the yard are completed; the yard
needs the cottage, so every World 01 place but the optional standing stones
is done by then. A boss has one activity, `bossPassed` (100 XP, once), and a
rubric of five criteria (explain, solve, implement, analyse, justify). The
boss fight (`BossFight.tsx`, ADR 0004) rates each criterion *Not yet*,
*Meets the bar* or *Strong — could teach it*, with evidence. It was the last
World 01 place without a room, and activating it on the map opened the fight
directly.

The work follows `docs/proposals/w1-guardian-adaptive.md`. It was approved
with decisions D1–D5 as proposed:
- **D1:** the Guardian is its own mentor, drawn large in a niche;
- **D2:** on the map, activating it selects it like any place;
- **D3:** the room opens with the Guardian;
- **D4:** after the Guardian is defeated, the art shows it;
- **D5:** "Ready for the Guardian?" has one source, in the Guardian's kit.

The rubric, the XP, the journal and the save do not change. It comes in four
stages, each checked in the browser and approved before the next:

1. stage and blockout;
2. content and kit;
3. the generator and the widgets (Reckoning Tablets and Flawed Ledger);
4. final art and closing.

The rules stay those of ADR 0014–0021:
- evolve the existing game;
- no second progress system, no new XP, no save change (format 4);
- no change to the rubric, how health is computed, skills, prerequisites or
  items;
- nothing sent to AI services, no model trained inside the game;
- the rooms already built unchanged.

## Stage 1: the stage and the blockout

### The stage (`interiors.ts`)

*The Guardian's Gate*, 336 × 224: a stone hall cut under the Guardian's
head. Nothing new is taught here; it is where the world is reviewed against
the rubric and the fight is fought.
- **North wall:** the Guardian sits in a niche, with the sigil ring behind
  it and a brazier on each side.
- **Floor:** a five-axis inlay before the Guardian stands for the rubric.
- **Gate:** to the south.

Eight points, one preparing each criterion:

| id | kind | label | criterion |
| --- | --- | --- | --- |
| `guardian` | mentor | The Mathematical Guardian | all, and the fight |
| `reckoning-tablets` | explorable (`reckoningTablets`) | Reckoning Tablets | solve |
| `flawed-ledger` | explorable (`flawedLedger`) | Flawed Ledger | analyse |
| `axiom-shelf` | resources | Axiom Shelf | |
| `examiners-table` | lesson | Examiner's Table | justify |
| `unseen-chest` | practice | Unseen Chest | implement |
| `speakers-dais` | english | Speaker's Dais | explain |
| `hall-of-attempts` | archive | Hall of Attempts | |

**Suggested route:** the two widgets, the shelf, the lesson, the task, the
English, then the record.

`WIDGETS` gains `reckoningTablets` and `flawedLedger`. Until stage 3, both
open the standing "Nothing is laid out here yet." panel.

### The Guardian is an NPC with a large sprite (D1)

The proposal described the Guardian as a large prop, with the mentor point
having no `npc`. In code, a person's frames are drawn at their feet at
whatever size they are (`interiorView.ts`), so the Guardian is an NPC like
the other mentors, with a 56 × 72 sprite.

That keeps the greeting dialogue and the "!" over the mentor without new
code. The intent of D1 holds: the Guardian is the mentor and sits large in
its niche. Its feet stand on a solid block the size of its throne.

### The fight from inside (D3, and the fight unchanged)

- **The mentor** (`Mentor`) shows **Face the Mathematical Guardian** for a
  boss node. After a victory the button reads **Fight again for mastery**;
  once the boss is mastered, **See the fight**. It opens the same
  `BossFight`, and the last fight is summarised under the button.
- **Over the room:** the fight is drawn over the room (`.boss-screen.over-room`,
  z-index 40 over the room's 30). While it is open, the room takes no keys:
  no walking, no H, and Escape closes the fight first and leaves the room as
  it was.
- **The practice point** (Unseen Chest) shows the trial's task and the same
  button. The rubric records the evidence there; nothing is recorded at the
  chest.
- **The lesson point** (Examiner's Table) offers the boss's step, its only
  step, which was filtered out before.
- **The archive** (Hall of Attempts) shows the existing history of
  attempts. The English point says the place has no English step and offers
  the speaking prompt; stage 2 turns it into the oral's preparation.
- **D3:** the room opens with the Guardian, like every room. The map panel
  already says what is missing before that.

### On the map (D2)

Activating a boss that has a room now selects it, like any place
(`MapHost.tsx`). Its panel offers the fight and the room. A boss without a
room still opens its fight directly; the other worlds' bosses are unchanged.

### Blockout art (`art/v2/interiors/guardian.ts`)

Flat shapes in the final palette:
- **Walls:** stone in courses; two pillars with gold glyph strips; the
  niche, dark, with the sigil ring.
- **Floor:** flagstones and the five-axis inlay.
- **Furniture:** a plain piece at each point, plus two braziers.

The Guardian has two pictures: still, and with its eyes brightening. Light
comes from the sigil ring, the gate and the two braziers, which flicker.
Ambient is −1. Preview: [blockout](../proposals/w1-guardian-blockout.png).

### Tests

- The room's numbers: 8 points of the usual kinds, the two widgets and the
  route.
- Every World 01 place has a room, the boss's included.
- The Guardian is the mentor and an NPC; its sprite is 56 × 72, drawn inside
  the room with its feet on solid stone, and its first picture is its last.
- The shared tests hold for the new room: reach, 3 px clearance, no closed
  floor, props on solid rows, no pedagogy or links in the room's data.

### Checked

- 416 tests pass; `tsc -b` and `vite build` are clean.
- **On desktop,** with the mid-journey demo (Guardian defeated, not
  mastered):
  - the greeting runs and the mentor shows **Fight again for mastery**;
  - the fight opens over the room, and Escape closes only the fight;
  - every point opens: the trial at the chest, the boss's step at the table,
    the history in the hall, and the empty panel at the widgets;
  - on the map, the Guardian's panel shows the fight and the room, and no
    fight opens by itself.
- **At 375 × 812, 812 × 375 and 667 × 375:** the room, the dock and the panel
  fit, with no overflow. At 375 × 812, the fight is on top of the room.

The real progress was restored afterwards, Map only left off and the
viewport back to desktop.

## Stage 2: content, kit and panels

### The node (`journey.ts`)

Only the task and the resources change. The kind, the one step, the
rubric, the 100 XP and the save stay as they were, and the node still has no
`checks`: the rubric is its checks.

- **The task** of `bossPassed` names, for each criterion, the point of the
  hall that prepares it: the Speaker's Dais, the Reckoning Tablets, the
  Unseen Chest, the Flawed Ledger and the Examiner's Table.
- **Resources** (four, each with a note):
  - *Mathematics for Machine Learning*;
  - Google's crash-course pages on overfitting and on thresholds;
  - scikit-learn's *Common pitfalls and recommended practices* (new entry
    `sklearnPitfalls`), on data leakage.
- **Two departures from the proposal:**
  - CS229 is no longer listed: its course materials open only to Stanford
    affiliates. The unused global `R.cs229` entry is removed.
  - Kaufman, Rosset and Perlich (2012) gave way to scikit-learn's page:
    the ACM page refuses automated reading, so it could not be checked.

### The kit (`studyKits.ts`, GUARDIAN)

- **16 prerequisites**, one per check the Guardian's map reads. Each reads
  its check first, then a skill where one fits (Linear Algebra, Calculus,
  Probability or Machine Learning at Silver), then the evidence of the
  check's own step.
- **6 units, all in `bossPassed`:**
  - *How the Guardian judges* is an introduction. A Silver in Machine
    Learning or today's warm-up skims it; the proposal's "skimmed after the
    first fight" would need a new kind of source, so it was dropped.
  - Then one unit per criterion: *Say it without notes*, *Solve against the
    clock*, *Model what you have not seen*, *Find the flaw* and *Defend every
    choice*. Each rests on exactly that criterion's checks, and its
    reinforcement names the room and the widget to go back to (the Parcel
    Map, the Curve Bench, the Build Bench…).
- **Warm-up:** 5 questions, one per criterion, at Silver.
- **Datasets the yard did not use.** All are CC BY 4.0 with no missing
  values, as stated on each UCI page, checked on 2026-12-04:
  - Airfoil Self-Noise (1503 × 5, 10.24432/C5VW2C) and Rice (Cammeo and
    Osmancik) (3810 × 7, 10.24432/C5MW4Z) as the defaults;
  - Combined Cycle Power Plant (9568 × 4, 10.24432/C5002N) and Raisin
    (900 × 7, 10.24432/C5660T) as alternatives.

  The datasets slice gains an optional `protocol`: the order of work on a
  dataset not seen before.
- **The oral** (new slice `oral`): 20 minutes in four blocks (transformations,
  descent, losses, generalisation). Each block has the sentence to say first
  and what it must cover.
- **The examiner's rules** (`tutor`):
  - one question at a time, never the answer;
  - a number for every choice;
  - "what would change your mind?";
  - a rating on the five criteria only at the end.

### One source for "Ready for the Guardian?" (D5)

The map moves out of the yard's kit into `W1_GUARDIAN`, which both kits
read; a test keeps them equal. Each criterion gains an optional `at`: the
point of the boss's hall that prepares it.

`weakestCriterion` (`readiness.ts`) picks the criterion whose checks stand
lowest on average. "No evidence yet" counts lowest, then "Not yet",
"Recorded, not marked", "Meets" and "Strong", and the rubric's order breaks
a tie. Nothing is picked when every check is strong.

### Panels

- **The Guardian (mentor)** shows the list:
  - in its own hall, the weakest criterion is open and marked
    **Weakest: start here**;
  - each criterion has a **Prepare it at the …** link that walks to its
    point.

  The Yard Master's list is exactly as before, with no links and no mark.
- **Speaker's Dais** (`OralPrep`): the explain criterion and the four blocks.
  A mock oral (`mockOralPrompt`) explains one block, then answers three
  follow-up questions and gets corrections to its English. Nothing is
  recorded there.
- **Examiner's Table:** the lesson on the trial, plus **Face the examiner**
  (`examinerPrompt`, the justify criterion with the kit's rules) and
  **Critique an evaluation** (`ledgerPrompt`, where the tutor hides two or
  three flaws and never hints).
- **Unseen Chest:** the task, the protocol and the datasets. For a boss they
  appear here and not on the shelf.
- **Hall of Attempts:** a table of fights, the latest first, with each
  criterion's level. It scrolls sideways on a narrow screen.

### Tests

New: `src/domain/guardian.test.ts` (11 tests) covers:
- the node: kind, step, rubric, XP, no checks, a task that names each point,
  and four resources;
- the kit: real sources, units that mirror the map, one shared map whose
  points lead to the right kinds and widgets, datasets none of which the
  yard used, and the warm-up;
- the route: evidence only, a weak Bayes, the warm-up and a Silver in ML;
- the weakest criterion;
- the three prompts.

`studyKits.test.ts` now maps the Guardian's warm-up to Machine Learning, and
checks that the Guardian no longer lists CS229.

### Checked

- 427 tests pass; `tsc -b` and `vite build` are clean.
- **On desktop,** with the mid-journey demo:
  - the Guardian's list marks Justify as the weakest and links it to the
    Examiner's Table, and its route lists the six units;
  - the Dais shows the oral and its mock oral;
  - the Table shows the examiner and the critique;
  - the Chest shows the protocol and the four datasets, and the Shelf the
    four resources;
  - the Hall shows the fight with five "Meets";
  - the Yard Master's list is unchanged.
- **At 375 × 812, 812 × 375 and 667 × 375:** those panels fit with no
  overflow; at 375 × 812, the fights table scrolls within the panel.

The real progress was restored afterwards, Map only left off and the
viewport back to desktop.

## Stage 3: the generator and the widgets

### The generator (`scripts/guardian-data.ts`)

As in the yard and the stones, nothing is drawn in the browser. The script
writes `src/content/guardianData.data.ts` from `GUARDIAN_CONFIG`
(`domain/guardianData.ts`); `--check` fails if the stored file differs, and a
test regenerates it and compares. It holds:
- the Reckoning Tablets' four lists (`domain/reckoning.ts`);
- the Flawed Ledger's numbers (`domain/ledger.ts`), the tuned chest computed
  from the Curve Bench's stored data.

### Reckoning Tablets (solve)

- **Lists:** A, B and C, plus a hard list. Each holds one problem of each of
  the ten kinds of the proposal, in the same order: a matrix product entry, a
  determinant, the chain rule, a partial derivative, a descent step, Bayes with
  a base rate, an expectation, a sample variance, the likelihood of a coin
  sequence and a norm. The hard list takes each a step further (a 3 × 3
  product and determinant, ln of a quadratic, ‖∇f‖², two steps, two positive
  tests, E[X²], Var(aX + b), a log-likelihood, a distance).
- **Answers:** typed as an integer, a decimal with a point or a comma, or a
  fraction. An integer is exact; otherwise the tolerance is 0.6 of the last
  decimal asked for, so a correctly rounded answer passes.
- **Slips:** each problem stores the answers its classic mistakes give (the
  inner derivative forgotten, the base rate ignored, dividing by n, the
  binomial count in a sequence…). The generator redraws a problem until every
  slip lies outside the tolerance, and a test checks that each fails. When a
  wrong answer matches one, the result names the mistake.
- **The clock:** it starts with the list and shows the suggested 20 minutes;
  past them it says so and stops nothing.
- **The result:** nothing is marked before **Check the list**. Then the score,
  the time, the right answer of each miss, and where each kind was taught
  (from the kit's `tablets.kinds`); and a line to copy, for example
  "Reckoning Tablets, List A: 8/10 in 17 min; missed the chain rule, a norm;
  each redone on paper."

### Flawed Ledger (analyse)

Three reports of six lines, two flaws each, which together plant each of the
six kinds once:

| Report | Flaws | As reported → honest |
| --- | --- | --- |
| The leaky clinic (400 synthetic patients, logistic regression) | the target leaks in; the scaler fitted before the split | accuracy 0.98 → 0.81 (always "healthy": 0.71) |
| The tuned chest (the Curve Bench's data) | the choice made on the chest; three training points copied into it | chest MSE 0.086 → 0.130 |
| The quiet fraud (6000 payments, 1.7% fraud) | accuracy where a class is rare; a random split of data in time | recall 0.83 → 0; accuracy 0.991 → 0.979 (always "no": 0.981) |

- Each line has one choice: *Sound*, *Suspect* (no flaw named yet), or one of
  the six flaws.
- **Reveal** marks each line as found, right line but another flaw, missed or
  a false alarm, with why each planted flaw matters. It then shows the numbers
  and what they mean, and says they come from synthetic data.
- The clinic shows that the scaler's leak is small at this size (0.98 either
  way) and the target's is everything.

The proposal said "two to three" flaws per report; two each covers the six
kinds exactly.

### Both widgets

They end with a reference and a tutor prompt:
- **Tablets:** *Mathematics for Machine Learning*, and `tabletsPrompt`, which
  sets fresh problems of the kinds missed, one at a time, never the answer.
- **Ledger:** scikit-learn's *Common pitfalls*, and the existing
  `ledgerPrompt`.

Both live in the visit's new `tablets` and `ledger` slices and are dropped on
leaving; nothing is recorded. The kit gains the `tablets` and `ledger` slices,
with checks that every kind says where it was taught and that each report
plants two or three flaws, all six kinds in all.

### Tests

New: `src/domain/reckoning.test.ts` (16 tests) covers:
- parsing and the tolerance, by hand;
- marking a list and the evidence line;
- the lists: their shape, a unique answer within the tolerance with every slip
  outside it, and the decimals asked for;
- the ledger: the honest score always worse, each report's own properties, the
  flaws planted;
- the prompt;
- the stored data, regenerated and compared.

`studyKits.test.ts` checks that both widgets have their kit slices.

### Checked

- 443 tests pass; `tsc -b`, `vite build` and the three data `--check`s are
  clean.
- **On desktop,** with the mid-journey demo:
  - the Tablets ran List A with a slip and a blank: 8/10, the chain-rule slip
    named, the Observatory and the Library named, and the line ready to copy;
  - the Ledger revealed the clinic with one found, one missed and one false
    alarm, and the 0.980 → 0.810 table.
- **At 375 × 812, 812 × 375 and 667 × 375:** both panels fit with no
  overflow, measured in the page. The evidence line now wraps instead of
  scrolling.

The Claude window was out of view during this check, so the page's animation
frames were paused. They were swapped for a timer in that test tab only, to
let the explorer walk; layout was measured in the DOM rather than from
screenshots. The real progress was restored afterwards, Map only left off and
the viewport back to desktop.

## Stage 4: final art and closing

The previews were approved before the art was wired to the game:
[before the victory](../proposals/w1-guardian-art.png),
[after it](../proposals/w1-guardian-art-after.png) and
[the Guardian's poses](../proposals/w1-guardian-guardian.png).

### The hall (`art/v2/interiors/guardian.ts`)

A court, solemn and symmetrical: no green, no sky, no clutter.
- **North wall:** coursed ashlar under a dark cornice, with a plinth along
  its foot. Two pillars carry gold glyph strips with the map's glyphs (π, Σ,
  ∫, δ, √, ∞), lit on the side that faces the niche.
- **The niche:** an arch of dressed voussoirs, dark inside, with the sigil
  ring of three gold circles and runes behind the Guardian's head.
- **Floor:** flagstones of uneven length, worn paler down the aisle, and a
  shadow along the wall's foot.
- **Gate:** posts at the south gate, and daylight beyond the threshold.
- **Furniture,** each at its point's box:
  - Reckoning Tablets: three tablets cut with lines of working, and an
    hourglass (the clock that stops nothing);
  - Flawed Ledger: an open ledger on a lectern, with a red mark and a quill;
  - Axiom Shelf: scrolls, volumes and small tablets;
  - Hall of Attempts: a wall of record niches;
  - Examiner's Table: an empty high-backed chair, papers, an inkwell and a
    candle;
  - Unseen Chest: iron-bound and sealed in gold;
  - Speaker's Dais: two steps and a lectern.
- **Braziers:** animated props of three frames, beside their flickering
  lights.
- **Light:** the sigil (gold), the braziers, and a beam of day from the gate.

### The Guardian (56 × 72)

A seated stone colossus: a crowned head with gold eyes, pauldrons, Σ cut in
its chest, glyph strips along its forearms, and fists on its knees. Before
the victory it is awake, speaks with its eyes and glyphs brightening, and
blinks (look `guardian`, seven frames). After the victory it bows its head
with its eyes low and calm, the glyphs breathing (look `guardianBowed`). Each
animation starts and ends on the same picture.

The proposal named an asleep pose. The room only opens once the Guardian is
awake, so that pose became the blink.

### The room's state (D4, and the inlay)

`InteriorArt` gains a small, generic extension:
- **`RoomState`** (`{ done, glow }`): a room's builder receives it. The other
  rooms ignore it, and a test checks that their art is the same in every
  state.
- **`looks`:** an art can draw an NPC with another look than the stage
  gives it.
- **`interiorArt(d, state)`** builds each state once.

The Guardian's Gate reads it:
- **`glow`:** the last fight's rating of each criterion, in the rubric's
  order (`roomStateOf`, `app/interior/roomState.ts`). Each axis of the inlay
  is a dark groove for Not yet or no fight, gold for Meets, and bright gold
  with its own light for Strong. The centre lights when every axis does.
- **`done`:** the Guardian defeated. The ring opens on a lit passage, the
  sigil's light grows paler and stronger, the Guardian bows, and the Axiom
  Sigil hangs in the Hall of Attempts in a lit recess.

**The view.** It takes the state at first and gains `setRoomState`, which
relights the room and its people when the state changes. A fight won over
the room changes the hall at once, without leaving it; the explorer stays
where it stood.

### Tests

- `interiors.test.ts`:
  - five distinct poses, each animation starting and ending on the same
    picture;
  - the inlay differs by axis level, and a bright axis adds a light;
  - the victory swaps the look and changes the hall;
  - a state's art is built once;
  - the braziers flicker and move;
  - every other room is drawn the same in every state.
- `roomState.test.ts`: dark before any fight, no glow for a place without a
  rubric, the last fight only, the rubric's order, done once defeated.

### Checked

- 447 tests pass; `tsc -b`, `vite build` and the data `--check`s are clean.
- **In the game, with the mid-journey demo** (Guardian defeated, five
  Meets): the hall showed the Guardian bowed, the ring open, the relic in the
  Hall of Attempts and all five axes lit. A new fight rated Not yet on every
  criterion, recorded on the demo copy while inside, dimmed the inlay at
  once, and the room stayed open.
- **At 375 × 812, 812 × 375 and 667 × 375:** the room draws at 2×, with no
  overflow.

As in stage 3, the Claude window was out of view: the page's animation
frames ran on a timer in that test tab only, and the hall was read from the
canvas rather than from screenshots. The real progress was restored
afterwards, Map only left off and the viewport back to desktop.

## Consequences

- World 01 is complete: every place, the boss's included, has a walkable,
  adaptive room.
- A boss's room is a pattern for the other worlds. The criteria map, the
  lists and the reports are data, and the room's state is a generic
  extension.
- Nothing about the rubric, the XP, the journal or the save changed.
