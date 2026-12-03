import { z } from 'zod';

/**
 * Interiors: places the explorer can walk into. An interior is only a stage
 * — its layout, its interactive points and its people. What is studied there
 * (objective, steps, resources, criteria) stays in the place's node in
 * journey.ts, and each point shows a part of it:
 *
 *   mentor    → the place's objective, steps and progress (with dialogue)
 *   resources → the place's resources
 *   lesson    → an AI lesson prompt built from the place's current step
 *   practice  → the place's steps (except English), recorded as evidence
 *   archive   → evidence already recorded, and the skills taught here
 *   english   → the place's English step, plus a speaking-practice prompt
 *
 * Coordinates are in the interior's art pixels; points stand where the
 * explorer's feet go to use them. Only the World 01 library has one so far.
 */
export const POINT_KINDS = ['mentor', 'resources', 'lesson', 'practice', 'archive', 'english'] as const;
export type PointKind = (typeof POINT_KINDS)[number];

const Pt = z.object({ x: z.number(), y: z.number() });
const Rect = z.object({ x: z.number(), y: z.number(), w: z.number().positive(), h: z.number().positive() });
export type Rect = z.infer<typeof Rect>;
export type Point = z.infer<typeof Pt>;

export const InteriorSchema = z
  .object({
    /** The node this interior belongs to. */
    place: z.string(),
    name: z.string().min(1),
    /** The art that draws it (src/art/v2/interiors). */
    art: z.string(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    /** Where the explorer appears, just inside the door. */
    spawn: Pt,
    /** Stepping here leaves the interior. */
    exit: Rect,
    /** Walls and furniture the explorer's feet cannot cross. */
    solid: z.array(Rect),
    npcs: z.array(
      z.object({
        id: z.string(),
        name: z.string().min(1),
        /** Sprite key (src/art/v2/interiors). */
        look: z.string(),
        /** Feet position. */
        at: Pt,
        /** What they say when first spoken to, one line per speech bubble. */
        greeting: z.array(z.string().min(1)).min(1),
      }),
    ),
    points: z
      .array(
        z.object({
          id: z.string(),
          kind: z.enum(POINT_KINDS),
          label: z.string().min(1),
          /** One line saying what the point is for. */
          hint: z.string().min(1),
          /** The object, for its highlight and for clicks. */
          box: Rect,
          /** Where the explorer stands to use it. */
          stand: Pt,
          /** The NPC who is this point, if any. */
          npc: z.string().optional(),
        }),
      )
      .min(1),
  })
  .superRefine((d, ctx) => {
    const npcs = new Set(d.npcs.map((n) => n.id));
    const ids = new Set<string>();
    for (const p of d.points) {
      if (ids.has(p.id)) ctx.addIssue({ code: 'custom', message: `duplicate point ${p.id}` });
      ids.add(p.id);
      if (p.npc && !npcs.has(p.npc)) ctx.addIssue({ code: 'custom', message: `point ${p.id}: unknown NPC ${p.npc}` });
    }
  });
export type Interior = z.infer<typeof InteriorSchema>;
export type InteriorPoint = Interior['points'][number];

const LIBRARY: Interior = {
  place: 'w1-library',
  name: 'The Great Library',
  art: 'library',
  width: 320,
  height: 200,
  spawn: { x: 160, y: 176 },
  exit: { x: 146, y: 189, w: 28, h: 11 },
  solid: [
    // Walls: the back wall of shelves, the sides, and the front wall on each side of the door.
    { x: 0, y: 0, w: 320, h: 62 },
    { x: 0, y: 0, w: 12, h: 200 },
    { x: 308, y: 0, w: 12, h: 200 },
    { x: 0, y: 190, w: 148, h: 10 },
    { x: 172, y: 190, w: 148, h: 10 },
    // Furniture.
    { x: 128, y: 62, w: 64, h: 34 }, // the counter, with the Scholar behind it
    { x: 18, y: 94, w: 64, h: 24 }, // reading carrel
    { x: 214, y: 90, w: 78, h: 26 }, // map table
    { x: 96, y: 138, w: 48, h: 14 }, // stacks either side of the aisle
    { x: 176, y: 138, w: 48, h: 14 },
    { x: 228, y: 152, w: 24, h: 12 }, // book cart
    { x: 266, y: 164, w: 42, h: 20 }, // card catalogue
    { x: 12, y: 166, w: 50, h: 22 }, // reading nook
  ],
  npcs: [
    {
      id: 'scholar',
      name: 'The Scholar',
      look: 'scholar',
      at: { x: 160, y: 80 },
      greeting: [
        'Welcome, explorer. Here, we study the mathematical language behind Machine Learning.',
        'Vectors represent information. Matrices transform it. Together, they form the foundation of many intelligent systems.',
        'Your first task is to understand how these structures work, not just how to manipulate them.',
      ],
    },
  ],
  points: [
    { id: 'scholar', kind: 'mentor', label: 'The Scholar', hint: 'Your mentor here: the objective, the steps and your progress.', box: { x: 148, y: 52, w: 24, h: 30 }, stand: { x: 160, y: 106 }, npc: 'scholar' },
    { id: 'bookshelf', kind: 'resources', label: 'Bookshelf', hint: 'Study materials for this place.', box: { x: 14, y: 4, w: 70, h: 56 }, stand: { x: 50, y: 72 } },
    { id: 'desk', kind: 'lesson', label: 'Study Desk', hint: 'Start a lesson with an AI tutor.', box: { x: 18, y: 84, w: 64, h: 34 }, stand: { x: 50, y: 128 } },
    { id: 'board', kind: 'practice', label: 'Practice Table', hint: 'The exercises of this place, and your evidence.', box: { x: 214, y: 84, w: 78, h: 32 }, stand: { x: 252, y: 124 } },
    { id: 'archive', kind: 'archive', label: 'Knowledge Archive', hint: 'What you have recorded here, and your skills.', box: { x: 266, y: 124, w: 40, h: 60 }, stand: { x: 252, y: 176 } },
    { id: 'english', kind: 'english', label: 'English Corner', hint: 'This place’s English practice.', box: { x: 12, y: 140, w: 52, h: 50 }, stand: { x: 76, y: 178 } },
  ],
};

export const INTERIORS: readonly Interior[] = [LIBRARY].map((d) => InteriorSchema.parse(d));

export const interiorOf = (place: string): Interior | undefined => INTERIORS.find((d) => d.place === place);
