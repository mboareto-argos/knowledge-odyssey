# ADR 0033 — The Hermit's Toadstool interior (w2-hut)

Status: accepted · implemented (stages 1–4) · 2026-12-21

## Context

`w2-hut` ("Tokens and Embeddings", one week) is World 02's side place, and the
first of the four World 02 places still without a room (hut, trial, well,
hydra). The user chose on 2026-12-21 to finish World 02 before starting the
rooms of Worlds 3–6. The node had no interior, no study kit and no checks; its
guided step held three deliverables of different kinds in one, and its
resources were minbpe and the whole Hugging Face LLM course. The hut opens
after the shrine, like the tree, so it may come before the tree and cannot
count on PyTorch.

The work follows `docs/proposals/w2-hut-adaptive.md` (approved 2026-12-21:
two widgets, the guided step in three parts, a kit point with tiktoken and
gensim, GloVe 50 for the real vectors, a toy space with named dimensions in
the Spore Field, minbpe with a note plus the course's BPE page and D2L's
*Word Similarity and Analogy* by section title, the Word-Weaver as mentor, and
the room keeping World 02's map theme until the four new rooms get their
variations together), in four stages, each checked in the browser and
approved before the next:

1. stage and blockout;
2. node content in parts, kit (with the setup) and prompts;
3. the generator and the widgets (the Merge Loom and the Spore Field);
4. final art and closing.

The rules stay those of ADR 0014–0029:
- evolve the existing game;
- no second progress system, no new XP, no save change;
- no change to skills, node prerequisites, items, the Guardian or the
  Transformer Titan's requirements;
- nothing sent to AI services, nothing trained inside the game;
- the other rooms unchanged: content, art, IDs and positions.

## Stage 1: the stage and the blockout

### The stage (`interiors.ts`)

*The Hermit's Toadstool*, the name the World 02 map already gives the place,
320 × 208, the size of the cottage, World 01's side room: the inside of a
giant mushroom. The gills close the north; the great loom stands against them,
solid, with the Word-Weaver in front of it, and a round rug fills the middle
from the loom to the door in the south (the exit, with the spawn just inside
it).

- **Nine points,** one of every kind, the kit included, and two explorable:

  | Point | Kind | Where |
  | --- | --- | --- |
  | The Word-Weaver | mentor | in front of the great loom |
  | The Merge Loom (`mergeLoom`) | explorable | the left side, a hanging frame |
  | The Spore Field (`sporeField`) | explorable | the right side, a bed of moss |
  | Shelf of Spools | resources | a niche in the north wall, left |
  | Mushroom Desk | lesson | front right |
  | Pattern Board | practice | front right corner |
  | The Listening Horn | english | a niche in the north wall, right |
  | Thread Basket | archive | front left corner |
  | Spore Satchel | kit | front left |

- **A kit point, the Spore Satchel.** Its setup (stage 2) reuses the `setup`
  schema of the World 01 camp's Outfitter's Table: the same environment, with
  `tiktoken` and `gensim` added, and a validation cell. Until stage 2 the
  point opens the shared "Nothing is laid out here yet." panel, and the kit
  test exempts this one point, with a note, until its setup arrives.
- **A suggested route** through every point but the mentor, the kit first:
  Spore Satchel → Merge Loom → Shelf of Spools → Mushroom Desk → Spore Field →
  Pattern Board → Listening Horn → Thread Basket. The GloVe vectors are a
  download of about 66 MB, which can run while the BPE is written.
- **The Word-Weaver** greets in three lines: *"Welcome, traveller. Mind the
  spores. Every word here is woven from smaller threads."*, *"I count every
  pair before I tie a knot. The commonest pair always wins."* and *"A word I
  have never seen still falls apart into threads I know."*
- **`WIDGETS` gains `mergeLoom` and `sporeField`.** They get their material in
  stage 3; until then both open "Nothing is laid out here yet.".
- The node itself is unchanged in this stage.

### The blockout (`art/v2/interiors/hut.ts`)

