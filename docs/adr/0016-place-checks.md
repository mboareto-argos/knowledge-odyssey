# ADR 0016 — Place checks: how each concept went

Status: accepted · 2026-12-03 (the adaptive library, stages 1–4)

## Context

The adaptive library proposal (`docs/proposals/w1-library-adaptive.md`) asks
places to adapt to how earlier places went. The journal could not say that.
Activity evidence is free text; the only automatic check is its length
(`EVIDENCE_MIN_CHARS`). A camp `activeReview` mixes the environment, the
learning loop and five framed problems in one record. Visit state (sorter,
loop, kit, word cards) is dropped on leaving (ADR 0014, ADR 0015). Skill
mastery is too coarse and comes too late: Machine Learning builds on Linear
Algebra, Calculus and Probability, so it cannot be assessed right after the
camp (ADR 0007). The only structured judgement of quality was the boss
rubric, at the end of each world.

## Decision

- **Checks in content.** A node may declare `checks`. A check is a
  per-concept criterion tied to one of the node's activities, with what
  *Meets the bar* and *Strong — could teach it* mean for it. The schema
  refuses a check on an activity the place does not have (or on
  `bossPassed`), and an id used twice. `w1-camp` has four (`env`,
  `framing`, `loop`, `glossary`). `w1-library` has five (`by-hand`, `numpy`,
  `similarity`, `transform`, `math-reading`). Other places have none and
  work as before.
- **A `check` journal event** `{ node, check, level, at, demo? }`. Levels use
  the existing rubric scale (`notYet / meets / strong`). The `markCheck`
  command marks a check, and is refused when:
  - the place is unknown or locked;
  - the check is unknown;
  - the level is unknown;
  - the check's activity has no evidence yet.
  The latest mark counts. Earlier ones stay in the journal.
- **No effect on progress.** A check earns no XP and adds no history line. It
  changes no node status, unlock, skill, item or boss, and produces an empty
  outcome (no feedback toast). It only records how it went, for later places
  to read.
- **Self-assessment with concrete descriptors**, like the boss rubric. The
  game does not judge evidence text.
- **UI.** Once an activity's evidence is recorded, the interior's Practice
  Table (and the English step) shows *How did it go?* under the activity's
  "Done when" line, with one row of three buttons per check. The Knowledge
  Archive / Trail Signpost lists the marks (*How it went · n/m*).
- **Save format 4.** The new event type joins the save schema. 3 → 4 is an
  identity migration, as 1 → 2 was. The bump makes an older app refuse a newer
  save instead of calling it damaged.
- **Demo.** The mid-journey demo marks two camp checks and all five library
  checks, so the adaptation stages can be seen without touching real
  progress.

## Consequences

- Later places can tell "completed with a gap in X" from "completed well".
  Stage 2 reads this to suggest a route through the library: reinforce,
  standard, go further or skim. No signal means the standard route.
- Old records have no marks and stay valid. A learner can mark checks for
  places already done.
- Adding checks to another place is data only. The pattern extends to the
  rest of the journey one place at a time.
- Marks are honest only if the learner is honest. As with the boss, the
  descriptors are concrete to make that easier, and nothing is gained by
  inflating them: no XP or unlock depends on them.

## Stage 2: units and the suggested route

- **Prerequisites and units in study kits.** A kit may declare:
  - `prerequisites`: what the place builds on, each with `sources` in
    priority order (a skill at a level, a check, or evidence at a place);
  - `units`: content to study within one of the place's steps (`step`),
    never a new activity, with `needs` (prerequisite ids), an optional
    `intro` flag, an optional `skimWith` skill level, and optional
    `reinforce` and `stretch` texts.
  The kit schema refuses unknown `needs`. `unknownSources` (tested) finds
  sources that point at nothing in the journey.
