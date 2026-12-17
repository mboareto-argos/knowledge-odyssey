# ADR 0031 — Music and narration in the opening

Status: accepted · implemented (stages 1–3: music, narration, review) · 2026-12-07 · the three-state sound button and setting were replaced by the mute button and the menu's switches (ADR 0032) · **the narration (stage 2) was removed on 2026-12-17**: the game keeps its music, effects and ambience, without a voice (ADR 0032, *The narration removed*); the stage-2 sections below are kept as history

## Context

The opening (ADR 0030) is silent. The title, with its vista of the six worlds,
and the Chronicler's prologue read better with music under them, and the
prologue was written to be told. The work follows
`docs/proposals/opening-audio.md` (approved 2026-12-07 with the §8
recommendations: music generated in code, sound on after the first gesture,
the name question narrated, the voice's tone chosen by ear, a separate PR), in
three stages, each approved before the next:

1. the engine and the music: the synthesizer, two themes, the sound button,
   the preference, the fades;
2. the narration: the Chronicler's lines as audio, in step with the typed text,
   the music ducked under the voice;
3. the closing: a final review of levels and the PR.

## Decision

### Music generated in code

- **The score is data** (`src/audio/score.ts`): each theme is a list of notes
  (start and length in beats, MIDI pitch, instrument, velocity) with its tempo,
  length and scale. *Six worlds at dusk* (the title) is A minor at 64 bpm, eight
  bars (30 s): pad, a slow arpeggio, bass and a bell melody. *The journal* (the
  prologue and the written page) is D minor at 60 bpm, eight bars (32 s): pad,
  bass and a bell, with room left for the voice.
- **A small software synthesizer** (`src/audio/synth.ts`) turns a theme into
  mono samples: four voices (a detuned triangle pad, a narrow square arpeggio,
  a round sine bass, a bell with inharmonic partials), each with an ADSR
  envelope and a gentle low-pass, then a feedback echo. It is pure and
  deterministic, the same in Node and in the browser.
- **Seamless loops**: notes that ring past the end and the echo's tail are
  folded back onto the start, so the loop repeats with no seam.
- **No audio files** for the music: nothing to download, nothing to license.
  `scripts/audio-preview.ts` writes the themes as WAV for listening
  (`docs/proposals/opening-audio-title.m4a`, `opening-audio-prologue.m4a`).

### Playback

- `src/audio/music.ts` renders a theme the first time it is wanted, at
  22 050 Hz, in slices of about 12 ms so the page stays responsive, and plays
  it from an `AudioBuffer` on a loop, 18 dB down.
- **The first gesture**: nothing sounds, and no `AudioContext` is created,
  before the player's first click, tap or key (`unlock()`), as browsers
  require. It is taken where browsers count it as one: `pointerup` and `click`
  (a touch's `pointerdown` is not), and keys other than Escape and lone
  modifiers. The context is made inside that gesture; every later gesture
  wakes it if the browser suspended it (iOS does after the background), and
  nothing ever waits on `resume()` — a loop scheduled on a suspended context
  starts when it resumes.
- **Cross-fades** of 1.5 s between themes; the music **fades out** when the
  opening gives way to the map. Only the opening has music.
- **Hidden page**: the context is suspended while the tab is hidden and
  resumed when it is shown again; the narrator's line is stopped, so the text
  does not run on ahead of a frozen voice.
- Without Web Audio the player does nothing and the game goes on.

### The sound setting

- **`sound: 'on' | 'voice' | 'off'`** (*Sound on*, *Voice only*, *Muted*) is a
  preference kept with the others, apart from the save (ADR 0012). Default:
  `'on'`; a value it does not know is ignored.
- **The sound button** is in the opening's top corner on every step (the
  bottom corner on short screens, where the menu reaches the top): a 16 × 16
  icon for the state, its name beside it on wide screens, and the state in its
  accessible name (*Sound: Voice only*). `aria-pressed`, which the proposal
  named, was dropped in review: a two-state attribute on a three-state button
  read as *pressed* beside *Muted*. The proposal placed it in the title's footer and the
  prologue's corner; one place for every step keeps it findable, and the music
  plays under the name and the guide too.
- **M** changes the setting on any step of the opening, except while typing in
  a field or inside a dialog over it (Import a save).
- *Voice only* keeps the narrator and drops the music.

### Narration (stage 2)

- **The voice is the author's own**, recorded at home: one take per line
  (the six panels and *How shall the journal call you?*). The raw takes stay
  in `assets/narration/raw/`, outside git. The written line (*Then it is
  written: …*) holds the player's name and is not narrated.
- **One treatment for every take**, versioned in `scripts/narration.ts`
  (ffmpeg), so a new recording goes the same way:
  1. mono at 48 kHz, silence trimmed at both ends with 0.12 s kept;
  2. mouth clicks out (`adeclick`), background noise reduced (`afftdn`,
     following the room's noise), a soft gate on the pauses (about −64 dB
     there afterwards);
  3. the voice 1.5 semitones lower;
  4. a narrator's EQ (high-pass at 85 Hz, +2 dB at 130 Hz, −3 dB at 320 Hz,
     −1.5 dB at 900 Hz, +2 dB at 3.2 kHz, a +2.5 dB shelf at 10 kHz) and a
     de-esser;
  5. two compressors, a slow one for the phrases and a quick one for the peaks;
  6. **a room**: convolution with an impulse response the script makes — a
     small stone hall, 18 ms pre-delay, eight early reflections, a dark tail
     of 1.25 s, different on each side — sent 12 dB under the dry voice
     (*present*, chosen by ear over a subtler −16 dB); 1 s of tail after the
     last word;
  7. one measured gain to −16 LUFS and a limiter at −1.5 dB (loudnorm's
     dynamic mode was dropped: it lifted the quiet parts, and the room with
     them, by about 10 dB); stereo Opus at 64 kbps.

  The seven files are about 0.9 MB, 95 s of speech. The script also writes
  `src/content/narration.data.ts`, how long each line is spoken (`--check`
  verifies it); a unit test checks it against the Ogg headers, so CI needs no
  ffmpeg.