Flat colours only, to check the composition in the game before the final art:
cream gills fanning out over the dark underside of the cap, the stem's pale
flesh for the side and south walls, packed earth and a round rug woven in rings
of wheat, crimson and teal. The great loom is a wooden frame with an amber warp
and a crimson cloth growing at its foot. Each piece of furniture is drawn at its
point's box: the Shelf of Spools as three shelves of coloured spools in a
niche, the Listening Horn as a brass horn in the other, the Merge Loom as a
hanging frame where thin amber threads come in and leave as wider ribbons, the
Spore Field as a bed of moss with three clusters of cyan spores over it and one
grey stray, the Thread Basket as a wicker basket of balls of thread, the Spore
Satchel as a bench with a satchel and three glowing jars, the Mushroom Desk as a
small toadstool with an open book, and the Pattern Board as an easel with a grid.
A warm lamp over the rug, a glow at the loom and the spores' cold light. The
Word-Weaver is an 18 × 28 stand-in (a toadstool cap, a long white beard, a
tunic of coloured threads and a spool) that stands and blinks; stage 4 brings
four poses.

`docs/proposals/w2-hut-blockout.png` is the blockout as the game composes it
(`scripts/interior-preview.ts w2-hut`).

### Checked

- **Automatic:** the interiors test now also checks the hut's name, size,
  nine points and their kinds (the kit among them), the two widgets, the NPC,
  the route with the kit first, that its node is a side place, that the great
  loom is solid and that the way from the door to the Word-Weaver is open; the
  hut joins the route test. The shared tests hold for the new room unchanged:
  each point in reach only at its own stand and none at the door; every route
  from the door with 3 px of clearance; no closed pocket of floor; furniture
  standing on solid rows; no objectives, tasks or links in the interior. 713
  tests, `tsc -b`, `vite build`, `check:data` and the 29 smoke tests.
- **In the browser,** with the mid-journey demo (which leaves the shrine in
  progress, so the hut was opened after the demo bar's *Complete current
  place*): inside, the dock lists the nine points, the Word-Weaver says the
  first line, the Pattern Board shows the node's steps, the Thread Basket the
  two skills taught here, and the Merge Loom, the Spore Field and the Spore
  Satchel each open "Nothing is laid out here yet.". On desktop and on phones
  (375 × 812, 812 × 375, 667 × 375) the room, the HUD and the dock fit with no
  sideways scroll, and the camera follows the explorer. No console errors. The
  real progress was restored afterwards and the viewport set back to desktop.

## Stage 2: the content in parts, the kit and the prompts

### gensim out, NumPy in

The approved proposal read the GloVe vectors with `gensim`. Checked on
2026-12-21: `gensim` 4.4.0 publishes wheels up to Python 3.13 and fails to
build from source on 3.15 (and has no wheel for 3.14), while the journey's
environment only asks for Python 3.11 or newer. The proposal named the way
out among its risks, and it is taken: the kit adds only `tiktoken`, downloads
gensim-data's own file of the same vectors (`glove-wiki-gigaword-50.gz`,
69,182,535 bytes, PDDL) and reads it with NumPy. On Python 3.15 with NumPy 2.5
the validation cell ran in about 8 seconds and gave (400000, 50) and the
neighbours of "word": phrase, meaning, words. The Stanford GloVe page did not
answer from here, so the kit links gensim-data's page instead.

### The node (`journey.ts`)

Kind, requirement (`w2-shrine`), weeks (1), activities and XP (50) are
unchanged, and the hut is still required before the trial. Only the text of
the steps, the completion line, the resources and the checks are new.

- **Build a tokenizer** (guided) is recorded in three labelled parts: (1) your
  own BPE, after minbpe's BasicTokenizer and the course's BPE page, with its
  first 10 merges and a round trip on unseen text with Portuguese and an
  emoji; (2) against tiktoken's `o200k_base` on English, Portuguese and code,
  in tokens per word; (3) a space of meaning: the GloVe 50 vectors read with
  NumPy, five words' neighbours by cosine, one analogy that works and one that
  fails with the question's words left out, and one cosine by hand.
- **Recall the pipeline** now names the path: bytes, tokens, ids, rows of the
  embedding table.
- **Listen and summarise** names *Let's build the GPT Tokenizer* and asks for
  about twenty minutes of it, with the minutes given: the video is over two
  hours.
- **Checks:** `bpe`, `production` and `embeddings` (one per part), `pipeline`
  and `summary`.
- **Resources:** minbpe with a note (write `BasicTokenizer` first, then compare
  with `basic.py`; `regex.py` is Part 2's split), the Hugging Face course's
  *Byte-Pair Encoding tokenization* page (new `hfBpe`) and Dive into Deep
  Learning's *Word Similarity and Analogy* by section title (new
  `d2lAnalogy`). The whole course (`hfLlm`) leaves this node; other nodes keep
  it.

### The kit (`content/kits/w2-hut.ts`)

