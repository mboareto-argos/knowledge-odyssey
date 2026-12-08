# ADR 0032 — Sound effects, the mix and the sound controls

Status: accepted · stage 1 implemented (effects, mix, controls) · 2026-12-07

## Context

After the opening (ADR 0031) the game fell silent on the map. The work follows
`docs/proposals/game-audio.md` (approved 2026-12-07 with the §7
recommendations: effects generated in code, Music/Effects/Voice switches and a
volume in the player menu with a mute button and M everywhere, footsteps, one
PR per stage, World 1 in two approvals). Stage 1 is the effects, the mix and
the controls; the music of the overworld, the worlds and the rooms comes in
later stages, each with its own preview and approval.

## Decision

### Effects as data, rendered in the game

- **Each effect is a few layers** (`src/audio/sfx.ts`): a tone that may glide,
  a plucked string (Karplus–Strong), or seeded noise through a swept
  state-variable filter, under an envelope; bells add inharmonic partials;
  some have a small room of three short echoes. A DC blocker keeps pulses and
  plucks centred, each effect is normalised to its own peak (quiet for the
  interface, fuller for fanfares) and fades over its last 5 ms.
- **25 sounds for 22 effects** (footsteps on earth, wood and stone), approved
  by ear from `docs/proposals/game-audio-sfx.m4a` (`npx tsx scripts/sfx-preview.ts <out.wav>`).
- **Rendered on first use, then kept** (`src/audio/effects.ts`), at 32 kHz:
  the noise and bells want more than the music's 22 kHz, and the whole set is
  a few hundred kilobytes in memory. Nothing is downloaded; the PWA does not grow.

### The mix

One audio context, owned by the music player, with three buses into one volume:

| Bus | Level | |
| --- | --- | --- |
| Music | −18 dB | −28 dB under the narrator; −24 dB (about 6 dB down) under a fanfare |
| Effects | −12 dB | through a limiter (a hard, fast compressor at −3 dB) so several at once never clip |
| Voice | 0 dB | the narrator |

Fanfares are *complete*, *levelUp*, *mastery*, *worldOpen* and *bossWin*.

### When effects play

- **Progress, one effect per command.** The store records a `cue` for every
  command it runs (its type and outcome, or null when refused).
  `effectFor(outcome)` picks the most important thing that happened: boss
  (won or *not yet*), world opened, level, mastery, item, place completed,
  place unlocked, evidence. A check earns nothing (ADR 0016) and is stamped
  (*check*); a refused command is *denied*; starting a mission is quiet.
- **The store's other changes** (`cuesFor` in `src/app/gameSound.ts`): a map
  changed (*travel*), a room entered or left (*door*), the boss fight opened
  (*bossEnter*), a dialog opened or closed (*open*, *close*), the view toggled
  (*toggle*). A whole other progress loading (demo, import, reset) plays none of them.
- **The map and the rooms**: footsteps from the explorer's stride (every
  280 ms of walking, steered or routed), on earth on the map and on each
  room's floor; *arrive* when the explorer reaches the place the learner
  picked; *point* when a point in a room is used; *reveal* when an item's
  trail sets off; *save* on export and import.
- **Clicks tick.** A click on a control plays *tick* just after it, unless the
  same click set off a richer effect, which then plays alone; a control marked
  `aria-disabled` (a locked world) is *denied*.
- **Limits.** One effect never plays twice within 60 ms; footsteps share a
  limit of one per 240 ms (about four a second), each a little higher or lower
  so a walk does not drone. Reduced motion does not silence effects: sound is
  not motion. Demos play them as usual.

### The sound controls

- **The preference** becomes `{ music, effects, voice, volume, muted }`, still
  kept with the view preferences, apart from the save (`SAVE_VERSION` is
  unchanged). The opening's setting is migrated: *on* → everything, *voice* →
  the voice alone, *off* → muted. A damaged field keeps its default.
- **The mute button** sits in the opening's corner (where the three-state
  button was), in the top bar, on the map-only HUD and in the rooms' bar and
  corner. It and **M** (anywhere but a text field) silence everything and
  bring back what was on, the switches kept; unmuting when nothing was on
  turns everything on.
- **The player menu's Guide tab** has a *Sound* section: *Music*, *Effects*
  and *Voice* switches (`role="switch"`) and a volume slider, 0–100 %. It sits
  with the tours rather than in a tab of its own, which would have needed a
  new tab glyph and room in the tab row on a phone.
- **The demo bar's sound board** (development only) has a button per effect,
  played past the limits and even with *Effects* off (muted, it stays silent).

### Testing

- Unit: every effect renders to its length, at its peak, below full scale,
  centred, ending in silence and deterministic; the outcome's priority order;
  the player's limits, the tick giving way and the fanfare dip on a stand-in
  context; the mix's levels and limiter; the hero's footsteps; the store's
  cues; the preference's migration, mute and persistence.
- Smoke (`e2e/sound.e2e.ts`): with a stand-in AudioContext that names each
  effect by its rendered length, a locked world is refused, maps are travelled
  between, a room's doors and footsteps are heard, the menu opens with its
  sound, *Effects* off silences the effects, and the mute button and M mute
  and unmute with the switches kept. Other smoke tests stay muted (the
  fixture stores the old *off*, which also covers the migration).

## Consequences

- The game confirms what happens with sound, never only with sound: everything
  is still on screen.
- Effects cost no download; rendering one takes a few milliseconds the first
  time it is wanted.
- The mix is in place for the music of stages 2–5: the overworld's theme, each
  world's and each room's will play into the music bus, cross-faded like the
  opening's.
- The preference's old three-state form is still read, so a device that last
  ran the opening's first version keeps its choice.
