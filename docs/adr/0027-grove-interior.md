# ADR 0027 — The Lantern Grove interior (w2-camp)

Status: accepted · in progress (stage 1 of 4) · 2026-12-07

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
