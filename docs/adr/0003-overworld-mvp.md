# ADR 0003 — Overworld MVP structure (Etapa 3)

Status: accepted · 2026-12-02

## Context

Etapa 3 turns the approved art (v2) into a working map: six worlds, paths,
nodes with states, the explorer, HUD and detail panels. The brief requires no
business rules in UI components, data-driven content, honest initial progress
and a map that stays legible on small screens.

## Decision

Five layers, each depending only on the ones above it:

| Layer | Where | Knows |
|---|---|---|
| Content | `src/content/` | Worlds, quests, XP balance, player defaults. Zod-validated at boot (ids, prerequisites, one boss per world, no cycles). |
| Domain | `src/domain/` | Pure rules over content + progress: node state, world unlocked, explorer location, journey summary, XP on offer. |
| View model | `src/app/viewModel.ts` | What the HUD and panels show, derived from the domain. Pure. |
| Engine | `src/engine/` | Camera, path graph (Dijkstra), explorer controller, the canvas map view. No quests, no XP. |
| Art | `src/art/v2/` | Scene builders. A region takes node states and draws open places lit, locked ones dormant. |

- **One id for a quest and its place.** A node id (`w1-library`) names both the
  quest in content and the structure on the region map. A test checks both
  sides list the same ids and kinds per world.
- **Paths are data.** Each region returns the polylines it paints; the engine
  merges shared vertices into a graph and attaches every place's door to the
  nearest segment, so the explorer walks to the door. A test checks every place
  is reachable from its world's checkpoint.
- **Legibility over fitting.** The camera never zooms below 1.5 CSS px per art
  pixel; on a phone the map pans rather than shrinking. The detail panel is a
  side panel on wide screens and a bottom sheet under 720 px, and the camera
  keeps the selection in the uncovered part.
- **Honest start.** Progress starts empty (only the W1 camp open, level 1, 0 XP).
  Demo scenarios exist only in development, are labelled DEMO, award no XP, are
  never persisted and are stripped from production builds.
- **Progress is a snapshot for now.** `Progress` maps node ids to statuses.
  Etapa 4 replaces it with an event log of attempts (XP from evidence) that
  folds into the same snapshot, so the map and panels do not change.

## Consequences

- Adding a world means content entries plus a region builder registered in
  `REGIONS`; no component changes.
- Level and XP in the HUD are fixed at 1 / 0 until Etapa 4 defines how evidence
  earns them.
- The mission button and attempt history are present but inert until Etapa 4.
- A completed mission rebuilds that region (80–125 ms).
