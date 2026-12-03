# ADR 0013 — Real learning content

Status: accepted · 2026-12-03

## Context

Until now the 42 places held demo text. The learner asked for a real
12-month AI curriculum. It is written for their profile: a computer engineer,
7+ years as a .NET/React developer, intermediate in AI, advanced in English,
with 1h30–2h a day.

The brief asked for:
- a purpose, steps, mastery criteria and resources for each place;
- Bronze, Silver and Gold levels for each skill;
- gear tied to skills;
- bosses that assess explanation, problem solving, implementation, critical
  analysis and justification;
- an English track across every world;
- six integrator projects;
- no change to the systems that work, and no broken saves.

The distribution was reviewed and approved first: `docs/CONTENT_PLAN.md`.

## Decision

### The map stays; the content changes

- The 42 ids, buildings, kinds and positions are unchanged. Only the text,
  activities, prerequisites and XP change. No art changes.
- Projects 1–6 sit at each world's challenge place. World 6 has two projects:
  the discovery `w6-compass` and the challenge `w6-stairs`.
- The required activities of each kind are unchanged. A place completed in an
  older save stays completed.

### New content fields

Content lives in `src/content/` and is validated by Zod.

- **Place**
  - `objective`: what the learner can do afterwards.
  - `weeks`: planned time. The total is about 51 weeks.
  - `steps`: one per activity, with a title and a concrete, checkable task.
    The schema refuses a place with a missing or extra step.
  - `mastery`: what mastery of the place looks like.
  - `resources`: up to three links, from free, durable sources (3Blue1Brown,
    MML, CS229, D2L, Hugging Face courses, papers, official docs).
- **Skill**
  - `levels`: what Bronze, Silver and Gold mean for that skill. The level
    criteria in `MASTERY` still apply to every skill.
- **Prerequisites**
  - The rule (checkpoint → main → …) is unchanged.
  - A world can add `extra` prerequisites when a side or discovery place
    holds content the boss needs: w1-yard needs w1-cottage, w2-trial needs
    w2-hut, w4-kraken needs w4-roost, w5-colossus needs w5-scrap.
  - Gear opens only optional places, which are never prerequisites. The
    schema checks this.

### Activities, XP and English

- A new mastery activity, `englishPractice` (20 XP), is added to checkpoint,
  main, side and discovery places. The challenge keeps
  `englishPresentation`.
- Each world is worth 470 XP, 2,820 XP in all. `LEVEL_XP` was rescaled to
  match, so level 12 needs the whole journey.
- English is a skill group of its own, "Professional English", with eight
  skills: reading, listening, speaking, writing, explaining, architecture
  discussions, presentations and professional communication. Its places run
  through every world and include every boss.

### Skills and gear

- There are 7 groups and 31 skills. The 22 old skill ids are kept, so
  recorded mastery carries over.
- The new groups (Agentic Systems, Production AI, Professional English) have
  their own glyphs.
- Each world has exactly one gear-gated optional deep dive. The gear comes
  from Silver in the skill that the place deepens. The Prompt Climbers now
  open `w3-archive`, the fine-tuning deep dive.

### Bosses

- Every boss rubric has five criteria: explain, solve, implement, analyse,
  justify. Each criterion's wording is specific to that boss.
- A boss is defeated when every criterion meets the bar, and mastered when
  every criterion is strong. This rule is unchanged.

### Save format 3

- Older boss attempts were judged on four criteria.
- The `2 → 3` migration copies each attempt's `justify` score and note into
  `analyse`. A boss defeated before stays defeated, and no evidence is
  invented.
- Nothing else changes in the save.
- A place mastered in an older save may now show as completed until the
  learner records the new English practice. This is intended: mastery now
  includes it.

### Interface

- The place panel shows:
  - the objective and the weeks;
  - each activity as its step (title and task) above the evidence form;
  - the completion and mastery criteria;
  - the resources as links.
- Each level in the skill tree shows what that level means for that skill.
- The DEMO bar stays a development tool. `JOURNEY.demo` is now `false`.

## Consequences

- Content is still data only. A place is rewritten in `journey.ts` and a
  skill in `skills.ts`, and the schema checks every rule when the app loads.
- Tests check the content:
  - a step for every activity;
  - five criteria per boss;
  - 470 XP and one gear-gated place per world;
  - about a year of weeks;
  - level texts for every skill;
  - English in every world and at every boss.
- A place interior (inside view with topics, items and NPCs) was considered.
  It is deferred: the steps already give each place an inner structure an
  interior could show later.
