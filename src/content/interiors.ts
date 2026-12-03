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
    // Walls: back wall (with the shelves on it), sides, and the front wall on each side of the door.
    { x: 0, y: 0, w: 320, h: 56 },
    { x: 0, y: 0, w: 12, h: 200 },
    { x: 308, y: 0, w: 12, h: 200 },
    { x: 0, y: 190, w: 148, h: 10 },
    { x: 172, y: 190, w: 148, h: 10 },
    // Furniture.
    { x: 142, y: 62, w: 52, h: 14 }, // scholar and lectern
    { x: 240, y: 56, w: 52, h: 14 }, // practice board easel
    { x: 26, y: 108, w: 68, h: 22 }, // study desk
    { x: 268, y: 106, w: 40, h: 30 }, // archive cabinet
    { x: 12, y: 162, w: 44, h: 26 }, // english corner armchair and globe
    { x: 226, y: 160, w: 44, h: 18 }, // reading table
  ],
  npcs: [
    {
      id: 'scholar',
      name: 'The Scholar',
      look: 'scholar',
      at: { x: 156, y: 74 },
      greeting: [
        'Welcome, explorer. Here, we study the mathematical language behind Machine Learning.',
        'Vectors represent information. Matrices transform it. Together, they form the foundation of many intelligent systems.',
        'Your first task is to understand how these structures work, not just how to manipulate them.',
      ],
    },
  ],
  points: [
    { id: 'scholar', kind: 'mentor', label: 'The Scholar', hint: 'Your mentor here: the objective, the steps and your progress.', box: { x: 146, y: 46, w: 20, h: 30 }, stand: { x: 158, y: 92 }, npc: 'scholar' },
    { id: 'bookshelf', kind: 'resources', label: 'Bookshelf', hint: 'Study materials for this place.', box: { x: 16, y: 6, w: 76, h: 50 }, stand: { x: 54, y: 66 } },
    { id: 'desk', kind: 'lesson', label: 'Study Desk', hint: 'Start a lesson with an AI tutor.', box: { x: 26, y: 92, w: 68, h: 38 }, stand: { x: 60, y: 142 } },
    { id: 'board', kind: 'practice', label: 'Practice Board', hint: 'The exercises of this place, and your evidence.', box: { x: 238, y: 18, w: 56, h: 52 }, stand: { x: 266, y: 82 } },
    { id: 'archive', kind: 'archive', label: 'Knowledge Archive', hint: 'What you have recorded here, and your skills.', box: { x: 268, y: 90, w: 40, h: 46 }, stand: { x: 254, y: 144 } },
    { id: 'english', kind: 'english', label: 'English Corner', hint: 'This place’s English practice.', box: { x: 12, y: 146, w: 46, h: 42 }, stand: { x: 70, y: 178 } },
  ],
};

export const INTERIORS: readonly Interior[] = [LIBRARY].map((d) => InteriorSchema.parse(d));

export const interiorOf = (place: string): Interior | undefined => INTERIORS.find((d) => d.place === place);
