# ADR 0017 — The Observatory interior (w1-observatory)

Status: accepted · implemented (stages 1–4) · 2026-12-04

## Context

`w1-observatory` ("Gradients and Descent") is the second main place of World
01. It had no interior, no study kit and no checks. Two promises were
already made by the game:
- the camp's Learning Loop says the real optimiser, gradient descent, comes
  at the Observatory;
- the library's last unit ends with "This is the form the observatory
  differentiates next".

The work follows `docs/proposals/w1-observatory-adaptive.md` (revision 2,
approved) in four stages, each checked in the browser and approved before
the next:

1. stage and blockout;
2. checks, kit and adaptation;
3. widgets;
4. final art and closing.

The rules stay those of ADR 0014–0016:
- evolve the existing game;
- no second progress system, no new XP, no save change (format 4);
- nothing sent to AI services;
- the library and the camp unchanged.

## Stage 1: the stage and the blockout

### The stage (`interiors.ts`)

- **The Observatory**, 352 × 224 art pixels: the drum of the stone tower
  seen from inside, at night, under the copper dome. The door is at the
  bottom.
- **One NPC, The Astronomer**, beside the telescope. The greeting compares
  the camp's optimiser (try left, try right, keep what helps) with reading
  the slope itself.
- **Eight points:**

  | Point | Kind | Where |
  | --- | --- | --- |
  | The Astronomer | mentor | by the telescope |
  | Great Telescope | explorable · `slopeScope` | on its pier, under the slit |
  | Contour Table | explorable · `contourTable` | right, middle |
  | Chart Cabinet | resources | back wall, left |
  | Observer's Desk | lesson | left, middle |
  | Derivation Slate | practice | left, front |
  | Speaking Horn | english | back wall, right |
  | Logbook Shelf | archive | right, front, by the door |

- **A suggested route** through every point but the mentor: telescope →
  contour table → charts → desk → slate → horn → logbook.
- **`WIDGETS` gains `slopeScope` and `contourTable`.** Until stage 3 they
  have no material, so both points open the shared "Nothing is laid out here
  yet." panel. The study-kit test only requires material for widgets that
  have it, so this is allowed until then.
- The six shared points read the node's own data, as in the library: steps
  and evidence, resources, lesson prompt, English step, record and "Where
  the trail leads". The node itself is unchanged in this stage.

### The blockout (`art/v2/interiors/observatory.ts`)

- **Flat colours only**, to validate the composition in the real game before
  the final art (as was done for the camp):
  - the back wall with the dome's copper band, its ribs and the open slit
    with a few stars;
  - the floor's contour rings, light bands that descend to a brass disc;
  - one plain block per piece of furniture, drawn at its point's box;
  - the telescope as a pier and a tube pointing at the slit.
- **Lights:** moonlight at the telescope, a warm lamp at the desk and a
  candle at the logbook, under a cool night grade.
- **The Astronomer** is a flat 18 × 28 stand-in with one frame.
- Stage 4 replaces this painter and the sprite. The stage data stays.

Found on the way: `PixelBuffer.ellipse` paints nothing at fractional
coordinates (its loops index the buffer with the raw values). The blockout
rounds its ring radii. The library and the camp do not call it with
fractions, so nothing else changes.

### Checked

- **Automatic** (`interiors.test.ts`), with the real `canStand`, `route` and
  `pointInReach`:
  - every point is reachable from the door and back out;
  - at each stand only that point is in reach, and none at the door;
  - every route keeps 3 px of clearance for the keys;
  - no closed pocket of floor;
  - every prop stands on a solid row;
  - no tasks or links in the stage.
  New lines check the eight points, their kinds, the two widgets, the one NPC
  and the route.
- **In the browser:** with the mid-journey demo, in desktop (2×, the room
  fits) and at 375 × 812 (2×, the camera follows the explorer; the dock shows
  icons):
  - walking with the keys;
  - clicking or tapping the floor and the objects;
  - the dock, opening each of the eight points;
  - Esc and Back to the map.
  The real progress was restored afterwards.

