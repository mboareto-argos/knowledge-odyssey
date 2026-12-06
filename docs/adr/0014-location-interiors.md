# ADR 0014 — Location interiors (prototype: the World 01 library)

Status: accepted · 2026-12-03

## Context

The learner wanted to walk into a place and study there, instead of reading a
panel. The rule for the prototype was to evolve the existing game: no
separate engine, no second progress system, no new XP and no API calls to AI
services. Only `w1-library` (Vectors and Matrices) gets an interior now, but
the design must let the other 41 places get one later.

What was already there:
- the map engine: a canvas live view and `HeroController`, which walks the
  explorer along a route;
- the v2 palette and painting kit, the explorer's sprite sheet, and
  `lightScene` for point lights;
- a journal-based store, whose `recordActivity` is the only way to earn XP;
- the place panel's `Activity` row, with the evidence form.

## Decision

### Interiors are data, apart from what is studied

`src/content/interiors.ts` (Zod) defines an interior:
- its size and art key;
- the spawn point and the exit (the doormat);
- solid rectangles;
- NPCs, each with a sprite key and a greeting;
- interactive points, each with a kind, a label, a hint, the box of the
  object and the spot where the explorer stands to use it.

The six point kinds each show part of the place's node from `journey.ts`:

| Kind | Point | What it shows |
| --- | --- | --- |
| mentor | The Scholar | Greeting, objective, steps with progress, completion and mastery criteria, Start mission |
| resources | Bookshelf | The node's resources, each with its type, a note and an official link (new tab), or "pending" when there is no link |
| lesson | Study Desk | A lesson prompt for ChatGPT, Gemini or Claude, built from the node and the chosen step (by default the next step without evidence); Copy and Open buttons |
| practice | Practice Table | The node's steps except English, using the map's `Activity` row; criterion: completion for required steps, mastery for the others |
| archive | Knowledge Archive | Evidence recorded here, attempt history, and the skills taught here with their level and what the next level asks |
| english | English Corner | The node's English step (recordable) and a speaking-practice prompt |

No pedagogical text lives in the interior. A test checks that no step task
and no link appears in an interior. The only text written for the interior
is the Scholar's greeting, which is dialogue.

(Amended for the camp.) Two more point kinds read study material that lives
outside the interior, in `src/content/studyKits.ts` (Zod-validated, by place;
since 2026-12-06 one file per place in `src/content/kits/`, see below):
`kit` (a setup kit) and `explorable` (one named widget: `learningLoop` or
`labelSorter`). An interior may also list a suggested `route` of point ids.
What a learner does at these points — checkboxes, the loop's `w`, sorter
answers, word-card drafts — is visit state held by the room: it survives
switching panels, is dropped on leaving, is never saved and earns no XP.
The Archive also lists **Where the trail leads**: the places whose
prerequisites include this one, from the journey graph. The interior UI lives
in `src/app/interior/`. A prop may carry animation `frames` (with `frameMs`),
each lit once when the room opens, and the art may name `flicker` lights: a
faint additive glow that wavers over the lit scene without relighting it (the
camp's fire). Both stay still under `prefers-reduced-motion`.

### Other content

- **Resources:** gained an optional `kind` and `note`, and the limit is now
  four per place.
  - The library now lists: 3Blue1Brown Essence of Linear Algebra, Mathematics
    for Machine Learning, the D2L linear-algebra section and the NumPy
    beginners' guide.
  - Every URL was checked on 2026-12-03.
- **Assistants** (`src/content/assistants.ts`):
  - each has its official address and its own style lines;
  - the file also holds the shared teaching rules, the per-step teaching
    modes and the English coach.
- **Learner** (`src/content/learner.ts`): the profile the prompts introduce.
- **Prompt builder** (`src/domain/prompts.ts`): pure functions that build the
  prompts. The app only copies a prompt (Clipboard API, with a fallback for
  plain-http phones) and opens the assistant. The learner signs in, pastes
  and sends it.

### Engine: reuse the explorer, add a small room view

- **`engine/interiorNav.ts`:**
  - where the explorer's feet can stand;
  - sliding along walls;
  - a 4 px grid route around furniture for clicks and taps;
  - the point in reach.
- **`HeroController` gained `steer` and `halt`.** Keys move the explorer
  directly and the walk cycle keeps playing. Clicked routes use the existing
  `walk`.
- **`engine/interiorView.ts`:**
  - draws the room's floor and walls, baked and lit once with `lightScene`;
    tall furniture (counter, stacks, cart, catalogue, reading nook) comes as
    separate lit props, each with the floor line it stands on, and is sorted
    with the people and the explorer by that line, so the explorer can walk
    behind a bookcase;
  - draws the rings after every sprite, so furniture never hides them;
  - draws a gold ring on the point in reach or open, and a "!" over the
    mentor until greeted;
  - shows the point's name in an HTML tag, so it stays legible;
  - the room scales by whole numbers, never below 2×; when it does not fit,
    the camera follows the explorer. (Amended for the camp, which is 384 px
    wide: the earlier rule fell back to 1× between 640 and 767 px.)
- **Art (`art/v2/interiors/`):**
  - the library is painted with the v2 palette and kit, and reads as a
    library rather than a classroom: two tiers of wall shelves with a gallery
    and a rolling ladder, a rose window, the Scholar behind a librarian's
    counter at the end of a runner, freestanding stacks either side of the
    aisle, a reading carrel with a green banker's lamp, a map table (the
    practice point) instead of a chalkboard, a card catalogue, a book cart and
    a reading nook with a wingback chair;
  - the interactive furniture is drawn at the points' boxes, so the data and
    the art line up;
  - the Scholar is an original 18×28 sprite with idle frames: breathing,
    blinking and turning a page.

