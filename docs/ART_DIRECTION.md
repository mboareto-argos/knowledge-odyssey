# Art Direction — The Knowledge Odyssey

Living reference: run `npm run dev` and open `/art.html` (the **Art Bible**).
Static review sheets: `npm run art:export [dir]` writes PNGs of every world,
node state and character frame.

## Pillars

1. **One palette, one hand.** 40 colours (`src/art/palette.ts`). Sprites are
   authored as palette codes, so nothing can drift off-palette.
2. **Shadows lean violet, light leans warm.** Outlines are ink `#1a1626`,
   never pure black. Contact shadows are translucent violet and belong to the
   ground layer.
3. **Light from the top-left.** Left faces take the light tone of a ramp, right
   faces the dark tone.
4. **State is told twice:** by light (dark → lit → gold) *and* by a badge.
   Never by colour alone.
5. **Motion means "look here".** Ambient motion is slow and small (water
   glints, fire, clouds, beacons). Respects `prefers-reduced-motion`.

## Scale

| Element | Size |
|---|---|
| Terrain tile | 16 × 16 |
| Explorer | 16 × 24 |
| Map structures | 32 × 32 |
| Boss fortress | 48 × 48 |
| Trees | 16 × 24 |
| Badges | 7–8 px |

Rendering is integer-zoom only (2×, 3×, 4×…), nearest-neighbour.

## Worlds

Every world uses the same painters with its own material ramps
(`src/art/themes.ts`): wall, roof, accent, glow, ground, highland, cliff,
path, shore, sprinkles, menace (boss eye), plus a topper for its Main Quest
building and a signature tree.

| World | Matter | Topper | Tree | Low layers |
|---|---|---|---|---|
| W1 Foundations | grey stone, blue roofs, meadow | Observatory dome | Oak | Water |
| W2 Neural Universe | dark stone, violet roofs, neon cyan | Crystal spire | Synapse tree | Water |
| W3 LLM Frontier | white marble, glass blue | Relay mast tower | Cypress | Water, marble banks |
| W4 Agentic Realms | sandstone, coral roofs, violet portals | Ring portal | Palm | Water |
| W5 Production Empire | brick, iron roofs, furnace light | Foundry stack | Power pylon | Water, concrete docks |
| W6 Beyond Intelligence | violet crystal, rose light | Floating shard | Crystal cluster | Cosmic void (starfield) |

## Map nodes

| Kind | Structure |
|---|---|
| Main Quest | Themed hall with topper |
| Side Quest | Cottage + quest signpost |
| Discovery | Broken pillars + relic chest |
| Challenge | Furnace + anvil (the forge) |
| Checkpoint | Banner pole + campfire (animated) |
| Boss Fight | Twin-tower fortress with a watching eye |

| State | Structure | Badge |
|---|---|---|
| Locked | Two-tone silhouette | Padlock |
| Available | Unlit | Bobbing gold beacon |
| In Progress | Lit | Planted pennant |
| Completed | Lit | Laurel check seal |
| Mastered | Lit + gilded roof/trim, sparkles | Gold star |

## Terrain

Corner-based (Wang) terrain: each tile corner holds a layer
(`Deep < Water < Sand < Ground < High`). Pixels interpolate their corners and
add noise only at boundaries, so coastlines are organic, unique and
deterministic for a seed. Plateaus get a cliff face below their southern edge.
Paths are painted along waypoints and turn into plank bridges over water
automatically.

## Swapping in hand-made art later

Painters return `PixelBuffer`s keyed by stable names (node kind × state ×
world, character animation × facing × frame). An Aseprite/PNG atlas using the
same keys can replace any painter without engine changes.

## v2 — the modern style (approved)

v1 proved the pipeline but read as one world with different props. v2 raises
the bar towards modern top-down pixel art and makes each world its own place.
Sample: `style.html` (live) and `scripts/export-v2.ts` (PNG). Code: `src/art/v2/`.

