# ADR 0030 — The opening: title, prologue, name and guide

Status: accepted · implemented (stages 1–4) · 2026-12-07

## Context

The game opened straight on the overworld: no title, no name asked for, no
word on what the journey is or how the save works. The person studying with
it starts at the first camp without the story that ties the worlds together
or the one rule that matters (only recorded evidence counts), and without
knowing that the save lives in one browser.

The work follows `docs/proposals/opening.md` (approved 2026-12-07 with the
recommended options: the title on every launch, a narrator called the
Chronicler, the name only, six prologue panels, a map tour plus a first-room
tour, a Guide tab, no study rhythm asked for), in four stages, each checked
in the browser and approved before the next:

1. the title and the flow (provisional art, the prologue on one panel);
2. the six prologue panels in blockout, the text typed letter by letter, Skip;
3. the tour (six steps on the map, three in the first room) and the guide's nine pages;
4. final art: the title vista, the six scenes, the Chronicler, the guide's icons.

## Decision

### The flow is a small state machine over the map

`src/app/opening/flow.ts` holds the steps — `title`, `confirm`, `prologue`
(`replay` or not), `name`, `written`, `guide` — and a pure `openingNext`. The
store keeps `opening` (the step, or `null` once the map takes over) and runs
the side effects in `openingDo`: New journey over progress resets only after
its confirmation, and the prologue, once seen, is remembered.

- **The title on every launch.** `opening` starts at the title; nothing
  persisted skips it. A demo does: `loadDemo` and the demo controls close it.
- **Progress** is a journal with events or a name other than the default
  (`hasProgress`). With progress, *Continue* shows the name, the level, the
  world, the current place and when the save was last written, and takes the
  focus, so Enter goes straight to the map. Without it, *New journey* does.
- **New journey over progress** asks first: export a copy, then type
  `start over`, the Save menu's own word. Confirmed, it runs the existing
  `resetProgress`, puts the name back to the default and forgets the prologue.
- **The name** goes through `rename` (spaces collapsed, at most 20 letters,
  empty becomes *Explorer*). It is not a journal event and pays no XP. The
  Chronicler confirms it with the level's title: *"Then it is written: Ana,
  Curious Mind, level 1."*
- **Import** opens the Save menu's own dialog over the title; an imported
  save turns the title's first button into *Continue*.
- **The guide** has, in stage 1, the three pages a first day needs: the
  journey, a place, and the save (export it to keep a copy). Its numbers come
  from the journey and `LEARNER`, so they follow the content.

### Words in content, the save untouched

The tagline, the six prologue panels (scene and text), the name question and
the guide's pages live in `src/content/opening.ts`. Stage 1 shows the first
five panels on one card before the name, and the sixth after it; stage 2
gives each its own scene.

The opening keeps its state in the preferences, beside *Map only*:
`prologueSeen` (stage 3 adds the two tours). The save format and its version
(4) do not change.

### Over the game, not instead of it

The opening is a full-screen dialog portalled to the body. The game under it
is `inert` (a `display: contents` wrapper, so the layout is unchanged): no
focus, no clicks, the map paused, and the keyboard shortcuts (H, the hotbar)
wait. The Save dialog sits above it, and in development the demo bar too,
now portalled to the body.

The footer shows the version, defined from `package.json` at build time
(`__APP_VERSION__`), and where the progress is kept.

## Stage 2 — the prologue in six panels

Each panel is a 320 × 180 scene (`src/art/v2/opening/prologue.ts`), drawn at
the largest whole scale the screen allows, looping 48 frames at 150 ms (7.2 s), each part on its own beat — a flame every other frame, a breath every twelve.
The blockout (repainted in stage 4, below) reused the map's own painters: the six landmarks (half size and
in silhouette beyond the gate's mist; lit, each on its world's ground, in the
sweep), the six bosses in silhouette with their eyes opening one by one, the
explorer from behind before three screens of scrolling logs, a first
Chronicler (18 × 28) beside a journal that writes itself a line a frame, and
the explorer walking up the road to the camp's fire.
`scripts/opening-preview.ts` renders all six to one PNG
(`docs/proposals/opening-prologue-blockout.png`).

- **Reading** (`src/app/opening/reading.ts`, pure): each line is typed a
  letter at a time, about 35 a second. A press — a tap or click anywhere,
  Enter or Space on *Next* — completes the line; on a complete line it goes
  on. The letters follow the clock rather than the count of timer ticks, so a
  throttled timer only types in bigger steps.
- **Skip** sits in the controls, beside *Next* and the panel count (*3 / 6*);
  Escape does the same.
- **The order**: a new journey reads panels 1–5, then the name; after it, the
  Chronicler's confirmation over the journal, then panel 6 and *Begin the
  journey*. Skip goes from the prologue to the name, and from the finale to
  the map. *Replay* reads all six and returns to the title.
- **Reduced motion**: each line is whole at once and the scenes stand still.
- **Screen readers**: each scene is an image named by its description, and
  the whole line is in a polite live region; the typed copy is hidden from
  them. The whole line, invisible, also holds the box's height, so nothing
  moves while it is typed.
