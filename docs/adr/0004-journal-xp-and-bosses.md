# ADR 0004 — Journal, XP from evidence and boss fights (Etapa 4)

Status: accepted · 2026-12-02

## Context

The brief asks for XP, levels, unlocks and a working first boss, with one
non-negotiable rule: XP and achievements must represent real learning — never
granted for marking a lesson watched, and a boss is never beaten by XP alone.
Etapa 5 will persist progress and export/import it as JSON.

## Decision

**Progress is a journal of events** (`src/domain/journal.ts`): `started`,
`activity` (with written evidence) and `bossAttempt` (rubric scores plus
evidence per criterion). Nothing derived is stored. `fold()` replays the
journal into the progress snapshot the map already used (ADR 0003), XP, the
level and a per-place record with dates and evidence. Every command goes
through `apply()`, which checks the same rules `fold()` replays, so an edited
or imported journal cannot award what the app would refuse: rule-breaking
events are skipped and counted (`ledger.ignored`).

**Rules**

| Rule | Where |
|---|---|
| XP per activity (the brief's table), evidence minimum (30 characters), level curve and titles, rubric pass and mastery levels | `src/content/balance.ts` only |
| Starting a mission gives no XP | `journal.ts` |
| An activity pays once per place, only with evidence, only if the place is open | `journal.ts` |
| A place is *completed* by its required activities and *mastered* by its mastery activities | content (`activities.required` / `.mastery`) |
| A boss is defeated when **every** rubric criterion reaches "Meets the bar", each with evidence; mastered when all are "Strong". +100 XP once. Failed attempts stay in the record; the boss stays open | `journal.ts`, rubric in content |
| A boss opens only when its prerequisite places are completed, whatever the XP | prerequisites in content |

**Levels** run 1–13 on a fixed curve (60 XP to level 2 … 2,040 to level 13)
with the brief's titles (Curious Mind → AI Master). The journey offers 2,220
XP, so the top level needs most of the sixth world; a test guards that.

**Boss fight** is a full-screen assessment: the world's boss structure from its
region map, name, summary, a health bar (share of criteria still below the
bar), contents assessed, objectives, criteria and the rubric form.

**Feedback** comes from the command's `Outcome` (XP gained, level up,
completed, mastered, unlocked, world opened, boss result) and is shown as
short toasts; the map reacts to the new progress as in Etapa 3 (the explorer
celebrates, walks on, or plays the victory animation after a boss).

**Demo data stays marked.** The development DEMO controls write events tagged
`demo`; the HUD then labels XP "demo data" and each record shows "demo".

## Consequences

- Etapa 5 persists one thing — the journal — and export/import is the journal
  as JSON; replay re-validates it.
- Self-assessment is honest by design, not enforced: the app asks for evidence
  and keeps every answer, but cannot check the work itself.
- Mastery of a place is per place; the skill tree (Bronze/Silver/Gold per
  skill) is left for after the MVP, as the brief schedules.
