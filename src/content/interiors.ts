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
 *   kit       → a preparation checklist for the place (its data lives in
 *               kits/<place id>.ts, not here)
 *   explorable→ one interactive explanation, named by `widget`
 *
 * Coordinates are in the interior's art pixels; points stand where the
 * explorer's feet go to use them. Every World 01 place has one: the library, camp, observatory, cottage, yard, standing stones and the Guardian's gate. World 02 begins with the Lantern Grove (ADR 0027), the Perceptron Shrine (ADR 0028), the Great Neuron Tree (ADR 0029), the Hermit's Toadstool (ADR 0033), the Trial of Attention (ADR 0034) and the Moonwell (ADR 0035), and ends in the Titan's Hollow of Many Layers (ADR 0036). World 03 begins with the Caravan Rest (ADR 0037) and the Scriptorium (ADR 0038).
 */
export const POINT_KINDS = ['mentor', 'resources', 'lesson', 'practice', 'archive', 'english', 'kit', 'explorable'] as const;
export type PointKind = (typeof POINT_KINDS)[number];
/** The interactive explanations that exist; one is added when a place needs it. */
export const WIDGETS = ['learningLoop', 'labelSorter', 'slopeScope', 'contourTable', 'tallyBoard', 'parcelMap', 'curveBench', 'thresholdGate', 'sortingRing', 'lensStone', 'reckoningTablets', 'flawedLedger', 'firstLantern', 'twinLanterns', 'emberReview', 'foldingGlass', 'fourFlames', 'rootsOfBlame', 'threeWinds', 'mergeLoom', 'sporeField', 'gazingCircle', 'fourTotems', 'moonPool', 'silverCup', 'duellingHeads', 'loadedDice', 'tollScale', 'proofDesk', 'stencilPress', 'courierWindow'] as const;
export type Widget = (typeof WIDGETS)[number];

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
          /** For an `explorable` point: which interactive explanation it opens. */
          widget: z.enum(WIDGETS).optional(),
        }),
      )
      .min(1),
    /** A suggested order of visit (point ids), shown by the mentor and marked with a "!". Never enforced. */
    route: z.array(z.string()).optional(),
  })
  .superRefine((d, ctx) => {
    const npcs = new Set(d.npcs.map((n) => n.id));
    const ids = new Set<string>();
    for (const p of d.points) {
      if (ids.has(p.id)) ctx.addIssue({ code: 'custom', message: `duplicate point ${p.id}` });
      ids.add(p.id);
      if (p.npc && !npcs.has(p.npc)) ctx.addIssue({ code: 'custom', message: `point ${p.id}: unknown NPC ${p.npc}` });
      if ((p.kind === 'explorable') !== !!p.widget) ctx.addIssue({ code: 'custom', message: `point ${p.id}: a widget belongs to explorable points, and every explorable point needs one` });
    }
    const seen = new Set<string>();
    for (const id of d.route ?? []) {
      if (!ids.has(id)) ctx.addIssue({ code: 'custom', message: `route: unknown point ${id}` });
      if (seen.has(id)) ctx.addIssue({ code: 'custom', message: `route: ${id} twice` });
      seen.add(id);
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

/**
 * Trailhead Camp: a clearing at dusk where the journey starts. The trail
 * comes in at the bottom; the Trail Guide sits by the fire in the middle;
 * preparation and practice are on the left, study and records on the right,
 * and the signpost by the trail shows where to go next.
 */
const CAMP: Interior = {
  place: 'w1-camp',
  name: 'Trailhead Camp',
  art: 'camp',
  width: 384,
  height: 224,
  spawn: { x: 192, y: 204 },
  exit: { x: 176, y: 212, w: 32, h: 12 },
  solid: [
    // The clearing's edges: sky and canopy, the tree lines, and shrubs on each side of the trail.
    { x: 0, y: 0, w: 384, h: 40 },
    { x: 0, y: 0, w: 16, h: 224 },
    { x: 368, y: 0, w: 16, h: 224 },
    { x: 0, y: 212, w: 176, h: 12 },
    { x: 208, y: 212, w: 176, h: 12 },
    // Where things stand on the ground.
    { x: 22, y: 60, w: 90, h: 6 }, // vocabulary line: its posts and the cards hanging between them
    { x: 28, y: 114, w: 60, h: 14 }, // outfitter's table
    { x: 36, y: 172, w: 60, h: 14 }, // sorting crates
    { x: 132, y: 72, w: 32, h: 12 }, // journey map easel
    { x: 172, y: 100, w: 40, h: 10 }, // the guide's log
    { x: 180, y: 118, w: 24, h: 16 }, // campfire
    { x: 136, y: 122, w: 24, h: 8 }, // log seats, with a wide passage on each side of the fire
    { x: 224, y: 122, w: 24, h: 8 },
    { x: 264, y: 64, w: 80, h: 26 }, // study tent
    { x: 300, y: 128, w: 44, h: 12 }, // study bench
    { x: 294, y: 176, w: 24, h: 12 }, // field journal stump
    { x: 231, y: 192, w: 8, h: 8 }, // trail signpost
  ],
  npcs: [
    {
      id: 'guide',
      name: 'The Trail Guide',
      look: 'guide',
      at: { x: 192, y: 104 },
      greeting: [
        'Welcome to the trailhead, explorer. Every journey into Machine Learning starts with one question: what does it mean for a machine to learn?',
        'A model is never handed the rules. It is shown data, makes a guess, measures how wrong it was, and adjusts. That loop is the whole trail, in small.',
        'Here you will check your kit, try the loop yourself, and learn to tell problems that come with answers from problems that do not.',
        'Nothing you open here earns experience. Only the evidence you write in the Field Journal does — that is how you will know you really learned it.',
      ],
    },
  ],
  points: [
    { id: 'guide', kind: 'mentor', label: 'The Trail Guide', hint: 'Your guide here: this place’s steps, your progress and a suggested route.', box: { x: 182, y: 78, w: 20, h: 28 }, stand: { x: 192, y: 150 }, npc: 'guide' },
    { id: 'outfitter', kind: 'kit', label: 'Outfitter’s Table', hint: 'Prepare or check your study environment.', box: { x: 28, y: 96, w: 60, h: 32 }, stand: { x: 58, y: 140 } },
    { id: 'journey-map', kind: 'explorable', widget: 'learningLoop', label: 'Journey Map', hint: 'See the learning loop at work.', box: { x: 128, y: 36, w: 40, h: 48 }, stand: { x: 148, y: 96 } },
    { id: 'crates', kind: 'explorable', widget: 'labelSorter', label: 'Sorting Crates', hint: 'Sort problems into the right crate.', box: { x: 36, y: 154, w: 60, h: 32 }, stand: { x: 66, y: 200 } },
    { id: 'tent', kind: 'resources', label: 'Study Tent', hint: 'Study materials for this place.', box: { x: 264, y: 32, w: 80, h: 58 }, stand: { x: 304, y: 102 } },
    { id: 'bench', kind: 'lesson', label: 'Study Bench', hint: 'Start a lesson with an AI tutor.', box: { x: 300, y: 118, w: 44, h: 22 }, stand: { x: 322, y: 152 } },
    { id: 'journal', kind: 'practice', label: 'Field Journal', hint: 'The exercises of this place, and your evidence.', box: { x: 292, y: 166, w: 28, h: 22 }, stand: { x: 306, y: 200 } },
    { id: 'vocabulary', kind: 'english', label: 'Vocabulary Line', hint: 'This place’s English practice.', box: { x: 22, y: 36, w: 90, h: 30 }, stand: { x: 66, y: 80 } },
    { id: 'signpost', kind: 'archive', label: 'Trail Signpost', hint: 'What you have recorded here, and your skills.', box: { x: 222, y: 160, w: 26, h: 40 }, stand: { x: 222, y: 206 } },
  ],
  route: ['outfitter', 'journey-map', 'crates', 'tent', 'bench', 'journal', 'vocabulary', 'signpost'],
};

/**
 * The Observatory: the drum of the stone tower seen from inside, at night,
 * under the copper dome. The Great Telescope stands on its pier under the
 * open slit, with the Astronomer beside it; the floor is a mosaic of
 * contour rings that descends to a brass disc. Study is on the left (charts,
 * desk, slate), experiment and English on the right (contour table, speaking
 * horn), and the logbook shelf by the door. See
 * docs/proposals/w1-observatory-adaptive.md (§7).
 */
const OBSERVATORY: Interior = {
  place: 'w1-observatory',
  name: 'The Observatory',
  art: 'observatory',
  width: 352,
  height: 224,
  spawn: { x: 176, y: 204 },
  exit: { x: 162, y: 213, w: 28, h: 11 },
  solid: [
    // Walls: the curved back wall under the dome, the sides, and the front wall on each side of the door.
    { x: 0, y: 0, w: 352, h: 64 },
    { x: 0, y: 0, w: 14, h: 224 },
    { x: 338, y: 0, w: 14, h: 224 },
    { x: 0, y: 212, w: 162, h: 12 },
    { x: 190, y: 212, w: 162, h: 12 },
    // Furniture.
    { x: 162, y: 64, w: 32, h: 16 }, // the telescope's pier
    { x: 130, y: 80, w: 20, h: 8 }, // where the Astronomer stands
    { x: 286, y: 64, w: 36, h: 14 }, // the speaking horn's table
    { x: 22, y: 108, w: 56, h: 18 }, // observer's desk
    { x: 240, y: 114, w: 52, h: 22 }, // contour table
    { x: 28, y: 180, w: 40, h: 10 }, // derivation slate on its easel
    { x: 302, y: 182, w: 36, h: 20 }, // logbook shelf
  ],
  npcs: [
    {
      id: 'astronomer',
      name: 'The Astronomer',
      look: 'astronomer',
      at: { x: 140, y: 86 },
      greeting: [
        'Welcome to the observatory, explorer. From up here, every slope of the landscape can be measured.',
        'At the camp, your optimiser felt its way: try a little left, a little right, keep what helps. Here you will learn to read the slope itself, and step straight downhill.',
        'Look through the telescope first. Then let the table show you a landscape with two knobs.',
        'As always, only the evidence you write on the slate earns experience.',
      ],
    },
  ],
  points: [
    { id: 'astronomer', kind: 'mentor', label: 'The Astronomer', hint: 'Your mentor here: the steps, your route and a warm-up.', box: { x: 131, y: 58, w: 18, h: 28 }, stand: { x: 140, y: 104 }, npc: 'astronomer' },
    { id: 'telescope', kind: 'explorable', widget: 'slopeScope', label: 'Great Telescope', hint: 'Look closely at one slope, then follow it down.', box: { x: 156, y: 18, w: 44, h: 62 }, stand: { x: 178, y: 96 } },
    { id: 'contour-table', kind: 'explorable', widget: 'contourTable', label: 'Contour Table', hint: 'A landscape with two knobs: the gradient and the path down.', box: { x: 236, y: 104, w: 60, h: 32 }, stand: { x: 266, y: 150 } },
    { id: 'charts', kind: 'resources', label: 'Chart Cabinet', hint: 'Study materials for this place.', box: { x: 18, y: 18, w: 56, h: 46 }, stand: { x: 46, y: 78 } },
    { id: 'desk', kind: 'lesson', label: 'Observer’s Desk', hint: 'Start a lesson with an AI tutor.', box: { x: 22, y: 94, w: 56, h: 32 }, stand: { x: 50, y: 138 } },
    { id: 'slate', kind: 'practice', label: 'Derivation Slate', hint: 'The exercises of this place, and your evidence.', box: { x: 24, y: 148, w: 48, h: 42 }, stand: { x: 48, y: 202 } },
    { id: 'horn', kind: 'english', label: 'Speaking Horn', hint: 'Record yourself explaining it in English.', box: { x: 284, y: 40, w: 40, h: 38 }, stand: { x: 304, y: 92 } },
    { id: 'logbook', kind: 'archive', label: 'Logbook Shelf', hint: 'What you have recorded here, and your skills.', box: { x: 302, y: 146, w: 36, h: 56 }, stand: { x: 286, y: 204 } },
  ],
  route: ['telescope', 'contour-table', 'charts', 'desk', 'slate', 'horn', 'logbook'],
};

/**
 * The Cartographer's Cottage (World 01 side quest, Probability and
 * Statistics): a timber-framed cottage on a rainy afternoon, grey light from
 * the big window, a hearth in the corner. The Cartographer works at the
 * drafting table in the middle; the Tally Board hangs on the back wall and
 * the Parcel Map lies on a table to the right. Study is on the left (atlas
 * shelf, drafting desk, survey ledger), English by the fire. See
 * docs/proposals/w1-cottage-adaptive.md (§4).
 */
const COTTAGE: Interior = {
  place: 'w1-cottage',
  name: 'The Cartographer’s Cottage',
  art: 'cottage',
  width: 320,
  height: 208,
  spawn: { x: 160, y: 188 },
  exit: { x: 146, y: 197, w: 28, h: 11 },
  solid: [
    // Walls: the back wall with the window, the sides, and the front wall on each side of the door.
    { x: 0, y: 0, w: 320, h: 56 },
    { x: 0, y: 0, w: 12, h: 208 },
    { x: 308, y: 0, w: 12, h: 208 },
    { x: 0, y: 196, w: 146, h: 12 },
    { x: 174, y: 196, w: 146, h: 12 },
    // Furniture.
    { x: 280, y: 56, w: 28, h: 40 }, // the hearth in the corner
    { x: 150, y: 74, w: 20, h: 8 }, // where the Cartographer stands
    { x: 128, y: 84, w: 64, h: 20 }, // drafting table
    { x: 12, y: 90, w: 26, h: 24 }, // atlas shelf
    { x: 20, y: 140, w: 56, h: 16 }, // drafting desk
    { x: 88, y: 170, w: 20, h: 14 }, // survey ledger on its lectern
    { x: 208, y: 132, w: 48, h: 18 }, // parcel map table
    { x: 274, y: 108, w: 28, h: 14 }, // fireside chair
  ],
  npcs: [
    {
      id: 'cartographer',
      name: 'The Cartographer',
      look: 'cartographer',
      at: { x: 160, y: 80 },
      greeting: [
        'Come in out of the rain, explorer. Every map I have drawn is wrong — the question is by how much.',
        'Measure a bridge twice and you get two answers. Measure it a hundred times and you get a distribution.',
        'Look at my Tally Board and my Parcel Map first. Then we will see where your losses come from.',
      ],
    },
  ],
  points: [
    { id: 'cartographer', kind: 'mentor', label: 'The Cartographer', hint: 'Your mentor here: the steps, your route and a warm-up.', box: { x: 151, y: 52, w: 18, h: 28 }, stand: { x: 160, y: 118 }, npc: 'cartographer' },
    { id: 'tally-board', kind: 'explorable', widget: 'tallyBoard', label: 'Tally Board', hint: 'Readings pinned by the hundred: spread, samples and the most likely value.', box: { x: 26, y: 10, w: 56, h: 42 }, stand: { x: 54, y: 68 } },
    { id: 'parcel-map', kind: 'explorable', widget: 'parcelMap', label: 'Parcel Map', hint: 'A thousand parcels and one clue: how evidence changes the odds.', box: { x: 204, y: 118, w: 56, h: 32 }, stand: { x: 232, y: 164 } },
    { id: 'atlas', kind: 'resources', label: 'Atlas Shelf', hint: 'Study materials for this place.', box: { x: 12, y: 62, w: 30, h: 52 }, stand: { x: 50, y: 104 } },
    { id: 'desk', kind: 'lesson', label: 'Drafting Desk', hint: 'Start a lesson with an AI tutor.', box: { x: 20, y: 128, w: 56, h: 28 }, stand: { x: 48, y: 170 } },
    { id: 'ledger', kind: 'practice', label: 'Survey Ledger', hint: 'The exercises of this place, and your evidence.', box: { x: 84, y: 146, w: 28, h: 38 }, stand: { x: 122, y: 178 } },
    { id: 'fireside', kind: 'english', label: 'Fireside Chair', hint: 'Listen to a lecture, then tell it back in English.', box: { x: 268, y: 92, w: 36, h: 30 }, stand: { x: 286, y: 136 } },
    { id: 'pigeonholes', kind: 'archive', label: 'Pigeonholes', hint: 'What you have recorded here, and your skills.', box: { x: 226, y: 10, w: 40, h: 44 }, stand: { x: 246, y: 68 } },
  ],
  route: ['tally-board', 'parcel-map', 'atlas', 'desk', 'ledger', 'fireside', 'pigeonholes'],
};

/**
 * The Practice Pavilion (World 01 challenge, Models from Scratch): an open
 * timber pavilion in a training yard, in daylight, with a packed-earth floor
 * and fences. The chalkboard hangs on the back wall; the Yard Master stands
 * in the middle beside the Sealed Chest (the test set). The Training Ground
 * with the Curve Bench is on the left, the Sparring Ring with the Threshold
 * Gate on the right; study and the build are in front, the speaker's stand by
 * the right fence. See docs/proposals/w1-yard-adaptive.md (§5, §6).
 */
const YARD: Interior = {
  place: 'w1-yard',
  name: 'The Practice Pavilion',
  art: 'yard',
  width: 352,
  height: 208,
  spawn: { x: 176, y: 188 },
  exit: { x: 160, y: 197, w: 32, h: 11 },
  solid: [
    // The pavilion's back wall with the chalkboard, the side fences, and the front fence on each side of the gate.
    { x: 0, y: 0, w: 352, h: 54 },
    { x: 0, y: 0, w: 10, h: 208 },
    { x: 342, y: 0, w: 10, h: 208 },
    { x: 0, y: 196, w: 160, h: 12 },
    { x: 192, y: 196, w: 160, h: 12 },
    // Furniture.
    { x: 166, y: 76, w: 20, h: 8 }, // where the Yard Master stands
    { x: 194, y: 74, w: 24, h: 12 }, // the Sealed Chest
    { x: 30, y: 104, w: 64, h: 18 }, // Curve Bench
    { x: 262, y: 106, w: 56, h: 20 }, // Threshold Gate
    { x: 22, y: 158, w: 58, h: 18 }, // Planning Table
    { x: 104, y: 154, w: 56, h: 16 }, // Build Bench
    { x: 292, y: 166, w: 24, h: 16 }, // Speaker's Stand
  ],
  npcs: [
    {
      id: 'yard-master',
      name: 'The Yard Master',
      look: 'yardMaster',
      at: { x: 176, y: 82 },
      greeting: [
        'Welcome to the yard, explorer. Nothing new to learn here — today you build.',
        'Fit on the training ground. Choose in the ring. Open the chest once.',
        'And bring me numbers with a baseline. A number without a baseline is a rumour.',
      ],
    },
  ],
  points: [
    { id: 'yard-master', kind: 'mentor', label: 'The Yard Master', hint: 'Your coach here: the steps, your route and a warm-up.', box: { x: 167, y: 54, w: 18, h: 28 }, stand: { x: 176, y: 108 }, npc: 'yard-master' },
    { id: 'curve-bench', kind: 'explorable', widget: 'curveBench', label: 'Curve Bench', hint: 'Fit a curve, choose it in the ring, then open the chest once.', box: { x: 30, y: 92, w: 64, h: 30 }, stand: { x: 62, y: 136 } },
    { id: 'threshold-gate', kind: 'explorable', widget: 'thresholdGate', label: 'Threshold Gate', hint: 'Move the threshold and count the mistakes it lets through.', box: { x: 262, y: 86, w: 56, h: 40 }, stand: { x: 290, y: 140 } },
    { id: 'tool-rack', kind: 'resources', label: 'Tool Rack', hint: 'Study materials and datasets for this place.', box: { x: 16, y: 8, w: 52, h: 44 }, stand: { x: 42, y: 68 } },
    { id: 'planning-table', kind: 'lesson', label: 'Planning Table', hint: 'Start a lesson with an AI tutor.', box: { x: 22, y: 146, w: 58, h: 30 }, stand: { x: 51, y: 188 } },
    { id: 'build-bench', kind: 'practice', label: 'Build Bench', hint: 'The project of this place, and your evidence.', box: { x: 104, y: 140, w: 56, h: 30 }, stand: { x: 132, y: 184 } },
    { id: 'speakers-stand', kind: 'english', label: 'Speaker’s Stand', hint: 'Present your project in English.', box: { x: 290, y: 146, w: 28, h: 36 }, stand: { x: 276, y: 188 } },
    { id: 'ribbon-post', kind: 'archive', label: 'Ribbon Post', hint: 'What you have recorded here, and your skills.', box: { x: 300, y: 8, w: 32, h: 44 }, stand: { x: 316, y: 68 } },
  ],
  route: ['curve-bench', 'threshold-gate', 'tool-rack', 'planning-table', 'build-bench', 'speakers-stand', 'ribbon-post'],
};

/**
 * The Standing Stones (ADR 0021, docs/proposals/w1-stones-adaptive.md §6):
 * the stone circle of the World 01 map at dusk, the first room whose walls
 * are the stones themselves. The far arc of the circle closes the north, with
 * the Lens Stone (a trilithon carved with runes) in the middle; the side
 * stones and the four corner stones close the rest, with the opening to the
 * south. The Sorting Ring, a low slab of pebbles, sits at the centre.
 */
const STONES: Interior = {
  place: 'w1-stones',
  name: 'The Standing Stones',
  art: 'stones',
  width: 336,
  height: 208,
  spawn: { x: 168, y: 188 },
  exit: { x: 152, y: 197, w: 32, h: 11 },
  solid: [
    // The far arc of the circle with the Lens Stone, the side stones, and the near stones on each side of the opening.
    { x: 0, y: 0, w: 336, h: 54 },
    { x: 0, y: 0, w: 10, h: 208 },
    { x: 326, y: 0, w: 10, h: 208 },
    { x: 0, y: 196, w: 152, h: 12 },
    { x: 184, y: 196, w: 152, h: 12 },
    // The four corner stones, which round the circle off.
    { x: 10, y: 54, w: 14, h: 22 },
    { x: 312, y: 54, w: 14, h: 22 },
    { x: 10, y: 176, w: 14, h: 20 },
    { x: 312, y: 176, w: 14, h: 20 },
    // Furniture.
    { x: 212, y: 78, w: 20, h: 8 }, // where the Stone Reader stands
    { x: 128, y: 120, w: 80, h: 24 }, // the Sorting Ring
    { x: 28, y: 154, w: 56, h: 16 }, // the Survey Slab
    { x: 272, y: 162, w: 26, h: 16 }, // the Message Stone
    { x: 292, y: 104, w: 26, h: 14 }, // the Memory Cairn
  ],
  npcs: [
    {
      id: 'stone-reader',
      name: 'The Stone Reader',
      look: 'stoneReader',
      at: { x: 222, y: 84 },
      greeting: [
        'You carry the Lens, so the runes will speak to you. Nobody labelled these stones — they only lie closer to some than to others.',
        'The stones fall into groups. The names are ours — and we may be wrong.',
        'So: scale first, read the means, then name. And say what your groups cannot tell you.',
      ],
    },
  ],
  points: [
    { id: 'stone-reader', kind: 'mentor', label: 'The Stone Reader', hint: 'Your guide here: the steps, your route and a warm-up.', box: { x: 213, y: 56, w: 18, h: 28 }, stand: { x: 222, y: 104 }, npc: 'stone-reader' },
    { id: 'sorting-ring', kind: 'explorable', widget: 'sortingRing', label: 'The Sorting Ring', hint: 'Place the markers, then watch the pebbles choose a side.', box: { x: 128, y: 104, w: 80, h: 40 }, stand: { x: 168, y: 156 } },
    { id: 'lens-stone', kind: 'explorable', widget: 'lensStone', label: 'The Lens Stone', hint: 'Read the runes: scale, how many groups, and the shapes k-means misses.', box: { x: 132, y: 6, w: 72, h: 46 }, stand: { x: 168, y: 68 } },
    { id: 'cairn', kind: 'resources', label: 'Cairn of Tablets', hint: 'Study materials for this place.', box: { x: 26, y: 8, w: 44, h: 44 }, stand: { x: 48, y: 68 } },
    { id: 'lantern-stone', kind: 'lesson', label: 'Lantern Stone', hint: 'Start a lesson with an AI tutor.', box: { x: 268, y: 8, w: 36, h: 44 }, stand: { x: 286, y: 68 } },
    { id: 'survey-slab', kind: 'practice', label: 'Survey Slab', hint: 'The investigation of this place, and your evidence.', box: { x: 28, y: 140, w: 56, h: 30 }, stand: { x: 56, y: 184 } },
    { id: 'message-stone', kind: 'english', label: 'Message Stone', hint: 'Write your post in English.', box: { x: 270, y: 140, w: 30, h: 38 }, stand: { x: 256, y: 186 } },
    { id: 'memory-cairn', kind: 'archive', label: 'Memory Cairn', hint: 'What you have recorded here, and your skills.', box: { x: 290, y: 84, w: 30, h: 34 }, stand: { x: 304, y: 130 } },
  ],
  route: ['sorting-ring', 'lens-stone', 'cairn', 'lantern-stone', 'survey-slab', 'message-stone', 'memory-cairn'],
};

/**
 * The Guardian's Gate, inside (ADR 0022): a stone hall cut under the
 * Guardian's head, where nothing new is taught. The Guardian sits in a niche
 * in the north wall, and is both the mentor and the boss; a five-axis inlay
 * in the floor before it stands for the rubric. One point prepares each
 * criterion: the Reckoning Tablets (solve) and the Flawed Ledger (analyse)
 * on the side walls, the Examiner's Table (justify) and the Speaker's Dais
 * (explain) by the gate, the Unseen Chest (implement) in the middle. The
 * shelf and the hall of attempts stand against the north wall.
 */
const GUARDIAN: Interior = {
  place: 'w1-guardian',
  name: 'The Guardian’s Gate',
  art: 'guardian',
  width: 336,
  height: 224,
  spawn: { x: 168, y: 204 },
  exit: { x: 152, y: 213, w: 32, h: 11 },
  solid: [
    // The north wall with the Guardian's niche, the side walls, and the south wall on each side of the gate.
    { x: 0, y: 0, w: 336, h: 60 },
    { x: 0, y: 0, w: 10, h: 224 },
    { x: 326, y: 0, w: 10, h: 224 },
    { x: 0, y: 212, w: 152, h: 12 },
    { x: 184, y: 212, w: 152, h: 12 },
    // The Guardian, seated in its niche, and the two braziers beside it.
    { x: 140, y: 60, w: 56, h: 28 },
    { x: 104, y: 60, w: 16, h: 14 },
    { x: 216, y: 60, w: 16, h: 14 },
    // Furniture.
    { x: 10, y: 112, w: 48, h: 24 }, // the Reckoning Tablets
    { x: 278, y: 112, w: 48, h: 24 }, // the Flawed Ledger
    { x: 150, y: 154, w: 36, h: 12 }, // the Unseen Chest
    { x: 28, y: 176, w: 60, h: 16 }, // the Examiner's Table
    { x: 248, y: 176, w: 60, h: 16 }, // the Speaker's Dais
  ],
  npcs: [
    {
      id: 'guardian',
      name: 'The Mathematical Guardian',
      look: 'guardian',
      at: { x: 168, y: 88 },
      greeting: [
        'You have walked the whole of the Foundations to stand here. I do not ask what you read. I ask what you can show.',
        'Five questions, and every one must hold: explain, solve, implement, analyse, justify. Each has a place in this hall to prepare it.',
        'Fall, and you may return. I keep what you said.',
      ],
    },
  ],
  points: [
    { id: 'guardian', kind: 'mentor', label: 'The Mathematical Guardian', hint: 'The Guardian: your readiness, a route to review, and the fight.', box: { x: 140, y: 16, w: 56, h: 72 }, stand: { x: 168, y: 108 }, npc: 'guardian' },
    { id: 'reckoning-tablets', kind: 'explorable', widget: 'reckoningTablets', label: 'Reckoning Tablets', hint: 'Solve against the clock, with no reference open.', box: { x: 14, y: 96, w: 44, h: 40 }, stand: { x: 74, y: 128 } },
    { id: 'flawed-ledger', kind: 'explorable', widget: 'flawedLedger', label: 'Flawed Ledger', hint: 'Find what is wrong in an evaluation someone else wrote.', box: { x: 278, y: 96, w: 44, h: 40 }, stand: { x: 262, y: 128 } },
    { id: 'axiom-shelf', kind: 'resources', label: 'Axiom Shelf', hint: 'Study materials for this place.', box: { x: 22, y: 8, w: 52, h: 52 }, stand: { x: 48, y: 76 } },
    { id: 'examiners-table', kind: 'lesson', label: 'Examiner’s Table', hint: 'Defend your choices to an AI examiner.', box: { x: 28, y: 160, w: 60, h: 32 }, stand: { x: 58, y: 204 } },
    { id: 'unseen-chest', kind: 'practice', label: 'Unseen Chest', hint: 'The trial’s task, and a dataset you have not seen.', box: { x: 150, y: 140, w: 36, h: 26 }, stand: { x: 168, y: 180 } },
    { id: 'speakers-dais', kind: 'english', label: 'Speaker’s Dais', hint: 'Prepare the twenty minutes you will say without notes.', box: { x: 248, y: 160, w: 60, h: 32 }, stand: { x: 278, y: 204 } },
    { id: 'hall-of-attempts', kind: 'archive', label: 'Hall of Attempts', hint: 'Every fight you have fought, and what it said.', box: { x: 262, y: 8, w: 52, h: 52 }, stand: { x: 288, y: 76 } },
  ],
  route: ['reckoning-tablets', 'flawed-ledger', 'axiom-shelf', 'examiners-table', 'unseen-chest', 'speakers-dais', 'hall-of-attempts'],
};

/**
 * The Lantern Grove (w2-camp, ADR 0027): the clearing at the edge of the
 * neural forest, at dusk. Synapse trees close the north with the First
 * Lantern and the Twin Lanterns among them; forest closes the sides and the
 * south, with the trail from the Guardian's gate opening in the middle. The
 * campfire, the Embers, sits in the centre.
 */
const GROVE: Interior = {
  place: 'w2-camp',
  name: 'The Lantern Grove',
  art: 'grove',
  width: 336,
  height: 208,
  spawn: { x: 168, y: 188 },
  exit: { x: 152, y: 197, w: 32, h: 11 },
  solid: [
    // The tree line to the north, the forest on each side, and the forest on each side of the trail.
    { x: 0, y: 0, w: 336, h: 54 },
    { x: 0, y: 0, w: 10, h: 208 },
    { x: 326, y: 0, w: 10, h: 208 },
    { x: 0, y: 196, w: 152, h: 12 },
    { x: 184, y: 196, w: 152, h: 12 },
    // Four thickets that round the clearing off.
    { x: 10, y: 54, w: 14, h: 22 },
    { x: 312, y: 54, w: 14, h: 22 },
    { x: 10, y: 176, w: 14, h: 20 },
    { x: 312, y: 176, w: 14, h: 20 },
    // Furniture.
    { x: 158, y: 78, w: 20, h: 8 }, // where the Lamplighter stands
    { x: 146, y: 128, w: 44, h: 16 }, // the Embers, a ring of stones round the fire
    { x: 24, y: 108, w: 48, h: 14 }, // the Firefly Bench
    { x: 32, y: 164, w: 40, h: 12 }, // the Stump Desk
    { x: 282, y: 170, w: 16, h: 10 }, // the foot of the Camp Banner
  ],
  npcs: [
    {
      id: 'lamplighter',
      name: 'The Lamplighter',
      look: 'lamplighter',
      at: { x: 168, y: 84 },
      greeting: [
        'Welcome to the Neural Universe, explorer. Before we light anything new, warm your hands on what you know.',
        'A lantern adds up what reaches it through its roots. Past the threshold, it lights.',
        'One lantern draws one line. To bend the world, light two.',
      ],
    },
  ],
  points: [
    { id: 'lamplighter', kind: 'mentor', label: 'The Lamplighter', hint: 'Your guide here: the steps, your route and a warm-up.', box: { x: 159, y: 56, w: 18, h: 28 }, stand: { x: 168, y: 104 }, npc: 'lamplighter' },
    { id: 'first-lantern', kind: 'explorable', widget: 'firstLantern', label: 'The First Lantern', hint: 'Teach one lantern AND, OR and XOR, and see where it fails.', box: { x: 96, y: 4, w: 44, h: 48 }, stand: { x: 118, y: 68 } },
    { id: 'twin-lanterns', kind: 'explorable', widget: 'twinLanterns', label: 'The Twin Lanterns', hint: 'Two hidden lanterns bend the space until one line is enough.', box: { x: 200, y: 4, w: 56, h: 48 }, stand: { x: 228, y: 68 } },
    { id: 'embers', kind: 'explorable', widget: 'emberReview', label: 'The Embers', hint: 'Recall World 1 from memory, the weakest first.', box: { x: 144, y: 112, w: 48, h: 34 }, stand: { x: 168, y: 160 } },
    { id: 'hollow-log', kind: 'resources', label: 'Hollow Log', hint: 'Study materials for this place.', box: { x: 22, y: 8, w: 48, h: 44 }, stand: { x: 46, y: 68 } },
    { id: 'firefly-bench', kind: 'lesson', label: 'Firefly Bench', hint: 'Start a lesson with an AI tutor.', box: { x: 24, y: 96, w: 48, h: 26 }, stand: { x: 48, y: 136 } },
    { id: 'stump-desk', kind: 'practice', label: 'Stump Desk', hint: 'The exercises of this place, and your evidence.', box: { x: 32, y: 148, w: 40, h: 28 }, stand: { x: 52, y: 188 } },
    { id: 'echo-hollow', kind: 'english', label: 'Echo Hollow', hint: 'Record your review of World 1 in English.', box: { x: 270, y: 6, w: 44, h: 46 }, stand: { x: 292, y: 68 } },
    { id: 'camp-banner', kind: 'archive', label: 'Camp Banner', hint: 'What you have recorded here, and your skills.', box: { x: 276, y: 132, w: 28, h: 48 }, stand: { x: 290, y: 190 } },
  ],
  route: ['embers', 'first-lantern', 'twin-lanterns', 'hollow-log', 'firefly-bench', 'stump-desk', 'echo-hollow', 'camp-banner'],
};

/**
 * The Perceptron Shrine (w2-shrine, ADR 0028): an open-roofed stone shrine
 * deeper in the neural forest, at dusk. Three rows of columns stand in the
 * middle, one row per layer, either side of an aisle that runs from the door
 * to the Shrinekeeper's altar; the signal enters at the front row. The
 * Folding Glass and the Four Flames face each other across the rows.
 */
const SHRINE: Interior = {
  place: 'w2-shrine',
  name: 'The Perceptron Shrine',
  art: 'shrine',
  width: 320,
  height: 200,
  spawn: { x: 160, y: 182 },
  exit: { x: 146, y: 189, w: 28, h: 11 },
  solid: [
    // The back wall, the side walls, and the south wall either side of the door.
    { x: 0, y: 0, w: 320, h: 56 },
    { x: 0, y: 0, w: 10, h: 200 },
    { x: 310, y: 0, w: 10, h: 200 },
    { x: 0, y: 190, w: 146, h: 10 },
    { x: 174, y: 190, w: 146, h: 10 },
    // Three rows of columns, one per layer, four columns each, either side of the aisle: back, middle, front.
    ...[104, 124, 144].flatMap((y) => [112, 134, 180, 202].map((x) => ({ x, y, w: 6, h: 6 }))),
    // Furniture.
    { x: 150, y: 62, w: 20, h: 10 }, // the altar, with the Shrinekeeper behind it
    { x: 10, y: 110, w: 52, h: 12 }, // the Folding Glass's stone frame
    { x: 256, y: 108, w: 54, h: 14 }, // the Four Flames' braziers
    { x: 10, y: 164, w: 48, h: 10 }, // the Reading Plinth
    { x: 246, y: 164, w: 64, h: 10 }, // the Rune Table
  ],
  npcs: [
    {
      id: 'shrinekeeper',
      name: 'The Shrinekeeper',
      look: 'shrinekeeper',
      at: { x: 160, y: 72 },
      greeting: [
        'Welcome to the shrine, explorer. The signal enters at the front row. Watch what each row does to it.',
        'Tell me the shapes first. The numbers come after.',
        'Each layer bends the world a little. Without the bend, a hundred layers are one.',
      ],
    },
  ],
  points: [
    { id: 'shrinekeeper', kind: 'mentor', label: 'The Shrinekeeper', hint: 'Your guide here: the steps, your route and a warm-up.', box: { x: 151, y: 44, w: 18, h: 28 }, stand: { x: 160, y: 92 }, npc: 'shrinekeeper' },
    { id: 'folding-glass', kind: 'explorable', widget: 'foldingGlass', label: 'The Folding Glass', hint: 'Follow one input through the layers, and watch each layer bend the space.', box: { x: 14, y: 78, w: 48, h: 44 }, stand: { x: 38, y: 136 } },
    { id: 'four-flames', kind: 'explorable', widget: 'fourFlames', label: 'The Four Flames', hint: 'Four activations side by side: where each goes flat, and the lanterns that go dark.', box: { x: 256, y: 80, w: 54, h: 42 }, stand: { x: 282, y: 136 } },
    { id: 'scroll-niche', kind: 'resources', label: 'Scroll Niche', hint: 'Study materials for this place.', box: { x: 16, y: 8, w: 52, h: 46 }, stand: { x: 42, y: 70 } },
    { id: 'reading-plinth', kind: 'lesson', label: 'Reading Plinth', hint: 'Start a lesson with an AI tutor.', box: { x: 12, y: 146, w: 44, h: 28 }, stand: { x: 34, y: 186 } },
    { id: 'rune-table', kind: 'practice', label: 'Rune Table', hint: 'The exercises of this place, and your evidence.', box: { x: 250, y: 146, w: 56, h: 28 }, stand: { x: 276, y: 186 } },
    { id: 'whispering-alcove', kind: 'english', label: 'Whispering Alcove', hint: 'This place’s English practice.', box: { x: 252, y: 8, w: 52, h: 46 }, stand: { x: 278, y: 70 } },
    { id: 'layer-stele', kind: 'archive', label: 'Layer Stele', hint: 'What you have recorded here, and your skills.', box: { x: 86, y: 10, w: 24, h: 44 }, stand: { x: 98, y: 70 } },
  ],
  route: ['folding-glass', 'scroll-niche', 'reading-plinth', 'four-flames', 'rune-table', 'whispering-alcove', 'layer-stele'],
};

/**
 * The Great Neuron Tree (w2-tree, ADR 0029): a clearing round a great tree
 * at dusk. The trunk closes the north; its roots spread in rings, the signal
 * climbing them to the crown and the blame coming back down. The Rootwarden
 * stands at the foot of the trunk. The Roots of Blame and the Three Winds face
 * each other across the roots, and the Potting Bench, where the PyTorch kit is
 * set up, is the first stop after the Rootwarden.
 */
const TREE: Interior = {
  place: 'w2-tree',
  name: 'The Great Neuron Tree',
  art: 'tree',
  width: 320,
  height: 200,
  spawn: { x: 160, y: 182 },
  exit: { x: 146, y: 189, w: 28, h: 11 },
  solid: [
    // The forest to the north, the sides, and the south either side of the trail.
    { x: 0, y: 0, w: 320, h: 56 },
    { x: 0, y: 0, w: 10, h: 200 },
    { x: 310, y: 0, w: 10, h: 200 },
    { x: 0, y: 190, w: 146, h: 10 },
    { x: 174, y: 190, w: 146, h: 10 },
    // The great trunk, its first ring of roots, and the second ring, open in the middle.
    { x: 136, y: 56, w: 48, h: 24 },
    { x: 108, y: 72, w: 28, h: 8 },
    { x: 184, y: 72, w: 28, h: 8 },
    { x: 88, y: 100, w: 40, h: 6 },
    { x: 192, y: 100, w: 40, h: 6 },
    { x: 151, y: 92, w: 18, h: 8 }, // where the Rootwarden stands
    // Furniture.
    { x: 14, y: 106, w: 56, h: 14 }, // the Roots of Blame's slab
    { x: 250, y: 104, w: 58, h: 16 }, // the Three Winds' sand tank
    { x: 12, y: 164, w: 32, h: 10 }, // the Seed Shelf
    { x: 58, y: 164, w: 48, h: 10 }, // the Potting Bench
    { x: 212, y: 164, w: 44, h: 10 }, // the Bark Desk
    { x: 268, y: 164, w: 38, h: 10 }, // the Ring Stump
  ],
  npcs: [
    {
      id: 'rootwarden',
      name: 'The Rootwarden',
      look: 'rootwarden',
      at: { x: 160, y: 100 },
      greeting: [
        'Welcome to the great tree, explorer. The signal climbs. The blame comes down. Same roots, both ways.',
        'Each knot only knows its own slope. That is enough.',
        'Every weight takes its share of the blame, and no more. Check the gradient before you trust it.',
      ],
    },
  ],
  points: [
    { id: 'rootwarden', kind: 'mentor', label: 'The Rootwarden', hint: 'Your guide here: the steps, your route and a warm-up.', box: { x: 151, y: 72, w: 18, h: 28 }, stand: { x: 160, y: 116 }, npc: 'rootwarden' },
    { id: 'roots-of-blame', kind: 'explorable', widget: 'rootsOfBlame', label: 'The Roots of Blame', hint: 'Send the blame back down a graph, knot by knot, and check it.', box: { x: 14, y: 76, w: 56, h: 44 }, stand: { x: 42, y: 134 } },
    { id: 'three-winds', kind: 'explorable', widget: 'threeWinds', label: 'The Three Winds', hint: 'Three optimisers race down the same valley.', box: { x: 250, y: 84, w: 58, h: 36 }, stand: { x: 279, y: 134 } },
    { id: 'hollow-archive', kind: 'resources', label: 'Hollow Archive', hint: 'Study materials for this place.', box: { x: 16, y: 8, w: 52, h: 48 }, stand: { x: 42, y: 70 } },
    { id: 'bark-desk', kind: 'lesson', label: 'Bark Desk', hint: 'Start a lesson with an AI tutor.', box: { x: 212, y: 148, w: 44, h: 26 }, stand: { x: 234, y: 186 } },
    { id: 'ring-stump', kind: 'practice', label: 'Ring Stump', hint: 'The exercises of this place, and your evidence.', box: { x: 266, y: 144, w: 40, h: 30 }, stand: { x: 287, y: 186 } },
    { id: 'knothole', kind: 'english', label: 'The Knothole', hint: 'This place’s English practice.', box: { x: 252, y: 8, w: 52, h: 48 }, stand: { x: 278, y: 70 } },
    { id: 'seed-shelf', kind: 'archive', label: 'Seed Shelf', hint: 'What you have recorded here, and your skills.', box: { x: 12, y: 142, w: 32, h: 32 }, stand: { x: 28, y: 186 } },
    { id: 'potting-bench', kind: 'kit', label: 'Potting Bench', hint: 'Set up PyTorch in your study environment, or check it.', box: { x: 58, y: 148, w: 48, h: 26 }, stand: { x: 82, y: 186 } },
  ],
  route: ['potting-bench', 'roots-of-blame', 'hollow-archive', 'bark-desk', 'three-winds', 'ring-stump', 'knothole', 'seed-shelf'],
};

/**
 * The Hermit's Toadstool (w2-hut, ADR 0033): the inside of a giant mushroom,
 * its gills for a ceiling. The Word-Weaver works at a great loom against the
 * north wall, where threads of letters go in and come out woven into wider
 * ribbons. The Merge Loom and the Spore Field face each other across the
 * room; the Spore Satchel, where tiktoken and gensim are set up, is the first
 * stop after the Word-Weaver.
 */
const HUT: Interior = {
  place: 'w2-hut',
  name: "The Hermit's Toadstool",
  art: 'hut',
  width: 320,
  height: 208,
  spawn: { x: 160, y: 190 },
  exit: { x: 146, y: 197, w: 28, h: 11 },
  solid: [
    // The gills to the north, the stem's walls at the sides, and the south either side of the door.
    { x: 0, y: 0, w: 320, h: 56 },
    { x: 0, y: 0, w: 10, h: 208 },
    { x: 310, y: 0, w: 10, h: 208 },
    { x: 0, y: 198, w: 146, h: 10 },
    { x: 174, y: 198, w: 146, h: 10 },
    // The great loom against the north wall, and where the Word-Weaver stands in front of it.
    { x: 124, y: 56, w: 72, h: 18 },
    { x: 151, y: 74, w: 18, h: 8 },
    // Furniture.
    { x: 14, y: 110, w: 56, h: 14 }, // the Merge Loom's frame
    { x: 250, y: 108, w: 58, h: 16 }, // the Spore Field's bed of moss
    { x: 12, y: 172, w: 32, h: 10 }, // the Thread Basket
    { x: 58, y: 172, w: 44, h: 10 }, // the Spore Satchel's bench
    { x: 212, y: 172, w: 44, h: 10 }, // the Mushroom Desk
    { x: 268, y: 172, w: 38, h: 10 }, // the Pattern Board
  ],
  npcs: [
    {
      id: 'word-weaver',
      name: 'The Word-Weaver',
      look: 'wordWeaver',
      at: { x: 160, y: 82 },
      greeting: [
        'Welcome, traveller. Mind the spores. Every word here is woven from smaller threads.',
        'I count every pair before I tie a knot. The commonest pair always wins.',
        'A word I have never seen still falls apart into threads I know.',
      ],
    },
  ],
  points: [
    { id: 'word-weaver', kind: 'mentor', label: 'The Word-Weaver', hint: 'Your guide here: the steps, your route and a warm-up.', box: { x: 151, y: 54, w: 18, h: 28 }, stand: { x: 160, y: 98 }, npc: 'word-weaver' },
    { id: 'merge-loom', kind: 'explorable', widget: 'mergeLoom', label: 'The Merge Loom', hint: 'Weave text into tokens, one merge at a time.', box: { x: 14, y: 80, w: 56, h: 44 }, stand: { x: 42, y: 138 } },
    { id: 'spore-field', kind: 'explorable', widget: 'sporeField', label: 'The Spore Field', hint: 'Every token has its place: near, far, and the analogies between them.', box: { x: 250, y: 88, w: 58, h: 36 }, stand: { x: 279, y: 138 } },
    { id: 'shelf-of-spools', kind: 'resources', label: 'Shelf of Spools', hint: 'Study materials for this place.', box: { x: 16, y: 8, w: 52, h: 48 }, stand: { x: 42, y: 70 } },
    { id: 'mushroom-desk', kind: 'lesson', label: 'Mushroom Desk', hint: 'Start a lesson with an AI tutor.', box: { x: 212, y: 156, w: 44, h: 26 }, stand: { x: 234, y: 194 } },
    { id: 'pattern-board', kind: 'practice', label: 'Pattern Board', hint: 'The exercises of this place, and your evidence.', box: { x: 266, y: 152, w: 40, h: 30 }, stand: { x: 287, y: 194 } },
    { id: 'listening-horn', kind: 'english', label: 'The Listening Horn', hint: 'This place’s English practice.', box: { x: 252, y: 8, w: 52, h: 48 }, stand: { x: 278, y: 70 } },
    { id: 'thread-basket', kind: 'archive', label: 'Thread Basket', hint: 'What you have recorded here, and your skills.', box: { x: 12, y: 150, w: 32, h: 32 }, stand: { x: 28, y: 194 } },
    { id: 'spore-satchel', kind: 'kit', label: 'Spore Satchel', hint: 'Set up tiktoken and the GloVe vectors in your study environment, or check them.', box: { x: 58, y: 156, w: 44, h: 26 }, stand: { x: 80, y: 194 } },
  ],
  route: ['spore-satchel', 'merge-loom', 'shelf-of-spools', 'mushroom-desk', 'spore-field', 'pattern-board', 'listening-horn', 'thread-basket'],
};

/**
 * The Trial of Attention (ADR 0034, docs/proposals/w2-trial-adaptive.md §6):
 * World 02's challenge, the owls' dais of the map, at night in a clearing of
 * the neuron forest. The treeline closes the north; the stone dais with its
 * rune circle (the Gazing Circle) fills the middle, and the four owl totems
 * stand in an arc on the east side, facing it. The Owl Arbiter stands north
 * of the dais; the south trail is the way out.
 */
const TRIAL: Interior = {
  place: 'w2-trial',
  name: 'The Trial of Attention',
  art: 'trial',
  width: 352,
  height: 208,
  spawn: { x: 176, y: 188 },
  exit: { x: 160, y: 197, w: 32, h: 11 },
  solid: [
    // The treeline to the north, the forest's edge at the sides, and the south either side of the trail.
    { x: 0, y: 0, w: 352, h: 54 },
    { x: 0, y: 0, w: 10, h: 208 },
    { x: 342, y: 0, w: 10, h: 208 },
    { x: 0, y: 198, w: 160, h: 10 },
    { x: 192, y: 198, w: 160, h: 10 },
    // Where the Owl Arbiter stands, and the dais, an ellipse of stone in two slabs.
    { x: 166, y: 76, w: 20, h: 8 },
    { x: 136, y: 106, w: 80, h: 38 },
    { x: 126, y: 114, w: 100, h: 22 },
    // Furniture.
    { x: 254, y: 108, w: 60, h: 18 }, // the Four Totems
    { x: 38, y: 112, w: 32, h: 14 }, // the Torch Brazier
    { x: 24, y: 166, w: 36, h: 14 }, // the Lantern Lectern
    { x: 86, y: 164, w: 52, h: 14 }, // the Proving Slab
    { x: 280, y: 166, w: 34, h: 14 }, // the Herald's Rostrum
  ],
  npcs: [
    {
      id: 'owl-arbiter',
      name: 'The Owl Arbiter',
      look: 'owlArbiter',
      at: { x: 176, y: 82 },
      greeting: [
        'Welcome to the dais. Here every word must ask, and every word must answer.',
        'Show me the weights before you show me the words.',
        'An owl that sees the future is a cheat. Mask it.',
      ],
    },
  ],
  points: [
    { id: 'owl-arbiter', kind: 'mentor', label: 'The Owl Arbiter', hint: 'Your judge here: the steps, your route and a warm-up.', box: { x: 167, y: 54, w: 18, h: 28 }, stand: { x: 176, y: 94 }, npc: 'owl-arbiter' },
    { id: 'gazing-circle', kind: 'explorable', widget: 'gazingCircle', label: 'The Gazing Circle', hint: 'One head over four stones: scores, the scale, the mask and the mix.', box: { x: 126, y: 100, w: 100, h: 44 }, stand: { x: 176, y: 158 } },
    { id: 'four-totems', kind: 'explorable', widget: 'fourTotems', label: 'The Four Totems', hint: 'Many heads, the order of the stones, and the shapes of it all.', box: { x: 254, y: 78, w: 60, h: 48 }, stand: { x: 284, y: 140 } },
    { id: 'scroll-cairn', kind: 'resources', label: 'Scroll Cairn', hint: 'Study materials for this place.', box: { x: 16, y: 8, w: 52, h: 44 }, stand: { x: 42, y: 68 } },
    { id: 'lantern-lectern', kind: 'lesson', label: 'Lantern Lectern', hint: 'Start a lesson with an AI tutor.', box: { x: 24, y: 144, w: 36, h: 36 }, stand: { x: 42, y: 190 } },
    { id: 'proving-slab', kind: 'practice', label: 'Proving Slab', hint: 'The project of this place, and your evidence.', box: { x: 86, y: 150, w: 52, h: 28 }, stand: { x: 112, y: 188 } },
    { id: 'heralds-rostrum', kind: 'english', label: 'Herald’s Rostrum', hint: 'Present your project in English.', box: { x: 280, y: 144, w: 34, h: 36 }, stand: { x: 297, y: 190 } },
    { id: 'feather-ledger', kind: 'archive', label: 'Feather Ledger', hint: 'What you have recorded here, and your skills.', box: { x: 284, y: 8, w: 48, h: 44 }, stand: { x: 308, y: 68 } },
    { id: 'torch-brazier', kind: 'kit', label: 'Torch Brazier', hint: 'Check PyTorch and fetch the corpus in your study environment.', box: { x: 38, y: 90, w: 32, h: 36 }, stand: { x: 54, y: 140 } },
  ],
  route: ['torch-brazier', 'gazing-circle', 'scroll-cairn', 'lantern-lectern', 'four-totems', 'proving-slab', 'heralds-rostrum', 'feather-ledger'],
};

/**
 * The Moonwell (w2-well, ADR 0035, docs/proposals/w2-well-adaptive.md §6):
 * World 02's discovery, a small glade closed in by pines. The well of the map
 * stands against the north under its crescent arch and lights the glade from
 * below; the Well Keeper waits at its west side, by the rope, and the Silver
 * Cup stands on its own plinth to the east. The south trail is the way out.
 */
const WELL: Interior = {
  place: 'w2-well',
  name: 'The Moonwell',
  art: 'well',
  width: 320,
  height: 208,
  spawn: { x: 160, y: 188 },
  exit: { x: 144, y: 197, w: 32, h: 11 },
  solid: [
    // The pines to the north and at the sides, and the south either side of the trail.
    { x: 0, y: 0, w: 320, h: 54 },
    { x: 0, y: 0, w: 10, h: 208 },
    { x: 310, y: 0, w: 10, h: 208 },
    { x: 0, y: 198, w: 144, h: 10 },
    { x: 176, y: 198, w: 144, h: 10 },
    // The basin, an ellipse of stone in two slabs, and where the Well Keeper stands beside it.
    { x: 126, y: 54, w: 68, h: 50 },
    { x: 116, y: 62, w: 88, h: 34 },
    { x: 88, y: 96, w: 18, h: 8 },
    // Furniture.
    { x: 24, y: 112, w: 40, h: 14 }, // the Bucket Winch
    { x: 236, y: 112, w: 36, h: 14 }, // the Silver Cup's plinth
    { x: 52, y: 164, w: 48, h: 14 }, // the Rope Desk
    { x: 192, y: 164, w: 48, h: 14 }, // the Mooring Slab
    { x: 262, y: 166, w: 32, h: 14 }, // the Echo Stone
  ],
  npcs: [
    {
      id: 'well-keeper',
      name: 'The Well Keeper',
      look: 'wellKeeper',
      at: { x: 97, y: 102 },
      greeting: [
        'Nobody labelled the ocean. The next word was always there.',
        'Everyone looks at the new water. I also measure the old.',
        'Better than what? Start one from nothing, then tell me.',
      ],
    },
  ],
  points: [
    { id: 'well-keeper', kind: 'mentor', label: 'The Well Keeper', hint: 'Your guide here: the steps, your route and a warm-up.', box: { x: 88, y: 74, w: 18, h: 28 }, stand: { x: 97, y: 116 }, npc: 'well-keeper' },
    { id: 'moon-pool', kind: 'explorable', widget: 'moonPool', label: 'The Moon Pool', hint: 'Pretraining: how a model learns from plain text, and what more of it changes.', box: { x: 116, y: 54, w: 88, h: 50 }, stand: { x: 160, y: 118 } },
    { id: 'silver-cup', kind: 'explorable', widget: 'silverCup', label: 'The Silver Cup', hint: 'Fine-tuning: a second text poured into a trained model, and what it costs.', box: { x: 236, y: 82, w: 36, h: 44 }, stand: { x: 254, y: 140 } },
    { id: 'tide-shelf', kind: 'resources', label: 'Tide Shelf', hint: 'Study materials for this place.', box: { x: 16, y: 8, w: 52, h: 44 }, stand: { x: 42, y: 68 } },
    { id: 'rope-desk', kind: 'lesson', label: 'Rope Desk', hint: 'Start a lesson with an AI tutor.', box: { x: 52, y: 150, w: 48, h: 28 }, stand: { x: 76, y: 190 } },
    { id: 'mooring-slab', kind: 'practice', label: 'Mooring Slab', hint: 'The exercises of this place, and your evidence.', box: { x: 192, y: 150, w: 48, h: 28 }, stand: { x: 216, y: 190 } },
    { id: 'echo-stone', kind: 'english', label: 'Echo Stone', hint: 'This place’s English practice.', box: { x: 262, y: 142, w: 32, h: 38 }, stand: { x: 278, y: 191 } },
    { id: 'drift-bottles', kind: 'archive', label: 'Drift Bottles', hint: 'What you have recorded here, and your skills.', box: { x: 252, y: 8, w: 52, h: 44 }, stand: { x: 278, y: 68 } },
    { id: 'bucket-winch', kind: 'kit', label: 'Bucket Winch', hint: 'Check PyTorch and fetch the two texts in your study environment.', box: { x: 24, y: 86, w: 40, h: 40 }, stand: { x: 44, y: 140 } },
  ],
  route: ['moon-pool', 'silver-cup', 'bucket-winch', 'tide-shelf', 'rope-desk', 'mooring-slab', 'echo-stone', 'drift-bottles'],
};

/**
 * The Hollow of Many Layers (w2-hydra, ADR 0036): a cavern under the forest,
 * where the roots of every tree meet. The Transformer Titan, World 02's boss
 * and its own mentor, rises from the north wall on three necks; five root
 * rings lie in the open middle, and the cave mouth opens south between its
 * fangs. Each criterion of the rubric has one point to prepare it.
 */
const HOLLOW: Interior = {
  place: 'w2-hydra',
  name: 'The Hollow of Many Layers',
  art: 'hollow',
  width: 352,
  height: 224,
  spawn: { x: 176, y: 204 },
  exit: { x: 160, y: 213, w: 32, h: 11 },
  solid: [
    // The earth to the north, the side walls, and the south wall on each side of the mouth.
    { x: 0, y: 0, w: 352, h: 60 },
    { x: 0, y: 0, w: 10, h: 224 },
    { x: 342, y: 0, w: 10, h: 224 },
    { x: 0, y: 212, w: 160, h: 12 },
    { x: 192, y: 212, w: 160, h: 12 },
    // The Titan's coils, where its three necks leave the wall.
    { x: 124, y: 60, w: 104, h: 28 },
    // Furniture.
    { x: 14, y: 108, w: 48, h: 24 }, // the Shed Scales
    { x: 290, y: 114, w: 48, h: 24 }, // the Duelling Heads
    { x: 156, y: 160, w: 40, h: 12 }, // the Regrowth Bed
    { x: 38, y: 172, w: 52, h: 16 }, // the Questioning Stump
    { x: 258, y: 176, w: 56, h: 16 }, // the Whispering Hollow
    { x: 92, y: 107, w: 8, h: 4 }, // the lanterns' posts
    { x: 252, y: 107, w: 8, h: 4 },
  ],
  npcs: [
    {
      id: 'titan',
      name: 'The Transformer Titan',
      look: 'titan',
      at: { x: 176, y: 88 },
      greeting: [
        'One head asks. One head answers. One head remembers what was said.',
        'You have built me once, with the lesson open. Close it, and build me again.',
        'Fall, and you may return. What is cut here grows back.',
      ],
    },
  ],
  points: [
    { id: 'titan', kind: 'mentor', label: 'The Transformer Titan', hint: 'The Titan: your readiness, a route to review, and the fight.', box: { x: 120, y: 10, w: 112, h: 78 }, stand: { x: 176, y: 106 }, npc: 'titan' },
    { id: 'shed-scales', kind: 'explorable', widget: 'reckoningTablets', label: 'Shed Scales', hint: 'Gradients, attention and shapes by hand, against the clock.', box: { x: 14, y: 90, w: 48, h: 42 }, stand: { x: 78, y: 124 } },
    { id: 'duelling-heads', kind: 'explorable', widget: 'duellingHeads', label: 'Duelling Heads', hint: 'Two architectures, one budget: predict, compare, and judge what it proves.', box: { x: 290, y: 96, w: 48, h: 42 }, stand: { x: 274, y: 130 } },
    { id: 'strata-shelf', kind: 'resources', label: 'Strata Shelf', hint: 'Study materials for this place.', box: { x: 278, y: 10, w: 52, h: 50 }, stand: { x: 304, y: 76 } },
    { id: 'questioning-stump', kind: 'lesson', label: 'Questioning Stump', hint: 'Defend your choices to an AI examiner.', box: { x: 38, y: 156, w: 52, h: 32 }, stand: { x: 64, y: 201 } },
    { id: 'regrowth-bed', kind: 'practice', label: 'Regrowth Bed', hint: 'The trial’s task, and the block you grow back from memory.', box: { x: 156, y: 146, w: 40, h: 26 }, stand: { x: 176, y: 184 } },
    { id: 'whispering-hollow', kind: 'english', label: 'Whispering Hollow', hint: 'Prepare the twenty minutes you will say without notes.', box: { x: 258, y: 156, w: 56, h: 36 }, stand: { x: 286, y: 204 } },
    { id: 'root-archive', kind: 'archive', label: 'Root Archive', hint: 'Every fight you have fought, and what it said.', box: { x: 22, y: 10, w: 52, h: 50 }, stand: { x: 48, y: 76 } },
  ],
  route: ['shed-scales', 'duelling-heads', 'strata-shelf', 'questioning-stump', 'regrowth-bed', 'whispering-hollow', 'root-archive'],
};

/**
 * The Caravan Rest (w3-camp, ADR 0037): the first place of World 03, a
 * caravan's camp on the sand at golden hour. The great striped tent closes the
 * north with the Caravan Master before it, the fire burns in the middle, and
 * the trail arrives from the south. The oracles live far away and answer only
 * by letter: every message is weighed, and paid for both ways.
 */
const CARAVAN: Interior = {
  place: 'w3-camp',
  name: 'The Caravan Rest',
  art: 'caravan',
  width: 384,
  height: 224,
  spawn: { x: 192, y: 204 },
  exit: { x: 176, y: 212, w: 32, h: 12 },
  solid: [
    // The horizon and the tent to the north, the dunes on each side, and the dunes on each side of the trail.
    { x: 0, y: 0, w: 384, h: 58 },
    { x: 0, y: 0, w: 12, h: 224 },
    { x: 372, y: 0, w: 12, h: 224 },
    { x: 0, y: 212, w: 176, h: 12 },
    { x: 208, y: 212, w: 176, h: 12 },
    // Furniture.
    { x: 182, y: 76, w: 20, h: 8 }, // where the Caravan Master stands
    { x: 170, y: 130, w: 44, h: 16 }, // the Embers, a ring of stones round the fire
    { x: 26, y: 92, w: 40, h: 20 }, // the Listening Well
    { x: 304, y: 90, w: 54, h: 18 }, // the camel with the Saddlebags
    { x: 34, y: 162, w: 44, h: 18 }, // the Dice Rug's table
    { x: 108, y: 166, w: 36, h: 16 }, // the Story Rug's table
    { x: 310, y: 166, w: 40, h: 16 }, // the Toll Scale
    { x: 242, y: 182, w: 16, h: 10 }, // the foot of the Road Banner
  ],
  npcs: [
    {
      id: 'caravan-master',
      name: 'The Caravan Master',
      look: 'caravanMaster',
      at: { x: 192, y: 82 },
      greeting: [
        'Welcome to the LLM Frontier, explorer. The oracles live far from here, and they answer only by letter.',
        'The oracle remembers nothing. You carry the whole conversation, and you pay for its weight.',
        'Every oracle answers with confidence. Count how often it is right.',
      ],
    },
  ],
  points: [
    { id: 'caravan-master', kind: 'mentor', label: 'The Caravan Master', hint: 'Your guide here: the steps, your route and a warm-up.', box: { x: 183, y: 54, w: 18, h: 28 }, stand: { x: 192, y: 102 }, npc: 'caravan-master' },
    { id: 'embers', kind: 'explorable', widget: 'emberReview', label: 'The Embers', hint: 'Recall World 2 from memory, the weakest first.', box: { x: 168, y: 112, w: 48, h: 36 }, stand: { x: 192, y: 162 } },
    { id: 'supply-chest', kind: 'kit', label: 'Supply Chest', hint: 'Prepare your access to a model: the key, the limit and the test.', box: { x: 122, y: 28, w: 40, h: 30 }, stand: { x: 142, y: 74 } },
    { id: 'saddlebags', kind: 'resources', label: 'Saddlebags', hint: 'Study materials for this place.', box: { x: 302, y: 68, w: 58, h: 40 }, stand: { x: 330, y: 122 } },
    { id: 'toll-scale', kind: 'explorable', widget: 'tollScale', label: 'The Toll Scale', hint: 'Weigh a conversation: what it costs, what fits, and what a test proves.', box: { x: 308, y: 140, w: 44, h: 42 }, stand: { x: 330, y: 196 } },
    { id: 'dice-rug', kind: 'explorable', widget: 'loadedDice', label: 'The Dice Rug', hint: 'Load the dice that choose the next token: temperature and top-p.', box: { x: 28, y: 148, w: 56, h: 32 }, stand: { x: 56, y: 194 } },
    { id: 'story-rug', kind: 'lesson', label: 'Story Rug', hint: 'Start a lesson with an AI tutor.', box: { x: 102, y: 152, w: 48, h: 30 }, stand: { x: 126, y: 196 } },
    { id: 'letter-desk', kind: 'practice', label: 'Letter Desk', hint: 'The exercises of this place, and your evidence.', box: { x: 222, y: 28, w: 44, h: 30 }, stand: { x: 244, y: 74 } },
    { id: 'listening-well', kind: 'english', label: 'Listening Well', hint: 'Record your review of World 2 in English.', box: { x: 24, y: 68, w: 44, h: 44 }, stand: { x: 46, y: 126 } },
    { id: 'road-banner', kind: 'archive', label: 'Road Banner', hint: 'What you have recorded here, and your skills.', box: { x: 236, y: 144, w: 28, h: 48 }, stand: { x: 250, y: 206 } },
  ],
  route: ['embers', 'supply-chest', 'saddlebags', 'toll-scale', 'dice-rug', 'story-rug', 'letter-desk', 'listening-well', 'road-banner'],
};

/**
 * The Scriptorium (World 03, ADR 0038): the hall inside the domed building.
 * Three arches open the north to the golden sky, the dome drops a circle of
 * light before the door, and a rill of blue water crosses the floor in two
 * arms. The scribe never leaves the hall: what it needs from outside it asks
 * for in writing, at the Courier's Window, and you decide who is sent.
 */
const SCRIPTORIUM: Interior = {
  place: 'w3-scriptorium',
  name: 'The Scriptorium',
  art: 'scriptorium',
  width: 384,
  height: 224,
  spawn: { x: 192, y: 204 },
  exit: { x: 176, y: 212, w: 32, h: 12 },
  solid: [
    // The wall with the arches, the side walls, and the front wall on each side of the door.
    { x: 0, y: 0, w: 384, h: 58 },
    { x: 0, y: 0, w: 12, h: 224 },
    { x: 372, y: 0, w: 12, h: 224 },
    { x: 0, y: 212, w: 176, h: 12 },
    { x: 208, y: 212, w: 176, h: 12 },
    // The rill's two arms.
    { x: 60, y: 124, w: 88, h: 8 },
    { x: 236, y: 124, w: 88, h: 8 },
    // Furniture.
    { x: 182, y: 78, w: 20, h: 8 }, // where the Master Scribe stands
    { x: 120, y: 88, w: 24, h: 12 }, // the Lectern
    { x: 236, y: 86, w: 34, h: 14 }, // the Great Ledger
    { x: 14, y: 104, w: 34, h: 16 }, // the Ink Cabinet
    { x: 334, y: 106, w: 38, h: 16 }, // the Speaking Niche
    { x: 34, y: 168, w: 58, h: 18 }, // the Proof Desk
    { x: 105, y: 170, w: 42, h: 18 }, // the Stencil Press
    { x: 296, y: 168, w: 60, h: 18 }, // the Copying Bench
    { x: 286, y: 102, w: 28, h: 12 }, // a scribe at work, by the window
    { x: 248, y: 164, w: 28, h: 12 }, // a scribe at work, by the light
  ],
  npcs: [
    {
      id: 'master-scribe',
      name: 'The Master Scribe',
      look: 'masterScribe',
      at: { x: 192, y: 84 },
      greeting: [
        'Wipe your feet, explorer. The ink here is still wet.',
        'The scribe only writes. What leaves this hall is your decision.',
        'And a perfect form can hold a perfect lie. Check the value, not only the box.',
      ],
    },
  ],
  points: [
    { id: 'master-scribe', kind: 'mentor', label: 'The Master Scribe', hint: 'Your guide here: the steps, your route and a warm-up.', box: { x: 183, y: 56, w: 18, h: 28 }, stand: { x: 192, y: 104 }, npc: 'master-scribe' },
    { id: 'ink-cabinet', kind: 'kit', label: 'Ink Cabinet', hint: 'Prepare a validator, a sealed test set and a log of versions.', box: { x: 14, y: 85, w: 34, h: 35 }, stand: { x: 32, y: 136 } },
    { id: 'scroll-wall', kind: 'resources', label: 'Scroll Wall', hint: 'Study materials for this place.', box: { x: 34, y: 20, w: 56, h: 36 }, stand: { x: 62, y: 74 } },
    { id: 'lectern', kind: 'lesson', label: 'Lectern', hint: 'Start a lesson with an AI tutor.', box: { x: 118, y: 62, w: 28, h: 38 }, stand: { x: 132, y: 114 } },
    { id: 'proof-desk', kind: 'explorable', widget: 'proofDesk', label: 'The Proof Desk', hint: 'Compare versions of a prompt: better, or lucky?', box: { x: 34, y: 150, w: 58, h: 36 }, stand: { x: 63, y: 200 } },
    { id: 'stencil-press', kind: 'explorable', widget: 'stencilPress', label: 'The Stencil Press', hint: 'See what a schema guarantees, and what it cannot.', box: { x: 104, y: 146, w: 44, h: 42 }, stand: { x: 126, y: 202 } },
    { id: 'courier-window', kind: 'explorable', widget: 'courierWindow', label: 'The Courier’s Window', hint: 'Decide what happens to each request a model makes.', box: { x: 300, y: 18, w: 52, h: 38 }, stand: { x: 326, y: 74 } },
    { id: 'copying-bench', kind: 'practice', label: 'Copying Bench', hint: 'The exercises of this place, and your evidence.', box: { x: 296, y: 150, w: 60, h: 36 }, stand: { x: 326, y: 200 } },
    { id: 'speaking-niche', kind: 'english', label: 'Speaking Niche', hint: 'Defend your prompt aloud, in English.', box: { x: 334, y: 82, w: 38, h: 40 }, stand: { x: 353, y: 138 } },
    { id: 'great-ledger', kind: 'archive', label: 'Great Ledger', hint: 'What you have recorded here, and your skills.', box: { x: 235, y: 60, w: 36, h: 40 }, stand: { x: 253, y: 114 } },
  ],
  route: ['ink-cabinet', 'scroll-wall', 'lectern', 'proof-desk', 'stencil-press', 'courier-window', 'copying-bench', 'speaking-niche', 'great-ledger'],
};

export const INTERIORS: readonly Interior[] = [LIBRARY, CAMP, OBSERVATORY, COTTAGE, YARD, STONES, GUARDIAN, GROVE, SHRINE, TREE, HUT, TRIAL, WELL, HOLLOW, CARAVAN, SCRIPTORIUM].map((d) => InteriorSchema.parse(d));

export const interiorOf = (place: string): Interior | undefined => INTERIORS.find((d) => d.place === place);
