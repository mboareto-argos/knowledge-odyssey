# ADR 0008 — Player menu, items and gear

Status: accepted · 2026-12-03

## Context

The learner asked for a game-style player menu (character, inventory, skill
tree) and for items with a purpose: gear that opens new places and that shows
on the explorer, so progress is visible in what the character wears. The
reference is the classic "the right tool opens the way" progression. Only the
mechanic is borrowed: every item, name and sprite here is original and themed
on the AI journey.

Decision from the learner: **gear gates optional places only**. The main path
(checkpoint, mains, challenge, boss) never needs an item.

The rules from the start still hold:
- progress only reflects demonstrated learning;
- it starts empty;
- no business rules in UI components.

## Decision

### Items are content

`content/items.ts` defines two kinds of item:

- **Relics.** One per world, earned by defeating its guardian. A relic is the
  key to the next world, which is how the main path already works (the boss
  opens the next checkpoint). Nothing new is gated.
- **Gear.** Six pieces, each in a slot (head, outfit, hands, feet, tool). Each
  piece is earned by **Silver mastery** in one skill, written up with evidence
  (ADR 0007), and opens one optional place (a side quest or discovery).

| Gear | Slot | Earned by | Opens |
|---|---|---|---|
| Vector Lens | Tool | Silver in Linear Algebra | w1 Standing stones (Overfitting) |
| Gradient Gauntlets | Hands | Silver in Backpropagation | w2 Old well (Pretraining and fine-tuning) |
| Prompt Climbers | Feet | Silver in Prompting | w4 Roost (Human in the loop) |
| Tide Suit | Outfit | Silver in Agents | w4 Sunken shrine (Autonomy) |
| Thermal Coat | Outfit | Silver in Evaluation | w5 Booth (Latency, cost and caching) |
| Star Visor | Head | Silver in Reading Papers | w6 Monolith (Emerging architectures) |

### Zod checks at boot

Items join the journey and are validated when the app starts:
- ids are unique;
- every world has exactly one relic;
- gear has a slot and comes from mastery of a known skill;
- relics come from bosses and open no extra place.

Gear may open only side quests and discoveries:
- the place must not be a prerequisite of any other place;
- at most one item opens each place.

**No skill is taught only behind an item.** A gated place is never the only
place that teaches a skill. This keeps mastery itself free of items, which
also rules out a lock where an item is needed to earn that same item.

### Items are worked out, never stored

`domain/items.ts` reads the progress snapshot:
- a relic is held once its boss is completed;
- gear is held once its skill reaches the level it asks for.

`Progress` now carries the skill levels, and `fold` updates them as
assessments are replayed. `nodeState` treats a place as locked while one of
its items is missing:
- the journal refuses commands there ("You need the Vector Lens to enter.");
- forged events in an edited save are ignored, like any other rule-breaking
  event;
- the outcome of a command lists `items` newly held, so a toast shows
  "New item: …" next to the places it unlocked.

### What is worn is a saved preference

Gear chosen per slot is stored in the save as `equipped`, an optional field:
- older saves load unchanged;
- unknown slots are refused as damaged.

The format stays at version 2, because v2 was never released before this
change.

An unset slot wears the latest piece held for it. `null` means "nothing, by
choice". A chosen piece that is not held (for example after importing a
smaller save) falls back to what is held. Holding is never decided by this
field.

### The explorer wears it

`art/v2/gear.ts` dresses the hero in two ways:
- **palette swaps** of letters the hero sprite now reserves: coat, trousers,
  boots, hands, hat band;
- **overlays drawn per pose**: the Vector Lens at the hip or on the pack, and
  the Star Visor's goggles and strap.

Sheets are built once per combination. The map's live view takes the sheet
through `setHero` and re-grades only the hero frames, so changing gear does
not rebuild the scene. Every item also has a 10×10 icon; an item not yet
found shows as a silhouette.

### The player menu

**Menu** in the HUD replaces the Skills button. It shows how many items are
held, and opens a full-screen dialog with three tabs:
- **Character:** the explorer drawn large, breathing, and able to turn; level,
  XP and totals; a select per equipment slot.
- **Inventory:** gear and relics in a grid. The detail shows what an item
  does, how it is earned, and the places it opens with their state and a
  "Show on map" link. Gear you hold can be worn or taken off.
- **Skills:** the skill tree from ADR 0007, moved in unchanged. A skill's
  detail now also lists the gear its mastery earns.

How the menu behaves:
- it is a portal, like the other dialogs;
- the map pauses while it is open (overlay `menu`);
- arrow keys, Home and End move between tabs;
- Esc steps back from a detail view, then closes the menu;
- on phones it shows one pane at a time, and short landscape screens get a
  compact head and a smaller avatar.

A place's panel lists the gear it needs, whether it is held, and how to earn
it, and says that the main path never needs it.

## Consequences

- Progress becomes visible: the explorer's outfit, boots, gloves, visor and
  lens change on the map and in the menu as mastery grows.
- Gear rewards Silver mastery, which gives the mastery axis a tangible payoff
  without giving it XP (ADR 0007 still holds).
- The main path is unchanged. Tests check that without any mastery every boss
  still falls and only relics are held. They also check that a learner who
  does everything reaches every place and every item, with nothing ignored.
- New tabs (quest log, achievements, statistics, settings) slot into the menu.
- Items are demo content like the quests: the names, the skills that earn them
  and the places they open are placeholders to tune with the real plan.

## Not done (possible next steps)

- **Upgrades.** A Gold level that upgrades a piece (for example a sharper lens)
  would need a purpose of its own, such as a second place.
- **Hazards on the map.** The gated places use the existing locked look. Drawing
  the hazard itself (water, heat, cliffs) on each region is art work for later.
- **Wearing as the requirement.** Holding an item is what opens a place. Asking
  the learner to wear it was left out to avoid friction and lock-outs.
