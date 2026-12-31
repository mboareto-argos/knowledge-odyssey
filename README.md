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
| Post-MVP: Skill tree | ✅ Bronze/Silver/Gold mastery with its own evidence, 22 skills in 4 groups — `docs/adr/0007-skill-tree-and-mastery.md` |
| Post-MVP: Player menu and gear | ✅ Character, Inventory and Skills tabs; 6 relics and 6 pieces of gear earned by bosses and Silver mastery, opening optional places and worn on the explorer — `docs/adr/0008-player-menu-items-and-gear.md` |
| Post-MVP: Item reveals | ✅ Using a relic or gear plays on the map: item raised, trail of light to what it opens, burst, then the unlock — `docs/adr/0009-item-reveal-animations.md` |
| Post-MVP: Menu redesign | ✅ Pixel frame and tabs, paper doll with a detailed portrait and slot pickers, uniform inventory slots, skill tree drawn as a dependency graph — `docs/adr/0010-player-menu-redesign.md` |
| Post-MVP: Free roam and focus | ✅ The explorer walks to any open place you pick; the camera zooms in on the selected place and the panel opens on the side away from it — `docs/adr/0011-free-roam-and-place-focus.md` |
| Post-MVP: Map HUD | ✅ The panel of an open place waits for the explorer to arrive; map-only view (H) hides the top bar and shows a HUD on the map with a status plate and an item hotbar (1–9) — `docs/adr/0012-map-only-view-and-hud.md` |
| Opening | ✅ A title on every launch, over an animated vista of the six worlds (Continue with the name, level and place, focused; New journey, which asks before erasing progress; Import a save; How the journey works; the prologue), the Chronicler's prologue in six animated scenes typed a letter at a time with Skip, the name asked before the last panel; the Chronicler's tour of the map (6 steps) and of the first room (3), and a nine-page guide with icons on the title and in the player menu's Guide tab — `docs/adr/0030-opening.md`, `docs/proposals/opening.md` |
| Opening audio | ✅ Music generated in code for the title and the prologue (the recorded narration was removed: music, effects and ambience only) — `docs/adr/0031-opening-audio.md`, `docs/proposals/opening-audio.md` |
| Game audio: effects, the overworld, all six worlds | ✅ "The Foundations" on World 1's map, a variation in each of its seven rooms and drums for the guardian's fight; "The Neural Universe" on World 2's, a variation in each of its seven rooms and the Titan's fight; "The LLM Frontier" on World 3's and the Devourer's fight; "Agentic Realms" on World 4's and the Overlord's fight; "The Production Empire" on World 5's and the Colossus's fight; "Beyond Intelligence" on World 6's and the Final Intelligence's fight; "The six worlds" on the map, a 60 s theme passing through each world's key and timbre, locked worlds' motifs heard from afar and opening a world heard in it; 22 sound effects generated in code (interface, footsteps on three floors, arriving, travel, doors, points, one per outcome by priority, the boss, saving), a mix of music and effects (with a limiter), Music/Effects switches and a volume in the menu's Guide tab, a mute button and M everywhere, a sound board in the demo bar — `docs/adr/0032-game-audio.md`, `docs/proposals/game-audio.md` |
| Room only | ✅ Interiors get a HUD too: the room fills the screen under a plate, a back button and a row of point icons, and panels open as a sheet over it. Always on for a phone on its side (the cottage shows 188 of 208 px of height instead of 82); elsewhere the same H / eye switch as Map only — `docs/adr/0019-interior-hud.md`, `docs/proposals/interior-hud.md` |
| Real learning content | ✅ A 12-month AI curriculum in the 42 places, each with an objective, steps with concrete tasks, completion and mastery criteria and resources; 31 skills in 7 groups with Bronze/Silver/Gold levels; an English track; six integrator projects; five-criterion bosses; save format 3 — `docs/CONTENT_PLAN.md`, `docs/adr/0013-real-learning-content.md` |
| Location interiors (prototype) | ✅ Walk into the World 01 library: a pixel-art room with the Scholar, Bookshelf, Study Desk (AI lesson prompts for ChatGPT, Gemini and Claude), Practice Table, Knowledge Archive and English Corner, all built from the place's data and recording evidence in the same journal — `docs/adr/0014-location-interiors.md` |
| Adaptive library | ✅ After recording an exercise's evidence inside a place, mark how each concept went (Not yet, Meets the bar, Strong) — no XP, nothing locks; the library reads those marks, earlier evidence and skills to suggest a route through eight units (skim, core, reinforce, go further), adapt the lesson prompt and the exercises' extra lines, and offer a warm-up kept only for the visit; save format 4 — `docs/adr/0016-place-checks.md`, `docs/proposals/w1-library-adaptive.md` |
| Observatory interior | ✅ Walk into the World 01 observatory at night, under its copper dome and a moonbeam — the Astronomer, the Great Telescope (the slope of the camp's loss, then gradient descent at four rates), the Contour Table (two knobs, the gradient as an arrow, centred against raw kilobytes: 10 steps against 20,633), the Chart Cabinet, Observer's Desk, Derivation Slate, Speaking Horn and Logbook Shelf, with a suggested route. Five checks, nine units read from the camp's and the library's checks, and a calculus warm-up that counts as Bronze — `docs/adr/0017-observatory-interior.md`, `docs/proposals/w1-observatory-adaptive.md` |
| Cottage interior | ✅ Walk into the World 01 cottage on a rainy afternoon: timbers and cream plaster, rain running down the big window, a hearth in the corner, and the Cartographer with a suggested route through eight points. The Tally Board (readings and a misread, seeded samples of means against σ / √n, a paired model comparison, the Gaussian likelihood) and the Parcel Map (guess, then 18 of 67 flagged parcels are fraud; the base-rate curve; a second clue to 324 / 373). Six checks, each naming the labelled part of the evidence it reads, nine units read from earlier places, and a probability warm-up that counts as Bronze — `docs/adr/0018-cottage-interior.md`, `docs/proposals/w1-cottage-adaptive.md` |
| Practice Pavilion interior | ✅ Walk into the World 01 training yard, an open timber pavilion in daylight, clouds drifting between the posts and ribbons in the breeze — the Yard Master by the Sealed Chest, the Curve Bench (fit, choose, then break the sealed chest once) and the Threshold Gate (move a threshold, count what gets through, price the mistakes), Tool Rack (with open datasets), Planning Table, Build Bench (the project, recorded in five parts with a check each), Speaker's Stand (the English presentation) and Ribbon Post, with a suggested route, an adaptive route through ten units and "Ready for the Guardian?" — `docs/adr/0020-yard-interior.md`, `docs/proposals/w1-yard-adaptive.md` |
| Standing Stones interior | ✅ Walk into the World 01 stone circle at dusk, its walls the stones themselves, runes pulsing on the Lens Stone and fireflies over the far bank — the Stone Reader by the Lens Stone, the Sorting Ring at the centre, Cairn of Tablets, Lantern Stone, Survey Slab, Message Stone and Memory Cairn, with a suggested route. The survey is recorded in four labelled parts (k-means from scratch, features and scale, choosing K, reading the groups) with six checks, an adaptive kit of seven units, a Bronze warm-up, three open datasets and tutor rules. The Sorting Ring steps k-means half a step at a time from four starts and with an outlier; the Lens Stone shows scale deciding the groups, the inertia and silhouette by K, and two rings k-means cuts in half — both reading centres generated offline (`scripts/stones-data.ts`) — `docs/adr/0021-stones-interior.md`, `docs/proposals/w1-stones-adaptive.md` |
| Guardian's Gate interior | ✅ Walk into the World 01 boss's hall, a stone room under the Guardian's head, where nothing new is taught — the Mathematical Guardian in its niche is both the mentor and the boss, and one point prepares each criterion of its rubric: Reckoning Tablets (solve), Flawed Ledger (analyse), Unseen Chest (implement), Speaker's Dais (explain) and Examiner's Table (justify), with the Axiom Shelf and the Hall of Attempts. An adaptive review in six units rests on every World 01 check, the Guardian marks the weakest criterion and leads to the point that prepares it, the Dais prepares a 20-minute oral block by block, the Table holds a sceptical examiner, the Chest offers datasets the yard did not use, and the Hall lists every fight criterion by criterion. The boss fight opens over the room, and on the map the Guardian now opens its panel (fight or enter) like any place. The Reckoning Tablets set ten problems against a visible clock (three lists and a hard one, answers checked within a tolerance, every miss sent back to the room that taught it, an evidence line to copy), and the Flawed Ledger hides flaws in three evaluation reports and shows the score as reported against the honest one. Its five-axis inlay lights each criterion by the last fight (Meets, or brightly for Strong), and once the Guardian is defeated the sigil ring opens on a lit passage, the Guardian bows and the Axiom Sigil hangs in the Hall of Attempts — `docs/adr/0022-guardian-interior.md`, `docs/proposals/w1-guardian-adaptive.md` |
| Lantern Grove interior | ✅ Walk into the World 02 checkpoint, a clearing at dusk at the edge of the neural forest: roots glowing cyan with pulses running to the campfire, fireflies along the tree line, the fire burning — the Lamplighter by the fire, the First Lantern, the Twin Lanterns and the Embers, Hollow Log, Firefly Bench, Stump Desk, Echo Hollow and Camp Banner, with a suggested route. The first neuron is recorded in three labelled parts (World 1 from memory, the perceptron rule, XOR and why) with five checks, an adaptive kit of seven units read from World 01, a Gold warm-up and tutor rules. The First Lantern steps the perceptron rule through AND, OR and XOR (runs generated offline by `scripts/grove-data.ts`); the Twin Lanterns show two hidden lanterns drawing XOR, and what happens without the bend; the Embers review World 1 by recall, weakest mark first — `docs/adr/0027-grove-interior.md`, `docs/proposals/w2-camp-adaptive.md` |
| Perceptron Shrine interior | ✅ Walk into World 02's first main place, an open-roofed stone shrine at dusk: three rows of fluted columns, one per layer, joined by cyan roots whose pulses climb from the door to the altar, four braziers burning in the activations' colours, motes in the dusk, and the Shrinekeeper in four poses; the forward pass is recorded in three labelled parts with six checks, three resources (D2L cited by section title, CS231n, Colah), an adaptive kit of eight units with a Gold warm-up and tutor rules; the Folding Glass (trace, bend, stack, flat) and the Four Flames (curves, saturation, dead units) on offline data from `scripts/shrine-data.ts` — `docs/adr/0028-shrine-interior.md`, `docs/proposals/w2-shrine-adaptive.md` |
| Great Neuron Tree interior | ✅ Walk into World 02's second main place, a clearing round a great tree at dusk — the trunk under a violet crown, roots whose pulses carry the signal up (cyan) and the blame down (amber), one grey root that never lit, leaves falling and fireflies, the Rootwarden in four poses at the foot of the trunk, and nine points along a suggested route that starts at the Potting Bench, the first kit point since World 01, where PyTorch is added to the journey's environment and checked with autograd; backpropagation is recorded in two labelled parts (blame by hand on the shrine's own network, your own autograd) and training in three (the loop, three optimisers, initialisation and normalisation), with seven checks, three resources (micrograd, D2L by section title, PyTorch's Learn the Basics on Fashion-MNIST), an adaptive kit of nine units with a Gold warm-up and tutor rules; the Roots of Blame send a small graph and the shrine's network back knot by knot and check a gradient against finite differences, and the Three Winds race SGD, momentum and Adam down one narrow valley — `docs/adr/0029-tree-interior.md`, `docs/proposals/w2-tree-adaptive.md` |
| Hermit's Toadstool interior | ✅ Walk into World 02's side place, *Tokens and Embeddings*, inside a giant mushroom — cream gills overhead with two mushroom lamps, walls of the stem's flesh, a round woven rug, a great loom whose shuttle runs across its warp where the Word-Weaver works (four poses), a Merge Loom where a knot of amber joins pairs of threads, spores rising from a planter of moss, a candle on a toadstool desk, and nine points along a suggested route that starts at the Spore Satchel, the kit point where tiktoken is added and the GloVe vectors are downloaded and read with NumPy; *Build a tokenizer* is recorded in three labelled parts (your own BPE, against tiktoken's o200k_base, a space of meaning) with five checks, three resources (minbpe, the Hugging Face course's BPE page, D2L's *Word Similarity and Analogy*), an adaptive kit of eight units with a Gold warm-up and tutor rules; the Merge Loom (bytes, eight merges pulled one by one with their ties, new words encoded, a sentence with and without a split) and the Spore Field (a toy table, neighbours by cosine and dot product, analogies with and without their own words) show what `scripts/hut-data.ts` makes, checked by `check:data` — `docs/adr/0033-hut-interior.md`, `docs/proposals/w2-hut-adaptive.md` |
| Trial of Attention interior | ✅ Walk into World 02's challenge, *Attention, Built by Hand*: the owls' dais on a clear night, a full moon in a gate of three great stones over the pines, cracked flagstones going to moss, the Owl Arbiter (four poses) and nine points along a suggested route that starts at the Torch Brazier, the kit point with nothing to install; *Project 2* is recorded in five labelled parts (attention by hand, heads and the mask, the block, a mini-GPT, reading and breaking it) with six checks, four resources, an adaptive kit of ten units with a Silver warm-up and tutor rules, and “Ready for the Titan?”; the Gazing Circle (scores, the √d scale, the causal mask, the mix) and the Four Totems (heads, order, shapes) show what `scripts/trial-data.ts` makes, checked by `check:data`, and on the dais itself threads of light run between the stones with the same weights — `docs/adr/0034-trial-interior.md`, `docs/proposals/w2-trial-adaptive.md` |
| Moonwell interior | ✅ Walk into World 02's discovery, *The Deep Well*, opened by the Gradient Gauntlets: a glade closed in by great pines and lit from below by the well, letters rising through its water, the Well Keeper (four poses) and nine points along a suggested route; the review is recorded in three labelled parts (a base, fine-tuning against a fresh start, what was kept and what was lost) with five checks, four resources and an adaptive kit of seven units; the Moon Pool and the Silver Cup, two widgets on a letter-pair model whose data `scripts/well-data.ts` makes, checked by `check:data` — `docs/adr/0035-well-interior.md`, `docs/proposals/w2-well-adaptive.md` |
| Transformer Titan interior | ✅ Walk into World 02's boss room, *The Hollow of Many Layers*: a cavern under the forest where the three-headed Titan is its own mentor, one point prepares each criterion of the rubric, and the fight opens from inside; the Shed Scales (four lists of ten timed problems), the Duelling Heads (five pairs of small GPTs trained offline on three seeds, and claims to judge), four tests for a block written from memory, and an adaptive kit of six units; five root rings light with the last fight's ratings, and the victory changes the room — `docs/adr/0036-titan-interior.md`, `docs/proposals/w2-hydra-adaptive.md` |
| Smoke tests | ✅ Playwright opens the production build in Chromium and walks a few journeys a player would (map, a room, the save, phone screens), failing on any console error; runs locally and as its own CI job — `docs/adr/0023-smoke-tests.md` |
| Rooms on demand | ✅ A room's code (its art, study kits, widgets and data) is a chunk of its own, fetched when a place with a room is first selected, so the map starts with 569 kB of script instead of 949 kB (175 kB gzipped instead of 295 kB); a short curtain covers a slow fetch, and a failed one says so and offers Try again — `docs/adr/0024-lazy-rooms.md` |
| Link checker | ✅ Every external link in the content (86 today) is visited weekly and on demand, and broken ones are reported with the place they appear in; redirects worth updating and sites that refuse robots are listed apart — `docs/adr/0025-link-checker.md` |
| Published, installable, offline | ✅ Deployed to GitHub Pages on every push to `main`; a web manifest with pixel-art icons drawn from the game's explorer makes it installable, and a service worker keeps every file, rooms included, so it opens offline after one visit — `docs/adr/0026-pages-and-pwa.md` |
| Trailhead Camp interior | ✅ Walk into the World 01 camp at dusk: the Trail Guide and a suggested route, a setup kit for Python, NumPy and JupyterLab (new or existing setup, macOS/Linux, PowerShell or CMD), the Learning Loop with a simplified optimiser, the Sorting Crates (supervised or unsupervised), word cards and "Where the trail leads"; practice lasts only for the visit, XP still comes only from evidence — `docs/adr/0015-camp-interior.md` |

