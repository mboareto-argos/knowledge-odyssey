# ADR 0032 — Sound effects, the mix and the sound controls

Status: accepted · the narration and its *Voice* switch removed 2026-12-17 (see *The narration removed*) · stages 1–5 implemented (effects, mix, controls; the overworld's music; World 1's theme, its seven rooms and the guardian's fight; World 2's theme, its three rooms and the Titan's fight; World 3's theme and the Devourer's fight; World 4's theme and the Overlord's fight; World 5's theme and the Colossus's fight; World 6's theme and the Final Intelligence's fight) · 2026-12-08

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

One audio context, owned by the music player, with two buses into one volume
(a third, the narrator's voice, went with the narration):

| Bus | Level | |
| --- | --- | --- |
| Music | −18 dB | −24 dB (about 6 dB down) under a fanfare |
| Effects | −12 dB | through a limiter (a hard, fast compressor at −3 dB) so several at once never clip |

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

- **The preference** becomes `{ music, effects, volume, muted }`, still
  kept with the view preferences, apart from the save (`SAVE_VERSION` is
  unchanged). The opening's setting is migrated: *on* → everything, *voice* →
  music off, *off* → muted; a `voice` switch saved before the narration was
  removed is ignored. A damaged field keeps its default.
- **The mute button** sits in the opening's corner (where the three-state
  button was), in the top bar, on the map-only HUD and in the rooms' bar and
  corner. It and **M** (anywhere but a text field) silence everything and
  bring back what was on, the switches kept; unmuting when nothing was on
  turns everything on.
- **The player menu's Guide tab** has a *Sound* section: *Music* and
  *Effects* switches (`role="switch"`) and a volume slider, 0–100 %. It sits
  with the tours rather than in a tab of its own, which would have needed a
  new tab glyph and room in the tab row on a phone.
- **The demo bar's sound board** (development only) has a button per effect,
  played past the limits and even with *Effects* off (muted, it stays silent).

### The overworld's music (stage 2)

- **"The six worlds"** (`THEMES.overworld` in `src/audio/score.ts`): 72 bpm,
  six phrases of three bars, 60 s in all, one per world in its key and timbre —
  D major pentatonic (flute over a plucked figure), E dorian (bells), G
  mixolydian (harpsichord over strings), A minor (flute and organ), C minor (a
  pulsing bass, arpeggio and harpsichord), B lydian (choir and bells); B major
  turns to D major as the loop begins again. Each phrase is a `Section` with
  its own scale, which the tests check every note against. Approved by ear
  from `docs/proposals/game-audio-overworld.m4a` (`npx tsx scripts/overworld-preview.ts <out.wav>`).
- **New voices** in the synthesizer: flute, harpsichord, strings, a choir
  (harmonics weighted towards the formants of "ah") and a small organ. No
  noise, so no real percussion yet: World 5 pulses with its bass.
- **Locked worlds from afar.** The chords are always heard; each motif note
  carries its world. `overworldWith(open)` marks a locked world's notes `dim`,
  and the synthesizer plays them through a 650 Hz low-pass, 8 dB down. The
  theme has a fixed gain (it would otherwise be turned up when motifs are
  dimmed), set so the whole theme peaks near 0.85; the phrases are within
  about 2 dB of each other.
- **Tracks.** The player plays a `TrackId`: a theme, or `overworld:12` (Worlds
  1 and 2 open). When a world opens, the new version takes over where the
  loop is, cross-faded, so the music carries on with the new motif in it.
  Only the overworld's version playing is kept (about 5 MB at 22 kHz); a
  version rendered ahead stays until another takes over.
- **One director** (`musicTrack` in `src/app/gameSound.ts`): the opening's
  theme for its step, then "The six worlds" as heard with the worlds open in
  the progress shown (a demo's included); none with Music off or muted. The
  opening's own music hook is gone. Until each world has its own theme
  (stages 3–5), "The six worlds" also plays on the worlds' maps, in the rooms
  and under the boss fight.
- **No wait at the map.** On the first gesture over the opening, the map's
  version starts rendering (about half a second to a second and a half), so
  Continue cross-fades straight into it.

### World 1's map and camp (stage 3, first approval)

- **"The Foundations"** (`THEMES.world1`): World 1's map, D major pentatonic at
  80 bpm, sixteen bars (48 s). A plucked string keeps time; the flute sings
  World 1's motif — the one "The six worlds" passes through — and answers it;
  the harpsichord takes the tune over strings in the second half. Its chords
  stay within the five notes (no G, no C♯), open and unresolved.
- **"By the fire"** (`THEMES.camp1`): the camp's variation, 66 bpm, twelve bars
  (44 s): the plucked string alone and low, a pad, the motif once on the flute
  an octave down, the string answering it. Both approved by ear from
  `docs/proposals/game-audio-world1.m4a` (`npx tsx scripts/world1-preview.ts <out.wav>`).
- **A plucked string** (`pluck` in `src/audio/synth.ts`): Karplus–Strong, a
  burst of seeded noise round a delay line read with cubic interpolation, so it
  is the same on every render and in tune within half a cent up to A5.
- **Loudness, not peak.** World themes have a fixed gain set so they sit at the
  overworld's loudness (about −15 dB RMS): going from one map to the other, or
  into a room, does not jump.
- **The director** now picks, past the opening: a room's own variation, else
  its world's theme; a world's map (and its boss fight) its world's theme; the
  overworld (and, until stage 5 was done, a world without a theme yet), "The six worlds". (Until the
  second approval, World 1's other rooms played "The Foundations".)
- **Picking up where it was.** A loop left less than 90 s ago starts again
  where it was left: out of the camp, the map has not moved on; back in, the
  fire carries on. Versions of one theme still follow each other at the loop's
  point; anything else starts from the top.
- **Only the loops in use are kept**: the one playing, the one just left (the
  map under a room, the room just walked out of) unless it was a version of
  the same theme, and one rendered ahead. Over the opening, the music that
  follows it renders ahead: World 1's for a new journey, the map's for a
  journey under way.

### World 1's other rooms and the guardian (stage 3, second approval)

Each a variation of World 1's motif in its five notes, approved by ear from
`docs/proposals/game-audio-world1-rooms.m4a` (`npx tsx scripts/world1-rooms-preview.ts <out.wav>`):

| Room | Theme | Character |
| --- | --- | --- |
| Library | "The quiet stacks", 84 bpm, 46 s | the harpsichord alone in two voices, softly; the motif as written, a step up, a step down |
| Observatory | "Under the dome", 58 bpm, 50 s | pad and choir, the motif on high bells, single bells scattered like stars |
| Cottage | "Hearth", 62 bpm, 46 s | strings, the motif low then the answer high, a plucked bass, the fire crackling |
| Standing stones | "The standing stones", 56 bpm, 43 s | a drone on B and its fifth, a choir in open fourths and fifths, the flute falling in fourths |
| Yard | "Workshop", 96 bpm, 40 s | a hammer on wood, a light kick, the plucked string, harpsichord and flute |
| Guardian | "The guardian", 102 bpm, 47 s | the five notes heard from B: a driving bass, string stabs, the motif a step down on the organ |

- **Percussion** in the synthesizer: a kick (a sine falling fast to its
  pitch), a closed hat (a burst of noise, deterministic: the same sample for
  the same instant) and a wooden knock. They also make the cottage's fire.
- **The guardian's fight** is a version of its room's theme (`versionOf`):
  the same notes with a kick, a knock on two and four and hats. Opening the
  fight, over the room or from the map, the fight takes over at the same point
  of the loop; leaving it, the room's comes back at the fight's point. Both
  share one gain, so the drums make the fight louder (about 1 dB). While the
  room plays, the fight is rendered ahead (`NEXT_TRACK`), so the drums come in
  at once, and the room is kept under the fight: only an older version of the
  overworld's is freed when another takes over, since worlds do not close.
- **Gains** put each room near the maps' loudness (about −15 dB RMS); the
  library sits a little under (restrained) and the yard too (its knocks would
  peak too high).
- **Every theme loops for its own length** — a few tempos were nudged by a
  bpm or two after the preview (observatory 60→58, cottage 63→62, guardian
  100→102) — so the smoke tests can tell them apart; a theme's versions share
  a length and are told apart by loudness.

### World 2 (stage 4)

In E dorian, each a variation of World 2's motif (the one its bells play in
"The six worlds"), approved by ear from `docs/proposals/game-audio-world2.m4a`
(`npx tsx scripts/world2-preview.ts <out.wav>`):

| Where | Theme | Character |
| --- | --- | --- |
| World 2's map | "The Neural Universe", 76 bpm, 51 s | a forest at night: a breathing pad, a soft double pulse like a heartbeat, fireflies (quick high bells in pairs); the motif on bells, then on the harp a third up |
| Lantern Grove (camp) | "Lanterns", 70 bpm, 41 s | the plucked string, the motif on low bells, a few fireflies |
| Perceptron Shrine | "The shrine", 64 bpm, 45 s | organ and choir, a low bell tolling each bar, the motif at half speed on the organ |
| Great Neuron Tree | "The great tree", 72 bpm, 47 s | strings, a plucked figure growing louder through the loop; the motif on bells, then upside down on the strings (the backward pass) |
| The Titan's fight (w2-hydra) | "The Titan", 112 bpm, 51 s | drums throughout; the heads answer each other (organ, harpsichord a third up, bells a fifth up) and join in unison; the flute takes the whole motif |

- The Titan had no room then, so its fight was written first. Its room's theme
  came later as a version without the drums, with those of the hut, the trial
  and the well (ADR 0036, stage 4).
- `step` walks any scale (taken in ascending order from C), so a tune can be
  moved a third or a fifth up in E dorian as in World 1's pentatonic.
- Gains put the map and the tree near −15 dB RMS; the camp, the shrine and the
  Titan sit a little under, so their bells and drums peak no higher than 0.9.

### World 3 (stage 5, first world)

In G mixolydian, each a variation of World 3's motif (the one its harpsichord
plays in "The six worlds"), approved by ear from
`docs/proposals/game-audio-world3.m4a` (`npx tsx scripts/world3-preview.ts <out.wav>`):

- **"The LLM Frontier"** on World 3's map, 88 bpm, 55 s: a city of scribes.
  The harpsichord runs in eighths like pens on paper over strings and plays
  the motif; the choir sings it slowly; the harpsichord takes it two steps up.
- **"The Knowledge Devourer"**, its boss's fight (`w3-spire`), 108 bpm, 53 s:
  the same seven notes heard from E (phrygian, darker), drums throughout. The
  motif is swallowed (two steps down on the organ), then spat out backwards on
  the harpsichord, loud and sure of itself — the confident nonsense of the
  boss's description — and dragged out by the choir.
- World 3's places have no rooms yet: all play its map's theme. Each room
  will bring its variation with its art stage.

### World 4 (stage 5, second world)

In A minor, each a variation of World 4's motif (the one its flute plays in
"The six worlds"), approved by ear from
`docs/proposals/game-audio-world4.m4a` (`npx tsx scripts/world4-preview.ts <out.wav>`):