- **The narrator** (`src/audio/narrator.ts`) loads a line on first need
  (`fetch` and `decodeAudioData`, preloaded when the prologue opens), plays it
  through the music's context and dips the music to −28 dB while it speaks
  (back to −18 dB when it ends). One line at a time: a new line, Next on a line
  still being typed, Skip, Muted or leaving the step cut it with a 150 ms fade.
  A line still loading when it is overtaken is never started. A file that
  fails to load or decode leaves the line to the text, and is tried again the
  next time.
- **The typing keeps step with the voice**: a narrated line waits for its voice
  (1.5 s at most, then types alone), then shows its letters in proportion to
  the time spoken, so the last letter comes with the last word. Without a
  voice it types at 28 ms a letter as before; with reduced motion the text is
  whole at once and the voice still speaks. There is no automatic advance.
- **Offline**: the `.opus` files are in the service worker's precache
  (precache 2.4 MB).

### Tests

- Unit: the score stays in its scale and inside its loop; the render has the
  right length, peaks at 0.9, is deterministic, and its seam is no bigger than
  the music's own steps; the envelope; the WAV; the setting's cycle; the
  player against a stand-in `AudioContext` (silent before the gesture, one
  context, cross-fade and fade-out times, suspend and resume, nothing without
  Web Audio); the icons.
- Unit (stage 2): the narrated lines and the manifest against the files'
  lengths; the typing's pace alone and with a voice; the narrator against a
  stand-in context (nothing before the gesture, the music dipped and brought
  back, a line cut in 150 ms by the next or by stop, a line stopped while
  loading never started, a failed file left to the text and tried again).
- Smoke: tests run muted (the fixture writes `sound: 'off'`); with the sound
  on and a stand-in `AudioContext`, one test checks the gesture, the themes
  per step, the button and M through the three states, M typed into the name
  field, and the fade into the map; another checks the panels spoken with the
  music dipped, the typing at the voice's pace, Next completing the line and
  cutting the voice, Voice only, the name question spoken and Muted stopping
  it.

## Consequences

- The opening has music with no assets and no new dependencies.
- The first theme takes about half a second of work in slices after the first
  gesture; each theme is rendered once per visit.
- The narration adds about 0.9 MB to the first visit, cached offline after it.
- Ogg Opus decodes in Chromium and Firefox and in recent Safari; where it does
  not, the prologue is read as before, without the voice.
- A new recording is a matter of replacing the raw take and running
  `npx tsx scripts/narration.ts`.
- Stage 3 was the review of the whole change: the gesture taken where browsers
  count it (the music could stay silent on phones), the voice stopped with the
  tab hidden, the pace reset when muted mid-line, no context made during a
  render, M ignored in dialogs, the button's state in its name, the script's
  temporary files removed, a steadier smoke test.
- The author plans to re-record some lines for a more even tone: replace the
  raw takes and run the script. Music for the map and sound effects in the
  places come later, in a proposal of their own.
