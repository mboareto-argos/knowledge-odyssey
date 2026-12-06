# ADR 0024 — Rooms loaded on demand

Status: accepted · done · 2026-12-06

## Context

By the end of World 01 the app shipped as one 949 kB script (295 kB gzipped).
The source map showed that about 380 kB of it is only used inside a room:

- the room art (`src/art/v2/interiors/`);
- the study kits (`src/content/kits/`) and the generated data;
- the room's widgets and panels (`src/app/interior/`);
- the prompts, the readiness logic and the room engine (`interiorView`).

A player opening the map downloaded and parsed all of it before seeing
anything. Each new world would add its rooms to the same script.

## Decision

The room is a chunk of its own, loaded with `React.lazy`:

- `src/app/interior/RoomHost.tsx` is the only module outside the chunk that
  refers to it. `loadRoom()` starts the fetch once and forgets a failure, so
  the next call tries again. `RoomHost` shows the room for the place the
  explorer is in.
- **Preload:** the place panel calls `loadRoom()` as soon as it shows a room
  that can be entered. By the time the player presses Enter the code is
  usually there, and the door opens with no wait.
- **Waiting:** if it is not there yet, a dark curtain covers the map. "Opening
  the door…" (`role="status"`) fades in only after 250 ms, so a short wait
  shows no flash of text.
- **Failure:** an error boundary shows "The room could not be opened"
  (`role="alertdialog"`) with **Try again**, which builds a new lazy
  component and fetches again, and **Back to the map**. After going back,
  entering again also retries. The boundary also catches any error thrown
  inside a room, which before would have blanked the app.
- The stage data (`src/content/interiors.ts`) stays in the main chunk: the
  map, the store and the place panel need to know which places have a room.

## Consequences

- Main chunk: 949 → 569 kB (295 → 175 kB gzipped). Room chunk: 384 kB
  (123 kB gzipped), fetched only once a place with a room is selected.
- The main chunk is still over Vite's 500 kB warning. What remains is mostly
  react-dom (about 200 kB), Zod (about 90 kB) and the journey content
  (about 80 kB), all needed for the map. The warning stays as a reminder
  rather than being raised.
- New rooms and kits go into the room chunk with no extra work, as long as
  nothing outside `src/app/interior/` imports them. A smoke test fails if the
  room chunk is fetched on the first load.
- Smoke tests (`e2e/rooms.e2e.ts`):
  - the overworld does not fetch the room, and the place panel preloads it;
  - offline, a room shows the failure, and Try again refetches and opens it
    once the connection is back;
  - Back to the map returns, and entering again opens the room.

## Update — with the service worker (2026-12-06)

Since ADR 0026, the production build has a service worker that precaches
every file, the room chunk included. The first load still neither fetches nor
parses the room from the page. Once the page has loaded, the worker
downloads the room chunk with the rest, so rooms open offline. Smoke tests
other than the PWA ones block the service worker, so this ADR's tests still
see the page's own requests.