## Commands

```bash
npm install
npm run dev          # / — the overworld app; /style.html — v2 art preview; /art.html — v1 Art Bible
npm test             # Vitest
npm run test:e2e     # Playwright smoke tests on the production build (first time: npx playwright install chromium)
npm run typecheck
npm run build
npm run check:data   # the generated data files and icons match their generators (Curve Bench, Standing Stones, Guardian's Gate, PWA icons)
npm run check:links  # every external link in the content (needs the network; also runs weekly in GitHub Actions)
npm run art:export   # v1 PNG review sheets into ./art-export
npx tsx scripts/export-v2.ts art-export/v2 2   # v2 maps as PNG (args: outDir scale [overworld|w1…w6] [x,y,w,h])
```

Every pull request and every push to `main` runs the same checks in GitHub Actions (`.github/workflows/ci.yml`):
`npm ci`, the tests, the type check, the build and `npm run check:data`, and in a second job the smoke tests.

The smoke tests (`e2e/`, ADR 0023) open the production build in Chromium and use only what a player sees and presses.
They check that the overworld draws, that a World 01 room can be reached by keyboard, entered, used and left, that the
save survives a reload, that phone screens (375×812, 812×375) have no sideways scroll and a room's panel fits, and that
`art.html` and `style.html` load. Any console error fails a test. On a CI failure the report and traces are kept as an
artifact for a week.

