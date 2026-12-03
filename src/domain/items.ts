import { GEAR_SLOTS, type GearSlot } from '../content/items';
import type { Item, Journey } from '../content/schema';
import { MASTERY, SKILL_LEVELS, type SkillLevel } from '../content/skills';

/**
 * Item rules. Items are worked out from progress, never stored: a relic is held
 * once its world's boss is defeated, and gear once the skill it comes from has
 * the mastery level it asks for. Gear opens optional places only.
 *
 * Only the node statuses and skill levels of a progress snapshot are read, so
 * this module does not depend on progress.ts (which uses it for locks).
 */
export interface ItemProgress {
  readonly nodes: Readonly<Record<string, string>>;
  readonly skills?: Readonly<Record<string, SkillLevel>>;
}

const rank = (l: SkillLevel | undefined) => (l ? SKILL_LEVELS.indexOf(l) + 1 : 0);
const done = (s: string | undefined) => s === 'completed' || s === 'mastered';

export function itemById(j: Journey, id: string): Item | undefined {
  return j.items.find((i) => i.id === id);
}

export function hasItem(j: Journey, p: ItemProgress, item: Item): boolean {
  const s = item.source;
  if (s.type === 'boss') {
    const w = j.worlds.find((x) => x.id === s.world);
    return !!w && done(p.nodes[w.boss.node]);
  }
  return rank(p.skills?.[s.skill]) >= rank(s.level);
}

/** Every item held, in content order. */
export function ownedItems(j: Journey, p: ItemProgress): Item[] {
  return j.items.filter((i) => hasItem(j, p, i));
}

/** Items a place needs that are not held yet. */
export function missingItems(j: Journey, p: ItemProgress, node: string): Item[] {
  return j.items.filter((i) => i.opens.includes(node) && !hasItem(j, p, i));
}

/** How an item is earned, in words. */
export function itemSourceText(j: Journey, item: Item): string {
  const s = item.source;
  if (s.type === 'boss') {
    const w = j.worlds.find((x) => x.id === s.world);
    return w ? `Defeat ${w.boss.name} in World ${String(w.n).padStart(2, '0')}.` : 'Defeat a world’s guardian.';
  }
  const skill = j.skills.find((x) => x.id === s.skill);
  return `Record ${MASTERY[s.level].name} mastery in ${skill?.name ?? s.skill}.`;
}

/** What the explorer wears: slot → item id; null means "nothing, by choice". */
export type Equipped = Readonly<Partial<Record<GearSlot, string | null>>>;

/**
 * The gear actually worn. A slot the learner never set wears the most recently
 * listed piece held for it, and so does a slot whose chosen piece is not held
 * (an imported save may hold less).
 */
export function wornGear(j: Journey, p: ItemProgress, chosen: Equipped): Partial<Record<GearSlot, Item>> {
  const owned = ownedItems(j, p).filter((i) => i.kind === 'gear');
  const out: Partial<Record<GearSlot, Item>> = {};
  for (const slot of GEAR_SLOTS) {
    const mine = owned.filter((i) => i.slot === slot);
    const pick = chosen[slot];
    const item = pick === null ? undefined : (mine.find((i) => i.id === pick) ?? mine.at(-1));
    if (item) out[slot] = item;
  }
  return out;
}