**Two map levels.**
- *Overworld* (`overworld.ts`, 640×400 px): one continent. Each world is a
  biome region with a landmark and a numbered plaque, linked by a dotted road.
  Locked worlds are drawn dormant. Clicking an unlocked world dives into it.
- *Region* (`regions/w1.ts`, `regions/w5.ts`, 768×480 px): a world's own map,
  where its modules and quests are buildings and places along a route, panned
  and zoomed at integer scales. A per-module or per-quest map can reuse the
  same builder at a smaller size later.

**Colour.** Named, hue-shifted ramps (`RAMPS` in `palette.ts`): shadows go
cooler, lights warmer. Shading is always a step along a ramp (`shiftIndex`),
never a blend, so every pixel stays in the palette.

**Rendering pipeline.**
1. Corner terrain (Deep < Water < Sand < Ground < High) painted by
   `ground.ts`: water depth, shores or curbs, cliff faces with strata and lips,
   ground detail, paths, roads, rails and fields.
2. `compose.ts` `bakeScene`: palette-correct cast shadows (−2 steps, down-right),
   contact occlusion, then y-sorted objects with sel-out outlines.
3. `lightScene`: ambient grade plus point lights as dithered ramp shifts, an
   additive glow for emissive colours and a per-world tint.
4. Live overlay (`preview/live.ts`): animated sprites, the hero on the route,
   node badges, particles (smoke, steam, embers, butterflies), water glints and
   clouds.

**Worlds differ in structure, not just props.** Each has its own ground kind,
liquid, light and architecture (`regions/w1.ts` … `regions/w6.ts`, sprites in
`w1.ts` … `w6.ts`, all registered in `regions/index.ts`).

| World | Light | Ground / liquid | Places (checkpoint · main · main · side · challenge · discovery · boss) | Particles |
|---|---|---|---|---|
| W1 Foundations | Morning | Meadow, river, lake, grassy hills | Trailhead Camp · Great Library · Observatory · Cartographer's Cottage · Practice Pavilion · Standing Stones · Gate of the Mathematical Guardian | Butterflies, smoke |
| W2 Neural Universe | Dusk | Dark forest floor crossed by glowing root "axons"; swamp, waterfall | Lantern Grove · Perceptron Shrine · Great Neuron Tree · Hermit's Toadstool · Trial of Gradients · Moonwell · Many-Layered Hydra | Fireflies, bubbles, motes |
| W3 LLM Frontier | Golden hour | Sandstone flagstones and sand drifts, red mesas, canal with stone quays | Caravan Rest · Scriptorium of Tokens · Tokenizer Mill · Scribe's Stall · Prompt Sphinx · Hidden Archive · Attention Spire | Doves, dust |
| W4 Agentic Realms | Noon | Tropical islands, reefs and foam, sand causeways, rope bridges | Harbour Camp · Tool Forge · Planner's Lighthouse · Messenger Roost · Relay Tower · Sunken Shrine · Kraken Engine | Gulls |
| W5 Production Empire | Night | Deck plates, concrete, asphalt, rails; molten channel | Maintenance Post · Foundry · Server Hall · Dispatch Booth · Assembly Line · Scrap Heap · Colossus | Steam, embers, sparks |
| W6 Beyond Intelligence | Starlight | Floating islands over open space; light bridges, floating steps | Starfall Camp · Interpretability Lens · Alignment Compass · Paper Tree · Paradox Stairs · Silent Monolith · Singularity | Motes, twinkling stars |

**The hero** (`hero.ts`) is 18×26 on the map. Hat and head take ten of the 26
rows, so it reads as an explorer, not a bobblehead. It wears a khaki bush hat
with a crimson band (brim about 1.5× the head), a crimson scarf, an open teal
field jacket, a satchel on a cross-body strap, and tall boots. It has four
facings, plus walk, idle, cheer and victory poses. The menu shows the same
character as a 36×64 portrait (`portrait.ts`).

On the overworld each biome uses its region's colours and landmark: W3 is
desert with a turquoise dome and the Attention Spire, W4 tropical green with
the Planner's Lighthouse.

**Known gaps.** Node states in the regions are demo values.
