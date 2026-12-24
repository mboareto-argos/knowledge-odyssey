# ADR 0036 — The Hollow of Many Layers interior (w2-hydra)

Status: accepted · all four stages in · 2026-12-24

## Context

`w2-hydra` is the boss of World 02, *The Transformer Titan*. It opens after the
Trial of Attention, so the five required places of the world are done by then;
only the Moonwell, optional, may be missing. It was the last World 02 place
without a room, and activating it on the map opened the fight directly.

The work follows `docs/proposals/w2-hydra-adaptive.md`, approved on 2026-12-23
with decisions D1–D6 as proposed:
- **D1:** *solve* reuses the Reckoning Tablets with World 02 problems;
- **D2:** *analyse* gets a new widget, the Duelling Heads: measured comparisons
  and claims to judge;
- **D3:** the room is *The Hollow of Many Layers*; the map's label and the
  boss's name stay;
- **D4:** the Titan is one large sprite with three heads, and its own mentor;
- **D5:** the block written from memory is checked against
  `nn.TransformerEncoderLayer` with the same weights;
- **D6:** the music of the four new World 02 rooms ships with this one.

It comes in four stages, each checked in the browser and approved before the
next: (1) stage and blockout; (2) content, kit and prompts; (3) the generator
and the widgets; (4) final art and music.

The pattern is the Guardian's (ADR 0022), and its rules hold: the rubric, the
health, the XP, the journal and the save do not change, the node gets no
checks, and nothing new is taught here.

## Stage 1: the stage and the blockout

*The Hollow of Many Layers*, 352 × 224: a cavern under the forest. The Titan's
coils close the north, the cave mouth opens south, and the middle stays clear
for the five root rings, one per criterion.

| Point | Kind | Criterion |
| --- | --- | --- |
| The Transformer Titan | mentor | all, and the fight |
| Shed Scales (`reckoningTablets`) | explorable | solve |
| Duelling Heads (`duellingHeads`) | explorable | analyse |
| Strata Shelf | resources | |
| Questioning Stump | lesson | justify |
| Regrowth Bed | practice | implement |
| Whispering Hollow | english | explain |
| Root Archive | archive | |

- The Titan is an NPC with one large sprite (112 × 80 in the blockout, 124 × 88
  in the final art): the engine draws people of any
  size, so the greeting and the "!" need no new code.
- Having a room is enough for the map to select the node instead of opening the
  fight, and for the panel to offer both.
- The two explorable points say "Nothing is laid out here yet." until stage 3.
  `studyKits.test.ts` records the missing lists and fails once they exist, so
  the exception cannot outlive its reason.
- `art/v2/interiors/hollow.ts` holds a blockout until stage 4
  (`docs/proposals/w2-hydra-blockout.png`). It ignores the room's state: the
  rings and the victory come with the final art.

## Stage 2: the content, the kit and the prompts

- **The node.** The task names the point of the hollow that prepares each
  criterion. The rubric, XP, weeks and prerequisites are unchanged. Four
  resources, links checked on 2026-12-23: the attention paper, now with a kind
  and a note; Xiong et al. on layer-norm placement; D2L's chapter on the block,
  in place of the whole book; and *The Annotated Transformer*, to open only
  after the block passes.
- **One map.** `W2_TITAN` moved from the trial's kit to the Titan's
  (`kits/w2-hydra.ts`), as `W1_GUARDIAN` lives in the Guardian's, and gained
  the point that prepares each criterion. The checks it reads did not change.
- **Fifteen prerequisites**, one per check of the map. The tree and the shrine
  both have a check called `by-hand`, so their ids carry the room's name.
- **Six units**, one on how the Titan judges and one per criterion. The
  Moonwell, optional, appears only in a stretch.

### The proof of a block (`proof`, `BlockProof.tsx`)

The Regrowth Bed shows what the tests expect of `Block(C, h)`, the tests to
copy, and what six broken blocks do to them. It never shows a block. The
reference is `nn.TransformerEncoderLayer(norm_first=True)` holding the
learner's own weights. Run from the kit's own code (Python 3.13, PyTorch 2.16,
CPU, one seed):

| Block | No peek | Gap to the reference | Loss at step 300 |
| --- | --- | --- | --- |
| right | passes | 2.4e-07 | 2.44 |
| no mask | caught | 0.73 | 0.55 |
| softmax on the wrong axis | caught | 0.96 | 2.22 |
| heads split without a transpose | caught | 1.00 | 2.23 |
| scores divided by √C | passes | 0.09 | 2.45 |
| a residual left out | passes | 2.80 | 2.39 |
| post-LN | passes | 0.84 | 2.43 |

A falling loss catches none of them, and the block that reads the future looks
best. That is why the reference is part of the trial and not a suggestion.

### Boss panels fed by the kit

The Guardian's panels had World 01 written into them. Two optional slices now
carry what differs, and the Guardian sets neither, so its prompts stay as they
were (tested):

