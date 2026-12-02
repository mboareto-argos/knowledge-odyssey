# The Knowledge Odyssey — Overworld

A pixel-art overworld that maps a 12-month journey through AI: math
foundations, deep learning, LLMs, agents, production and research.

## Status

| Etapa | State |
|---|---|
| 1. Discovery | ✅ Architecture agreed — `docs/adr/0001-stack-and-architecture.md` |
| 2. Art Direction | ✅ v2 style approved; all six worlds + overworld + hero — `style.html`, `docs/ART_DIRECTION.md` (v1 Art Bible kept at `art.html`) |
| 3. Overworld MVP | ✅ Map engine, six worlds, paths, node states, explorer, HUD, read-only panels — `docs/adr/0003-overworld-mvp.md` |
| 4. Gameplay systems | next — missions, XP from evidence, levels, the W1 boss |
| 5. Save system | — |
| 6. Polish | — |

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

In development a **DEMO** bar (bottom-left) switches between the real fresh start and a mid-journey demo, and can
complete the current place to show the explorer walking on. It is never persisted, never the default, awards no XP,
and is not in production builds.