- **"Agentic Realms"** on World 4's map, 80 bpm, 54 s: an archipelago of
  outposts. The organ holds the chords like a sea, the bass rows on one and
  three, oars knock and a shaker hisses, a harp picks between the islands; the
  flute plays the motif and its answer, then the motif two steps up, the organ
  takes it down low and the flute brings it home.
- **"The Autonomous Overlord"**, its boss's fight (`w4-kraken`), 116 bpm,
  54 s, drums throughout. Its arms come in one by one — a plucked string, a
  harpsichord and an arpeggio — each looping on its own count of three, five
  and seven eighths, so they never line up the same way twice: arms acting on
  their own, as the boss's description has it. The organ plays the motif low,
  the flute takes it and its answer over the arms, and the two end together
  two steps up. It sits about 0.3 dB under the maps so it peaks no higher
  than 0.9.
- World 4's places have no rooms yet: all play its map's theme.

### World 5 (stage 5, third world)

In C minor, each a variation of World 5's motif (the one its arpeggio plays
in "The six worlds"), approved by ear from
`docs/proposals/game-audio-world5.m4a` (`npx tsx scripts/world5-preview.ts <out.wav>`):

- **"The Production Empire"** on World 5's map, 96 bpm, 55 s: an industrial
  city. The bass pulses in eighths and the harpsichord turns like machinery
  (both from one helper, `machinery`); hammers strike on two and four over a
  quiet kick and a ticking hat. The arpeggio plays the motif and its answer,
  then the motif two steps up; the strings rise and take the motif low, and
  the arpeggio closes the shift.
