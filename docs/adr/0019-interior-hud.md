# ADR 0019 — Room only: a HUD for interiors

Status: accepted · implemented · 2026-12-04

## Context

On a phone on its side the interiors barely showed the room. Measured at
812 × 375 in *The Cartographer's Cottage* (320 × 208), with the mid-journey
demo:

| | Bar | Dock | Room on screen | Room height shown |
| --- | --- | --- | --- | --- |
| No panel | 84 px | 127 px | 812 × 164 px | 82 of 208 px (39%) |
| Tally Board open | 84 px | 127 px, in the left column | 471 × 118 px | 59 of 208 px (28%) |

These were the causes:
- the interior was a fixed three-row grid (bar, stage, dock);
- nothing got more compact on short landscape screens, as the map does
  (ADR 0006);
- the room never drops below 2×;
- an open panel added a column to the grid.

The map already had the answer for itself, the map-only view (ADR 0012). The
work follows `docs/proposals/interior-hud.md` (revision 1, approved with Q1–Q5
as recommended).

## Decision

### When it is on

`roomOnly(mapOnly, shortLandscape) = shortLandscape || mapOnly`
(`app/interior/roomOnly.ts`):
- **On a phone on its side** (`(max-height: 520px) and (orientation:
  landscape)`, the map's own rule) it is always on, with no eye button. That
  is the only layout where the room shows (Q4).
- **Elsewhere** it follows the map-only preference. H and the eye button now
  work inside rooms too: one switch for the map and the rooms, kept in
  `prefs` as before.
- The screen rule is watched with `matchMedia`, so turning the phone switches
  the layout at once, inside a room too.

### The HUD

The room fills the screen. Over it:
- **a plate** at the top left: the room's name, its state and the XP bar;
- **the corner** at the top right: ↩ (*Back to the map*) and, off a phone on
  its side, the eye button (*Show bar* or *Room only*);
- **the dock** at the bottom: one row of icon-only slots, as the map's
  hotbar. The point in reach has a gold border and the open point is filled,
  as before. The label becomes the slot's `aria-label` and `title`, and the
  tag the room draws over the point in reach stays.
  - The slot size is a CSS clamp from 30 to 44 px. It is worked out from the
    number of points (`--points`, set by the room; the camp has nine) and the
    free width, so the row always fits: 44 px with no panel at 812 and 667,
    and 38 px at 667 with a panel open.
- WASD, the arrows, E, Esc and tapping the floor are unchanged. H is the only
  new key.

### Panels

- **Landscape:** a sheet over the right side, `min(420px, 46vw)` wide and full
  height. The room stays the same size behind it. The corner buttons move
  beside it, and the dock centres in the part still free.
- **Portrait** (the mode turned on by the preference): a bottom sheet,
  `52dvh` high, just above the dock (`--dock-h`, measured).
- With the mode off, panels work as before.

### Scale and camera (`engine/interiorCamera.ts`)

These are pure functions, tested:
- `scaleFor(room, stage, hud)` is the largest whole scale, never below 2×.
  It is taken from what the HUD leaves. A panel is left out on purpose, so
  opening one never changes the zoom.
- `cameraFor(room, view, insets, pose)` follows the explorer in the free
  area, the part the HUD and a panel leave:
  - a room that fits there is centred there;
  - otherwise the explorer is centred, and the room may slide past its own
    edge by up to an inset, so every corner (the doormat included) can come
    out from under the HUD.
- `coverage(stage, overlays)` turns the overlays' rectangles into insets:
  - an overlay as wide as most of the stage covers the top or the bottom;
  - one as tall as most of the stage covers the left or the right;
  - a small one, like the plate, covers the top or the bottom it sits at.
- The room measures the plate, the corner, the dock and the panel with a
  `ResizeObserver`, on `animationend` and on `resize`, and passes them to
  the view's new `setInsets(hud, panel)`.
- **With no insets, the camera is exactly the old one.** A test compares it
  with the old formula over 25 views and poses. With the mode off, the bar
  and the dock lie outside the stage, so the insets are zero.
- The name tag over the point in reach is kept inside the free area. This
  also fixes a small old fault: a point at the very top used to put its tag
  above the stage, where it was cut off.

## Consequences

- **The room shows at 812 × 375**, measured in the cottage:
  - 406 × 188 room pixels are drawn, 188 of 208 px of height, against 82
    before;
  - with the Tally Board open the zoom stays the same, and about 438 × 375
    px of screen (219 × 188 room pixels) stay free beside the sheet, against
    236 × 59 before;
  - the plate and the dock cover only the top-left corner and the middle of
    the bottom edge.
- **The same works in all four rooms** (library, camp, observatory, cottage)
  with no change to their data, art, checks or widgets. The save is
  unchanged (format 4).
- **Desktop and portrait phones look as before** while the mode is off. The
  only addition is the eye button in the room's bar; it shows only its icon
  on narrow screens.
- **Checked:**
  - `interiorCamera.test.ts` (10 tests) and `roomOnly.test.ts` (2 tests);
    344 tests in all, `tsc -b` and `vite build`;
  - in the browser, with the mid-journey demo:
    - all four rooms at 812 × 375, 667 × 375 (each with a panel open, the
      camp's nine slots at 33 px) and 375 × 812 (mode off, each with a
      panel open);
    - the cottage at 375 × 812 with the mode on too (the eye button, a bottom
      sheet);
    - desktop, with H both ways;
    - turning the phone inside a room;
    - walking to the doormat, and to the top of the library, to check the
      camera at the edges.
  - The real progress was restored afterwards, and the map-only preference
    was left off, as it was.
- **Possible next steps:** number keys for the dock (Q5, left for later);
  bigger slots on very narrow screens with a panel open.