## Stage 2: checks, kit and adaptation

### The node (`journey.ts`)

- **Five checks**, each on a step of the place, with the proposal's *meets*
  and *strong* texts (§5): `derivatives` and `loss-gradients` on the guided
  exercise, `descent` on the independent one, `gradient` on the explanation,
  and `speaking` on the English step.
- **The §3.3 tweaks:** a third objective (read the gradient as a direction,
  check it numerically); the guided task starts from the camp's loss curve
  and names the gradients in the §3.4 notation; the independent task starts
  from the camp's six examples and asks for a finite-difference check.
- **Four resources:** Essence of Calculus (now with kind and note), MML,
  D2L *Calculus* and Google's *Gradient descent*. XP, steps, completion and
  mastery criteria, skills and bosses are unchanged.

### The kit (`studyKits.ts`)

- **Five prerequisites**, read from the camp and the library: the learning
  loop, ML basics, dot product and distance, NumPy and the matrix form, and
  technical English.
- **Nine units** in four movements (§3.2): slopes, the rules, the gradient,
  the gradient of a loss, cross-entropy, the learning rate, descent in NumPy,
  what the loss decides, thinking aloud. U1 and U2 skim with Calculus Bronze;
  U4 only with Silver.
- **A five-question warm-up** (§4.3), without `level`, so it counts as
  Bronze.
- Two wording choices in the game text: U6's rates are one sentence (the
  unit text is a paragraph), and the reinforcements that said "U4's
  gradient" say "the gradient of the loss" (units carry no numbers in the
  game).

### The rule (`readiness.ts`) and the prompt (`prompts.ts`)

- `warmup.level` and the one condition of §4.3: the warm-up skims a unit
  only when its level reaches the unit's `skimWith` level. No observatory
  case in the code. See the addendum to ADR 0016.
- `englishPrompt(node, world, context?)`, wired in the English panel with
  the visit's warm-up.

### A correction to the proposal

The mid-journey demo already holds Calculus Bronze. Profile B is therefore
*skim* on U2 (for the skill), not *core*, and the warm-up adds nothing to
it: U1 stays *reinforce* (a weak need wins) and U4 stays *reinforce* (the
warm-up is not Silver). The demo is unchanged; the proposal's table is
corrected, and the warm-up's own effect is tested in profiles I and
I + Bronze.

### Checked

- **Automatic:**
  - `readiness.test.ts`: every profile of §4.1 (A–I, B + warm-up,
    I + Bronze, E + warm-up), with the reasons shown; the guided lesson's
    context after the warm-up alone (U1 and U2 skimmed, U4 not); a generic
    kit where a Silver warm-up skims a Silver unit and a warm-up without a
    level does not; `warmup.level` accepts only skill levels.
  - `checks.test.ts`: the observatory's five checks, refused before the
    place opens and before their evidence, and with no effect on XP, level,
    progress, skills or history.
  - `studyKits.test.ts`: the kit is valid, every source exists, each unit
    sits in a step, a warm-up speaks for one skill, and the node's
    resources, objective and tasks.
  - `prompts.test.ts`: the English prompt is identical without a context,
    and stable with one, its sections before the first question.
  - The library's and the camp's tests are unchanged and pass.
- **In the browser**, with the mid-journey demo, on desktop and at
  375 × 812:
  - the Astronomer shows the five signs and the nine-unit route of
    profile B, with the reasons;
  - the warm-up at 5/5 leaves U4 on *reinforce*;
  - the Observer's Desk prompt for the guided step carries the shown, care,
    skim and further sections;
  - the Derivation Slate shows *Reinforce* and *Go further* per step and
    the five checks; marking one changes no XP;
  - with the library's maths reading marked *Not yet*, the Speaking Horn
    reinforces U9 and its prompt adds "Where I need more care";
  - nothing overflows at 375 px.
  The real progress was restored afterwards.

## Stage 3: the widgets

### The maths first (`domain/descent.ts`)

