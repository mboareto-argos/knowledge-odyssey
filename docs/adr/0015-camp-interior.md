# ADR 0015 — The Trailhead Camp interior (w1-camp)

Status: accepted · 2026-12-03

## Context

`w1-camp` ("The Learning Problem") is the first place of the journey. Its
evidence asks for a working Python, NumPy and Jupyter environment and five
problems framed as supervised or unsupervised; its mastery asks for the
learning loop explained without notes and an English glossary. The library
(ADR 0014) showed that walking into a place works, but its six point kinds
only show the node's own data. The camp needed more:
- a setup kit to follow, or to check an existing setup with;
- something to try with the learning loop;
- practice telling supervised from unsupervised problems;
- vocabulary cards for the glossary.

The rules stayed those of ADR 0014: evolve the existing game, no second
progress system, no new XP, no save changes, nothing sent to AI services.
The work followed the proposal in `docs/proposals/w1-camp-interior.md`
(revision 2, decisions Q1–Q7 approved) in four stages, each checked in the
browser and approved before the next.

## Decision

### Two more point kinds, and the material lives apart from the stage

- `interiors.ts` gains the point kinds `kit` and `explorable`. An explorable
  point names one `widget`: `learningLoop` or `labelSorter`. The schema
  requires a widget on explorable points and refuses it elsewhere. There is
  no widget registry: a new widget is added when a place needs one.
- An interior may list a suggested `route` of point ids, which must exist
  and appear once. The mentor shows it, and a "!" marks the next point not
  opened in this visit. Nothing is locked.
- The study material lives in `src/content/studyKits.ts`, by place,
  validated with Zod:
  - a setup kit with two paths, "New setup" and "I already have Python",
    with commands for macOS/Linux, Windows PowerShell and CMD, always
    `python -m pip` and `python -m jupyter`, and a validation cell;
  - the Learning Loop's data and station texts;
  - ten sorting cards, five supervised and five unsupervised, with anomaly
    detection on both sides;
  - twenty vocabulary terms, with the Google ML Glossary as the reference.

  `interiors.ts` still holds no pedagogical text or links, and a test checks
  that every kit or explorable point has its material.

### The Learning Loop is pure domain code

`src/domain/learningLoop.ts` holds `predict`, `mse`, `bestW`, `trialStep`
and `runOptimizer`. The model is `time = w · size + b` with b = 20 fixed. The
optimiser compares w ± step, keeps the better one only if it lowers the
loss, and otherwise halves the step. It stops below a step of 0.005 or after
60 tries. Tests pin the approved values:
- MSE(w=1.0, b=20) ≈ 375.17;
- w* ≈ 1.4967;
- from w = 0.5, the optimiser reaches w ≈ 1.4937 in 11 tries;
- the loss never rises.

The panel says plainly that this is a simplified optimiser and that the
real one, Gradient Descent, comes at the Observatory.

### What a learner does at the points lasts only for the visit

The room keeps a `useReducer` visit state:
- points opened;
- kit path, system and checkboxes;
- the loop's w, station and log;
- sorter answers;
- word-card drafts.

It survives switching panels and is dropped when the room unmounts on
leaving. It is never saved and never reaches the journal. XP and completion
come only from evidence recorded at the Field Journal and the Vocabulary
Line, with the same activities and XP as before (10 / 20 / 20). World 01
still totals 470 XP.

### Node text changes only

- The `w1-camp` topics become: Machine Learning Fundamentals, Supervised
  Learning, Unsupervised Learning, The Learning Loop, and Python, NumPy and
  Jupyter.
- Its three resources are Google's Introduction to ML, the D2L
  Introduction, and the PDSH chapter "What Is Machine Learning?".
- The required task reads "Set up or validate your notebook environment…"
  so an existing setup counts. Its requirements, the completion and mastery
  criteria, and the save format are unchanged.
- `lessonPrompt` no longer says "for Machine Learning" when the topic
  already does.
- New prompts: `sorterPrompt`, `setupHelpPrompt(os, path, cell)` and
  `vocabularyPrompt(terms)`.

### Shared panels and the trail ahead

- The interior UI moves to `src/app/interior/`:
  - the room and its visit state;
  - the shared panels;
  - the Kit, Learning Loop, Sorting Crates and Word Cards panels;
  - shared pieces, including prompt boxes with unique ids.
- The Archive's text names the room's own points, and it lists **Where the
  trail leads**: the places whose prerequisites include this one, with their
  state and what they still need.

### Engine and art

- Interiors render at a whole-number scale, never below 2×. When the room
  does not fit, the camera follows the explorer (decision Q3; the camp is
  384 px wide).
- A prop may carry animation `frames`, each lit once when the room opens.
- The art may name `flicker` lights: a faint additive glow that wavers over
  the lit scene without relighting it.
- Under `prefers-reduced-motion`, frames and flicker stay still.
- `art/v2/interiors/camp.ts` paints the clearing at dusk, every prop at its
  point's box, the six-frame campfire and the Trail Guide (18×28, like the
  Scholar).
- The composition was validated first with a flat-colour blockout in the
  real game. The blockout was removed once the final art was in.

## Consequences

- A place that needs a setup kit, a loop or a sorter adds an entry to
  `studyKits.ts` and points of the matching kind; the panels are shared.
- Nothing a learner does inside the camp, other than recorded evidence,
  survives leaving. This is on purpose: practice is free, and evidence is
  the record.
- Known limits:
  - the loop has one parameter, w, and b is fixed;
  - the sorter has a fixed set of ten cards, and more come through the
    tutor prompt;
  - word-card drafts are lost on leaving, so the "Copy glossary template"
    button is the way to keep them;
  - on desktop with a panel open, part of the room is off-screen and the
    camera follows;
  - behind the middle of the tent, the explorer is fully hidden, as behind
    the library's stacks.
