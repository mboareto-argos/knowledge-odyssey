# The Knowledge Odyssey — Overworld

A pixel-art overworld that maps a 12-month journey through AI: math
foundations, deep learning, LLMs, agents, production and research.

## Status

| Etapa | State |
|---|---|
| 1. Discovery | ✅ Architecture agreed — `docs/adr/0001-stack-and-architecture.md` |
| 2. Art Direction | ✅ v2 style approved; all six worlds + overworld + hero — `style.html`, `docs/ART_DIRECTION.md` (v1 Art Bible kept at `art.html`) |
| 3. Overworld MVP | ✅ Map engine, six worlds, paths, node states, explorer, HUD, read-only panels — `docs/adr/0003-overworld-mvp.md` |
| 4. Gameplay systems | ✅ Missions with evidence, XP, levels and titles, unlocks, boss fights (rubric) — `docs/adr/0004-journal-xp-and-bosses.md` |
| 5. Save system | ✅ Local save with backup and recovery, demo isolation, multi-tab merge, JSON export/import, reset — `docs/adr/0005-save-system.md` |
| 6. Polish | ✅ Scene cache and idle pre-building (state changes 3–11 ms instead of ~140 ms), lighter render loop, reduced motion on the map, state-change flashes and map fades, phone portrait/landscape layouts, safe areas — `docs/adr/0006-polish-performance-and-responsiveness.md` |

## Commands

```bash
npm install
npm run dev          # / — the overworld app; /style.html — v2 art preview; /art.html — v1 Art Bible
npm test             # Vitest
npm run typecheck
npm run build
npm run art:export   # v1 PNG review sheets into ./art-export
npx tsx scripts/export-v2.ts art-export/v2 2   # v2 maps as PNG (args: outDir scale [overworld|w1…w6] [x,y,w,h])
```

## Map controls

Drag or swipe to pan · wheel or pinch to zoom · click/tap a place to select it, double-click/tap or Enter to open ·
arrow keys move between places · W A S D pan · + / − zoom · C recentres on the explorer · Esc closes the panel, then goes back.

## Playing

Select a place and **Start mission**, then **Record evidence** for each activity: a short written account of what you
did (at least 30 characters). XP is paid once per activity; required activities complete the place, mastery activities
master it. A boss opens when its required places are done; in the boss fight, rate each criterion and give evidence —
every criterion must meet the bar. All XP numbers, levels and titles live in `src/content/balance.ts`.

In development a **DEMO** bar switches between the real fresh start and a mid-journey demo, and can record placeholder
evidence for the current place. Demo events are tagged and the HUD labels their XP "demo data"; the bar is not in
production builds. Demo progress is never saved: choose **Your progress (saved)** to return to the real journey.

## Saving

Progress is saved automatically in this browser after every change; the dot on the **Save** button shows the state
(green saved, rose demo running, gold storage blocked or failing). From the Save menu you can **Export JSON** (a copy to keep or
move to another device), **Import JSON** (shows a summary and asks before replacing your progress) and **Reset progress**
(type "start over"). The previous save is kept as a backup and a damaged save is never deleted — see ADR 0005.
