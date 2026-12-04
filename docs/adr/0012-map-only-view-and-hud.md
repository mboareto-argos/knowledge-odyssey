# ADR 0012 — Panel after arrival, map-only view and map HUD

Status: accepted · 2026-12-03

## Context

After testing on a real phone, the learner asked for two things:
- to see the explorer walk to the place they picked, before its details
  cover part of the map;
- to hide the top bar and see only the map, with a HUD on it and shortcuts,
  such as using an item without opening the menu.

References looked at:
- pixel-art HUD kits (status plates, hotbars, quick slots) and the advice to
  draw HUD pieces on one integer pixel grid, at the size they are seen;
- the common "eye" button that hides the interface, and HUDs that step aside
  when a dialogue opens.

## Decision

### The panel waits for the explorer

- The store keeps `arriving`, the place the explorer is walking to for the
  learner. The map tells the host before the selection (`onWalk`) and on
  arrival (`onArrive`).
- While `selected === arriving`, the panel is not shown and the camera
  follows the explorer. On arrival, the panel opens on its side and the
  camera zooms in (ADR 0011).
- A locked place, or the place where the explorer already stands, opens at
  once, as before.
- Picking another place or closing with Esc during the walk changes the
  selection, so the destination's panel does not open by itself.
- Changing map or loading another progress clears `arriving`.
- The map's `select` no longer stops following the explorer when the host
  only repeats the selection it already has.

### Map-only view

- **Toggle.** An eye button in the top bar (or the H key) sets `mapOnly`.
  The top bar and world strip are hidden, the map fills the screen, and
  `--chrome` drops to 0, so the panel and toasts move up.
- **Persistence.** The choice is a view preference, not progress. It is kept
  under its own storage key (`prefs`), apart from the save, and it is kept
  during demos too. Damaged preferences are ignored.
- **HUD** (`MapHud.tsx`), on the same pixel frame as the rest of the UI:
  - a status plate: name, level, title, an XP bar, and the world you are in,
    with a button back to the overworld;
  - corner buttons: the menu and "Show bar";
  - a hotbar with the items held, relics first. Clicking a slot, or pressing
    its number (1–9), plays the item's reveal (`useItem`). An item whose map
    is not open yet is shown dimmed.
- **Rules from the view model.** `quickItems` and `itemUsable` are pure and
  tested, and the player menu uses the same `itemUsable`.
- **Keyboard shortcuts** do nothing while typing in a field or while a dialog
  or the boss fight is open.
- **Out of the panel's way.**
  - On wide screens, the plate and the corner buttons move beside a side
    panel, and the hotbar centres in the free part of the screen.
  - On phones, a top sheet hides the plate and corner buttons, and a bottom
    sheet hides the hotbar. The corner buttons are icon-only, so the plate
    keeps its width.
  - The development demo bar lifts the hotbar above itself.
  - On narrower screens with a side panel open (≤ 1100 px wide, or a phone
    on its side, ≤ 520 px tall), the corner buttons go icon-only and the
    plate is capped in width, so the two never overlap in the space left.

## Consequences

- The learner can play with only the map on screen. The things used most
  (status, items, menu, going back) are one tap away.
- More shortcuts can be added to the hotbar later (quests, recentre), since
  it is driven by a view-model list.

## Addendum (ADR 0019, room only)

- The same `mapOnly` preference now also drives *Room only* inside
  interiors: H and the eye button work there too. It stays one switch, kept
  in `prefs`, with no new field.
- On a phone on its side, rooms are always in *Room only*, whatever the
  preference, the way the map always uses its compact HUD row there.
- `busy()` in `MapHud.tsx` still ignores the map's keys while a room is
  open. The room handles H itself.
