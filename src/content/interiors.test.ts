import { describe, expect, it } from 'vitest';

import { interiorArt, personFrames } from '../art/v2/interiors';
import { CELL, canStand, pointInReach, REACH, route } from '../engine/interiorNav';
import { InteriorSchema, POINT_KINDS, INTERIORS, interiorOf, type Interior } from './interiors';
import { isEnglish } from './balance';
import { JOURNEY } from './journey';

describe('interiors', () => {
  it('belong to real places; the library keeps its six points, the camp has one of every kind', () => {
    for (const d of INTERIORS) expect(JOURNEY.nodes.some((n) => n.id === d.place), d.place).toBe(true);
    const lib = interiorOf('w1-library')!;
    expect(lib.points.map((p) => p.kind).sort()).toEqual(['archive', 'english', 'lesson', 'mentor', 'practice', 'resources']);
    expect(lib.npcs[0]!.greeting[0]).toMatch(/^Welcome, explorer/);
    const camp = interiorOf('w1-camp')!;
    expect(camp.name).toBe('Trailhead Camp');
    expect(new Set(camp.points.map((p) => p.kind))).toEqual(new Set(POINT_KINDS));
    expect(camp.points).toHaveLength(9);
    expect(camp.npcs.map((n) => n.id)).toEqual(['guide']);
    expect(camp.points.filter((p) => p.kind === 'explorable').map((p) => p.widget).sort()).toEqual(['labelSorter', 'learningLoop']);
    const obs = interiorOf('w1-observatory')!;
    expect(obs.name).toBe('The Observatory');
    expect(obs.points).toHaveLength(8);
    expect(obs.npcs.map((n) => n.id)).toEqual(['astronomer']);
    expect(obs.points.map((p) => p.kind).sort()).toEqual(['archive', 'english', 'explorable', 'explorable', 'lesson', 'mentor', 'practice', 'resources']);
    expect(obs.points.filter((p) => p.kind === 'explorable').map((p) => p.widget).sort()).toEqual(['contourTable', 'slopeScope']);
    const cot = interiorOf('w1-cottage')!;
    expect(cot.name).toBe('The Cartographer’s Cottage');
    expect([cot.width, cot.height]).toEqual([320, 208]);
    expect(cot.points).toHaveLength(8);
    expect(cot.npcs.map((n) => n.id)).toEqual(['cartographer']);
    expect(cot.points.map((p) => p.kind).sort()).toEqual(['archive', 'english', 'explorable', 'explorable', 'lesson', 'mentor', 'practice', 'resources']);
    expect(cot.points.filter((p) => p.kind === 'explorable').map((p) => p.widget).sort()).toEqual(['parcelMap', 'tallyBoard']);
    expect(cot.route).toEqual(['tally-board', 'parcel-map', 'atlas', 'desk', 'ledger', 'fireside', 'pigeonholes']);
    const yard = interiorOf('w1-yard')!;
    expect(yard.name).toBe('The Practice Pavilion');
    expect([yard.width, yard.height]).toEqual([352, 208]);
    expect(yard.points).toHaveLength(8);
    expect(yard.npcs.map((n) => n.id)).toEqual(['yard-master']);
    expect(yard.points.map((p) => p.kind).sort()).toEqual(['archive', 'english', 'explorable', 'explorable', 'lesson', 'mentor', 'practice', 'resources']);
    expect(yard.points.filter((p) => p.kind === 'explorable').map((p) => p.widget).sort()).toEqual(['curveBench', 'thresholdGate']);
    expect(yard.route).toEqual(['curve-bench', 'threshold-gate', 'tool-rack', 'planning-table', 'build-bench', 'speakers-stand', 'ribbon-post']);
    const stones = interiorOf('w1-stones')!;
    expect(stones.name).toBe('The Standing Stones');
    expect([stones.width, stones.height]).toEqual([336, 208]);
    expect(stones.points).toHaveLength(8);
    expect(stones.npcs.map((n) => n.id)).toEqual(['stone-reader']);
    expect(stones.points.map((p) => p.kind).sort()).toEqual(['archive', 'english', 'explorable', 'explorable', 'lesson', 'mentor', 'practice', 'resources']);
    expect(stones.points.filter((p) => p.kind === 'explorable').map((p) => p.widget).sort()).toEqual(['lensStone', 'sortingRing']);
    expect(stones.route).toEqual(['sorting-ring', 'lens-stone', 'cairn', 'lantern-stone', 'survey-slab', 'message-stone', 'memory-cairn']);
    const gate = interiorOf('w1-guardian')!;
    expect(gate.name).toBe('The Guardian’s Gate');
    expect([gate.width, gate.height]).toEqual([336, 224]);
    expect(gate.points).toHaveLength(8);
    expect(gate.npcs.map((n) => n.id)).toEqual(['guardian']);
    expect(gate.points.map((p) => p.kind).sort()).toEqual(['archive', 'english', 'explorable', 'explorable', 'lesson', 'mentor', 'practice', 'resources']);
    expect(gate.points.filter((p) => p.kind === 'explorable').map((p) => p.widget).sort()).toEqual(['flawedLedger', 'reckoningTablets']);
    expect(gate.route).toEqual(['reckoning-tablets', 'flawed-ledger', 'axiom-shelf', 'examiners-table', 'unseen-chest', 'speakers-dais', 'hall-of-attempts']);
    const grove = interiorOf('w2-camp')!;
    expect(grove.name).toBe('The Lantern Grove');
    expect([grove.width, grove.height]).toEqual([336, 208]);
    expect(grove.points).toHaveLength(9);
    expect(grove.npcs.map((n) => n.id)).toEqual(['lamplighter']);
    expect(grove.points.map((p) => p.kind).sort()).toEqual(['archive', 'english', 'explorable', 'explorable', 'explorable', 'lesson', 'mentor', 'practice', 'resources']);
    expect(grove.points.filter((p) => p.kind === 'explorable').map((p) => p.widget).sort()).toEqual(['emberReview', 'firstLantern', 'twinLanterns']);
    expect(grove.route).toEqual(['embers', 'first-lantern', 'twin-lanterns', 'hollow-log', 'firefly-bench', 'stump-desk', 'echo-hollow', 'camp-banner']);
    // The grove opens World 02: its node is the world's checkpoint, and there is no kit point (ADR 0027).
    expect(JOURNEY.nodes.find((n) => n.id === 'w2-camp')!.kind).toBe('checkpoint');
    expect(grove.points.some((p) => p.kind === 'kit')).toBe(false);
    const shrine = interiorOf('w2-shrine')!;
    expect(shrine.name).toBe('The Perceptron Shrine');
    expect([shrine.width, shrine.height]).toEqual([320, 200]);
    expect(shrine.points).toHaveLength(8);
    expect(shrine.npcs.map((n) => n.id)).toEqual(['shrinekeeper']);
    expect(shrine.points.map((p) => p.kind).sort()).toEqual(['archive', 'english', 'explorable', 'explorable', 'lesson', 'mentor', 'practice', 'resources']);
    expect(shrine.points.filter((p) => p.kind === 'explorable').map((p) => p.widget).sort()).toEqual(['foldingGlass', 'fourFlames']);
    expect(shrine.route).toEqual(['folding-glass', 'scroll-niche', 'reading-plinth', 'four-flames', 'rune-table', 'whispering-alcove', 'layer-stele']);
    // The shrine is World 02's first main place; NumPy from World 01 is enough, so no kit point (ADR 0028).
    expect(JOURNEY.nodes.find((n) => n.id === 'w2-shrine')!.kind).toBe('main');
    expect(shrine.points.some((p) => p.kind === 'kit')).toBe(false);
    const tree = interiorOf('w2-tree')!;
    expect(tree.name).toBe('The Great Neuron Tree');
    expect([tree.width, tree.height]).toEqual([320, 200]);
    expect(tree.points).toHaveLength(9);
    expect(tree.npcs.map((n) => n.id)).toEqual(['rootwarden']);
    expect(tree.points.map((p) => p.kind).sort()).toEqual(['archive', 'english', 'explorable', 'explorable', 'kit', 'lesson', 'mentor', 'practice', 'resources']);
    expect(tree.points.filter((p) => p.kind === 'explorable').map((p) => p.widget).sort()).toEqual(['rootsOfBlame', 'threeWinds']);
    expect(tree.route).toEqual(['potting-bench', 'roots-of-blame', 'hollow-archive', 'bark-desk', 'three-winds', 'ring-stump', 'knothole', 'seed-shelf']);
    // The tree is the first place that needs PyTorch: its kit point comes first on the route (ADR 0029).
    expect(JOURNEY.nodes.find((n) => n.id === 'w2-tree')!.kind).toBe('main');
    expect(tree.route![0]).toBe('potting-bench');
    // The trunk closes the north; the trail from the door to the Rootwarden stays open.
    expect(canStand(tree, 160, 70)).toBe(false);
    for (let y = 116; y <= 182; y += 2) expect(canStand(tree, 160, y), `trail at ${y}`).toBe(true);
    const hut = interiorOf('w2-hut')!;
    expect(hut.name).toBe("The Hermit's Toadstool");
    expect([hut.width, hut.height]).toEqual([320, 208]);
    expect(hut.points).toHaveLength(9);
    expect(hut.npcs.map((n) => n.id)).toEqual(['word-weaver']);
    expect(hut.points.map((p) => p.kind).sort()).toEqual(['archive', 'english', 'explorable', 'explorable', 'kit', 'lesson', 'mentor', 'practice', 'resources']);
    expect(hut.points.filter((p) => p.kind === 'explorable').map((p) => p.widget).sort()).toEqual(['mergeLoom', 'sporeField']);
    expect(hut.route).toEqual(['spore-satchel', 'merge-loom', 'shelf-of-spools', 'mushroom-desk', 'spore-field', 'pattern-board', 'listening-horn', 'thread-basket']);
    // The hut is World 02's side place and may come before the tree: its own kit (tiktoken, gensim) comes first on the route (ADR 0033).
    expect(JOURNEY.nodes.find((n) => n.id === 'w2-hut')!.kind).toBe('side');
    expect(hut.route![0]).toBe('spore-satchel');
    // The great loom closes the north; the way from the door to the Word-Weaver stays open.
    expect(canStand(hut, 160, 66)).toBe(false);
    for (let y = 98; y <= 190; y += 2) expect(canStand(hut, 160, y), `rug at ${y}`).toBe(true);
    const trial = interiorOf('w2-trial')!;
    expect(trial.name).toBe('The Trial of Attention');
    expect([trial.width, trial.height]).toEqual([352, 208]);
    expect(trial.points).toHaveLength(9);
    expect(trial.npcs.map((n) => n.id)).toEqual(['owl-arbiter']);
    expect(trial.points.map((p) => p.kind).sort()).toEqual(['archive', 'english', 'explorable', 'explorable', 'kit', 'lesson', 'mentor', 'practice', 'resources']);
    expect(trial.points.filter((p) => p.kind === 'explorable').map((p) => p.widget).sort()).toEqual(['fourTotems', 'gazingCircle']);
    expect(trial.route).toEqual(['torch-brazier', 'gazing-circle', 'scroll-cairn', 'lantern-lectern', 'four-totems', 'proving-slab', 'heralds-rostrum', 'feather-ledger']);
    // World 02's challenge, like the yard in World 01; its kit point (a check and the corpus) comes first on the route (ADR 0034).
    expect(JOURNEY.nodes.find((n) => n.id === 'w2-trial')!.kind).toBe('challenge');
    expect(trial.route![0]).toBe('torch-brazier');
    // The dais fills the middle; the trail from the door reaches the Gazing Circle, and the way round the dais reaches the Owl Arbiter.
    expect(canStand(trial, 176, 124)).toBe(false);
    for (let y = 158; y <= 188; y += 2) expect(canStand(trial, 176, y), `trail at ${y}`).toBe(true);
    for (let y = 94; y <= 158; y += 2) expect(canStand(trial, 112, y), `west of the dais at ${y}`).toBe(true);
    const well = interiorOf('w2-well')!;
    expect(well.name).toBe('The Moonwell');
    expect([well.width, well.height]).toEqual([320, 208]);
    expect(well.points).toHaveLength(9);
    expect(well.npcs.map((n) => n.id)).toEqual(['well-keeper']);
    expect(well.points.map((p) => p.kind).sort()).toEqual(['archive', 'english', 'explorable', 'explorable', 'kit', 'lesson', 'mentor', 'practice', 'resources']);
    expect(well.points.filter((p) => p.kind === 'explorable').map((p) => p.widget).sort()).toEqual(['moonPool', 'silverCup']);
    // World 02's discovery: nothing to install, so the route opens with the two waters and the kit comes before the study (ADR 0035).
    expect(JOURNEY.nodes.find((n) => n.id === 'w2-well')!.kind).toBe('discovery');
    expect(well.route).toEqual(['moon-pool', 'silver-cup', 'bucket-winch', 'tide-shelf', 'rope-desk', 'mooring-slab', 'echo-stone', 'drift-bottles']);
    // The basin closes the north of the glade; the trail from the door reaches it.
    expect(canStand(well, 160, 80)).toBe(false);
    for (let y = 118; y <= 188; y += 2) expect(canStand(well, 160, y), `glade at ${y}`).toBe(true);
    const hollow = interiorOf('w2-hydra')!;
    expect(hollow.name).toBe('The Hollow of Many Layers');
    expect([hollow.width, hollow.height]).toEqual([352, 224]);
    expect(hollow.points).toHaveLength(8);
    expect(hollow.npcs.map((n) => n.id)).toEqual(['titan']);
    expect(hollow.points.map((p) => p.kind).sort()).toEqual(['archive', 'english', 'explorable', 'explorable', 'lesson', 'mentor', 'practice', 'resources']);
    expect(hollow.points.filter((p) => p.kind === 'explorable').map((p) => p.widget).sort()).toEqual(['duellingHeads', 'reckoningTablets']);
    expect(hollow.route).toEqual(['shed-scales', 'duelling-heads', 'strata-shelf', 'questioning-stump', 'regrowth-bed', 'whispering-hollow', 'root-archive']);
    // The middle of the cavern stays open, for the five root rings (ADR 0036).
    for (let x = 110; x <= 242; x += 4) for (let y = 104; y <= 152; y += 4) expect(canStand(hollow, x, y), `rings at ${x},${y}`).toBe(true);
    const caravan = interiorOf('w3-camp')!;
    expect(caravan.name).toBe('The Caravan Rest');
    expect([caravan.width, caravan.height]).toEqual([384, 224]);
    expect(caravan.points).toHaveLength(10);
    expect(caravan.npcs.map((n) => n.id)).toEqual(['caravan-master']);
    expect(caravan.points.map((p) => p.kind).sort()).toEqual(['archive', 'english', 'explorable', 'explorable', 'explorable', 'kit', 'lesson', 'mentor', 'practice', 'resources']);
    expect(caravan.points.filter((p) => p.kind === 'explorable').map((p) => p.widget).sort()).toEqual(['emberReview', 'loadedDice', 'tollScale']);
    expect(caravan.route).toEqual(['embers', 'supply-chest', 'saddlebags', 'toll-scale', 'dice-rug', 'story-rug', 'letter-desk', 'listening-well', 'road-banner']);
    // The caravan opens World 03: a checkpoint, so it starts with the fire; its kit (a key and a spending limit) comes before any call (ADR 0037).
    expect(JOURNEY.nodes.find((n) => n.id === 'w3-camp')!.kind).toBe('checkpoint');
    for (let y = 160; y <= 206; y += 2) expect(canStand(caravan, 192, y), `trail at ${y}`).toBe(true);
    const hall = interiorOf('w3-scriptorium')!;
    expect(hall.name).toBe('The Scriptorium');
    expect([hall.width, hall.height]).toEqual([384, 224]);
    expect(hall.points).toHaveLength(10);
    expect(hall.npcs.map((n) => n.id)).toEqual(['master-scribe']);
    expect(hall.points.map((p) => p.kind).sort()).toEqual(['archive', 'english', 'explorable', 'explorable', 'explorable', 'kit', 'lesson', 'mentor', 'practice', 'resources']);
    // One widget for each subject of the place: prompts, schemas, tools (ADR 0038).
    expect(hall.points.filter((p) => p.kind === 'explorable').map((p) => p.widget)).toEqual(['proofDesk', 'stencilPress', 'courierWindow']);
    expect(hall.route).toEqual(['ink-cabinet', 'scroll-wall', 'lectern', 'proof-desk', 'stencil-press', 'courier-window', 'copying-bench', 'speaking-niche', 'great-ledger']);
    expect(JOURNEY.nodes.find((n) => n.id === 'w3-scriptorium')!.kind).toBe('main');
    // From the door, through the dome's light and between the rill's two arms, to the Master Scribe.
    for (let y = 104; y <= 206; y += 2) expect(canStand(hall, 192, y), `hall at ${y}`).toBe(true);
    for (const x of [80, 300]) expect(canStand(hall, x, 128), `rill at ${x}`).toBe(false);
    // Three rows of four columns, one row per layer, either side of a clear aisle from the door to the altar.
    for (let y = 76; y <= 182; y += 2) expect(canStand(shrine, 160, y), `aisle at ${y}`).toBe(true);
  });

  it('every World 01 place has a room, the boss’s too, and the Guardian is its own mentor (ADR 0022)', () => {
    for (const n of JOURNEY.nodes.filter((x) => x.world === 'w1')) expect(interiorOf(n.id), n.id).toBeDefined();
    const gate = interiorOf('w1-guardian')!;
    expect(JOURNEY.nodes.find((n) => n.id === gate.place)!.kind).toBe('boss');
    const mentor = gate.points.find((p) => p.kind === 'mentor')!;
    expect(mentor.npc).toBe('guardian');
    // The Guardian sits in its niche: larger than a person, its feet on solid stone, drawn inside the room.
    const frames = personFrames('guardian');
    for (const f of frames) expect([f.width, f.height]).toEqual([56, 72]);
    const npc = gate.npcs[0]!;
    expect(canStand(gate, npc.at.x, npc.at.y - 2)).toBe(false);
    expect(npc.at.y - frames[0]!.height + 1).toBeGreaterThanOrEqual(0);
    expect(frames[0]!.data.join()).toBe(frames.at(-1)!.data.join());
  });

  it('every World 02 place has a room, the boss’s too, and the Titan is its own mentor (ADR 0036)', () => {
    for (const n of JOURNEY.nodes.filter((x) => x.world === 'w2')) expect(interiorOf(n.id), n.id).toBeDefined();
    const hollow = interiorOf('w2-hydra')!;
    expect(JOURNEY.nodes.find((n) => n.id === hollow.place)!.kind).toBe('boss');
    expect(hollow.points.find((p) => p.kind === 'mentor')!.npc).toBe('titan');
    // Three heads on one sprite, larger than the Guardian, its coils on solid ground and drawn inside the room.
    const frames = personFrames('titan');
    for (const f of frames) expect([f.width, f.height]).toEqual([124, 88]);
    const npc = hollow.npcs[0]!;
    expect(canStand(hollow, npc.at.x, npc.at.y - 2)).toBe(false);
    expect(npc.at.y - 88 + 1).toBeGreaterThanOrEqual(0);
    expect(frames[0]!.data.join()).toBe(frames.at(-1)!.data.join());
  });

  it('draw the Guardian’s Gate for its place’s state: the axes lit by the last fight, and after the victory the Guardian bowed (ADR 0022)', () => {
    const gate = interiorOf('w1-guardian')!;
    const key = (f: { data: ArrayLike<number> }) => Array.from(f.data).join();
    // Four distinct poses: awake, speaking and a blink before, bowed after; each animation starts and ends on the same picture.
    const before = personFrames('guardian');
    const after = personFrames('guardianBowed');
    expect(new Set([...before, ...after].map(key)).size).toBe(5);
    for (const fs of [before, after]) {
      expect(key(fs[0]!)).toBe(key(fs.at(-1)!));
      for (const f of fs) expect([f.width, f.height]).toEqual([56, 72]);
    }
    const dark = interiorArt(gate, { done: false, glow: [0, 0, 0, 0, 0] });
    const lit = interiorArt(gate, { done: false, glow: [1, 0, 0, 0, 0] });
    const bright = interiorArt(gate, { done: false, glow: [2, 0, 0, 0, 0] });
    const won = interiorArt(gate, { done: true, glow: [1, 1, 1, 1, 1] });
    expect(key(lit.base)).not.toBe(key(dark.base));
    expect(key(bright.base)).not.toBe(key(lit.base));
    // A bright axis carries its own light; the victory swaps the Guardian's look and opens the sigil.
    expect(bright.lights.length).toBe(dark.lights.length + 1);
    expect(dark.looks).toBeUndefined();
    expect(won.looks).toEqual({ guardian: 'guardianBowed' });
    expect(key(won.base)).not.toBe(key(interiorArt(gate, { done: false, glow: [1, 1, 1, 1, 1] }).base));
    // The same state gives the same art, built once.
    expect(interiorArt(gate, { done: false, glow: [1, 0, 0, 0, 0] })).toBe(lit);
    // The braziers flicker, and their fire moves.
    expect(dark.flicker).toHaveLength(2);
    expect(dark.props.filter((q) => (q.frames?.length ?? 0) > 1)).toHaveLength(2);
  });

  it('draw the Hollow for its place’s state: the rings lit by the last fight; after the victory three heads at rest, day in the roof and the Attention Core (ADR 0036)', () => {
    const hollow = interiorOf('w2-hydra')!;
    const key = (f: { data: ArrayLike<number> }) => Array.from(f.data).join();
    // Awake, each head speaking in turn and a blink before; at rest and a blink after.
    const before = personFrames('titan');
    const after = personFrames('titanResting');
    expect(new Set(before.map(key)).size).toBe(5);
    expect(new Set(after.map(key)).size).toBe(2);
    expect(new Set([...before, ...after].map(key)).size).toBe(7);
    expect(key(after[0]!)).toBe(key(after.at(-1)!));
    for (const f of after) expect([f.width, f.height]).toEqual([124, 88]);
    const dark = interiorArt(hollow, { done: false, glow: [0, 0, 0, 0, 0] });
    // Each ring lights on its own, in two degrees, with a light of its own.
    const seen = new Set([key(dark.base)]);
    for (let k = 0; k < 5; k++)
      for (const g of [1, 2] as const) {
        const lit = interiorArt(hollow, { done: false, glow: [0, 1, 2, 3, 4].map((i) => (i === k ? g : 0)) as (0 | 1 | 2)[] });
        seen.add(key(lit.base));
        expect(lit.lights.length).toBe(dark.lights.length + 1);
      }
    expect(seen.size).toBe(11);
    const all = interiorArt(hollow, { done: false, glow: [1, 1, 1, 1, 1] });
    const won = interiorArt(hollow, { done: true, glow: [1, 1, 1, 1, 1] });
    expect(dark.looks).toBeUndefined();
    expect(won.looks).toEqual({ titan: 'titanResting' });
    expect(key(won.base)).not.toBe(key(all.base));
    expect(won.props.length).toBe(all.props.length + 1);
    // The heads' spark, the lamp, the shoots, the echo and two lanterns move, each frame a different picture where it should be.
    const moving = dark.props.filter((q) => (q.frames?.length ?? 0) > 1);
    expect(moving).toHaveLength(6);
    for (const q of moving) expect(new Set(q.frames!.map(key)).size).toBeGreaterThan(1);
    // The furniture stands at its points' boxes.
    for (const p of hollow.points.filter((x) => x.kind !== 'mentor')) expect(dark.props.some((q) => q.x === p.box.x && q.y === p.box.y && q.buf.width === p.box.w && q.buf.height === p.box.h), p.id).toBe(true);
  });

  it('draw every other room the same whatever its place’s state', () => {
    for (const d of INTERIORS.filter((x) => x.art !== 'guardian' && x.art !== 'hollow')) {
      const a = interiorArt(d);
      const b = interiorArt(d, { done: true, glow: [2, 2] });
      expect(Array.from(b.base.data).join(), d.place).toBe(Array.from(a.base.data).join());
      expect(b.looks, d.place).toBeUndefined();
    }
  });

  it('show each step at one point: the place’s English step at its English point, the rest at its practice point (ADR 0020)', () => {
    for (const d of INTERIORS) {
      const n = JOURNEY.nodes.find((x) => x.id === d.place)!;
      const english = n.steps.filter((s) => isEnglish(s.activity));
      expect(english.length, d.place).toBeLessThanOrEqual(1);
      if (english.length) expect(d.points.some((p) => p.kind === 'english'), d.place).toBe(true);
    }
    const yard = JOURNEY.nodes.find((x) => x.id === 'w1-yard')!;
    expect(yard.steps.filter((s) => isEnglish(s.activity)).map((s) => s.activity)).toEqual(['englishPresentation']);
    expect(yard.steps.filter((s) => !isEnglish(s.activity)).map((s) => s.activity)).toEqual(['practicalChallenge']);
  });

  it('suggest a route through every point but the mentor, once each', () => {
    for (const d of [interiorOf('w1-camp')!, interiorOf('w1-observatory')!, interiorOf('w1-cottage')!, interiorOf('w1-yard')!, interiorOf('w1-stones')!, interiorOf('w1-guardian')!, interiorOf('w2-camp')!, interiorOf('w2-shrine')!, interiorOf('w2-tree')!, interiorOf('w2-hut')!, interiorOf('w2-trial')!, interiorOf('w2-well')!, interiorOf('w2-hydra')!, interiorOf('w3-camp')!]) {
      const others = d.points.filter((p) => p.kind !== 'mentor').map((p) => p.id);
      expect([...d.route!].sort(), d.place).toEqual(others.sort());
    }
  });

  it('refuse a widget on the wrong kind of point and a route to an unknown point', () => {
    const camp = interiorOf('w1-camp')!;
    const withPoints = (f: (p: Interior['points'][number]) => Interior['points'][number]): Interior => ({ ...camp, points: camp.points.map(f) });
    expect(() => InteriorSchema.parse(withPoints((p) => (p.kind === 'explorable' ? { ...p, widget: undefined } : p)))).toThrow(/widget/);
    expect(() => InteriorSchema.parse(withPoints((p) => (p.kind === 'kit' ? { ...p, widget: 'learningLoop' } : p)))).toThrow(/widget/);
    expect(() => InteriorSchema.parse({ ...camp, route: [...camp.route!, 'nowhere'] })).toThrow(/unknown point/);
    expect(() => InteriorSchema.parse({ ...camp, route: ['tent', 'tent'] })).toThrow(/twice/);
  });

  it('give every point its own spot: at a stand only that point is in reach, and none at the door', () => {
    for (const d of INTERIORS) {
      expect(pointInReach(d.points, d.spawn, REACH), `${d.place} door`).toBeNull();
      for (const p of d.points) expect(pointInReach(d.points, p.stand, REACH)?.id, `${d.place} ${p.id}`).toBe(p.id);
    }
  });

  it('leave room to steer with the keys: every route from the door has 3px of clearance around the feet', () => {
    // Passages only as wide as the feet are easy to click through and hard to walk through with the keys.
    const SLACK = 3;
    for (const d of INTERIORS) {
      for (const p of d.points) {
        const path = [d.spawn, ...route(d, d.spawn, p.stand)];
        for (let i = 1; i < path.length; i++) {
          const a = path[i - 1]!;
          const b = path[i]!;
          const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2));
          // The last few px reach the stand itself, which may sit snugly against the object it serves.
          for (let k = 0; k <= n; k++) {
            const q = { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n };
            if (Math.hypot(q.x - p.stand.x, q.y - p.stand.y) < 8) continue;
            const roomy = [[SLACK, 0], [-SLACK, 0], [0, SLACK], [0, -SLACK]].filter(([dx, dy]) => canStand(d, q.x + dx!, q.y + dy!)).length;
            expect(roomy, `${d.place} → ${p.id} at ${q.x.toFixed(0)},${q.y.toFixed(0)}`).toBeGreaterThanOrEqual(3);
          }
        }
      }
    }
  });

  it('leave no closed pocket of floor: every free spot is reachable from the door', () => {
    for (const d of INTERIORS) {
      const key = (x: number, y: number) => `${x},${y}`;
      const free = new Set<string>();
      for (let y = 0; y <= d.height; y += CELL) for (let x = 0; x <= d.width; x += CELL) if (canStand(d, x, y)) free.add(key(x, y));
      const start = { x: Math.round(d.spawn.x / CELL) * CELL, y: Math.round(d.spawn.y / CELL) * CELL };
      const seen = new Set([key(start.x, start.y)]);
      const queue = [start];
      while (queue.length) {
        const c = queue.shift()!;
        for (const [dx, dy] of [[CELL, 0], [-CELL, 0], [0, CELL], [0, -CELL]] as const) {
          const n = { x: c.x + dx, y: c.y + dy };
          if (!free.has(key(n.x, n.y)) || seen.has(key(n.x, n.y))) continue;
          seen.add(key(n.x, n.y));
          queue.push(n);
        }
      }
      expect(seen.size, d.place).toBe(free.size);
    }
  });

  it('keep pedagogy out: no objectives, tasks or links in an interior', () => {
    const text = JSON.stringify(INTERIORS);
    expect(text).not.toMatch(/https?:\/\//);
    for (const n of JOURNEY.nodes) for (const s of n.steps) expect(text).not.toContain(s.task);
  });

  it('can walk from the door to every point and back out', () => {
    for (const d of INTERIORS) {
      expect(canStand(d, d.spawn.x, d.spawn.y)).toBe(true);
      for (const p of d.points) {
        expect(canStand(d, p.stand.x, p.stand.y), `${d.place} ${p.id}`).toBe(true);
        const r = route(d, d.spawn, p.stand);
        expect(r.length, `${d.place} ${p.id}`).toBeGreaterThan(0);
        expect(r.at(-1)).toEqual(p.stand);
        expect(r.every((q) => canStand(d, q.x, q.y))).toBe(true);
      }
      const out = { x: d.exit.x + d.exit.w / 2, y: d.exit.y + d.exit.h - 1 };
      expect(canStand(d, out.x, out.y)).toBe(true);
    }
  });

  it('never routes through furniture', () => {
    const d = interiorOf('w1-library')!;
    const desk = d.points.find((p) => p.id === 'desk')!;
    expect(canStand(d, desk.box.x + 10, desk.box.y + 25)).toBe(false);
    const r = route(d, d.spawn, { x: 60, y: 120 });
    expect(r.every((q) => canStand(d, q.x, q.y))).toBe(true);
  });

  it('draws furniture inside the room, standing on the floor where the explorer cannot walk', () => {
    for (const d of INTERIORS) {
      const art = interiorArt(d);
      expect(art.base.width).toBe(d.width);
      for (const q of art.props) {
        expect(q.x >= 0 && q.y >= 0 && q.x + q.buf.width <= d.width && q.y + q.buf.height <= d.height).toBe(true);
        // The row it stands on is solid, so nobody walks through it.
        expect(canStand(d, q.x + q.buf.width / 2, q.baseY - 2)).toBe(false);
        // Animated props: every frame the same size, the first one is the still image.
        if (q.frames) {
          expect(q.frames[0]).toBe(q.buf);
          expect(q.frames.every((f) => f.width === q.buf.width && f.height === q.buf.height)).toBe(true);
          expect(q.frameMs).toBeGreaterThan(0);
        }
      }
    }
  });

  it('the cottage moves: rain on the window, the hearth’s fire and its flicker, and the Cartographer’s four poses', () => {
    const d = interiorOf('w1-cottage')!;
    const art = interiorArt(d);
    const animated = art.props.filter((q) => q.frames);
    expect(animated).toHaveLength(2);
    for (const q of animated) {
      const keys = new Set(q.frames!.map((f) => f.data.join()));
      expect(keys.size, `prop at ${q.x},${q.y}`).toBe(q.frames!.length);
    }
    expect(art.flicker?.length).toBeGreaterThan(0);
    const frames = personFrames('cartographer');
    for (const f of frames) expect([f.width, f.height]).toEqual([18, 28]);
    // Standing, breathing, blinking and measuring with the dividers: four different pictures, standing first.
    expect(new Set(frames.map((f) => f.data.join())).size).toBe(4);
    expect(frames[0]!.data.join()).toBe(frames[frames.length - 1]!.data.join());
  });

  it('the Standing Stones move: the runes pulse, fireflies drift, the lantern flickers, and the Stone Reader has four poses (ADR 0021)', () => {
    const d = interiorOf('w1-stones')!;
    const art = interiorArt(d);
    const animated = art.props.filter((q) => q.frames);
    expect(animated).toHaveLength(2);
    for (const q of animated) {
      const keys = new Set(q.frames!.map((f) => f.data.join()));
      expect(keys.size, `prop at ${q.x},${q.y}`).toBe(q.frames!.length);
    }
    // The runes sit on the Lens Stone, and the fireflies stay over the far bank, where no one walks.
    const lens = d.points.find((p) => p.id === 'lens-stone')!.box;
    expect(animated.some((q) => q.x === lens.x && q.y === lens.y)).toBe(true);
    const flies = animated.find((q) => q.x !== lens.x)!;
    expect(flies.baseY).toBeLessThanOrEqual(56);
    // Dusk: the lantern flickers and the room is a step darker.
    expect(art.flicker).toHaveLength(1);
    expect(art.grade.ambient).toBe(-1);
    const frames = personFrames('stoneReader');
    for (const f of frames) expect([f.width, f.height]).toEqual([18, 28]);
    // Standing, breathing, blinking and kneeling at a rune: four different pictures, standing first and last.
    expect(new Set(frames.map((f) => f.data.join())).size).toBe(4);
    expect(frames[0]!.data.join()).toBe(frames[frames.length - 1]!.data.join());
  });

  it('the Lantern Grove moves: pulses run along the roots, fireflies drift, the fire burns and flickers, and the Lamplighter has four poses (ADR 0027)', () => {
    const d = interiorOf('w2-camp')!;
    const art = interiorArt(d);
    const animated = art.props.filter((q) => q.frames);
    expect(animated).toHaveLength(3);
    for (const q of animated) {
      const keys = new Set(q.frames!.map((f) => f.data.join()));
      expect(keys.size, `prop at ${q.x},${q.y}`).toBe(q.frames!.length);
    }
    // The pulses lie on the floor, under everything that stands; the fireflies stay over the tree line, where no one walks; the fire sits at the Embers.
    const fire = d.points.find((p) => p.id === 'embers')!.box;
    expect(animated.some((q) => q.x === fire.x && q.y === fire.y)).toBe(true);
    const others = animated.filter((q) => q.x !== fire.x);
    expect(Math.min(...others.map((q) => q.baseY))).toBeLessThanOrEqual(d.npcs[0]!.at.y - 28);
    expect(Math.max(...others.map((q) => q.baseY))).toBeLessThanOrEqual(54);
    // Dusk: the fire flickers and the room is a step darker.
    expect(art.flicker).toHaveLength(1);
    expect(art.grade.ambient).toBe(-1);
    const frames = personFrames('lamplighter');
    for (const f of frames) expect([f.width, f.height]).toEqual([18, 28]);
    // Standing, breathing, blinking and raising the pole to a lantern: four different pictures, standing first and last.
    expect(new Set(frames.map((f) => f.data.join())).size).toBe(4);
    expect(frames[0]!.data.join()).toBe(frames[frames.length - 1]!.data.join());
  });

  it('the Caravan Rest moves: the fire, two lanterns, the scale, the banner, the well and the camel, and the Caravan Master has five poses (ADR 0037)', () => {
    const d = interiorOf('w3-camp')!;
    const art = interiorArt(d);
    const box = (id: string) => d.points.find((p) => p.id === id)!.box;
    const moving = art.props.filter((q) => q.frames);
    expect(moving).toHaveLength(7);
    for (const q of moving) expect(new Set(q.frames!.map((f) => f.data.join())).size, `prop at ${q.x},${q.y}`).toBeGreaterThan(2);
    // Each sits at its point's box, its foot on the box's: the fire and the scale only rise above theirs.
    for (const id of ['embers', 'toll-scale', 'road-banner', 'listening-well', 'saddlebags']) {
      const r = box(id);
      expect(moving.some((q) => q.x === r.x && q.buf.width === r.w && q.y + q.buf.height === r.y + r.h && q.y <= r.y), id).toBe(true);
    }
    // The lanterns hang in the tent, behind the Caravan Master.
    for (const q of moving.filter((m) => m.buf.width === 9)) expect(q.baseY).toBeLessThan(d.npcs[0]!.at.y);
    // The last hour of sun: the fire flickers, the room keeps its daylight.
    expect(art.flicker).toHaveLength(1);
    expect(art.grade.ambient).toBe(0);
    const frames = personFrames('caravanMaster');
    for (const f of frames) expect([f.width, f.height]).toEqual([18, 28]);
    // Standing, breathing, blinking and two strokes of the pen in the account book, standing first and last.
    expect(new Set(frames.map((f) => f.data.join())).size).toBe(5);
    expect(frames[0]!.data.join()).toBe(frames[frames.length - 1]!.data.join());
  });

  it('the Scriptorium moves: the press, the pigeon, two scribes, a scroll, the water and the dust, and the Master Scribe has six poses (ADR 0038)', () => {
    const d = interiorOf('w3-scriptorium')!;
    const art = interiorArt(d);
    const moving = art.props.filter((q) => q.frames);
    expect(moving).toHaveLength(8);
    for (const q of moving) expect(new Set(q.frames!.map((f) => f.data.join())).size, `prop at ${q.x},${q.y}`).toBeGreaterThan(2);
    // Every point but the Master Scribe has its furniture, exactly on its box.
    for (const p of d.points.filter((q) => q.kind !== 'mentor')) {
      const r = p.box;
      expect(art.props.some((q) => q.x === r.x && q.y === r.y && q.buf.width === r.w && q.buf.height === r.h && q.baseY === r.y + r.h), p.id).toBe(true);
    }
    for (const id of ['stencil-press', 'courier-window']) expect(moving.some((q) => q.x === d.points.find((p) => p.id === id)!.box.x), id).toBe(true);
    // Late afternoon: the room keeps its daylight, and nothing flickers.
    expect(art.flicker).toBeUndefined();
    expect(art.grade.ambient).toBe(0);
    const frames = personFrames('masterScribe');
    for (const f of frames) expect([f.width, f.height]).toEqual([18, 28]);
    // Standing, breathing, blinking, and the seal raised, pressed and lifted from its mark, standing first and last.
    expect(new Set(frames.map((f) => f.data.join())).size).toBe(6);
    expect(frames[0]!.data.join()).toBe(frames[frames.length - 1]!.data.join());
  });

  it('the Perceptron Shrine moves: pulses climb the roots, the four flames burn and flicker, motes drift, and the Shrinekeeper has four poses (ADR 0028)', () => {
    const d = interiorOf('w2-shrine')!;
    const art = interiorArt(d);
    const animated = art.props.filter((q) => q.frames);
    expect(animated).toHaveLength(3);
    for (const q of animated) {
      const keys = new Set(q.frames!.map((f) => f.data.join()));
      expect(keys.size, `prop at ${q.x},${q.y}`).toBe(q.frames!.length);
    }
    // The flames sit at the Four Flames; the pulses and the motes lie behind everything that stands, the motes over the back wall.
    const flames = d.points.find((p) => p.id === 'four-flames')!.box;
    expect(animated.some((q) => q.x === flames.x && q.y === flames.y)).toBe(true);
    const others = animated.filter((q) => q.x !== flames.x);
    expect(Math.max(...others.map((q) => q.baseY))).toBeLessThanOrEqual(d.npcs[0]!.at.y);
    // Dusk: the flames flicker and the room is a step darker.
    expect(art.flicker).toHaveLength(1);
    expect(art.grade.ambient).toBe(-1);
    const frames = personFrames('shrinekeeper');
    for (const f of frames) expect([f.width, f.height]).toEqual([18, 28]);
    // Standing, breathing, blinking and raising the staff to light the next row: four different pictures, standing first and last.
    expect(new Set(frames.map((f) => f.data.join())).size).toBe(4);
    expect(frames[0]!.data.join()).toBe(frames[frames.length - 1]!.data.join());
  });

  it('the Great Neuron Tree moves: pulses run along the roots, leaves fall, fireflies drift, the blame comes down the slab, three leaves race down the sand, and the Rootwarden has four poses (ADR 0029)', () => {
    const d = interiorOf('w2-tree')!;
    const art = interiorArt(d);
    const animated = art.props.filter((q) => q.frames);
    expect(animated).toHaveLength(5);
    for (const q of animated) {
      const keys = new Set(q.frames!.map((f) => f.data.join()));
      expect(keys.size, `prop at ${q.x},${q.y}`).toBe(q.frames!.length);
    }
    // The slab and the tank sit at their points; the pulses, the leaves and the fireflies lie behind everything that stands.
    const furniture = ['roots-of-blame', 'three-winds'].map((id) => d.points.find((p) => p.id === id)!.box);
    for (const r of furniture) expect(animated.some((q) => q.x === r.x && q.y === r.y)).toBe(true);
    const others = animated.filter((q) => !furniture.some((r) => r.x === q.x && r.y === q.y));
    expect(others).toHaveLength(3);
    expect(Math.max(...others.map((q) => q.baseY))).toBeLessThanOrEqual(d.npcs[0]!.at.y);
    // Dusk: the slab's glow flickers and the room is a step darker.
    expect(art.flicker).toHaveLength(1);
    expect(art.grade.ambient).toBe(-1);
    const frames = personFrames('rootwarden');
    for (const f of frames) expect([f.width, f.height]).toEqual([18, 28]);
    // Standing, breathing, blinking and planting the staff: four different pictures, standing first and last.
    expect(new Set(frames.map((f) => f.data.join())).size).toBe(4);
    expect(frames[0]!.data.join()).toBe(frames[frames.length - 1]!.data.join());
  });

  it('the Trial of Attention moves: the stones ask in turn, the totems open their eyes, the brazier burns, the banner stirs, and the Owl Arbiter has four poses (ADR 0034)', () => {
    const d = interiorOf('w2-trial')!;
    const art = interiorArt(d);
    const animated = art.props.filter((q) => q.frames);
    expect(animated).toHaveLength(4);
    for (const q of animated) {
      const keys = new Set(q.frames!.map((f) => f.data.join()));
      expect(keys.size, `prop at ${q.x},${q.y}`).toBe(q.frames!.length);
    }
    // The totems, the brazier and the rostrum are drawn at their points' boxes; the dais starts above its own, for the threads.
    const box = (id: string) => d.points.find((p) => p.id === id)!.box;
    for (const id of ['four-totems', 'torch-brazier', 'heralds-rostrum', 'lantern-lectern', 'proving-slab']) expect(art.props.some((q) => q.x === box(id).x && q.y === box(id).y), id).toBe(true);
    const dais = animated.find((q) => q.x === box('gazing-circle').x)!;
    expect(dais.y + dais.buf.height).toBe(box('gazing-circle').y + box('gazing-circle').h);
    // Three frames for each of the four tokens, and one owl awake at a time.
    expect(dais.frames).toHaveLength(12);
    expect(animated.find((q) => q.x === box('four-totems').x)!.frames).toHaveLength(4);
    expect(art.flicker).toHaveLength(1);
    expect(art.grade.ambient).toBe(-1);
    const poses = personFrames('owlArbiter');
    expect(new Set(poses.map((f) => f.data.join())).size).toBe(4);
    for (const f of poses) expect([f.width, f.height]).toEqual([18, 28]);
    expect(poses[0]!.data).toEqual(poses.at(-1)!.data);
  });

  it('the Moonwell moves: letters rise through the water, the cup drips, the bottles glint, the Echo Stone rings, and the Well Keeper has four poses (ADR 0035)', () => {
    const d = interiorOf('w2-well')!;
    const art = interiorArt(d);
    const box = (id: string) => d.points.find((p) => p.id === id)!.box;
    const moving = art.props.filter((p) => p.frames);
    expect(moving.map((p) => p.frames!.length)).toEqual([16, 8, 6, 6]);
    for (const p of moving) expect(new Set(p.frames!.map((f) => f.data.join())).size).toBe(p.frames!.length);
    // The well's buffer rises over its box for the arch; the others fill theirs.
    const [well, ...rest] = moving;
    expect([well!.x, well!.buf.width]).toEqual([box('moon-pool').x, box('moon-pool').w]);
    expect(well!.y).toBeLessThan(box('moon-pool').y);
    ['silver-cup', 'drift-bottles', 'echo-stone'].forEach((id, i) => expect([rest[i]!.x, rest[i]!.y, rest[i]!.buf.width, rest[i]!.buf.height]).toEqual([box(id).x, box(id).y, box(id).w, box(id).h]));
    const poses = personFrames('wellKeeper');
    expect(new Set(poses.map((f) => f.data.join())).size).toBe(4);
    expect(poses.every((f) => f.width === 18 && f.height === 28)).toBe(true);
    expect(poses.at(-1)!.data.join()).toBe(poses[0]!.data.join());
  });

  it('the Hermit’s Toadstool moves: the shuttle crosses the great loom, a knot runs down the Merge Loom, spores rise from the field, the candle flickers, and the Word-Weaver has four poses (ADR 0033)', () => {
    const d = interiorOf('w2-hut')!;
    const art = interiorArt(d);
    const animated = art.props.filter((q) => q.frames);
    expect(animated).toHaveLength(4);
    for (const q of animated) {
      const keys = new Set(q.frames!.map((f) => f.data.join()));
      expect(keys.size, `prop at ${q.x},${q.y}`).toBe(q.frames!.length);
    }
    // Three of them stand at their points; the great loom stands behind the Word-Weaver.
    for (const id of ['merge-loom', 'spore-field', 'mushroom-desk']) {
      const r = d.points.find((p) => p.id === id)!.box;
      expect(animated.some((q) => q.x === r.x && q.y === r.y), id).toBe(true);
    }
    const loom = animated.find((q) => q.x === 124)!;
    expect(loom.baseY).toBeLessThan(d.npcs[0]!.at.y);
    // Lamplight inside the cap: the candle flickers and the room is a step darker.
    expect(art.flicker).toHaveLength(1);
    expect(art.grade.ambient).toBe(-1);
    const frames = personFrames('wordWeaver');
    for (const f of frames) expect([f.width, f.height]).toEqual([18, 28]);
    // Standing, breathing, blinking and weaving: four different pictures, standing first and last.
    expect(new Set(frames.map((f) => f.data.join())).size).toBe(4);
    expect(frames[0]!.data.join()).toBe(frames[frames.length - 1]!.data.join());
  });

  it('the Practice Pavilion moves: clouds between the posts, ribbons in the breeze, and the Yard Master’s four poses (ADR 0020)', () => {
    const d = interiorOf('w1-yard')!;
    const art = interiorArt(d);
    const animated = art.props.filter((q) => q.frames);
    expect(animated).toHaveLength(2);
    for (const q of animated) {
      const keys = new Set(q.frames!.map((f) => f.data.join()));
      expect(keys.size, `prop at ${q.x},${q.y}`).toBe(q.frames!.length);
    }
    // Daylight: no flicker, and the room is not darkened.
    expect(art.flicker).toBeUndefined();
    expect(art.grade.ambient).toBe(0);
    const frames = personFrames('yardMaster');
    for (const f of frames) expect([f.width, f.height]).toEqual([18, 28]);
    // Standing, breathing, blinking and the whistle: four different pictures, standing first and last.
    expect(new Set(frames.map((f) => f.data.join())).size).toBe(4);
    expect(frames[0]!.data.join()).toBe(frames[frames.length - 1]!.data.join());
  });
});