The link checker (ADR 0025) visits every external link in the content: resources, kit references, datasets and their
DOIs, and the assistants. It reports broken links with where they appear, redirects worth updating, and sites that
refuse robots (claude.ai) to check by hand. It runs every Monday and on demand (`.github/workflows/links.yml`), not on
pull requests, and fails only on a broken link.

Rooms are loaded on demand (ADR 0024). Their code is a chunk of its own, fetched when a place with a room is first
selected. `src/app/interior/RoomHost.tsx` is the only module outside it that refers to it, so nothing else outside
`src/app/interior/` may import the rooms, the kits or their data. A smoke test fails if the room chunk is fetched on
the first load.

## Published

The app is on GitHub Pages at **https://mboareto-argos.github.io/knowledge-odyssey/** (ADR 0026). Every push to `main`
runs the tests and redeploys it (`.github/workflows/deploy.yml`). It installs as an app (manifest and icons in
`public/icons/`, drawn by `scripts/pwa-icons.ts` from the game's own explorer) and, after one visit, works offline:
a service worker keeps every file, rooms included. A new version waits until every tab of the app is closed, so an
update never reloads a page mid-sentence. Progress stays in each browser, as before. To set it up, turn Pages on once:
**Settings → Pages → Source: GitHub Actions**. Locally everything is still served from `/`; only the deploy builds with
`BASE_PATH=/knowledge-odyssey/`.

## Map controls

Drag or swipe to pan · wheel or pinch to zoom · click/tap a place to select it, double-click/tap or Enter to open ·
arrow keys move between places · W A S D pan · + / − zoom · C recentres on the explorer · Esc closes the panel, then goes back.

Picking a place you can visit (an open world, a place that is not locked) walks the explorer there; a locked place is only
selected. The camera zooms in on the selected place and centres it in the part of the map the panel leaves free. The panel
opens on the side away from the place: left or right on wide screens, top or bottom on phones. Where you walked the explorer
lasts until you complete a place (it celebrates there, then walks on as usual), load a demo, import a save or start over;
it is not saved (ADR 0011). When the explorer walks to an open place, the camera follows it and the place's panel opens
once it arrives; a locked place, or the place it already stands at, opens at once.

**Map only** (the eye button, or H) hides the top bar and the world strip. A HUD on the map then shows your level and XP,
a way back to the overworld, the menu, and a hotbar with the items you hold: click one, or press its number (1–9), to use
it without opening the menu. The choice is kept in this browser (ADR 0012).

## Playing

The app opens on a **title** every time. With progress, **Continue** (focused: Enter) goes back to the map. **New
journey** plays the Chronicler's prologue — six scenes, each line typed a letter at a time (a tap or Enter completes it,
then goes on; Skip or Escape skips; whole at once with reduced motion) — and asks for the explorer's name before the
last panel; over existing progress it first offers an
export and asks you to type *start over*. **Import a save**, **How the journey works** (nine pages: the journey, a place,
skills, bosses, items, the AI tutor, English, the save and a study day — also in the player menu's **Guide** tab) and
the prologue are always there. A new journey begins in World 01 with the Chronicler's tour of the map, and the first room
entered has its own; Skip or Escape ends either, and the Guide tab can show them again. The opening's state is preferences (`prologueSeen`, `tourMap`, `tourRoom`), not progress; a demo skips the
title. See ADR 0030.

The opening has music, generated in code (`src/audio/`): *Six worlds at dusk* under the title and *The journal* under
the prologue, looped, cross-faded between steps and faded out into the map. It starts after the first click or key and
waits while the tab is hidden. The Chronicler's pages are read, not spoken: the game has no narration.
`npx tsx scripts/audio-preview.ts <dir>` writes the themes as WAV. See ADR 0031.

The game has sound effects, generated in code too: clicks, footsteps on the map and on each room's floor, arriving,
travelling, doors and points, one effect for what each action earned (the boss, a world, a level, mastery, an item, a
place completed or unlocked, evidence; a check is stamped), the boss fight and saving. Music and effects play
through one mix, the effects under a limiter and the music dipped under fanfares. The mute button (on the opening, the
top bar, the map HUD and the rooms) and **M** silence everything; the menu's Guide tab has *Music* and *Effects*
switches and a volume. The choice is a preference (`sound`), apart from the save. Past the opening, the map has its
own music, *The six worlds*: a phrase for each world in its key and timbre, a locked world's motif heard from afar,
muffled, until it opens (`npx tsx scripts/overworld-preview.ts <out.wav>` writes it). World 1's map has *The
Foundations*, and each of its rooms a variation (the camp *By the fire* on a plucked string, the library's
harpsichord, the observatory's bells, the cottage's strings and fire, the stones' open fifths, the yard's hammer);
the guardian's fight brings in drums at the same point of its room's loop. A room left a moment ago picks up where
it was (`npx tsx scripts/world1-preview.ts` and `scripts/world1-rooms-preview.ts <out.wav>`). World 2 has *The Neural
Universe* in E dorian (a breathing pad, a heartbeat, fireflies), a variation for each of its rooms, and *The Titan* for
its many-headed boss, which wakes the theme of its room (`npx tsx scripts/world2-preview.ts` and
`scripts/world2-rooms-preview.ts <out.wav>`). World 3 has *The
LLM Frontier* in G mixolydian (a harpsichord copying out, strings, a choir) and *The Knowledge Devourer*, who swallows
its motif and spits it out backwards; its first room, the caravan's camp, has *The oracles' road*, a plucked string,
a hand drum and a flute, and the Scriptorium has *The copyists' canon*, whose motif is copied out by a second voice
(`npx tsx scripts/world3-preview.ts <out.wav>`). World 4 has *Agentic Realms* in
A minor (an organ sea, rowing, a flute) and *The Autonomous Overlord*, whose arms each loop on their own count
(`npx tsx scripts/world4-preview.ts <out.wav>`). World 5 has *The Production Empire* in C minor (a pulsing bass,
machinery, hammers) and *The Production Colossus*, whose power fails for two bars and comes back at full load
(`npx tsx scripts/world5-preview.ts <out.wav>`). World 6 has *Beyond Intelligence* in B lydian (a choir, a wide pad,
bells) and *The Final Intelligence*, who answers with the journey: every world's motif again, in B lydian
(`npx tsx scripts/world6-preview.ts <out.wav>`). In development the demo bar has a
sound board; `npx tsx scripts/sfx-preview.ts <out.wav>` writes every effect in a row. See ADR 0032.

The journey is a 12-month AI curriculum (about 51 weeks at 1h30–2h a day). Each place shows its objective, its steps
(one concrete task per activity), its completion and mastery criteria and up to three resources. Every world ends in a
project and a boss, and English is practised in every place. See `docs/CONTENT_PLAN.md` and ADR 0013.

Select a place and **Start mission**, then **Record evidence** for each step: a short written account of what you
did (at least 30 characters). XP is paid once per activity; required activities complete the place, mastery activities
master it. A boss opens when its required places are done; in the boss fight, rate each criterion and give evidence —
every one of the five criteria (explain, solve, implement, analyse, justify) must meet the bar. All XP numbers, levels and titles live in `src/content/balance.ts`.

In development a **DEMO** bar switches between the real progress and three demos: an empty journey, **Before the
Guardian** (World 01 done up to its boss, with the standing stones still open and checks marked so that "Ready for the
Guardian?" shows every state and points at the Flawed Ledger) and a mid-journey demo in World 02. It can also record
placeholder evidence for the current place. Demo events are tagged and the HUD labels their XP "demo data"; the bar is not in
production builds. Demo progress is never saved: choose **Your progress (saved)** to return to the real journey.

## Interiors

Some places can be entered: their panel shows **Enter …** once they are open (so far the World 01 library,
*The Great Library*, the camp, *Trailhead Camp*, a clearing at dusk around a campfire, and *The Observatory*, a
stone tower at night under its copper dome, *The Cartographer's Cottage*, a timber room on a rainy
day, *The Practice Pavilion*, an open pavilion in the training yard in daylight, *The Standing Stones*, a stone circle at dusk under the moon, and *The Guardian's Gate*, the boss's stone hall; the first room of World 02, *The Lantern Grove*, a clearing at dusk where roots glow, and *The Perceptron Shrine*, a stone shrine at dusk where the rows of columns light up). Inside, walk with WASD or the arrow keys, or click or tap where to go, and press E (or click an
object) to use what is in reach. The dock at the bottom lists every object.

- **The Scholar:** the place's objective, steps and progress. In the library it also says what earlier places tell
  it (your camp checks and evidence, and skills you hold), and suggests a route through eight units, from vectors as
  data to linear models in matrix form and reading the maths in English. Each unit is marked *Suggested: skim*, *Core*, *Reinforce first* or
  *Go further*, with the reason and a short exercise or challenge. Every unit stays open. A **warm-up** of five quick
  questions (answers revealed, self-checked, kept only for the visit) suggests skimming the first units when all are
  right (ADR 0016).
- **Bookshelf:** its resources, opened in a new tab.
- **Study Desk:** a lesson prompt for ChatGPT, Gemini or Claude, written from the place and the step you pick. Copy
  it and open the assistant; nothing is sent by the app. In the library, the prompt also tells the tutor what earlier
  places say about the step: what you have shown, where to take more care, and what to skim or take further.
- **Practice Table:** the exercises, recorded as evidence exactly as on the map. Once an exercise has evidence,
  **How did it go?** asks you to mark each of its checks *Not yet*, *Meets the bar* or *Strong — could teach it*,
  each with what it means here. Marks earn no XP and lock nothing; the latest one counts, and the places ahead will
  use them to suggest what to reinforce or skip (ADR 0016). In the library, an exercise also shows **Reinforce** or
  **Go further** lines when earlier places call for them, for example a setup-help prompt when your camp environment
  was "Not yet".
- **Knowledge Archive:** what you have recorded here, how each check went, and the skills taught here.
- **English Corner:** the English step, and a speaking-practice prompt.

In **Trailhead Camp** the Trail Guide also suggests a route through the camp, and a "!" marks the next point not
visited yet; nothing is locked. The camp adds:

- **Outfitter's Table:** set up Python, NumPy and JupyterLab from scratch or check an existing setup, on macOS/Linux,
  Windows PowerShell or CMD, ending with a validation cell whose output goes into your evidence. A "Stuck?" prompt
  asks a tutor to diagnose.
- **Journey Map:** the learning loop with one knob: move `w`, watch predictions, errors and the MSE, then let a
  simplified optimiser (trial and comparison, no derivatives) find `w`.
- **Sorting Crates:** ten scenarios to sort as supervised or unsupervised (buttons or ←/→), with the inputs, labels,
  task and why after each.
- **Vocabulary Line:** twenty word cards (write your definition, then reveal), a glossary template to copy, and a
  quiz prompt, beside the English step.
- **Trail Signpost:** your record here, plus **Where the trail leads**: the places this one opens and what they still
  need.

What you do at these points lasts only for the visit: it is dropped on leaving, never saved, and earns no XP.
Only evidence in the Field Journal and the Vocabulary Line counts. Each place's material is in its own file in
`src/content/kits/` (`w1-camp.ts` and so on), checked against `kits/schema.ts` and gathered by
`src/content/studyKits.ts`. See ADR 0015 and ADR 0014.

In **The Observatory** (ADR 0017) the Astronomer suggests a route as the Trail Guide does. The six
shared points are the Chart Cabinet, the Observer's Desk, the Derivation Slate, the Speaking Horn and the Logbook
Shelf, with the Astronomer as mentor. Its route has nine units, from the slope of a curve to gradient descent in
NumPy, and each reads what the camp and the library said: a weak loop or NumPy reinforces, a strong dot product or
framing goes further. Its warm-up counts as Bronze in Calculus, so it can skim the first two units but never the
gradient of a loss, which asks for Silver. The Speaking Horn's prompt adapts as the lesson does.

The **Great Telescope** shows the camp's loss curve with b fixed: pick w and a width h, and the secant settles on the
derivative (−3,023 at w = 0.5). Then gradient descent from the same start at four rates — 15, 3 and 27 steps, and one
that diverges — and the camp's 11 tries beside gradient descent's 3. The **Contour Table** turns both knobs: tap the
map for the dataset gradient as an arrow across the contour lines, descend at four rates, and switch to raw
kilobytes to see the same model turn into a narrow canyon (10 steps against 20,633, by the same stopping rule). The
numbers come from `src/domain/descent.ts`, tested against the proposal; both widgets offer a prompt for an AI tutor,
and like the camp's, they last only for the visit.

In **The Cartographer's Cottage** (ADR 0018) the Cartographer suggests a route through the Tally Board, Parcel Map,
Atlas Shelf, Drafting Desk, Survey Ledger, Fireside Chair and Pigeonholes. Rain runs down the window and the hearth
flickers (both still with reduced motion); the Cartographer breathes, blinks and measures the map with a pair of
dividers. Its nine units go from
describing a scatter of readings to Bayes, samples, maximum likelihood and how sure a result can be. The cottage can be
visited before or after the observatory: before it, the units that build on derivatives and loss gradients simply stay
*Core*. Its guided exercise asks for four labelled parts, and each of its four checks names the part it reads. The
warm-up counts as Bronze in Probability, so it can skim only the first two units.

The **Tally Board** pins the Cartographer's twelve readings: switch the misread on and off and watch the mean move
while the median stays. Draw 200 seeded samples of n readings and see their means pile up with a spread close to
σ / √n; then the same idea for a metric, comparing two models only by the examples they disagree on. Its likelihood
station fits μ and σ to the readings. The **Parcel Map** asks for a guess first, then reveals a thousand parcels:
18 of the 67 flagged ones are fraud. It then shows how that answer moves with the base rate, and what a second,
independent clue adds (324 / 373). The numbers come from `src/domain/stats.ts`, tested against the proposal; each
widget offers a prompt for an AI tutor with a suggested assistant, and like the others they last only for the
visit.

In **The Practice Pavilion** (ADR 0020) the Yard Master suggests a route through the Curve Bench,
Threshold Gate, Tool Rack, Planning Table, Build Bench, Speaker's Stand and Ribbon Post. The Build Bench holds the
project; the Speaker's Stand holds the English presentation, as a room's English point now shows a place's English
step whichever it is. The project is recorded in five labelled parts, one field each (with a template to copy into
the README), and each of its five checks reads its own part; evidence from before the parts is marked as a whole.
The Tool Rack lists open datasets with their licences and DOIs, the Planning Table reviews one part at a time, the
Speaker's Stand offers a panel with two hard questions, and the Yard Master shows "Ready for the Guardian?": where
the checks behind each of the Guardian's criteria stand, read only. The Curve Bench fits polynomials with an L2 brake,
chooses by a validation set and opens a sealed chest once, its numbers drawn offline by `scripts/curve-bench.ts`
(`--check` keeps the stored file honest); the Threshold Gate counts a model's decisions at a threshold, with a cost
for each mistake and a rare class where "always no" is 95% accurate. Clouds drift between the posts and the ribbons
stream in the breeze (both still with reduced motion); the Yard Master breathes, blinks and blows the whistle.
`scripts/interior-preview.ts` renders any room, or its people's poses, to a PNG for review.

In **The Standing Stones** (ADR 0021), the World 01 discovery that the Vector Lens opens, the Stone
Reader suggests a route through the Sorting Ring, Lens Stone, Cairn of Tablets, Lantern Stone, Survey Slab, Message
Stone and Memory Cairn. The survey is recorded in four labelled parts — k-means from scratch, features and scale,
choosing K, reading the groups — each read by its own check; the Cairn of Tablets lists *Wholesale customers*, *Seeds*
and *Wine* with their licences and DOIs, and the lesson prompts ask for a prediction before every run and never name a
group before its means. The **Sorting Ring** runs k-means half a step at a time — assign, move — from four starts, one
of which stops in a worse grouping, and with an outlier; the **Lens Stone** groups stones in raw and standardised
units, compares the inertia and the silhouette for K from 1 to 8, and cuts two rings in half before revealing them.
Nothing is trained in the game: `scripts/stones-data.ts` (with `--check`) writes the centres, and the room only
assigns and measures. The runes on the Lens Stone pulse, fireflies drift over the far bank, the
lantern flickers, and the Stone Reader sometimes kneels to take a rubbing of a rune.

In **The Guardian's Gate** (ADR 0022), the World 01 boss's hall, nothing new is taught: it is where the
world is reviewed against the Guardian's five criteria and the fight is fought. The Guardian, seated in its niche, is
the mentor; **Face the Mathematical Guardian** opens the same boss fight as the map, over the room, which waits
underneath (Escape closes the fight first). The Guardian's list of "Ready for the Guardian?" — the same map the Yard Master reads — marks the
weakest criterion and leads to the point that prepares it, and its route reviews each criterion in one unit, sending a
weak check back to the room that taught it. The Speaker's Dais prepares the 20-minute oral in four blocks with a mock
oral for each; the Examiner's Table holds a sceptical examiner and a flawed evaluation to critique; the Unseen Chest
holds the trial's task, the order of work and four datasets the yard did not use (Airfoil Self-Noise, Rice, Combined
Cycle Power Plant, Raisin); and the Hall of Attempts lists every fight, criterion by criterion. On the map, the Guardian now opens its panel — fight, or enter the
hall — like any other place. The **Reckoning Tablets** set a list of ten problems, one of each kind the solve criterion
covers (a matrix product, a determinant, the chain rule, a gradient, a descent step, Bayes with a base rate, an
expectation, a variance, a likelihood and a norm), against a visible 20-minute clock that never stops anything. Answers
are checked only at the end, within each problem's tolerance; a wrong answer that matches a classic slip names it, every
miss names the room that taught it, and a line is ready to paste into the fight as evidence. The **Flawed Ledger** holds
three short evaluation reports — a leaky clinic, a chest tuned on the test, a quiet fraud at about 2% positives — with
the six kinds of flaw planted among their lines; flag a line, name the flaw, then reveal what was found, missed or
wrongly flagged, and the score as reported against the honest one. Both draw on data written once by
`scripts/guardian-data.ts` (run with `--check` to verify `src/content/guardianData.data.ts`). The hall is drawn as a
solemn stone court: glyph pillars, braziers that flicker, and the Guardian seated in its niche — awake, speaking with
its glyphs pulsing, blinking. Before it, a five-axis inlay lights each criterion as the last fight rated it, and once
the Guardian is defeated the sigil ring opens on a lit passage, the Guardian bows its head and the Axiom Sigil hangs in
the Hall of Attempts. A fight won over the room changes the hall at once.

**The Lantern Grove** (ADR 0027), the World 02 checkpoint, *From Lines to Neurons*, was built in four stages
(`docs/proposals/w2-camp-adaptive.md`). Stage 1: a clearing at dusk at the edge of the neural forest, first drawn as a
flat-colour blockout, with the Lamplighter and nine points along a suggested route — the Embers, the First
Lantern, the Twin Lanterns, Hollow Log, Firefly Bench, Stump Desk, Echo Hollow and Camp Banner. The three explorable
points opened "Nothing is laid out here yet." until stage 3. Stage 2 is in too: the review is now *Light the first neuron*,
recorded in three labelled parts — World 1 from memory, the perceptron rule, XOR and why — with five checks, three new
resources (Cornell's CS4780 notes on the perceptron, D2L on the limits of linear models, 3Blue1Brown's first lesson),
an adaptive kit of seven units whose every sign comes from World 01, a Gold warm-up, tutor rules and twelve Embers
cards, each on a World 01 check. Stage 3 is in: the **First Lantern** steps the perceptron rule through AND, OR and
XOR one corner at a time, asking first whether the weights will change, and stops XOR when its weights repeat; a
second station sets one epoch beside logistic regression. The **Twin Lanterns** show the two hidden lines, the corners
in the hidden space, the layers folded into W₂W₁ without the bend, and a sigmoid of three steepnesses. The **Embers**
turn the cards from the check you marked weakest, and send each miss back to the point of the World 01 room that taught
it. The runs are made offline by `scripts/grove-data.ts` (checked by `npm run check:data`); nothing is saved. Stage 4 is the
final art: a violet sky going rose behind two layers of forest, synapse trees with violet crowns, dark moss and leaf
litter, roots glowing cyan with pulses running to the fire, fireflies along the tree line, the fire burning, and the
Lamplighter in four poses (standing, breathing, blinking, raising the pole to a lantern).

**The Perceptron Shrine** (ADR 0028), World 02's first main place, *Layers and Activations*, was built in four
stages (`docs/proposals/w2-shrine-adaptive.md`). Stage 1 is in: an open-roofed stone shrine at dusk, drawn as a
flat-colour blockout, with three rows of four columns (one row per layer) either side of an aisle to the altar, cyan
roots joining each row to the next, the Shrinekeeper (a stand-in) and eight points along a suggested route — the
Folding Glass, Scroll Niche, Reading Plinth, the Four Flames, Rune Table, Whispering Alcove and Layer Stele. Stage 2 is in too: *Build the forward pass* is
recorded in three labelled parts — the forward pass, four activations, saturation and dead units — with six checks;
the hand calculation uses the shrine's own network; Dive into Deep Learning is cited by section title (its MLP chapter
is now 4.1), beside CS231n's notes on activations and Colah's post on layers and topology; an adaptive kit of eight
units reads World 01 and the grove's checks, with a Gold warm-up and tutor rules. Stage 3 is in: the **Folding Glass**
traces x = (1, 2) through the shrine's network after a guess, bends a grid of the plane through the first layer with
any of five activations, stacks D2L's tent up to four times (2, 4, 8, 16 pieces) and shows the network without its
ReLUs folding into one layer; the **Four Flames** plots the four activations and their slopes with a z slider, a
sigmoid layer saturating as its weights spread (from a sample drawn once by `scripts/shrine-data.ts`) and ReLU units
dying as their biases are pushed down, with a Leaky ReLU switch. Nothing there is recorded or trained.
Stage 4 is in: the final art — a dusk sky over a carved wall with a frieze of neurons, flagstones and a dais,
the runner to the altar, fluted columns with cyan runes, the roots with pulses climbing from the door to the altar,
the four braziers burning in the activations' colours, motes in the dusk, and the Shrinekeeper in four poses
(standing, breathing, blinking, raising the staff to light the next row).

