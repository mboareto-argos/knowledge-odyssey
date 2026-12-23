# ADR 0035 — The Moonwell interior (w2-well)

Status: accepted · implemented (stages 1–4) · 2026-12-22

## Context

`w2-well` ("The Deep Well", half a week) is World 02's discovery: pretraining
and the first half of fine-tuning. It is the third of the four World 02 places
still without a room (hut ✅, trial ✅, well, hydra). It is optional, opened by
the Gradient Gauntlets (Backpropagation Silver), and may be visited before the
trial. The node had no interior, no kit and no checks; its step assumed the
learner already had a mini-GPT, and asked for no comparison with training from
scratch.

The work follows `docs/proposals/w2-well-adaptive.md` (approved 2026-12-22:
two widgets, the required step in three parts, training from scratch as a
required comparison, the lecture's `gpt.py` as the base of whoever has not done
the trial, *Alice's Adventures in Wonderland* as the default second text,
widgets on a bigram table that `check:data` can recompute, the well left out of
"Ready for the Titan?", and World 02's map theme for now), in four stages, each
checked in the browser and approved before the next:

1. stage and blockout;
2. node content in parts, kit (with the setup) and prompts;
3. the generator and the widgets (the Moon Pool and the Silver Cup);
4. final art and closing.

The rules stay those of ADR 0014–0034: evolve the existing game; no new XP, no
save change; no change to skills, items, prerequisites or the Titan; nothing
sent to AI services and nothing trained inside the game; the other rooms
unchanged.

## Stage 1: the stage and the blockout

*The Moonwell*, 320 × 208: a small glade closed in by pines, lit from below.
The basin, two solid slabs that follow its ellipse, stands against the north
under its crescent arch; the trail from the south exit runs straight to it.

| Point | Kind | Where |
| --- | --- | --- |
| The Well Keeper | mentor | west side of the basin, by the rope |
| The Moon Pool (`moonPool`) | explorable | the basin |
| The Silver Cup (`silverCup`) | explorable | on its plinth, east |
| Bucket Winch | kit | west |
| Tide Shelf | resources | against the pines, left |
| Drift Bottles | archive | against the pines, right |
| Rope Desk | lesson | front left |
| Mooring Slab | practice | front right, by the trail |
| Echo Stone | english | front right corner |

The Keeper stands beside the basin, not before it as the proposal drew, so the
way from the door to the water stays clear. The route opens with the two waters
and reaches the kit third: nothing needs installing, and the widgets need
nothing from it. `art/v2/interiors/well.ts` holds a flat blockout until stage 4
(`docs/proposals/w2-well-blockout.png`).

## Stage 2: the content in parts, the kit and the prompts

### Measured, not guessed

A pre-LN mini-GPT (C = 128, 4 heads, 4 layers, context 128, 824,897 parameters;
batch 32, AdamW), Python 3.13, PyTorch 2.16, Apple M5, three seeds. The base is
5,000 steps on tiny Shakespeare at 1e-3; fine-tuning runs at 3e-4, a fresh start
at 1e-3. Validation losses, lowest to highest seed:

| Steps | Fine-tuned: *Alice* / Shakespeare | Fresh start: *Alice* | Half old text: *Alice* / Shakespeare |
| --- | --- | --- | --- |
| 0 | 1.982–1.997 / 1.564–1.575 | | |
| 50 | 1.481–1.486 / 1.741–1.780 | 2.541–2.556 | 1.551–1.558 / 1.560–1.582 |
| 500 | 1.341–1.347 / 1.982–2.001 | 1.749–1.792 | 1.379–1.386 / 1.579–1.581 |
| 1,000 | 1.404–1.432 / 2.246–2.273 | 1.520–1.554 | 1.348–1.358 / 1.585–1.594 |

On the CPU a step takes 40.5 ms, so the base takes about 3.5 minutes.

### The node (`journey.ts`)

Kind, requirements, item, weeks, activities and XP (50) are unchanged. The
required step is recorded in three labelled parts: the base (and which model it
is), the second water (fine-tuning against a fresh start, same split and number
of steps), and what was kept and what was lost (the old text measured again).
Five checks: `base`, `adapt`, `kept-lost`, `two-phases` and `paper`. Four
resources: the GPT-2 paper, the Hugging Face course's page with *Transfer
Learning* (new `hfTransfer`, in place of the course's front page), D2L's
*Fine-Tuning* (new `d2lFineTuning`) and `ngLecture`.

### The kit (`content/kits/w2-well.ts`)

- **Setup:** nothing to install. The cell fetches both texts, swaps the signs
  Shakespeare never uses for ones it does, drops the other 65 characters and
  saves `data/alice.txt` (143,777 characters).
- **A download that may fail.** Run for real, the cell fetched Shakespeare but
  not Alice: Project Gutenberg's certificate chains to a newer public root that
  the certificate file read by that Python did not have (`curl` accepted it).
  Verification stays on; the cell says which page to save, and where, and goes
  on once the file is there. Both paths were run.
- **Seven units** over the three steps, a Silver warm-up, five tutor rules.
- **No skimming on Backpropagation Silver.** Everyone who enters holds it, so
  it would say nothing. The one introduction skims on Transformers Silver or on
  the warm-up, and the `loss` prerequisite reads only the tree's own check.
- **Without the trial,** the unit on the base is core and names both ways; a
  mini-GPT marked "not yet" gets the lecture's code as the fallback.

### The prompts

`moonPoolPrompt` and `silverCupPrompt`, used by the widgets in stage 3.

## Stage 3: the generator and the widgets

### A model small enough to check

Fine-tuning a mini-GPT cannot be repeated in CI, so the widgets show a model
that can: a 27 × 27 table of scores (a space and a–z) that predicts the next
letter from the one before, trained by full-batch gradient descent at rate 50.
Its loss depends only on how often each pair occurs, so the repository keeps
the counts, not the books.

- `scripts/well-counts.ts` downloads both texts (or reads saved copies), stops
  if either is not the one counted before (SHA-256), and writes
  `scripts/data/well-counts.json` (20 kB). It needs the network, so CI does not
  run it.
- `scripts/well-data.ts` trains from those counts and writes
  `src/content/wellData.data.ts` in half a second; `check:data` checks it.
- `domain/bigram.ts` holds the arithmetic. Its tests cover the rows' sums, the
  start at ln 27, the gradient against finite differences, a rate of 0, mixing
  by share, and each fact the panels state.

Both texts now go through one folding rule, which drops apostrophes; the
proposal's prototype did so only for *Alice*. The base therefore reads 949,422
letters, not 953,622, and some losses moved by up to 0.014. No conclusion did.

### The Moon Pool

- **Next letter:** guess what follows *q*, *t* or a space, then see the
  probabilities and the loss each letter would cost.
- **Depth:** guess which of five wells has the lowest training loss. The one of
  100 letters has, 1.199, and costs 5.336 on new text, worse than a blind guess
  (3.296); at 949,422 letters the two are 2.315 and 2.327.

### The Silver Cup

- **Pour:** 5,000 letters of *Alice*, step by step, from the trained table and
  from an empty one: 2.274 against 2.649 at step 3, 2.299 against 2.308 at 300.
- **Cup size:** 200, 1,000, 5,000 and 120,919 letters. With 200, every step
  from the trained table makes it worse.
- **Forget:** guess the loss that rises, then mix old text back in. It uses the
  largest cup, not the 5,000 letters of the proposal: there *Alice* keeps
  improving, so the two losses part cleanly.

The panel says where the toy and the mini-GPT differ: the table forgets little
because it holds little, and mixing costs *Alice* something because the table
has no room for both. Both widgets end with a reference and the tutor's prompt,
and record nothing.

## Stage 4: the final art

The previews `docs/proposals/w2-well-art.png`, `w2-well-water.png` and
`w2-well-keeper.png` were approved before the art went into the game.

- **The glade:** great pines close over it and there is no sky, so it does not
  repeat the trial's moonlit clearing. Their boughs are lit along the fringe,
  from below. Wet paving runs in rings round the basin, with puddles and ferns
  in the moss.
- **The well:** the map's basin and crescent arch, ivy on one pier, the moon's
  phases cut in the rim's face.
- **The furniture:** a driftwood shelf with shells and coral; bottles with
  notes in a hollow of rock; a winch under a small roof, its bucket full of
  light; a desk with a coil and a lamp of well water; a flat rock with a
  bollard and the two curves of *Forget* chalked on it; a standing stone cut
  with rings.
- **What moves:** the water ripples and letters rise through it and out of the
  arch (16 frames), while an amber stain spreads and draws back at the mouth of
  the cup's channel, the letters in it only ghosts; the cup drips (8); the
  bottles glint in turn (6); rings spread in the Echo Stone (6).
- **The Well Keeper** (18 × 28): a blue hood, a pale braid, an apron and a coil
  of rope; standing, breathing, blinking and sounding with a marked line. The
  proposal had them hauling a rope, which hung from nothing when drawn.
- **Light:** the water, twice (a wash and a heart), the cup's amber, and the
  small waters of the furniture.

### Checked

- **Automatic:** a new test in `interiors.test.ts`: four animated props, every
  frame of each different, the props at their points' boxes, and four different
  poses of 18 × 28, standing first and last.
- **In the browser:** the room, every station of both widgets and the nine
  points' panels at 1280 × 900, 375 × 812, 812 × 375 and 667 × 375, with no
  console errors. At 667 × 375 the *Depth* table is slightly wider than its
  column and scrolls inside the panel.
