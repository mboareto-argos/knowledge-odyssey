# ADR 0001 — Stack and architecture

- **Status:** accepted (2026-12-02)
- **Context:** greenfield project; a 2D top-down pixel-art overworld with rich
  UI panels (quest details, boss screen, quest log), local-first persistence
  and a future backend.

## Decision

| Layer | Choice |
|---|---|
| Build | Vite + TypeScript (strict) |
| Map rendering | PixiJS v8 + pixi-viewport (from Etapa 3) |
| UI / HUD | React (from Etapa 3), layered over the canvas |
| State bridge | Zustand — thin; rules live in `domain/` |
| Validation | Zod — content files and imported saves |
| Tests | Vitest (domain, art), Playwright (e2e) |

Phaser was rejected: a full game framework with its own scene/UI model that
would compete with React for the UI-heavy parts. DOM/SVG was rejected for the
map: thousands of tiles plus ambient animation is too slow on mobile.

## Structure

```
src/
  content/      data: worlds, nodes, paths, bosses, skills, balance (XP)
  domain/       pure TS rules: quests, progression, mastery, bosses, events
  persistence/  SaveRepository → IndexedDB, migrations, export/import
  engine/       Pixi map: terrain, camera, layers, character, fx
  art/          palette-indexed pixel art painters (DOM-free, testable)
  ui/           React HUD and panels
  app/          wiring
```

## Key rules

1. Content is separate from progress; saves hold ids and events only.
2. Progress is an append-only event log; XP, level, mastery and the journey
   history are derived from it (snapshots cache the result).
3. XP is granted only by recorded evidence, with values from `balance.ts`.
4. Unlock, completion and mastery are independent.
5. Bosses require prerequisites and are passed by rubric, not by XP.

## Art pipeline

All art is painted in code from one palette into `PixelBuffer`s
(`src/art/`), converted to canvases/textures at boot. This keeps the art
consistent, testable and versionable, and lets a hand-made atlas replace any
painter later under the same keys. See `docs/ART_DIRECTION.md`.