- Pure functions over the camp's data: `slope`, `secant`, `descend1` (w
  alone, b fixed; reuses the camp's `mse` and `bestW`), `loss2`, `grad2`
  (the dataset gradient, with 2/n), `minimum2` (closed form), `centred`,
  `toCentred` / `toRaw`, `curvature2`, `descend2`, `descendCentred` and
  `descendRaw`.
- **The stopping rules are constants**, `STOP_1D` and `STOP_2D`, read by
  the panels and the tests alike: the distance to the known minimum before
  each step; converged under `eps`, diverged beyond 100 · d₀ or a value that
  is not finite, stopped at the step limit. A raw run is carried to the
  centred space for the test, so w_x and b_x are never added together.
- `descent.test.ts` checks every number of proposal §8 with those rules:
  - 1D: derivative −3,023.33 at w = 0.5; secants −1,506.7 / −2,871.7 /
    −3,008.2; 15 / 3 / 27 steps; divergence at step 40, leaving the chart
    at step 4; the loss never rises at a stable rate; the camp's 11 tries;
  - 2D centred: minimum (14.8286, 72.5), MSE ≈ 0.9143; 62 / 10 / 74 steps;
    divergence at step 58; the gradient matches a finite difference;
  - raw: 20,633 steps at η = 0.0006, measured in the centred space;
    curvature 5.833 / 2 centred against 3,034.9 / 0.384 raw, condition
    ≈ 7,895, largest stable rates 0.343 and 0.000659;
  - the two rulers: there and back gives the same point, every prediction
    is the same, and the centred minimum is the raw closed form (1.4829,
    20.6).

### The material (`studyKits.ts`)

- `scope` and `contour` join the kit schema, with the choices offered
  (widths h, the four rates of each widget, the raw rate, the start, the
  centring), the drawing windows, the texts of §8.3 and one reference each
  (Google's *Hyperparameters*, D2L's *Gradient Descent*; both checked
  HTTP 200).
- **The camp's six measurements are one constant**, `CAMP_DATA`, read by
  the Learning Loop and by both widgets. A test keeps them equal and the
  centre equal to the mean size.
- The centred map has equal scales on both axes, so the gradient arrow is
  drawn at right angles to the contour lines; a test keeps it so.

### The panels

- **Great Telescope** (`SlopeScope.tsx`), three stations:
  - *Slope*: the loss curve with b = 20, a w slider and h ∈ {1, 0.1, 0.01};
    the secant (rose, dashed) and the tangent (gold), and both numbers;
  - *Descend*: four rates, *Take a step*, *Run them all* and *Reset*; the
    path on the curve (only what is inside the window, with "off the chart
    now" beyond it) and the loss per step on a log scale; the outcome in a
    line, and the stopping rule;
  - *Compare*: the camp's 11 tries and gradient descent's 3 steps on the
    same curve and side by side, and the one-line conclusion.
  - Footer: why η is so small, the reference, and `derivativesPrompt()`.
- **Contour Table** (`ContourTable.tsx`):
  - the contour lines are the loss's exact level sets, ellipses along the
    curvature's eigenvectors (the loss is quadratic, so nothing is sampled
    on a grid);
  - tap the map (or "show it at the start") for the gradient there: the
    rose arrow uphill, the gold one downhill, and ∂L/∂w and ∂L/∂b;
  - four rates centred, the raw rate in kilobytes, the same three buttons
    and the outcome line; a raw run of 20,633 steps is computed in a pure
    loop (about 0.3 s in the browser) and drawn thinned to 1,500 points;
  - the minimum read in both rulers, the conversion line, the two counters
    (10 against 20,633), the why and the bridge to the training yard;
  - in raw kilobytes, a line says the map is stretched, since w and b have
    different units, so the arrow no longer looks square to the lines;
  - footer: the reference and `lossCurvePrompt()`.
- **Visit state only:** two new slices, `scope` and `contour`, in the
  interior's `useReducer`. They start empty on each visit, are dropped on
  leaving, and never reach the journal or the save (format 4, unchanged).

