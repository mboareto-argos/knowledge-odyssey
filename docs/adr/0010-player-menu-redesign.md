# ADR 0010 — Player menu redesign: pixel frame, paper doll and skill graph

Status: accepted · 2026-12-03

## Context

The first player menu (ADR 0008) worked, but it looked plain. Its cards had
different sizes, because item names wrapped. Gear was picked with browser
selects. The skill tree was an indented list. The learner asked for a menu
that feels like a game, a skill tree worth the name, and a more detailed
explorer, so the gear worn is easy to see.

References looked at:
- pixel-art character proportion guides (heads tall per canvas size, longer
  legs for a grown-up look) and explorer and archaeologist sprites;
- the paper doll pattern: the character in the centre, with equipment slots
  around it;
- pixel-art inventory packs: bag and equipment panels, frame colours by kind;
- constellation-style skill trees drawn from a dependency graph;
- node states (locked, open, active) shown with rings and glow;
- the pixel UI rule of one pixel grid and one icon scale throughout.

## Decision

### One frame, one grid, one icon scale

- **Frame.** A brass frame drawn with stacked box shadows (light top-left,
  dark bottom-right), corner studs, and the explorer's name on a plaque.
- **Tabs.** Each tab has a glyph. The active tab joins the panel: same
  background, no bottom border.
- **Sunken well.** Slots, stat tiles and the item medallion share one look,
  with a rim colour that changes by state.
- **Pixel grid.** Every line is 2 px.
- **Icons.** Item icons and the new menu glyphs share one 10×10 grid, shown
  at ×2, ×3 or ×4 only.
- **Glyphs.** `art/v2/ui.ts` holds the glyphs: tabs, stats, one per skill
  group, and the dim outline of each empty gear slot.

### Character: a paper doll

- **Portrait.** A 36×64 front-facing explorer (`art/v2/portrait.ts`), about
  five times the map sprite's area, on a pedestal.
  - The first draft (32×48, mirrored halves, about two heads tall, blushing
    cheeks) read as a chubby child. It was redrawn with explorer proportions
    taken from pixel-art character guides: about four heads tall, longer legs,
    a narrower torso, a plain face with small eyes, and no blush.
  - The silhouette says "explorer": a khaki bush hat with a pinched crown, a
    crimson band and a brim at most 1.8× the head's width, a knotted scarf with a hanging tail, an open field jacket with
    pockets, a satchel on a cross-body strap, a belt with a pouch, and tall
    boots with a cuff and a buckle.
  - The pose is asymmetric: one arm hangs, and the other hand rests on the
    satchel. The rows are composed from shapes with an ink outline pass, then
    stored as legend rows like every other sprite.
  - It breathes: the chest and the hanging arm sink one pixel, while the hat,
    face, satchel and boots stay put.
  - It uses the hero's legend letters, so gear recolours it the same way. It
    adds its own shades (and `s t` for the shirt) and overlays: a fur collar
    and quilted seams on the thermal coat, a brass collar and hose on the
    tide suit, riveted gauntlet cuffs, boot studs and toe caps, goggles for
    the visor, and the lens hanging from the belt.
  - The map sprite is shown beside it.
- **Hat and map sprite.** The second draft kept the old wide straw hat. Its
  brim was nearly three times the head's width and read as a sombrero. It was
  replaced, in the portrait and on the map, by a khaki bush hat with a
  crimson band.
  - The map sprite (`hero.ts`, still 18×26) was redrawn in the portrait's
    style. Hat and head now take ten rows instead of fifteen, and it shows the
    open jacket and shirt, the scarf, the satchel strap (and the satchel from
    behind and from the side), and boots.
  - Legs are seven rows, so the walk cycle lifts a boot clear of the ground.
  - Breathing moves the chest only. The cheer pose raises both arms beside
    the hat, in the coat's current colour.
  - The lens and visor overlays were moved onto the new body.
  - Tests check the brim against the head (menu and map, front and side) and
    that hat and head stay under 45% of the map sprite's height.
- **Slots.** Five 64 px slots sit around the portrait: head, outfit and hands
  on the left; tool and feet on the right, level with the body and the boots.
- **Picker.** A slot opens a pixel picker in place of the select.
  - It lists the gear held for that slot, "Nothing", and the gear still to
    find, with how to earn it.
  - Arrows move between choices. Esc closes the picker before the menu and
    returns focus to the slot.
- **Stats.** Six tiles of the same size, each with an icon: XP, places,
  worlds, items, and a wide tile for mastery. Level and title head the sheet
  above the XP bar.

### Inventory: square slots

- **Slots.** Every item is a 64×64 slot showing only its icon.
- **Rim colour.** Teal for gear, gold for relics, hatched for items not found
  yet.
- **Markers.** An E badge marks worn gear. Pulsing corner brackets mark the
  item selected.
- **Names.** A caption line shows the name of the item pointed at or
  selected, so slots never change size. A key explains the colours.
- **Detail.** The detail sits in an ornate card with corner gems in the
  item's colour, a framed medallion, a status chip, and the same dotted
  section rule throughout.

### Skills: a graph from the content

- **Layout.** `app/skillGraph.ts` is pure and tested. It lays the 22 skills
  out from their `builds` lists:
  - a skill's tier is one below the deepest skill it builds on;
  - within a tier, skills sit under the mean slot of the skills they build
    on, are pushed apart so no two share a slot, then the tier is centred
    again;
  - a loop of dependencies is an error.
- **Connectors.** SVG with crisp edges, a dark outline and orthogonal turns
  in the free row under each tier's names.
  - A connector that skips tiers runs down the channel between slots, so it
    never crosses a node.
  - A connector is gold once the skill built on has Bronze, and dim before.
- **Nodes.**
  - Each node shows its group's glyph inside a ring in its medal's colour,
    with the medal in the corner.
  - A skill that cannot open yet is greyed out. One that can be started now
    has a blinking dashed outline.
  - The selected node has the brackets.
- **Navigation.** The graph scrolls. With a mouse it can be dragged; a drag
  never selects. Arrow keys move between nodes: left and right within a
  tier, up and down to the nearest node in the next tier with skills.
- **Legend and detail.** A group legend and the mastery totals sit above the
  graph. The skill detail and evidence forms are unchanged.

### Small screens

- **Phone, portrait.** The menu fills the screen, and the frame thins to one
  rim. The doll stacks above the sheet, with a ×3 portrait and 56 px slots.
  The graph pans sideways inside its pane, never widening the menu.
- **Phone, landscape.** The doll sits beside the sheet, with a ×3 portrait
  and 48 px slots.

## Consequences

- The menu reads as one object. Card sizes no longer depend on text, and
  every icon sits on the same pixel scale.
- Gear is easier to see: on the portrait, in its slot, and on the map.
- The graph follows the content. A new skill, or a change to `builds`,
  redraws the tree without any UI change. Its tests check the tiers, that no
  nodes overlap, and that every dependency has a connector.
- New gear needs a portrait look as well as a map look and an icon. A test
  checks that every gear piece has one and that it changes the drawing.
- With more skills per tier the graph gets wider. It pans, but very wide
  tiers would need a second layout pass, such as crossing reduction.