**The Great Neuron Tree** (ADR 0029), World 02's second main place, *Backpropagation*, was built in four
stages (`docs/proposals/w2-tree-adaptive.md`). Stage 1 is in: a clearing round a great tree at dusk, drawn as a
flat-colour blockout, with the trunk closing the north under a violet crown, two rings of roots carrying the signal up
in cyan and the blame down in amber, the Rootwarden (a stand-in) at the foot of the trunk, and nine points along a
suggested route — the Potting Bench (the kit point where PyTorch will be set up), the Roots of Blame, Hollow Archive,
Bark Desk, the Three Winds, Ring Stump, the Knothole and Seed Shelf. The two widgets open "Nothing is laid
out here yet." until stage 3. Stage 2 is in: *Derive the backward pass* is recorded in two labelled parts — blame by hand
on the shrine's own network with a softmax and cross-entropy (the unit that stayed dark gets no gradient), and your own
scalar autograd, checked against central differences — and *Train with optimisers* in three — the training loop on
Fashion-MNIST, SGD against momentum and Adam, initialisation and batch normalisation — with seven checks; the resources
are micrograd, Dive into Deep Learning's *Backpropagation* (4.3, by section title) and PyTorch's *Learn the Basics*; an
adaptive kit of nine units reads the Observatory's, the library's and the shrine's checks, with a Gold warm-up and tutor
rules. The Potting Bench adds `torch` and `torchvision` to the journey's environment (the CPU-only build on Linux,
as PyTorch's own selector gives it) and proves the kit with autograd: x³ at 2 has slope 12. Stage 3 is in: the **Roots of Blame**
send L = (a·b + c)² back knot by knot (a guess before each reveal), switch the add, multiply and max gates, follow the
blame through the shrine's network from the output back (the dark unit's row gets none) and check one gradient against
central and forward differences on log scales, down to where rounding wins, and at a ReLU's kink; the **Three Winds**
send SGD, momentum and Adam down f = ½(x² + 25y²) (88, 48 and 61 steps), SGD on both sides of its limit η = 2/25,
momentum with more and more memory, and Adam with and without its bias correction. The runs and differences are made
offline by `scripts/tree-data.ts`.
Stage 4 is in: the final art — a dusk sky over two layers of forest, the great trunk in bark plates with moss under a
violet crown of cyan buds and amber leaves, raised roots that thicken towards the tree with a cyan and an amber groove,
thinner ones winding over the moss to the furniture, and one grey-violet root that never lit; the Hollow Archive and
the Knothole in two old trunks; pulses running up the roots in cyan and down in amber, leaves falling, fireflies, the
amber coming down the slab's graph a level at a time, three leaves racing down the sand on their real paths, and the
Rootwarden in four poses (standing, breathing, blinking, planting the staff).

