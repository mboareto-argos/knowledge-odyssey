# ADR 0007 — Skill tree and mastery (Bronze, Silver, Gold)

Status: accepted · 2026-12-02 · the skill tree screen became the Skills tab of the player menu in ADR 0008

## Context

The brief asks for a skill tree as an alternative view to the map (groups such
as AI Fundamentals, Deep Learning, AI Engineering). Each skill has a mastery
level:

- **Bronze:** recognises and explains the basic concepts.
- **Silver:** solves problems and implements solutions.
- **Gold:** can teach, compare approaches and defend technical decisions.

The brief adds that mastery must be independent of simply completing a mission
and must be saved. The progression rule from the start still holds: progress
only reflects demonstrated learning, and it starts empty.

## Decision

**Skills are content.** `content/skills.ts` defines:
- the groups: the brief's three, plus a Research Frontier group so World 6
  is covered;
- 22 skills, each naming the places that teach it and the skills it builds on;
- the three levels and their criteria (`MASTERY`).

They join the journey and are validated with Zod at boot:
- known groups, places and base skills;
- no cycles;
- every group and every world has skills.

Adding a skill is a data edit. Like the quest texts, the skills are demo
content until the real plan replaces them.

**Mastery is its own assessment in the journal.** A `skillAssessment` event
records a skill, a level and written evidence for each criterion of that level:
- Bronze: explain;
- Silver: solve and implement;
- Gold: teach, compare and defend.

Each piece of evidence needs `EVIDENCE_MIN_CHARS`. The rules live in
`domain/skills.ts` and are applied by `apply()` and replayed by `fold()`, so
an edited journal or import cannot award mastery the app would refuse:
- levels go in order;
- a skill opens once one of its places has been started, which is
  deliberately not "completed";
- every skill it builds on needs Bronze.

Completing places or beating bosses never grants mastery.

**Mastery earns no XP.** It is a separate axis. XP and the level curve stay
tied to activities and bosses as in ADR 0004, and do not have to be
rebalanced. Rewarding mastery with XP would be a change in `balance.ts` plus
`fold()`, if wanted later.

**Saving.** Version 2 of the save format accepts the new event. Version 1
saves upgrade unchanged through `MIGRATIONS[1]`. The bump makes an older app
refuse a newer save as "newer" instead of calling it damaged.

**Screen.** A **Skills** button in the HUD opens a full-screen skill tree
(`app/SkillTree.tsx`).
- **Tree:** the groups drawn as a tree, each skill with a pixel medal and a
  status line, and totals per level.
- **Skill details:**
  - the places that teach the skill, with their state and "Show on map";
  - the skills it builds on;
  - each level's criteria and the evidence already recorded;
  - why the next level is closed, or the form to record it.
- **Feedback:** recording shows a toast.
- **Behaviour:**
  - the map pauses while the tree is open;
  - Esc steps back from a skill to the tree, then closes;
  - phones show one pane at a time.

The view model (`skillTree`, `skillStatusLine`) holds the logic. The screen
only draws it.

The skill tree and Save dialog are rendered on `document.body`, and so are
toasts and notices. Rendered inside the HUD, they shared its stacking level
and were drawn under the world strip. Toasts now sit above full-screen
dialogs, so recording mastery shows its toast over the tree. `--chrome`
moved to the root element so these overlays still line up under the HUD.

**Demo.** The mid-journey demo records some mastery (Silver in Linear Algebra,
Bronze in four more skills), tagged `demo`. It is never saved.

## Consequences

- Mastery is self-recorded with evidence, like activities and boss rubrics.
  Honesty rests on asking for specific evidence for each criterion and keeping
  it visible in the record.
- The secondary menu the brief lists (Profile, Quest Log, Achievements,
  Statistics, Settings) does not exist yet. Skills and Save are separate HUD
  buttons, which can move into one menu when the next screens arrive.
- A future achievement or quest log can read `ledger.skills` and the history
  entries (`skill` field) without new storage.