- **`domain/readiness.ts`, one table.**
  - A prerequisite's sign is its first source that says something. A skill
    held at the level reads as strong; a check reads as its mark; evidence
    alone reads as meets. Nothing found means no sign.
  - Per unit: any weak need (*Not yet*) → **reinforce**. Otherwise, the
    `skimWith` skill held → **skim**. Otherwise, every need strong →
    **go further**, or **skim** for an introduction. Otherwise → **core**.
  - No weights, no sums. No sign gives core, never a skip.
- **The library kit:**
  - four prerequisites: `ml-basics`, `loop`, `python`, `english`;
  - seven units, from *Vectors as data* to *Linear models in matrix form*,
    bridged to the camp's Learning Loop data.
- **The Scholar** shows *What earlier places tell me* (one line per
  prerequisite, with its reason) and *Your route through this place*: each
  unit with its advice, the reinforcement or challenge text, the reason and
  the step it is studied in. Every unit stays open. Steps, criteria, XP and
  the interior are unchanged.
- **The library node** gains an objective on linear models in matrix form.
  Its guided exercise now starts from vectors as feature vectors. Its
  independent exercise ends with the Learning Loop's six examples in matrix
  form, checked in NumPy. Completion, mastery and resources are unchanged.

## Stage 3: the lesson prompt, the steps and the warm-up

- **Lesson context.** `lessonContext(journey, ledger, kit, step)` looks only
  at the units studied in that step, and collects:
  - the prerequisites they rest on that are strong (*shown*) or weak
    (*care*);
  - the units to reinforce (with the reinforcement text), to skim, and to
    take further (with the challenge text).
  When nothing applies, it is null. `lessonPrompt(..., context)` adds those
  sections, in a fixed order and before the teaching requirements, with one
  line asking the tutor to adapt and keep the exercises and criteria. Without
  a context the prompt is byte-for-byte the one before (tested). The Study
  Desk says when a prompt is adapted.
- **Step advice.** The Practice Table and the English step show the
  *Reinforce* and *Go further* lines of that step's units, with the reasons,
  between "Done when" and the checks. Criteria are unchanged.
  - A unit may name a place in `setupHelp`. When it is reinforced, it offers
    that place's `setupHelpPrompt`, for an existing setup, with the system
    and assistant to choose. The library's *Matrices as tables* reuses the
    camp's validation cell this way, instead of copying it.
- **An eighth library unit**, *Reading the maths in English*, on the English
  step, rests on the `english` prerequisite. A weak glossary reinforces it
  with ten terms first. Silver in Technical Reading takes it further: an
  80-word explanation for a non-specialist.
- **Warm-up.** A kit may hold `warmup` questions. The mentor offers them in a
  closed section: answer on paper, reveal each answer, and mark *I got it* or
  *I missed it*. With every answer right, the units with `skimWith` are
  suggested to skim, with the reason *Your warm-up today: all right*. The
  prompt follows the same suggestion. The answers live in the visit state
  (`warmup`), like the camp's sorter and loop: they are dropped on leaving,
  never saved, and never reach the journal. A weak need still wins: it is
  reinforced, never skimmed.

## Stage 4: closing

- Reviewed stages 1–3. One fix: list keys that could repeat. The rest of the
  review found nothing to change.
- The mid-journey demo now also records the camp's mastery steps and marks
  its loop *Not yet* and its glossary *Strong*. The library then shows every
  kind of advice (skim, reinforce, go further), and a test keeps it so.
- Known limits:
  - the English speaking-practice prompt gets no context;
  - only the camp and the library have checks and units. Other places adopt
    the pattern one at a time, as data.

## Addendum (ADR 0017, observatory stage 2)

- **The warm-up has a level.** `warmup.level` (a skill level, Bronze when
  left out) says what *all right* counts as. A unit is skimmed for the
  warm-up only when that level reaches its `skimWith` level. The library's
  kit leaves it out, and all its units ask for Bronze, so it behaves exactly
  as before. A content test keeps every `skimWith` in a kit with a warm-up
  on one skill.
