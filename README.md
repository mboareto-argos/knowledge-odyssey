# The Knowledge Odyssey — Overworld

A pixel-art overworld that maps a 12-month journey through AI: math
foundations, deep learning, LLMs, agents, production and research.

## Status

| Etapa | State |
|---|---|
| 1. Discovery | ✅ Architecture agreed — `docs/adr/0001-stack-and-architecture.md` |
| 2. Art Direction | ✅ v2 style approved; all six worlds + overworld + hero — `style.html`, `docs/ART_DIRECTION.md` (v1 Art Bible kept at `art.html`) |
| 3. Overworld MVP | next |
| 4. Gameplay systems | — |
| 5. Save system | — |
| 6. Polish | — |

## Commands

```bash
npm install
npm run dev          # /style.html — v2 maps (overworld + W1–W6); /art.html — v1 Art Bible
npm test             # Vitest
npm run typecheck
npm run build
npm run art:export   # v1 PNG review sheets into ./art-export
npx tsx scripts/export-v2.ts art-export/v2 2   # v2 maps as PNG (args: outDir scale [overworld|w1…w6] [x,y,w,h])
```
