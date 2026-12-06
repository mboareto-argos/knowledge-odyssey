# ADR 0026 — Published on GitHub Pages, installable and offline

Status: accepted · done · 2026-12-06

## Context

The app only ran on a developer's machine. It needs an address that a
learner can open on a laptop or a phone, ideally installed like an app and
usable without a connection. Progress already lives only in the browser
(ADR 0005), so a static host is enough. The owner chose GitHub Pages. The
repository is private, which needs a paid GitHub plan for Pages; the site
itself is public to anyone with the link.

## Decision

- **Base path:** `vite.config.ts` reads `BASE_PATH`. Unset, everything is
  served from `/` (dev, Vitest, Playwright, `vite preview`). The deploy sets
  `BASE_PATH=/knowledge-odyssey/`, and Vite then writes every asset, the
  manifest, the icons and the service worker's scope under that path.
- **Deploy:** `.github/workflows/deploy.yml` runs on every push to `main`
  and on demand. It runs the tests and the type check, builds for
  `/knowledge-odyssey/` and publishes `dist` with `actions/deploy-pages`, one
  deploy at a time. It publishes to
  `https://mboareto-argos.github.io/knowledge-odyssey/`.
- **Installable** (`vite-plugin-pwa`):
  - **Manifest:** "The Knowledge Odyssey" ("Odyssey" when short), the theme's
    night `#0b0912`, `display: standalone`. `start_url` and `scope` are `.`,
    so the same manifest works at the root and under the subpath.
  - **Icons** (`public/icons/`): the explorer from the game, on the night
    colour in a gold frame. There are 192 and 512 px versions, a maskable
    512 px version with the figure inside the safe circle, an Apple touch
    icon and a favicon. `scripts/pwa-icons.ts` draws them from the game's
    own sprite and palette, and `npm run check:data` fails if the PNGs no
    longer match it.
- **Offline:** a Workbox service worker precaches everything the build makes,
  including the room chunk (ADR 0024). After one visit, the map, every room,
  `art.html` and `style.html` open with no connection.
- **Updates:** a new version waits until every tab of the app is closed
  (`registerType: 'prompt'`, with no prompt shown). An update never reloads a
  page while someone is typing evidence. The next time the app is opened,
  it is the new version.
- **Saves:** they stay in `localStorage`, under keys prefixed with the app's
  id. Every project page of the account shares the `mboareto-argos.github.io`
  origin, and the prefix keeps the saves apart.

## Consequences

- **One manual step:** in the repository's Settings → Pages, set Source to
  **GitHub Actions**. Until then the deploy job fails with "Pages not
  enabled"; afterwards, re-run it or push to `main`.
- **First load:** the room chunk still isn't parsed on the first load (ADR
  0024), but after the page loads the service worker downloads it with the
  rest, so it is ready offline.
- **Smoke tests** (`e2e/pwa.e2e.ts`, with the service worker allowed):
  - the manifest and its icons;
  - the service worker takes control;
  - after one visit, the app and a room open offline.

  The other tests block the service worker, so `page.route` sees every
  request. Run with the service worker blocked, the offline reload fails.
  So the offline test passes because of the service worker, not the HTTP
  cache.
- **Checked by hand:** the build for `/knowledge-odyssey/`, served from that
  path by a plain static server like Pages. The worker scope was right, the
  icons loaded, and offline the map, a room and `style.html` opened.
- **Audit:** `npm audit` lists 4 moderate issues in `glob`/`minimatch`, which
  `workbox-build` uses only at build time. Production dependencies have none.