- **The English prompt gets the context.** `englishPrompt(node, world,
  context?)` adds the same sections as a lesson before its first question,
  and is byte-identical without one. The English panel passes
  `lessonContext(..., 'englishPractice')`. The first known limit above is
  closed. As approved (Q4 of the observatory proposal), the library's
  English prompt now adapts too when there is a sign.
- The observatory is the third place with checks and units.

## Addendum (ADR 0017, observatory stage 4)

- The observatory's closing changed nothing here. Its checks, kit and
  warm-up level work as described in the stage 2 addendum. The final art
  touches no rule, check or prompt.
- Places with checks and units: the camp, the library and the observatory.
  The others adopt the pattern one at a time, as data.

## Addendum (ADR 0018, cottage stage 2)

- **No code changed here.** The cottage adopts checks, units, the warm-up
  level and the adapted prompts as data only.
- **Several checks on one activity, with one evidence.** The journal keeps
  one evidence per activity and the `check` event carries no note, so one
  text unlocks every check of its activity. The cottage has four checks on
  its guided exercise. It tells them apart in its content, without a schema,
  journal or save change: the step's task asks for four labelled parts,
  *(1) Describe* to *(4) Likelihood*, and each check's *meets* line names the
  part it reads (*Part 1 of your evidence: …*). A test keeps the parts and
  the checks aligned. A note per check in the `check` event stays a possible
  evolution, for when more places need it.
- **A place reachable in either order.** The cottage opens after the library
  alone, so it can come before or after the observatory. No rule handles
  the order: the observatory's sources simply give no sign before it, and
  those units stay *core*.
- Places with checks and units: the camp, the library, the observatory and
  the cottage.

## Addendum (ADR 0018, cottage stage 4)

- The cottage's closing changed nothing here. Its checks, labelled parts,
  kit and warm-up level work as described in the stage 2 addendum. The final
  art touches no rule, check or prompt.
- Places with checks and units: the camp, the library, the observatory and
  the cottage. The others adopt the pattern one at a time, as data.

## Addendum (ADR 0020, yard stage 2)

- **Evidence in parts, as a content field** (option A of
  `docs/proposals/w1-yard-adaptive.md` §9.1). The cottage told its parts
  apart in text only. The yard needs more: five checks on one project. A
  check may now name the `part` of its activity's evidence it reads
  (*Part 1 — Linear regression*). The schema wants a part on every check of
  an activity or on none, and no part read twice.
- **Still one evidence string, still format 4.** An activity whose checks
  have parts is recorded through a form with one field per part, joined
  under fixed headers (`## Part 1 — Linear regression`, …). The pure
  `evidenceParts` (in `domain/evidence.ts`) reads them back. The `check`
  event is unchanged: it still carries no note.
- **One new rule in `check()`:** a check with a part is marked only once
  that part is in the evidence, with at least `EVIDENCE_MIN_CHARS`
  characters. Evidence with none of the headers predates the parts: it is
  marked as before, and the room says so. The rule is safe on replay,
  because it arrives with the first checks that have parts.
- The cottage keeps its labelled parts in text, without `part`, unchanged.
- Places with checks and units: the camp, the library, the observatory, the
  cottage and the yard.

## Addendum (ADR 0021, stones stage 2)

- The stones adopt the pattern as data, with no new rule: six checks, four
  of them with parts on the `activeReview` step (the yard's mechanism), and
  a kit of five prerequisites and seven units.
- **A warm-up can now speak for part of a place.** The stones' units skim
  with two skills (Linear Algebra Gold, Probability Bronze), and the Bronze
  warm-up skims only the unit at its level. This needs no change: the
  warm-up already counted only up to its level (ADR 0017).
- **An introduction can be skimmed through its need** rather than
  `skimWith`, when the need's sources include the skill: the stones' first
  unit, on `framing`.
- Places with checks and units: the camp, the library, the observatory, the
  cottage, the yard and the stones.