- **"The Production Colossus"**, its boss's fight (`w5-colossus`), 124 bpm,
  54 s, a kick on every beat. The arpeggio plays the motif and its answer,
  the harpsichord the motif two steps up; then the power fails — two bars of
  a bell alarm and a ticking clock — and the machine comes back at full load,
  the motif on the arpeggio and the strings together: "reliable, secure and
  affordable, or not at all", as the boss's description has it.
- World 5's hats are written on C7 (the hat's noise has no pitch) so every
  note stays in C minor for the scale check.
- World 5's places have no rooms yet: all play its map's theme.

### World 6 (stage 5, the last world)

In B lydian, each a variation of World 6's motif (the one its bells play in
"The six worlds"), approved by ear from
`docs/proposals/game-audio-world6.m4a` (`npx tsx scripts/world6-preview.ts <out.wav>`):

- **"Beyond Intelligence"** on World 6's map, 68 bpm, 56 s: floating islands
  and cosmic structures. The choir and a wide pad hold the chords over a held
  bass (`sky`), bells sparkle two octaves up; the bells play the motif, the
  choir sings it slowly, the bells take it two steps up and the choir brings
  it home.
- **"The Final Intelligence"**, the last boss's fight (`w6-singularity`),
  120 bpm, 56 s, drums throughout. It "asks not what you learned, but what
  you can discover", and answers with the journey: each world's motif comes
  back on that world's instrument — World 1's flute, World 2's bells, World
  3's harpsichord, World 4's organ, World 5's arpeggio — moved into B lydian
  step for step (`inB`: each note keeps its step of its own scale, a
  five-note scale's as 1 2 3 5 6); then World 6's own on the choir and bells,
  and at last everything together, two steps up.
- World 6's places have no rooms yet: all play its map's theme. Every world
  now has its theme and every boss its fight; a unit test holds that.
- The choir is the dearest voice to render: in the browser World 6's map
  starts in about 0.45 s and the fight in about 0.7 s (the others take 0.2–
  0.4 s), still inside the cross-fade's feel.

### The narration removed

On 2026-12-17 the user chose a game with music, effects and ambience and no
voice: the Chronicler's recorded lines (ADR 0031, stage 2) were not going to
be re-recorded, so they were taken out rather than kept as they were.

- Gone: `src/audio/narrator.ts`, `src/content/narration.ts` and its manifest,
  `scripts/narration.ts` and its check, the seven `.opus` files in
  `public/audio/narration/` (about 0.9 MB off the first visit and the
  precache, which no longer lists `opus`), the voice bus and the music's dip
  under it, the *Voice* switch, and the mute button's *voice* icon (it now
  shows sound or none).