- `examiner`: how the defence opens (the Titan's examiner invents a budget)
  and which exercise serves *analyse*: a flawed evaluation, or `duelPrompt`,
  where the learner designs a comparison and the tutor looks for what it does
  not control.
- `oral.whole`: what the whole talk explains, for the connecting question.

## Stage 3: the two widgets and their data

### Shed Scales

- The Reckoning Tablets, with this world's problems. `reckoning.ts` keeps what
  every world shares (drawing, parsing, tolerance, marking); a world supplies
  its `Makers`. World 01's stay beside it, and World 02's ten are in
  `transformerProblems.ts`. The Guardian's lists did not move: `--check`
  compares them byte for byte.
- A kit's tablets may carry a `title` and a `subject` for the tutor's prompt.
  Each list must ask every kind the kit names, checked by the schema.
- Every gradient is checked against a central difference as it is drawn, so a
  wrong formula stops the generator.
- The seed, 363, is the first that repeats no answer of a kind across the
  lists and turns exactly one of A, B and C's ReLUs off.

### Duelling Heads

- `scripts/titan_duels.py` trains eleven variants with three seeds: C = 128,
  four heads, four layers, context 128, pre-LN, AdamW at 0.001, 1,000 steps of
  32 windows of tiny Shakespeare. It needs PyTorch and about ten minutes, so
  neither CI nor `check:data` runs it. Its record is
  `scripts/data/titan-duels.json`, and `scripts/titan-data.ts --check` only
  verifies the summary made from it.
- **A duel is won only when the seeds' ranges do not touch**; otherwise it is
  a tie. The rule is stated before the prediction.
- After the numbers, three claims to judge: supported, not supported,
  contradicted. Each duel holds one of each. `duels.test.ts` tests the facts
  the verdicts rest on, so new runs that undo a claim fail there.

| Variant | Mean final loss | Range |
| --- | --- | --- |
| base | 1.741 | 1.737–1.744 |
| no residuals | 3.361 | 3.360–3.362 |
| sinusoidal, as they are | 1.883 | 1.865–1.901 |
| sinusoidal, embeddings × √C | 1.734 | 1.730–1.740 |
| no positions | 1.877 | 1.865–1.886 |
| post-LN | 1.799 | 1.785–1.813 |
| pre-LN at 0.003 | 1.877 | 1.806–1.922 |
| post-LN at 0.003 | 1.722 | 1.717–1.728 |
| one head | 1.724 | 1.719–1.729 |
| wide, 2 × 180 | 1.688 | 1.681–1.693 |
| deep, 8 × 92 | 1.754 | 1.743–1.767 |

The prototype had one head and four in a tie; here one head is lower with
every seed, by 0.017. The claims say it is a small gap. Three seeds separate
large effects well and small ones poorly.

## Stage 4: the final art and the music

The previews `docs/proposals/w2-hydra-art.png` (before), `w2-hydra-victory.png`
(after), `w2-hydra-titan.png` (its poses) and the audio
`game-audio-world2-rooms.m4a` were approved before any of it went into the game.

- **The Titan** (124 × 88): the map's three necks of living root, close: bark
  and moss on the back, pale plates on the belly, a mane of leaves, golden
  eyes. The middle head faces the explorer. Each head speaks in turn, then all
  blink.
- **The hollow:** strata of six earths with stones, fossils and runes in them,
  an arch of root round the Titan's niche, moss on the floor, and fangs of
  stone at the mouth.
- **The rings:** a cut trunk sunk in the floor. A ring is dark, or its rune is
  lit (*Meets the bar*), or the whole ring is (*Strong*), from the last fight.
  The pith lights when all five are at least at the bar.
- **After the victory:** the heads rest on the floor, eyes open; the roof opens
  and World 02's first daylight falls across the rings; the *Attention Core*
  hangs over them. It hangs in the air, so the explorer walks under it.
- **What moves:** the spark between the carved heads (3 frames), the stump's
  lamp (4), the shoots (4), the echo (6), two lanterns (4), and the Core (6).
- The lanterns are new furniture, so their posts are solid: narrow, to keep the
  routes' 3 px of clearance.

### The music of four rooms

In E dorian, each a variation of World 02's motif, written as notes like the
rest (ADR 0032):

| Room | Theme | Character | Floor |
| --- | --- | --- | --- |
| hut | "Word by word", 92 bpm in three, 47 s | a plucked string and a music box | earth |
| trial | "The circle", 65 bpm, 44 s | a slow deep drum; the flute asks, the strings answer; then a choir | stone |
| well | "Under the moon", 59 bpm, 49 s | bells with their echo, the motif at half speed and upside down under it; no pulse | earth |
| Titan | "The sleeping Titan", 112 bpm, 51 s | the fight's chords without its drums, low and slow | earth |

The Titan's fight is now a version of its room's theme, as the Guardian's is:
the same tempo and length, so it takes over at the same point of the loop, and
it is rendered ahead while the room plays. The fight's own notes did not change.
`npx tsx scripts/world2-rooms-preview.ts <out.wav>` writes the preview.

### Checked

- **Automatic:** `interiors.test.ts` (each ring lights on its own in two
  degrees, the victory's look, the poses, the props at their points' boxes),
  `gameSound.test.ts` (each room's theme and floor, the fight rendered ahead)
  and `audio.test.ts` (scale, length, loudness, and that a version is as long
  as the theme it follows).
