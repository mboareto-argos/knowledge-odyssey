import type { SkillLevel } from './skills';

/**
 * Items the explorer carries. DEMO CONTENT, like the quests: names and texts
 * are placeholders to tune with the real plan.
 *
 * Two kinds, and every one has a purpose:
 * - Relics: one per boss. A relic is the key that opens the next world (the
 *   main path is unchanged: defeating the boss is what earns it).
 * - Gear: worn in a slot and visible on the explorer. Each piece is earned by a
 *   level of skill mastery (written evidence, see skills.ts) and opens optional
 *   places — side quests and discoveries — never the main path.
 *
 * Items are never stored: they are worked out from the journal, so they cannot
 * be granted by editing a save.
 */
export const GEAR_SLOTS = ['head', 'body', 'hands', 'feet', 'tool'] as const;
export type GearSlot = (typeof GEAR_SLOTS)[number];

export const SLOT_LABEL: Readonly<Record<GearSlot, string>> = {
  head: 'Head',
  body: 'Outfit',
  hands: 'Hands',
  feet: 'Feet',
  tool: 'Tool',
};

export type ItemSource = { readonly type: 'boss'; readonly world: string } | { readonly type: 'mastery'; readonly skill: string; readonly level: SkillLevel };

export interface ItemData {
  readonly id: string;
  readonly name: string;
  readonly kind: 'relic' | 'gear';
  readonly slot?: GearSlot;
  /** What it is. */
  readonly summary: string;
  /** What it lets the explorer do, in the world's terms. */
  readonly purpose: string;
  readonly source: ItemSource;
  /** Optional places (node ids) that need this item. */
  readonly opens: string[];
  /** Art key for its icon and, for gear, how it looks when worn (art/v2/gear.ts). */
  readonly look: string;
}

const relic = (world: string, id: string, name: string, summary: string): ItemData => ({
  id,
  name,
  kind: 'relic',
  summary,
  purpose: 'Proof that the world’s guardian was defeated — the key to the next world.',
  source: { type: 'boss', world },
  opens: [],
  look: id,
});

export const ITEMS: ItemData[] = [
  relic('w1', 'axiom-sigil', 'Axiom Sigil', 'A stone seal carved with the first equations, left by the Mathematical Guardian.'),
  relic('w2', 'attention-core', 'Attention Core', 'A glowing lattice that hums with weighted connections.'),
  relic('w3', 'index-seal', 'Index Seal', 'A wax seal that holds a whole library in a single mark.'),
  relic('w4', 'autonomy-key', 'Autonomy Key', 'A key that turns itself, once it knows where it is going.'),
  relic('w5', 'colossus-cog', 'Colossus Cog', 'A cog from the heart of the great machine, still turning.'),
  {
    ...relic('w6', 'horizon-crown', 'Horizon Crown', 'A crown of starlight for the one who reached the end of the journey.'),
    purpose: 'Proof that the whole journey was completed.',
  },
  {
    id: 'vector-lens',
    name: 'Vector Lens',
    kind: 'gear',
    slot: 'tool',
    summary: 'A brass lens that shows the direction and length of things.',
    purpose: 'Reads the vector runes on the standing stones, opening the path to them.',
    source: { type: 'mastery', skill: 'linear-algebra', level: 'silver' },
    opens: ['w1-stones'],
    look: 'vector-lens',
  },
  {
    id: 'gradient-gauntlets',
    name: 'Gradient Gauntlets',
    kind: 'gear',
    slot: 'hands',
    summary: 'Heavy gloves that find the easiest way to push.',
    purpose: 'Strong enough to lift the stone lid of the old well.',
    source: { type: 'mastery', skill: 'backpropagation', level: 'silver' },
    opens: ['w2-well'],
    look: 'gradient-gauntlets',
  },
  {
    id: 'climbing-boots',
    name: 'Prompt Climbers',
    kind: 'gear',
    slot: 'feet',
    summary: 'Studded boots that hold on when the instructions get steep.',
    purpose: 'Grip the sea cliffs up to the roost.',
    source: { type: 'mastery', skill: 'prompting', level: 'silver' },
    opens: ['w4-roost'],
    look: 'climbing-boots',
  },
  {
    id: 'tide-suit',
    name: 'Tide Suit',
    kind: 'gear',
    slot: 'body',
    summary: 'A sealed diving suit with a brass air tank.',
    purpose: 'Breathe underwater and reach the sunken shrine.',
    source: { type: 'mastery', skill: 'agents', level: 'silver' },
    opens: ['w4-shrine'],
    look: 'tide-suit',
  },
  {
    id: 'thermal-coat',
    name: 'Thermal Coat',
    kind: 'gear',
    slot: 'body',
    summary: 'A padded coat lined to keep out the foundry’s heat.',
    purpose: 'Walk past the hot server racks into the cost and latency booth.',
    source: { type: 'mastery', skill: 'evaluation', level: 'silver' },
    opens: ['w5-booth'],
    look: 'thermal-coat',
  },
  {
    id: 'star-visor',
    name: 'Star Visor',
    kind: 'gear',
    slot: 'head',
    summary: 'A visor that turns faint light into sharp detail.',
    purpose: 'See the hidden steps up to the monolith in the dark between islands.',
    source: { type: 'mastery', skill: 'papers', level: 'silver' },
    opens: ['w6-monolith'],
    look: 'star-visor',
  },
];
