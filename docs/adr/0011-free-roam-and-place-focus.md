# ADR 0011 — Free roam and place focus

Status: accepted · 2026-12-03

## Context

Until now the explorer stood where progress put it (the place in progress, or
the newest open world) and only moved when progress changed. The learner asked
to walk it freely, at least to places already open. They also found that the
detail panel sometimes covered the place they had just picked: the panel was
always on the right (a bottom sheet on phones), and the camera only nudged the
place into view, without showing clearly which one was picked.

## Decision

### Walking where the learner picks

- **Who may go where.** `canVisit` (domain/progress.ts) says whether the
  explorer may stand at a stop: an open world on the overworld, or a place
  that is not locked in an open world. It is pure and tested.
- **When it walks.** A click, tap or arrow-key selection of a visitable stop
  walks the explorer there along the path graph. A locked place is only
  selected. Nothing walks while a reveal plays or while the explorer is busy
  (walking or celebrating), so scripted moments are never cut short.
- **Where it is kept.** The store keeps `standing` (map → stop), so leaving a
  map and coming back keeps the explorer where the learner left it. It is UI
  state, not progress: it is not saved and never changes what is completed.
  It is cleared when a whole other progress is loaded (demo, import, reset);
  an `epoch` counter tells the map that such a load is not a completion.
- **Completing a place.** The map compares the places completed before and
  after. When exactly one is new (and the epoch is the same), the explorer
  walks from where it stands to that place, celebrates, and then walks on to
  where progress puts it, and `standing` for that map is cleared. A new world
  opening on the overworld also clears it and walks the road, as before.

### Focus on the selected place

- **Zoom.** Selecting a place zooms in (to at least 4×, never zooming out)
  and centres it in the area the panel leaves free (`focusCamera`, pure and
  tested, clamped to the scene's edges).
- **Panel side.** `panelSide` puts the panel away from the place, from where
  the place is on screen when it is picked: left or right on wide screens,
  top or bottom on phones (≤ 720 px). The side is chosen once per selection,
  in a layout effect, so the panel never flashes on the wrong side; resizing
  re-measures it without moving it.
- **Covered area.** The map takes insets from all four sides. They are read
  from the panel's layout box (offset sizes), not its painted box, so the
  slide-in animation does not skew them.
- **Animation.** The panel slides in from its side (180 ms) and is keyed by
  side, so it slides in again when it moves. Reduced motion turns it off, and
  the camera then jumps instead of easing.
- **Map controls.** They move beside the panel only when it is on the right;
  on phones an open sheet still hides them (pinch still zooms).

## Consequences

- The learner can revisit any open place on foot; progress stays the only
  source of what is done, so free movement cannot invent achievements.
- The picked place is always visible and obvious, whatever its position.
- Picking a place while the explorer celebrates selects it without walking;
  the learner picks it again once the explorer is free.
