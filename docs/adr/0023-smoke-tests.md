# ADR 0023 — Smoke tests in a real browser

Status: accepted · done · 2026-12-06

## Context

Vitest covers the domain, the content and the store (447 tests), and CI runs
those tests, the type check, the build and the generated-data checks. Nothing
opened the app in a browser. Every stage so far was checked by hand in the
browser at four screen sizes, and some bugs only showed there: a panel that
did not open, a line that overflowed at 375 px. With World 01 complete and
more worlds to come, the most basic journeys need a check that runs by itself.

## Decision

A few smoke tests with Playwright (`@playwright/test`), in Chromium only:

- **What they run against:** the production build, served by `vite preview`.
  It is what ships, and it has no dev-only demo bar.
- **How they act:** only through what a player sees and presses: roles, labels
  and the keyboard (the map takes arrow keys and Enter). They do not import the
  store or seed a save, so they also check that these journeys stay reachable.
- **Errors:** a fixture fails any test that logs a console error or throws an
  uncaught error.
- **What they cover** (`e2e/smoke.e2e.ts`):
  1. the overworld loads, the HUD and the world strip are in place, and the
     map canvas is drawn (many colours, not a blank);
  2. by keyboard: open World 01, pick a place whose room can be entered, enter
     it, see the room drawn, open a point from the dock and close it, then go
     back to the map;
  3. a renamed character is still renamed after a reload (the save);
  4. at 375×812 and 812×375: no sideways scroll, and a room's panel, once its
     slide-in has finished, sits inside the screen;
  5. `art.html` and `style.html` load.
- **Files:** they are named `*.e2e.ts` so Vitest does not pick them up, and
  `e2e/` is in `tsconfig.json`, so the type check covers them.
- **CI:** a second job runs alongside the first. It caches the Chromium build by
  Playwright version and keeps the HTML report and traces for seven days when
  a test fails.

## Consequences

- `npm run test:e2e` runs them locally. The first time, run
  `npx playwright install chromium`. Locally an already running preview on
  port 4174 is reused; in CI the build is always fresh.
- They are smoke tests, not a full end-to-end suite. They do not record
  evidence, fight a boss or check every room. Each new world should add one
  journey through one of its rooms, not more.
- Rooms are drawn on a canvas, so a test checks that the canvas has content,
  not what it shows. The art still gets its review by eye.
- Firefox and WebKit are left out to keep CI short. Add them if a bug ever
  shows up in only one of them.