- On a phone on its side the line sits beside the scene.

## Stage 3 — the tours and the guide

**The tours** (`src/app/opening/Tour.tsx`, steps in `tourSteps.ts`, words in
`src/content/opening.ts`). The Chronicler, in a bubble with his portrait,
points at the real HUD, one step at a time, with *Next*, *Skip* and Escape.
The element is ringed and the rest of the screen dimmed; nothing under it
takes clicks, keys or focus (the game is `inert`; H, the hotbar, the room's
walking, its points and its Escape wait), and nothing is recorded.

- **The map** (6 steps): name, level and XP; Journey and Next boss (the
  numbers read from the journey: 42 places, 6 worlds, the boss's 3 places);
  the first camp on the map, brought into view first; the player menu; Save,
  with the weekly export; then a centred last word. A new journey now begins
  in World 01, at the camp, and its tour starts there.
- **The first room** (3 steps): its mentor; its points, named after this
  room's own (at the camp: the Study Tent, the Study Bench, the Field Journal
  and the Outfitter's Table), lit in the bar; then the loop of a place,
  centred. It plays the first time any room is entered, never in a demo.
- **Where a target cannot be shown** (the HUD hidden by *Map only* or
  *Room only*, a place off screen or under the top bar), the bubble stands
  centred with no arrow. Otherwise it goes below the target, or above it near
  the bottom, and follows it as the camera and the layout move.
- **When**: `tourMap` and `tourRoom` join `prologueSeen` in the preferences,
  set when a tour ends or is skipped. *Continue* with progress offers no tour:
  it marks the map's seen, and the room's too once the journal has evidence.
  New journey over progress clears both.

**The guide** has its nine pages (`GUIDE`): the journey, a place, skills and
mastery, bosses, items and gear, the AI tutor, English, the save, and a study
day. Every number is read from the content (worlds, places, XP per step,
skills and groups, the boss rubric, relics and gear, the session length).
`GuidePages` shows one page at a time under a row of their titles, on the
title and in a new **Guide** tab of the player menu (with a book glyph), which
also offers the map tour again and the room tour in the next room.

## Stage 4 — the final art

Approved from a PNG preview first (`docs/proposals/opening-art-preview.png`,
`npx tsx scripts/opening-preview.ts <out.png> [scale] [frame]`), all in
`src/art/v2/opening/`, in the game's palette only:

- **The title's vista** (`title.ts`, 320 × 180): the six worlds' landmarks
  dark against a dusk sky, each lit along its sunward edge, seen from the hill
  of the first camp. Three things move, in a 64-frame loop (180 ms a frame):
  two banks of clouds drift (each moves exactly the width of its repeating
  strip in a loop), the camp's fire flickers and lights the hill, and each
  world's light swells in turn, a sixth of the loop apart. `TitleVista` draws
  it at the smallest whole scale that spans the screen's width, standing on
  the bottom edge; above it the sky's top colour continues, and the menu sits
  over a soft darkening. With reduced motion it holds still.
- **The prologue's six scenes** (`prologue.ts`), repainted with the map's own
  painters and shared helpers (`scenery.ts`: skies, stars, light pools, rimmed
  silhouettes, roads, hills): the gate with its breathing rune, torches and
  ivy; the six worlds on their grounds (water, steam, the lighthouse, the
  floating rock); the guardians under the moon, their eyes opening in turn;
  the engineer's room, drawn at twice the map's scale around the explorer;
  the library, where the journal writes itself and the Chronicler, at twice
  his size, changes pose; and the road to the lit camp, with fireflies.
- **The Chronicler** (`chronicler.ts`, 18 × 28) in four poses — standing,
  breathing, blinking, turning a page — and a 16-beat idle loop (260 ms a
  beat). `ChroniclerSprite` animates him on the name step and in the tour's
  bubble; the library scene uses the same poses.
- **The guide's icons** (`icons.ts`, 16 × 16), one per page: a map, a door,
  skill nodes, a horned helm, a chest, the tutor's bubble, an "Aa" bubble, a
  disk and a rising sun — in the guide's row of titles and on each page.

Tests cover sizes, full coverage of the scenes and the vista, the palette,
distinct poses and icons, loops that wrap, and the world lights' turns.

## Consequences

- Every launch costs one key (Enter on *Continue*). In exchange the title is
  where the backup, the guide and the prologue can always be found.
- The smoke tests pass the title through `passTitle`/`enterGame`, and start
  with both tours marked seen unless a test opts in (`test.use({ tours: true })`).
  The opening's own cover a first visit, a return with progress (and New
  journey over it), the title's guide, prologue and import, reduced motion,
  both tours and the Guide tab.
- The vista and the six scenes are painted per frame from code, so they stay
  in the palette by construction; a frame of the vista costs about 2 ms.
- On a tall phone the vista fills only the lower part of the screen; the
  rest is its night sky, plain.