**The Hermit's Toadstool** (ADR 0033), World 02's side place, *Tokens and Embeddings*, is being built in four
stages (`docs/proposals/w2-hut-adaptive.md`). Stage 1 is in: the inside of a giant mushroom, drawn as a flat-colour
blockout, with cream gills fanning out overhead, a round woven rug, the great loom against the north wall with the
Word-Weaver (a stand-in) in front of it, and nine points along a suggested route — the Spore Satchel (the kit point where
tiktoken is added and the GloVe vectors downloaded; the hut may come before the tree, so it cannot count on PyTorch), the Merge Loom,
Shelf of Spools, Mushroom Desk, the Spore Field, Pattern Board, the Listening Horn and Thread Basket. Stage 2 is in: *Build a tokenizer* is recorded in three labelled
parts — your own byte-level BPE after minbpe, with its first merges and a round trip on unseen text; the same paragraph
in English and Portuguese and a piece of code counted against tiktoken's `o200k_base`, per word; and the 50-dimensional
GloVe vectors, their neighbours and analogies, with the question's own words left out — with five checks; the resources
are minbpe, the Hugging Face course's *Byte-Pair Encoding tokenization* and Dive into Deep Learning's *Word Similarity
and Analogy* (by section title); an adaptive kit of eight units reads the library's and the shrine's checks, with a Gold
warm-up and tutor rules. The Spore Satchel adds only `tiktoken` and reads gensim-data's GloVe file with NumPy:
gensim itself builds no wheel for Python 3.14 or newer. Stage 3 is in: `domain/tokens.ts` (bytes, byte-pair merges with
minbpe's tie rule, encode and decode, the split, cosine, dot product, analogies) and `scripts/hut-data.ts`, checked by
`check:data`. The Merge Loom asks for bytes and for the next pair before each of eight merges, names the pairs that
tied, encodes four new words and trains a sentence with and without a split ("the␣w" crosses a gap without one); the
Spore Field looks a row up by its id, ranks a word's neighbours by cosine and by dot product, and shows two analogies
with and without their own words, on a toy table whose four dimensions have names only because it is a toy.
Stage 4 is in: the final art. The cap's gills fan out overhead, each lit on one side; the walls are the stem's pale flesh
with its fibres; the floor is packed earth with pebbles and small toadstools; the rug is woven in rings. Three things
move — the great loom's shuttle, a knot running down the Merge Loom's threads, the spores rising in three clusters and
one violet stray — and the desk's candle flickers. The Word-Weaver, under a spotted toadstool cap, stands, breathes,
blinks and weaves, raising a spool of amber thread.

**The Trial of Attention** (ADR 0034), World 02's challenge, *Attention, Built by Hand*, was built in four stages
(`docs/proposals/w2-trial-adaptive.md`). Stage 1 is in: the owls' dais of the map at night, drawn as a flat-colour
blockout — a treeline of pines, mossy ground, a trail from the south, the stone dais with a cyan rune ring and four rune
stones (*the owl saw it*), the Owl Arbiter (a stand-in) north of it, four owl totems in an arc on the east side — and nine
points along a suggested route: the Torch Brazier (the kit point; nothing to install, the tree's PyTorch is enough), the
Gazing Circle, Scroll Cairn, Lantern Lectern, the Four Totems, Proving Slab, Herald's Rostrum and Feather Ledger. The map
label is now *The Trial of Attention*. Stage 2 is in: *Project 2* is recorded in five labelled parts — attention by hand,
checked against PyTorch's `scaled_dot_product_attention`; heads and the causal mask, with a causality test; the pre-LN block;
a character-level mini-GPT on tiny Shakespeare; and an attention map with one ablation — with six checks. Karpathy's *Let's
build GPT* and its `ng-video-lecture` code replace nanoGPT, which calls itself deprecated, beside Dive into Deep Learning's
attention chapter (by section title) and *The Illustrated Transformer*. The Torch Brazier installs nothing (PyTorch came with
the tree): its cell checks causal attention and fetches the corpus; the small configuration it suggests, 824,897 parameters,
trained 5,000 steps in under 4 minutes on a laptop CPU. An adaptive kit of ten units reads the tree's, the hut's and the
shrine's checks, and the Owl Arbiter shows **Ready for the Titan?**, the World 02 checks behind each of the Titan's criteria. Stage 3 is in: the Gazing Circle
follows one head over *the owl saw it* (scores, the √d scale, the causal mask, the mix) and the Four Totems compares two
heads, puts the same words in two orders with and without positions, and follows the shapes and parameters of two small
GPTs. The arithmetic is `domain/attention.ts`, and `scripts/trial-data.ts` writes the data, checked by `check:data`.
Stage 4 is in: the final art. A full moon stands in a gate of three stones over two depths of pines; flagstones spread from
the dais and give way to moss. Four things move — the four stones ask in turn, threads of light running to the stones each
may see, as strong as the kit's weights under the mask; the totems open their eyes one after another; the brazier burns; the
herald's banner stirs. The Owl Arbiter stands, breathes, blinks and lowers the owl mask, its eyes alight.

**The Moonwell** (ADR 0035), World 02's optional discovery, *The Deep Well*, was built in four stages
(`docs/proposals/w2-well-adaptive.md`). Stage 1 is in: a glade lit from below by the well, as a blockout, with the Well Keeper
beside the basin and nine points. Stage 2 is in: the review in three parts, with training from scratch as the comparison and
the old text measured again after fine-tuning; whoever has not done the trial may use the lecture's `gpt.py` as the base. The
Bucket Winch installs nothing: its cell fetches tiny Shakespeare and *Alice's Adventures in Wonderland* and keeps the second
to the characters the first one has. The units' numbers come from three seeds of a real run.
Stage 3 is in: the Moon Pool (the next letter as the label; what more text changes) and the Silver Cup (a trained start
against a fresh one, cups of four sizes, and what is forgotten), on a 27 × 27 table that predicts a letter from the one
before. The arithmetic is `domain/bigram.ts`; `scripts/well-data.ts` trains from the letter-pair counts in
`scripts/data/well-counts.json` and is checked by `check:data`. `scripts/well-counts.ts` makes those counts from the two
texts, which stay out of the repository; it needs the network, so CI does not run it.
Stage 4 is in: the final art. Great pines close over the glade, and its light comes from the water. Four things move — letters
rise through the well and out of its arch while the cup's amber stains one edge of it; the cup drips into its channel; the
bottles glint in turn; rings spread in the Echo Stone. The Well Keeper stands, breathes, blinks and sounds with a marked line.

**The Hollow of Many Layers** (ADR 0036), the Transformer Titan's room and the last of World 02, was built in four stages
(`docs/proposals/w2-hydra-adaptive.md`), on the Guardian's pattern: one point per criterion, and the fight opened from inside.
Stage 1 is in: a cavern under the forest, as a blockout, with the three-headed Titan as its own mentor and eight points.
Stage 2 is in: the trial's task names the point that prepares each criterion; six review units rest on World 02's checks and send
a weak one back to its room; “Ready for the Titan?” has one source, read by the Owl Arbiter too. The Regrowth Bed holds four
tests for a block written from memory, measured on a right block and six broken ones: every broken one still trains.
Stage 3 is in: the Shed Scales, four lists of ten timed problems from a forward pass to a block's parameter count, and the
Duelling Heads, five pairs of small GPTs trained offline on three seeds, where the learner predicts, compares and then judges
what the result proves.
Stage 4 is in: the final art and the music. The Titan's three heads speak in turn; five root rings on the floor light with the
last fight's ratings; after the victory the heads rest, the roof opens to World 02's first daylight and the *Attention Core*
hangs over the rings. The hut, the trial, the well and the hollow each have their own music, and the fight takes over from the
hollow's at the same point.

**The Caravan Rest** (ADR 0037), World 03's checkpoint and its first room, was built in four stages
(`docs/proposals/w3-camp-adaptive.md`): it reviews World 02 and teaches the use of hosted models (tokens, cost, sampling and context).
Stage 1 is in: a caravan's camp at golden hour, as a blockout, with the Caravan Master and ten points.
Stage 2 is in: the review in four parts with six checks, seven units, the Supply Chest (a key kept out of the code, a spending limit, or a local
model with neither) and the Embers again, with twelve cards on World 02.
Stage 3 is in: the Dice Rug, where temperature and top-p load the next-token chances GPT-2 small gave three sentences (recorded offline by
`scripts/dice-logits.ts`), and the Toll Scale, with the receipt of a conversation, the window it must fit in and what a count of hits proves.
Stage 4 is in: the final art, the last hour of sun over a striped tent, a burning fire, a chewing camel and the city of scribes on the
horizon, and the room's own music.

**The Scriptorium** (ADR 0038), World 03's first main place, *Prompts, Schemas and Tools*, was built in four stages
(`docs/proposals/w3-scriptorium-adaptive.md`): a sandstone hall with three arches open to the golden city and a star of tiles in the light of its dome, with the
Master Scribe and ten points; and the content: 40 examples with a sealed half, a prompt log, a validated form, a tool loop written by hand with
three traces, and the Ink Cabinet. Three widgets: the Proof Desk (better, or lucky?), the Stencil Press (a schema as a mask over GPT-2's recorded
chances, `scripts/stencil-logits.ts`) and the Courier's Window (eight calls to run, correct, escalate or refuse).
Two scribes write, the press prints and the Master Scribe seals what may leave, to the room's own music.

The room shows at whole-number scales, never below 2×; when it does not fit, the camera follows the explorer.

**Room only** (the eye button, or H, the same switch as Map only) lets the room fill the screen: a plate with the room's
name and XP, a back button and a row of point icons float over it, and a panel opens as a sheet over the room
instead of shrinking it. On a phone on its side it is always on. The camera keeps the explorer clear of the HUD
(ADR 0019).

**Back to the map**, Esc or the doormat (or the trail out of the camp) returns to the map as you left it. Interiors are data in
`src/content/interiors.ts`, separate from what is studied. See ADR 0014.

## Player menu, items and gear

**Menu** in the HUD opens the player menu, with three tabs:
- **Character:** a paper doll. Your explorer is drawn in detail (36×64) with the gear worn, and five equipment slots
  sit around them. A slot opens a picker with the gear you hold for it and how to earn the rest. Beside it are your
  level, XP and totals.
- **Inventory:** every item in a square slot: teal for gear, gold for relics, hatched until found, E when worn.
  Choose one to see what it does and how to earn it.
- **Skills:** the skill tree as a graph (below).

Items are never bought or dropped at random:
- **Relics** come from defeating each world's guardian and are the key to the next world.
- **Gear** (Vector Lens, Gradient Gauntlets, Prompt Climbers, Tide Suit, Thermal Coat, Star Visor) comes from Silver
  mastery in a skill. Each piece opens one optional place, and it shows on your explorer on the map.

The main path never needs gear. Items are worked out from the journal, never stored; only the gear you chose to wear
is saved. Items are data in `src/content/items.ts`. See ADR 0008.

Using an item plays on the map: the explorer raises it and a trail of light runs along the road to what it opens, which
lights up when the trail arrives. This happens on its own when you earn the item:
- **gear:** when you close the menu;
- **relic:** when you return to the overworld; the explorer then walks to the new world.

**Use** in the Inventory plays it again. See ADR 0009.

## Skill tree

The **Skills** tab of the player menu shows the skill tree as a graph, laid out from each skill's prerequisites. It
has seven groups and 31 skills, including a Professional English track. Each node has its group's glyph and a ring in its medal's colour. A connector lights up
once the skill below has Bronze. Drag or scroll to pan, and use the arrow keys to move between skills (ADR 0010). A skill opens once
you start a mission that teaches it and the skills it builds on have Bronze. Then record each level with written evidence:
**Bronze** — explain the basics; **Silver** — solve problems and implement a solution; **Gold** — teach it, compare
approaches and defend a decision. Each skill says what each level means for it. Mastery is never granted by completing places and earns no XP. Skills are data in
`src/content/skills.ts` — see ADR 0007.

## Saving

Progress is saved automatically in this browser after every change; the dot on the **Save** button shows the state
(green saved, rose demo running, gold storage blocked or failing). From the Save menu you can **Export JSON** (a copy to keep or
move to another device), **Import JSON** (shows a summary and asks before replacing your progress) and **Reset progress**
(type "start over"). The previous save is kept as a backup and a damaged save is never deleted — see ADR 0005.
