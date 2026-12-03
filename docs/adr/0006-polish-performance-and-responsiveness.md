# ADR 0006 — Polish: performance, motion, feedback and small screens (Etapa 6)

Status: accepted · 2026-12-02

## Context

An audit before this stage found:

- **Every change of a place's state rebuilt the whole scene.** Recording
  evidence or starting a mission cost 80–125 ms to generate the region and
  ~20 ms to light it. Every world switch cost the same. Drawing a frame costs
  under 0.1 ms of script, so the stalls came only from these rebuilds.
- **Ambient map animation ignored `prefers-reduced-motion`**, although the art
  direction promises it is respected.
- **Cloud shadows used `ctx.filter` on every frame.**
- **Phones in portrait hid the journey and the next boss**, the one thing the
  brief says the learner must always see.
- **Phones in landscape gave ~60% of the height to the HUD.**
- **Dialogs used `100vh`.**

## Decision

**A scene depends only on what is locked.** A locked structure is drawn dormant.
Every other state (available, in progress, completed, mastered) only changes
the badge, which the live view draws each frame. So:

- `app/sceneCache.ts` keeps built scenes keyed by world and lock pattern (the
  open worlds for the overworld), up to 12, least recently used out. A
  badge-only change reuses the scene.
- `LiveView.setStates()` takes the current states, and `MapController.show()`
  keeps the live view when it is given the same scene object.
- `prepareLiveView()` keeps the baked, lit base layer per scene.
- While the browser is idle (`requestIdleCallback`), MapHost pre-builds:
  - from the overworld: the world the explorer stands at;
  - inside a world: the scene for the moment each place in progress is
    completed, which unlocks others.

  Finishing a mission or entering a world then finds its scene ready.

Measured in the browser, these went from ~140 ms to 3–11 ms:

- starting a mission;
- recording evidence;
- completing a place (with a pre-built scene);
- switching between the overworld and a world.

Without a pre-built scene (pre-building had not run yet), completing a place
measured 117 ms before the lit base layer was cached and 40 ms after. A
scene's first build is still the art pipeline's ~100 ms. Splitting terrain
from structures in the six region builders would remove it, but was not worth
the risk at this stage.

**The render loop does less when nothing moves.**
- Full frame rate only while something moves:
  - the camera eases;
  - a gesture is in progress;
  - the explorer walks;
  - a flash or fade plays.
- Otherwise ~30 fps, since ambient pixel animation steps every 90 ms or more.
- With reduced motion, ~8 fps.
- No drawing at all while a full-screen dialog (boss fight, Save) is open
  (`overlays` in the store).
- Cloud shadows are pre-rendered silhouettes. Particle colours are cached
  strings.
- A resize redraws at once.

**Motion and feedback.**
- With reduced motion, the ambient clock is frozen: water, particles, clouds,
  bobbing badges and the selection ring hold still. The explorer still
  appears where it is.
- A place whose state changes flashes for 1.1 s: a ring and sparks in the
  colour of its new state. With reduced motion this is only a fading ring.
  This happens when a mission starts, a place completes, a place is mastered,
  or a place unlocks.
- Changing map fades the new map in over 260 ms, unless motion is reduced.
- Pixel buttons sink into their drop shadow when pressed.

**Small screens.**
- The HUD and world strip publish their height as `--chrome`. The panel,
  toasts and notices sit under it instead of at fixed offsets.
- Phones in portrait show:
  - level and XP;
  - then journey and next boss (truncated with an ellipsis).
- Short landscape screens (height ≤ 520 px) get:
  - a single compact HUD row, 20% of a 375 px height (was ~60%);
  - map controls in a row.
- Safe-area insets are respected on all edges. Dialogs use `dvh`.
- The area covered by the panel is measured from the panel itself and
  re-measured on resize or rotation, so the selected place stays visible.
- An open side panel moves the map controls beside it. On phones the bottom
  sheet hides them (pinch still zooms).

## Consequences

- The scene cache holds up to 12 scenes in memory (a few MB of pixel buffers
  and canvases).
- Pre-building runs ~100 ms tasks while the browser is idle. A keystroke at
  that instant can wait for one; it happens about once per place.
- Region builders must keep the rule that only "locked or not" changes what
  they draw. A builder that drew, say, completed places differently would need
  its lock key extended in `sceneCache.ts`.
