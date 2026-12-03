# ADR 0005 — Save system: local persistence and JSON export/import (Etapa 5)

Status: accepted · 2026-12-02

## Context

Etapa 4 made progress a journal of events folded into XP, levels and node
states (ADR 0004). Etapa 5 must keep that progress between visits, let the
learner move it between devices, and never lose it silently. The brief's rule
still holds: nothing may be awarded that the learner did not demonstrate, so a
save file — local or imported — must not be a way around the rules.

## Decision

**Only the journal and the character's name are stored** (`src/persistence/save.ts`):
`{ app, version, savedAt, name, journal }` under `knowledge-odyssey:save` in
`localStorage`. XP, levels and states are always re-folded, and `fold()`
re-checks every rule, so a hand-edited save cannot award what the app would
refuse; rule-breaking events are counted as ignored. The same format is used
for the local save and for exports. (Later additions: skill mastery events in
format 2, ADR 0007; the optional `equipped` gear choice, ADR 0008. Items held
are still folded from the journal, never stored.)

**Validation and versioning.** `parseSave` never throws: it checks JSON, the
app id and the version, runs the migration chain (`MIGRATIONS`, keyed by the
version they upgrade from) up to `SAVE_VERSION`, then validates with Zod
(activity kinds and rubric levels come from `balance.ts`). A save from a newer
app, or one with a missing migration step, is refused rather than guessed.

**Never lose data.**
- Each write first copies the current *good* save to `…:save:backup`; a
  damaged save never overwrites the backup.
- A damaged save is copied aside under `…:corrupt:<iso time>` and never
  deleted; the backup is loaded instead and re-written. If both are damaged the
  journey starts empty and a notice says where the damaged copy is.
- Full or blocked storage is reported (status dot and notice), and the app
  keeps working in memory.

**Demos are never saved.** Loading a demo stashes the real progress in the
store (`real`) and the persistence layer stops writing (status "demo"). Choosing
"Your progress (saved)" restores it. "Complete current place" outside a demo
starts an edited demo from a copy instead of writing placeholder evidence into
the real journal. Export, import and reset act on the real progress even while
a demo runs.

**Several tabs.** A `storage` event from another tab is merged, not
overwritten: the union of both journals in time order, re-folded, so a
duplicated activity pays once.

**Import needs confirmation.** The file is parsed and summarised (name, date,
level, XP, places completed, events that break the rules, demo data) before
"Replace my progress". Reset requires typing "start over". UI lives in
`src/app/SaveMenu.tsx`; wiring to the store in `src/app/persist.ts`, which is
connected once in `main.tsx` and tested with an in-memory store.

## Consequences

- No account or server: the save lives in one browser until exported. A cloud
  sync could later reuse the same format and the journal merge.
- Changing the format means bumping `SAVE_VERSION` and adding a migration; the
  test suite shows how one is exercised.
- Damaged copies accumulate under `corrupt:` keys; they are small and rare, and
  deleting them is left to the learner (browser tools) on purpose.