### Controls

- WASD or the arrow keys walk.
- E, Enter or Space uses the point in reach.
- Clicking or tapping a point walks there and uses it; elsewhere, the
  explorer walks to the spot.
- The bottom dock lists every point as a button (icons only on narrow
  phones). It works by keyboard and screen reader, and needs no hover.
- Esc closes the open panel, or leaves.
- "Back to the map" or stepping onto the doormat leaves.

### Navigation

- The store holds `interior` (a place id).
- `enterInterior` refuses a locked place or a place without an interior.
- While inside:
  - the map stays mounted and paused, the same way it is under the boss
    fight;
  - the map's panel is hidden;
  - map shortcuts wait.
- Leaving fades out and shows the map exactly as it was: same view, camera,
  explorer and selected place.
- Loading another progress (demo, import, reset) leaves the interior.
- Where the explorer stands inside is not saved. Every interior starts at
  the door.

## Consequences

- To add an interior, write a definition in `interiors.ts`, a room painter
  in `art/v2/interiors/`, and NPC sprites if needed. The panels, prompts and
  recording are shared.
- Evidence recorded inside is the same journal event as on the map, so
  saving, merging, exporting and the HUD work unchanged.
- Known limits of the prototype:
  - one interior;
  - no personal notes beyond evidence, since the journal has no note event;
  - the Scholar's dialogue is a fixed greeting;
  - no gamepad;
  - claude.ai refuses automated checks (HTTP 403), so its address was checked
    by hand as the official one.

## Update — one file per place (2026-12-06)

By the end of World 01, `src/content/studyKits.ts` held the schema and seven
places' kits in 1,636 lines. With World 02 it would have doubled. It is now
split, with no change to any kit (the kits serialise to the same JSON, byte
for byte):

- `src/content/kits/schema.ts`: the Zod schema and its types, and `PlaceKit`
  (a place id and its kit);
- `src/content/kits/shared.ts`: what several kits read: a sign from each
  World 01 place (its evidence or a check), the skill levels, the camp's six
  measurements and the CC BY licence;
- `src/content/kits/<place id>.ts`, for example `w1-camp.ts`: one place's kit,
  exported as `PLACE_KIT`. "Ready for the Guardian?" (`W1_GUARDIAN`) stays in
  the Guardian's file and the yard imports it from there;
- `src/content/studyKits.ts`: the entry point. It re-exports the schema, lists
  `PLACE_KITS` in journey order and builds `STUDY_KITS` and `studyKit()`, so no
  import elsewhere changed.

A test finds the place files on disk. It checks that each file is named after
the place its kit belongs to, and that `STUDY_KITS` holds every file and only
those. A new place adds its file and one line to `PLACE_KITS`.