- The prologue types at its own pace again, 28 ms a letter, as before ADR
  0031; Next completes a line, then goes on. The Chronicler still writes the
  journal: he is a character, not a voice.
- The raw takes in `assets/narration/raw/` stay on the author's machine,
  outside git (still ignored).
- A smoke test holds it: through the prologue and the name, no audio file is
  fetched, nothing is decoded and the music is never dipped.

### Testing

- Unit: every effect renders to its length, at its peak, below full scale,
  centred, ending in silence and deterministic; the outcome's priority order;
  the player's limits, the tick giving way and the fanfare dip on a stand-in
  context; the mix's levels and limiter; the hero's footsteps; the store's
  cues; the preference's migration, mute and persistence.
- Unit (stage 2): each phrase in its world's scale, the loop's length and
  seam, the fixed gain; a locked world's phrase quieter but its chords still
  there, World 1's unchanged, never louder; track names and scores; a new
  version taking over at the loop's point and freeing the old, a preloaded one
  kept under the title; the director's track for the opening, the map, a demo,
  Music off and mute.
- Unit (stage 3): the plucked string's tuning and determinism come with the
  themes' scale, loop and seam checks; the player picks a loop left a moment
  ago up where it was, starts one left long ago from the top, and keeps only
  the loops in use; the director's track for World 1's map, the camp, another
  World 1 room, the boss fight, a world without a theme and the overworld; the
  track rendered ahead over the opening.
- Unit (stage 3, rooms): the director's track for each of World 1's rooms,
  the guardian's fight over the room and on the map, a room without a
  variation; the fight following its room at the loop's point, the room coming
  back at the fight's, both kept; the fight rendered ahead.
- Smoke (`e2e/sound.e2e.ts`): with a stand-in AudioContext that names each
  effect by its rendered length, a locked world is refused, maps are travelled
  between, a room's doors and footsteps are heard, the menu opens with its
  sound, *Effects* off silences the effects, the map's music plays, and the
  mute button and M stop it and bring it back with the switches kept. The
  opening's smoke test now ends with the journal's theme cross-fading into the map's. The stand-in also names each music
  loop by its length: World 1's map plays its theme, the camp its own, the
  map's again on the way out, and "The six worlds" on the overworld. With a
  saved journey before the guardian (`seedSave`), its gate plays its room's
  theme and its fight, from the map, the version with drums. With a journey
  in World 2 (`seedSave('midJourney')`), its map plays its theme and a room
  its own. A journey that has just opened World 3 (`seedSave({ opened: 'w3' })`,
  the demo's "complete the current place" over and over) hears its theme on
  its map and World 2's on going back; one that has just opened World 4
  hears its theme, and World 3's on going back; World 5 and World 6
  likewise, with the world before on going back. Other smoke tests stay muted (the
  fixture stores the old *off*, which also covers the migration).

## Consequences

- The game confirms what happens with sound, never only with sound: everything
  is still on screen.
- Effects cost no download; rendering one takes a few milliseconds the first
  time it is wanted.
- The music no longer stops at the map: the opening hands over to "The six
  worlds", and opening a world is heard in it. Worlds 1–3 have their own
  themes and each boss a fight, and each built room a variation; Worlds 4–6
  (the rest of stage 5) will take over from "The six worlds" on their maps.
- The preference's old three-state form is still read, so a device that last
  ran the opening's first version keeps its choice.
