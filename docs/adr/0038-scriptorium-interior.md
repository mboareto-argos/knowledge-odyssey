# 0038 — The Scriptorium: World 03's prompts, schemas and tools

Status: accepted · all four stages in · 2026-12-30
Proposal: [w3-scriptorium-adaptive.md](../proposals/w3-scriptorium-adaptive.md) (approved, decisions D1 to D6)

## Context

`w3-scriptorium` is World 03's first main place: from a loose conversation to a
part of a program. Its guided step told the learner to improve a prompt on the
same 20 examples that then gave its score, which picks the luckiest prompt. It
suggested real invoices and tickets, against the Caravan Rest's rule about
client data. Untrusted content, least privilege and human approval were absent.

## Decision

One room, *The Scriptorium*, built in the usual four stages and one pull
request: (1) stage and blockout; (2) content, kit and prompts; (3) the
generator and the widgets; (4) final art and music.

- **A sealed half** (D1): 40 examples, 20 to work with and 20 opened once.
- **Three widgets** (D2), one for each subject of the place: prompts, schemas
  and tools.
- **The mask uses GPT-2 small** (D3), recorded offline as in ADR 0037.
- **No identifiable data** (D4), and **one hidden instruction** to trace, against
  the learner's own code only (D5).

XP, activities, skills, prerequisites, weeks and the save do not change. The
game calls no model and never asks for a key.

## Stage 1: the stage and the blockout

384 × 224, the size of the Caravan Rest, for its ten points. It is the hall
inside the domed building on the map: three arches open to the golden sky, the
dome's light in a circle on the floor, and a rill of water in two arms. The
Great Library is dark, wooden and full of finished books; here everything is
still being written.

| Point | Kind |
| --- | --- |
| The Master Scribe | mentor |
| Ink Cabinet | kit |
| Scroll Wall | resources |
| Lectern | lesson |
| The Proof Desk (`proofDesk`) | explorable |
| The Stencil Press (`stencilPress`) | explorable |
| The Courier's Window (`courierWindow`) | explorable |
| Copying Bench | practice |
| Speaking Niche | english |
| Great Ledger | archive |

- **The window is the idea of the room.** The scribe never leaves the hall: it
  asks in writing, and the learner decides who is sent. A tool call is the same.
- The rill's arms are solid, with a way across in the middle and round each end.
- Two scribes at work are scenery, with solid desks and nothing to open.
- `studyKits.test.ts` lists the points whose material is still to come, and
  fails once it exists, so an exception cannot outlive its reason.
- `art/v2/interiors/scriptorium.ts` holds a blockout until stage 4
  (`docs/proposals/w3-scriptorium-blockout.png`). The room plays World 03's
  theme until its own variation comes with the final art.

## Stage 2: the content and the kit

- **The guided step** has two parts. *The test set*: 40 examples, 20 of them
  sealed, at least 4 in each half without a value, and the rule for a right
  answer written first. *The prompt log*: at least five versions with their
  reasons, scores, fixes and breaks; the seal opened once and reported with its
  interval.
- **The independent step** has two parts. *The form*: a schema, validated again
  in the learner's code, with broken, wrong and invented answers counted apart.
  *The errands*: the loop by hand, two tools, limits, and three traces.
- Six checks, eight units, six prerequisites read from the Caravan Rest first,
  and a gold warm-up that skims two units.
- **Four resources, not five.** The journey allows four per place. The paper on
  formatting moved to the Ink Cabinet, as the challenge of the unit on
  instructions.
- **The Ink Cabinet's cell shows a valid lie.** Four answers go through a
  validator; one has the wrong city and passes. It calls no model, reads no
  key, and looks for the sealed file without opening it. JupyterLab already
  brings `jsonschema`.
- The kit slices of the widgets are `drafts`, `stencil` and `courier`: `proof`
  already belongs to the Titan.

## Stage 3: the generator and the widgets

- **One GPT-2 for two records.** Its code moved from `dice-logits.ts` to
  `scripts/lib/gpt2.ts`; the Dice Rug's record came out identical.
  `stencil-logits.ts` records two letters, and `scriptorium-data.ts --check`
  keeps the game's copy in step. Neither CI nor the game runs a model.
- **`domain/prompting.ts`** holds the sums: the sign test, the best of many, a
  mask over chances, and tries and steps that multiply.
- **Every question comes before its numbers**, and every number in a sentence is
  tested against the sums or the record.
- **The Proof Desk**: two versions example by example, the best of ten, and which
  of three reports may be published.
- **The Stencil Press**: with the form, "Rome" goes from 1.0% to 86.4%; on a
  letter with no city the form makes the model write one; "unknown" gets only
  4.1%. The panel says that GPT-2 follows no instructions. Then six answers and
  the first net that can catch each. A test runs the four nets on all six. An
  invented city is caught by a rule (it is not in the letter), so the answer
  that only the test set catches uses a city that the letter does name.
- **The Courier's Window**: eight calls in an invented shop, each with one ruling
  that can be defended from what the panel shows.
- The three share a frame, `app/interior/stations.tsx`. The earlier widgets
  keep their own.

## Stage 4: final art and music

Both previews were approved before they were integrated
(`docs/proposals/w3-scriptorium-art.png`).

- **Day, stone and tile**, so that the hall is not the Great Library again:
  light sandstone, lagoon tiles, three striped arches open to the golden city.
  Their light lies on the floor in the shape of an arch. The room keeps its
  daylight (`ambient` 0) and nothing flickers.
- **The furniture stands on the blockout's boxes**, so the points, the solids
  and the routes did not change. The arches, the city and the star of tiles
  under the dome are part of the floor's picture.
- **What moves:** the press (12 frames, and the sheet is inked only after the
  plate comes down), two scribes writing (8), a hanging scroll (8), the two arms
  of water (8), the pigeon at the window (6) and the dust in the light (12). The
  dust has no outline and is drawn behind whoever walks through it.
- **The Master Scribe** has six pictures: standing, breathing, blinking, and the
  seal raised, pressed and lifted from its mark.
- **"The copyists' canon"** (`scriptorium3`): G mixolydian, 78 bpm, 49 s, on
  stone underfoot. The harpsichord writes World 03's motif and a plucked string
  copies it a bar later, ten steps lower: of the delays and steps tried, one of
  those that clash least. A dull knock seals every fourth bar; it was made
  softer than in the preview, because it peaked above the limit at the tests'
  sample rate.
- Tests: `interiors.test.ts` (what moves and where it stands, the poses),
  `gameSound.test.ts` (the room's theme and floor) and `audio.test.ts` (scale,
  length, loudness).
