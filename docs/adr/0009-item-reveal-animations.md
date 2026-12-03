# ADR 0009 — Item reveal animations

Status: accepted · 2026-12-03

## Context

Items open things (ADR 0008): a relic opens the next world, and gear opens an
optional place. Until now, an opened place just changed state, with the usual
flash. The learner asked for the use of an item to be seen on the map, for
example a relic unlocking its world, or the lens showing the way.

## Decision

### One reveal for every item

The same short scene plays on the map for every item. Timing is in
`engine/reveal.ts`, which is pure and tested:

1. **Rise (900 ms).** The explorer cheers with the item's icon held above
   their head, inside a pulsing halo.
2. **Trail (0.9–2.4 s).** A trail of light runs along the walking route to
   the target, at a steady pace. It is a glow with twinkling sparkles and a
   bright head, and the camera follows the head.
3. **Burst (800 ms).** Two rings and eight sparks open at the target. The
   trail and the icon then fade.

The tone tells the two kinds apart: gold for relics, cyan for gear. `mapView`
draws the reveal in scene pixels, as crisp squares over the map. The frame
loop runs at full rate only while a reveal plays. With reduced motion the
reveal is skipped and the result shows at once.

### Reveals are queued in the store

Earning an item queues its reveals (`store.reveals`):
- **gear:** one reveal for each place it opens, on that place's world;
- **relic:** one reveal towards the next world, on the overworld (the last
  relic has none).

Each reveal keeps `before`, the progress from before the item. While it plays,
the map is drawn with that progress, so the target still looks locked. When
the reveal ends:
- the map switches to the unlocked scene; it is the same map, so there is no
  fade, and the states flash;
- on the overworld, the explorer then walks the road to the new world.

The queue is only for display. Progress, saves and rules do not depend on it.

### When reveals play

- **Gear** is usually earned in the Skills tab. The reveal waits until the
  menu closes, then the map travels to the place's world and plays it. If
  that world is not open yet, the reveal waits until the learner enters it.
- **A relic** is earned in the boss fight. Its reveal waits until the learner
  goes back to the overworld, so the victory scene in the region is not cut
  short.
- **Use** in the Inventory plays an item's reveal again: the menu closes and
  the map goes to the right place. It is offered for gear held, and for relics
  that have a next world. It is disabled while the map the reveal plays on is
  still closed.

## Consequences

- An item's use is visible: the relic flies its light to the next world, and
  the lens draws the way to the standing stones.
- Reveals never change progress, so a reload simply drops any reveal not yet
  played.
- The trail follows the paths the explorer walks, so every target is reached
  by road.

## Not done

- Effects for each item (water parting, a well lid lifting, frost on the
  coat) would need per-place art.
- Sound.
