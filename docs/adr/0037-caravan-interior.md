# ADR 0037 — The Caravan Rest interior (w3-camp)

Status: accepted · all four stages in · 2026-12-30

## Context

`w3-camp`, *Talking to Models*, is World 03's checkpoint. It opens after the
Transformer Titan, reviews World 02 and leads to the use of hosted models. It
had no checks, no kit and no room, and its required step asked for temperature
and top-p to be varied on an API, which several current models no longer accept.

The work follows `docs/proposals/w3-camp-adaptive.md`, approved on 2026-12-30
with decisions D1–D6 as proposed:
- **D1:** the learner writes temperature and top-p over their own mini-GPT's
  logits, and reads in the provider's documentation what its API accepts;
- **D2:** the Dice Rug shows real distributions from GPT-2 small, recorded
  offline; the model itself stays out of the repository;
- **D3:** prices on screen are example coins; real prices belong in the
  learner's evidence;
- **D4:** four parts in the same half week;
- **D5:** the Embers review is reused at every checkpoint;
- **D6:** a kit point covers the API key and the spending limit.

It comes in four stages, each checked in the browser and approved before the
next: (1) stage and blockout; (2) content, kit and prompts; (3) the generator
and the widgets; (4) final art and music.

XP, activities, skills, prerequisites and the save do not change. The game
calls no model and never asks for a key.

## Stage 1: the stage and the blockout

*The Caravan Rest*, 384 × 224, the size of World 01's camp: a caravan's camp on
the sand at golden hour. The striped tent closes the north, the fire burns in
the middle, and the trail arrives from the south.

| Point | Kind |
| --- | --- |
| The Caravan Master | mentor |
| The Embers (`emberReview`) | explorable |
| Supply Chest | kit |
| Saddlebags | resources |
| The Toll Scale (`tollScale`) | explorable |
| The Dice Rug (`loadedDice`) | explorable |
| Story Rug | lesson |
| Letter Desk | practice |
| Listening Well | english |
| Road Banner | archive |

- A point whose material does not exist yet says "Nothing is laid out here
  yet." `studyKits.test.ts` records which ones, and fails once their material
  exists, so an exception cannot outlive its reason.
- The room began as a blockout (`docs/proposals/w3-camp-blockout.png`) and
  played World 03's theme until stage 4 brought its art and its own variation.

## Stage 2: content, kit and prompts

- **The node.** *Measure the oracle* is recorded in four labelled parts: World 2
  from memory, the first message, the dice, the long road. Six checks, one per
  part and one for each of the other steps, and four resources with notes. No
  step names a provider, a model or a price.
- **Sampling moved to visible logits.** On 2026-12-30 the documentation of
  several current hosted models asks for temperature and top-p to be left out.
  The learner applies both to logits they can see, and reads what their own
  model's API accepts.
- **The needle test asks for proof.** Three lengths by three positions, ten
  trials each, new facts and new text, a 95% interval per cell, and the cost
  estimated before the 90 calls.
- **The kit** (`content/kits/w3-camp.ts`) prepares access to one model: a
  spending limit first, then the key read from a prompt into an environment
  variable. Its cell prints the names of the variables it finds, never their
  values, and accepts a local runtime instead of a key. `setup.paths` lets a kit
  name its two tabs; the others keep "New setup" and "I already have Python".
- **Seven units**, with sources in World 02 (the uncertainty one in the
  cottage). The warm-up skims only *How much proof is enough*.
- **The Embers are reused** (D5): twelve World 02 cards. `embers.subject` gives
  the tutor's prompt its world and topics, which were fixed to World 1. The
  Lantern Grove keeps its own.
- `domain/caravan.test.ts` recomputes every number the units state: the
  softmaxes, the tokens a conversation sends and the Clopper–Pearson intervals.

## Stage 3: the recorder and the two widgets

- **The scores come from GPT-2 small** (D2; OpenAI's open model, MIT licence).
  `scripts/dice-logits.ts` runs it in plain TypeScript, with no dependency, on
  three beginnings and writes `scripts/data/dice-logits.json`. It needs the
  weights (548 MB) and the vocabulary (1 MB) in a folder outside the
  repository, so neither CI nor `check:data` runs it. Before writing, it must
  reproduce the greedy continuation published in Hugging Face's *How to
  generate text*.
- `scripts/caravan-data.ts` turns the record into `caravanData.data.ts`, with
  `--check` in `check:data`.
- **Every count is over the whole vocabulary**, 50,257 tokens: the cups' sizes,
  the rolls and the chance of "all the others". A short list of candidates
  would have hidden the long tail, which is the main thing the rug shows: with
  a clear favourite at 44.5%, p = 0.9 still keeps 845 tokens.
- **The sentences changed from the proposal.** The model gives "Once upon a"
  only 18% for "time", so the sure one is "The United States of". No beginning
  tried had two clear readings, so the third case became a favourite with a
  long tail.
- **The seed of the rolls was chosen**, among a few, so that no word unfit for
  the room comes up from an unfiltered model's tail. The chances do not depend
  on it.
- **The Toll Scale** only does arithmetic (`domain/toll.ts`): the receipt of a
  conversation, the last turn that fits, three ways to go on, and
  Clopper-Pearson intervals. Prices are example coins, and the screen says so.
- Tests: temperature never changes the order, top-p keeps the smallest group
  that reaches p, each turn's input is the whole history, the intervals match
  their closed form and cover the true rate, and every number in the texts is
  the recorded one.

## Stage 4: final art and music

Both previews were approved before they were integrated
(`docs/proposals/w3-camp-art.png`).

- **The light is a low sun** in the north-east, beside the city of scribes, so
  every shadow in the camp falls long and to the south-west. It is worked out
  from each prop's own shape (`cast`), not drawn by hand. The room keeps its
  daylight (`ambient` 0); the fire is the only light that flickers.
- **The furniture stands on the blockout's boxes**, so the points, the solids
  and the routes did not change. The tent, the cart, the palms and the city are
  behind the north wall and are part of the floor's picture.
- **What moves:** the fire and its sparks (8 frames), two lanterns (6), the
  scale's beam (12), the banner (8), the well's water (6) and the camel, which
  chews, blinks and flicks an ear (10).
- **The Caravan Master** has five pictures: standing, breathing, blinking and
  two strokes of the pen in the account book.
- **Left out of the proposal:** the masts by the fire. The Road Banner already
  marks the stops, and the middle of the camp stays clear to walk.
- **"The oracles' road"** (`camp3`): G mixolydian, 74 bpm, 52 s, on earth
  underfoot. A plucked string alone, then a soft hand drum; the flute sings
  World 03's motif at half its pace, the string answers, and the flute ends on
  the flat seventh, open for the loop to begin again.
- Tests: `interiors.test.ts` (what moves and where it stands, the poses),
  `gameSound.test.ts` (the room's theme and floor) and `audio.test.ts` (scale,
  length, loudness).