- **Setup:** activate the journey's environment, `python -m pip install
  tiktoken`, start JupyterLab and run `00-toadstool.ipynb`'s validation cell;
  the existing path checks `tiktoken` and `numpy` and installs only what is
  missing. The cell prints the versions, encodes and decodes "hello world"
  with `o200k_base`, downloads the vectors once into `data/`, loads them with
  NumPy and prints the three nearest words to "word".
- **Prerequisites:** `numpy` (the library's NumPy check), `matmul` (the
  shrine's forward pass, then the library's by hand) and `similarity` (the
  library's dot product and distance), each falling back to Linear Algebra
  Silver.
- **Eight units:** text is bytes, count and merge (the Merge Loom's corpus,
  129 symbols to 47 in eight merges, ties to the pair met first), encode and
  decode, split first, the price of a language, the table, near and far (real
  GloVe numbers: king − man + woman is nearest to king itself, 0.885, before
  queen, 0.852, unless the question's words are left out) and from string to
  vector, the review.
- **Warm-up:** four questions at Linear Algebra Gold (bytes of "ação", the
  commonest pair in "aaab", a cosine, the size of a table); all four right
  skim only *near and far*.
- **Tutor rules:** lead, never hand over code; predict before revealing; a
  round trip on unseen text; the same text and tokens per word; the question's
  words left out of every analogy.

### The prompts (`domain/prompts.ts`)

`mergeLoomPrompt` (bytes, merges by hand with their counts and ties, a new
word encoded and decoded) and `sporeFieldPrompt` (cosine against dot product
by hand, a row picked by an id, an analogy with and without the question's
words). The widgets use them in stage 3. `partReviewPrompt` and the kit's
setup help are reused.

### Checked

- **Automatic:** a new `domain/hut.test.ts` checks the node (kind,
  requirement, the trial's need of it, weeks, steps, 50 XP), the five checks
  and their parts, the text of the steps (no gensim), the three resources, a
  part check refused when its part is missing, that marks earn nothing, the
  eight units and that every prerequisite is read, the Gold warm-up skimming
  only *near and far*, two reinforcements (a weak dot product, a weak forward
  pass), the kit's command (tiktoken only, no gensim or torch), its cell, its
  setup help, the tutor rules in the lesson, a part review per part and the
  two prompts. The kit test no longer exempts the Spore Satchel. 729 tests,
  `tsc -b`, `vite build`, `check:data` and the 29 smoke tests.
- **In the browser,** with the mid-journey demo and *Complete current place*:
  the Spore Satchel shows the kit with its four steps per system and the cell,
  the Shelf of Spools the three resources, the Mushroom Desk the lesson with
  both steps, the Pattern Board the three parts, and the Word-Weaver, after
  the three lines, the steps, the warm-up, what the library's checks say and
  the route of eight units. On 375 × 812 the cell scrolls inside its own box
  and the page never sideways; 812 × 375 and 667 × 375 fit. No console
  errors. The real progress was restored and the viewport set back to
  desktop.

## Stage 3: the generator and the two widgets

### `domain/tokens.ts` and `scripts/hut-data.ts`

Pure functions: UTF-8 bytes; pair counts over weighted sequences in the order
the counting meets them; `mergePair` left to right; `train` up to n merges
(stopping when no pair appears twice) with each merge's count, the pairs that
tied with it and the tokens left; `encode` (the merges in the order learned),
`decode`; GPT-2's split without its English contractions; `dot`, `cosine`,
a one-hot row times the table, `rank` with words left out, and `analogy`.
Ties follow minbpe's `max(stats, key=stats.get)`: the pair met first wins.

`scripts/hut-data.ts` writes `content/hutData.data.ts` (8 KB) and is in
`check:data`. Every number is an integer or rounded to four places, so
`--check` compares the text exactly. It holds the three byte strings, the
corpus and its eight merges with every word's tokens after each, the four
encodings, the sentence's first four merges as running text and within the
split, and the toy table with each word's neighbours by both measures and the
two analogies with and without their own words.

One sentence of the proposal's plan was wrong: a merge does not shorten the
text by the pair's count but by the replacements it makes, left to right,
which are fewer when a pair overlaps itself ("aaa" counts aa twice and merges
it once). The kit already said so; the tests check both: on the corpus no
pair overlaps, so each merge removes exactly its count.

### The widgets

- **The Merge Loom** (`MergeLoom.tsx`): *Bytes* asks how many bytes "word",
  "ação" and the mushroom take, then reveals them; *Merges* shows the six words
  as chips, asks for the next pair and pulls the loom, saying the count and
  the pairs that tied, and keeps a table of the merges; *Encode* reveals the
  four new words one by one; *Split first* switches the sentence between
  running text (the fourth merge is "the␣w") and the split's pieces (no
  token crosses a word gap). Spaces are shown as ␣; at most three tied pairs
  are named.
- **The Spore Field** (`SporeField.tsx`): every station says the dimensions
  are a toy's and have names only here. *Lookup* picks a row by id and shows
  one-hot · E; *Near* asks which word is nearest before ranking by cosine or
  by dot product, and says when the two disagree; *Analogy* shows b − a + c
  with a switch to leave the question's words out, and the fragile line when
  the nearest is one of them.
- Both end with the reference, the tutor prompt of stage 2 and the line that
  nothing is recorded. Their slices (`loom`, `spores`) are kept for the visit
  only, and the kit schema gains `Loom` and `Spores`.

### Checked

- **Automatic:** `domain/tokens.test.ts` (17 tests): the bytes, the eight
  merges with counts, ties and tokens, the corpus after them, the four
  encodings, a different result with the merges out of order, "the w" fourth
  without the split and no space after a letter with it, and as properties
  over 300 seeded texts with accents and emojis: the round trip, the split
  joining back, each merge removing exactly its replacements (never more than
  its count), scaling never changing a cosine; the neighbours, dot products
  and both analogies of §8.2. `hut.test.ts` adds the stations, that the kit
  shows the data file, that the file is what the generator writes, the
  proposal's numbers in it and the kit texts that quote them. 750 tests,
  `tsc -b`, `vite build`, `check:data` and the 29 smoke tests.
- **In the browser** (mid-journey demo): every station of both widgets,
  guessing, pulling all eight merges, encoding the four words, switching the
  split, ranking lantern both ways and both analogies with and without their
  words; the numbers match the proposal. 375 × 812 with no sideways scroll on
  any station, 812 × 375 and 667 × 375 fit, no console errors; the real
  progress restored and the viewport set back to desktop.

## Stage 4: the final art

The previews `docs/proposals/w2-hut-art.png` and `w2-hut-wordweaver.png` were
approved before the art went into the game.

- **The cap:** gills fanning out from the stem overhead, cream, each lit on its
  left face and shadowed on its right, deeper toward the stem and lighter at
  the rim, where a band of cap flesh closes them. Two mushroom lamps hang from
  them.
- **The niches:** arched, in the gill wall. The Shelf of Spools holds spools on
  three shelves (one gap, one loose thread); the Listening Horn is a brass bell
  in rings, its tube curling down to a small box.
- **Walls and floor:** the stem's flesh with fibres running up, a round-topped
  door onto grass; packed earth from smooth noise, darker at the walls, with
  pebbles and small toadstools at their foot; the rug woven in six rings with
  a stitch, a ring of crimson diamonds and tassels at both ends.
- **The furniture:** a woven basket under four yarn balls with a thread
  trailing to the floor; a leather satchel with a brass buckle beside three
  vials of spores, one glowing; a toadstool for a desk with an open book and a
  candle; an easel holding a cloth of tokens whose runs of one colour grow
  longer row by row, like the merges.
- **What moves:** the great loom's shuttle crosses the warp leaving a bright
  thread (8 frames); a knot of amber lights a pair of threads on the Merge
  Loom, then their band (8); the spores rise and fade in three clusters, with a
  violet stray (10); the candle's flame moves (4) and its light flickers.
- **The Word-Weaver** (18 × 28): a spotted toadstool cap, a long white beard, a
  teal robe with threads of every colour, a belt of spools; standing,
  breathing, blinking and weaving, the spool raised and an amber thread
  running down to the other hand.
- **Light:** the two lamps, a warm glow on the great loom and the Merge Loom,
  the spores' cyan and the candle; the room a step darker, tinted warm.

### Checked

- **Automatic:** a new test in `interiors.test.ts`: four animated props, every
  frame of each different, three of them at their points and the great loom
  behind the Word-Weaver, one flickering light, the room a step darker, and
  four different poses of 18 × 28, standing first and last. The shuttle first
  went back and forth, repeating frames; it now crosses once. 751 tests,
  `tsc -b`, `vite build`, `check:data` and the 29 smoke tests.
- **In the browser** (mid-journey demo): the room as previewed, the Word-Weaver
  weaving, the spores and the knot moving between two captures, the Spore Field
  opening over the art; 375 × 812, 812 × 375 and 667 × 375 with no sideways
  scroll, no console errors; the real progress restored and the viewport set
  back to desktop.
