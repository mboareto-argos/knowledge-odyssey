# ADR 0002 — Canvas 2D map renderer instead of PixiJS

- **Status:** accepted (2026-12-02), supersedes the "Map rendering" row of ADR 0001
- **Context:** ADR 0001 chose PixiJS for the map because the map was expected
  to draw thousands of tiles and ambient animations every frame. The art
  direction (Etapa 2, v2) changed that: each map's terrain, buildings,
  shadows and static lighting are baked once into a single bitmap per map
  (768×480 for a region, 640×400 for the overworld). Per frame only what
  moves is drawn on top: animated sprites, the hero, badges, particles,
  glints and clouds.

## Decision

Keep the Canvas 2D renderer from the art pipeline as the map engine
(`src/engine/`). Each frame the live scene is drawn at native resolution, then
copied through the camera onto a device-pixel canvas with smoothing off. Zoom
steps snap so one scene pixel covers a whole number of device pixels; pinch is
continuous and snaps on release. Camera pan, wheel and pinch zoom, and
keyboard controls are implemented with pointer events.

React, Zustand and Zod stay as decided in ADR 0001.

## Evidence

The v2 sample ran at the display's full 240 fps with a worst frame of 4.7 ms
(Chrome, overworld with clouds and particles). Building and baking a region
takes 80–125 ms (measured in Etapa 3, Chrome dev build) and happens only when
the states of that map's places change — a one-off hitch per completed
mission.

## Consequences

- About 0.5 MB less JavaScript and no WebGL context to manage.
- Touch gestures and inertia are ours to write (pinch and drag are done;
  inertia is left out).
- If a future map needs per-frame drawing of many sprites or shader effects,
  revisit PixiJS: the baked bitmaps can become textures without changing the
  art code.