### Checked

- **Automatic:** 291 tests. New: `descent.test.ts` (10), the widget
  material in `studyKits.test.ts`, the two prompts in `prompts.test.ts`
  (the profile; 2/n and 1/n), and the widget slices in `visit.test.ts`.
- **In the browser**, mid-journey demo, desktop and 375 × 812:
  - the telescope's secants read −1,506.7, −2,871.7 and −3,008.2 against
    −3,023.3; the four rates end at 15, 3 and 27 steps and diverge at 40;
    Compare shows 11 tries against 3 steps;
  - the Contour Table's four rates end at 62, 10 and 74 and diverge at 58;
    the arrow at the start crosses the contour line at right angles; raw
    kilobytes shows the canyon and converges in 20,633;
  - tapping the map works on the phone, and nothing overflows at 375 px.
  - Fixed on the way: the loss-per-step chart's left label was cut off;
    the comparison headings' list numbers were cut off; contour levels were
    doubled so the map shows enough rings.
  The real progress was restored afterwards.

## Stage 4: the final art and closing

### The preview first

As for the camp, the art was rendered to a still preview and approved before
it reached the game:
- `docs/proposals/w1-observatory-art.png`: the lit room, 3×;
- `docs/proposals/w1-observatory-astronomer.png`: the Astronomer's frames, 8×;
- `docs/proposals/w1-observatory-blockout.png`: the blockout it replaces.

### The room (`art/v2/interiors/observatory.ts`)

The blockout painter was replaced in the same file, under the same exports
(`buildObservatory`, `astronomerFrames`), so the registry and the stage did
not change.
- **Walls:** the tower's stone drum seen from inside, under the same
  verdigris copper dome as the exterior, with ribs, a cornice and two arched
  windows. The slit is open on a starry sky.
- **Floor:** staggered flagstones. In the centre, a mosaic of contour bands
  with inlaid brass rings descends to a brass disc: the room's metaphor, a
  loss landscape the explorer walks on.
- **Furniture,** each drawn at its point's box and standing on a solid row
  (the existing interiors test):
  - the brass telescope on its pier, pointing at the slit;
  - the chart cabinet with a globe;
  - the observer's desk with a green lamp and a sextant;
  - the derivation slate with a parabola and its tangent;
  - the contour table with neon level lines and the zigzag of pins;
  - the speaking horn on its table;
  - the logbook shelf with an hourglass and a candle.
- **Light:**
  - the only cold light is the moonbeam falling through the slit onto the
    telescope;
  - the warm lights are the desk lamp and the candle;
  - the contour table glows faintly;
  - all of it under a cool night grade.
  The candle and the stars flicker, and the flicker is left out under
  reduced motion, as in the other rooms.
- **The Astronomer:** 18 × 28, with silver hair and beard, gold spectacles, a
  copper scarf, a navy coat with embroidered stars and a brass spyglass. Nine
  idle frames: standing, breathing, blinking, and raising the spyglass.

### Review of stages 1–3

- Read the domain, the rule, the prompts and the wiring again; nothing to
  change.
- No placeholder or blockout is left in the code. The preview script was a
  scratch file and is not kept.

### Checked

- **Automatic:** 291 tests (the interiors test now runs on the final art),
  `tsc -b` and `vite build` pass.
- **In the browser,** with the mid-journey demo:
  - on the desktop, the room draws with the final art, the Astronomer stands
    at his place, and the Contour Table opens and works;
  - at 375 × 812, the camera follows the explorer and the dock fits.
  The real progress was restored afterwards.

## Consequences

- The Observatory is complete: it can be entered and studied with the same
  panels as the library, it adapts to the camp and the library (checks, kit,
  route, warm-up), its two widgets teach gradient descent with the camp's
  data, and it has its final art.
- `viewModel.test.ts` no longer says the Observatory has no interior. It is
  still refused while it is locked.
- Nothing was added to the save (format 4), the XP or the progression. The
  library and the camp are unchanged.
