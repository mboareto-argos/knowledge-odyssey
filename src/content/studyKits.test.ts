import { describe, expect, it } from 'vitest';

import { ACTIVITY_XP } from './balance';
import { INTERIORS } from './interiors';
import { JOURNEY } from './journey';
import { GATES, train } from '../domain/perceptron';
import { TREE_DATA } from './treeData.data';
import { SHRINE_DATA } from './shrineData.data';
import { unknownSources } from '../domain/readiness';
import { commandFor, OPERATING_SYSTEMS, PLACE_KITS, STUDY_KITS, StudyKitSchema, type PlaceKit } from './studyKits';

const camp = STUDY_KITS['w1-camp']!;
const urls = (k: object) => JSON.stringify(k).match(/https?:\/\/[^"\s)]+/g) ?? [];

describe('study kits', () => {
  it('give every kit and explorable point the material it reads', () => {
    for (const room of INTERIORS) {
      const kit = STUDY_KITS[room.place];
      for (const p of room.points) {
        if (p.widget === 'loadedDice') expect(kit?.dice, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'tollScale') expect(kit?.toll, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'proofDesk') expect(kit?.drafts, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'stencilPress') expect(kit?.stencil, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'courierWindow') expect(kit?.courier, `${room.place}/${p.id}`).toBeDefined();
        if (p.kind === 'kit') expect(kit?.setup, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'learningLoop') expect(kit?.loop, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'labelSorter') expect(kit?.sorter, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'slopeScope') expect(kit?.scope, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'contourTable') expect(kit?.contour, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'tallyBoard') expect(kit?.tally, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'parcelMap') expect(kit?.parcels, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'curveBench') expect(kit?.bench, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'thresholdGate') expect(kit?.gate, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'sortingRing') expect(kit?.ring, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'lensStone') expect(kit?.lens, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'duellingHeads') expect(kit?.duels, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'reckoningTablets') expect(kit?.tablets, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'flawedLedger') expect(kit?.ledger, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'firstLantern') expect(kit?.lantern, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'twinLanterns') expect(kit?.twins, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'emberReview') expect(kit?.embers, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'foldingGlass') expect(kit?.glass, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'fourFlames') expect(kit?.flames, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'rootsOfBlame') expect(kit?.roots, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'threeWinds') expect(kit?.winds, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'mergeLoom') expect(kit?.loom, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'sporeField') expect(kit?.spores, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'gazingCircle') expect(kit?.circle, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'fourTotems') expect(kit?.totems, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'moonPool') expect(kit?.pool, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'silverCup') expect(kit?.cup, `${room.place}/${p.id}`).toBeDefined();
      }
    }
    for (const id of Object.keys(STUDY_KITS)) expect(JOURNEY.nodes.some((n) => n.id === id)).toBe(true);
  });

  it('set up the camp kit on every system, from scratch or from an existing setup, with python -m pip', () => {
    const s = camp.setup!;
    for (const steps of [s.fresh, s.existing]) {
      for (const os of OPERATING_SYSTEMS) for (const st of steps) if (Object.keys(st.commands).length) expect(commandFor(st, os), `${st.title} on ${os}`).toBeTruthy();
    }
    const all = JSON.stringify(s);
    expect(all).not.toMatch(/(^|[^-m ])pip install/);
    expect(all).toContain('python -m pip install numpy jupyterlab matplotlib');
    expect(all).toContain('python -m pip show numpy jupyterlab matplotlib');
    expect(commandFor(s.fresh[2]!, 'powershell')).toBe('.venv\\Scripts\\Activate.ps1');
    expect(commandFor(s.fresh[2]!, 'cmd')).toBe('.venv\\Scripts\\activate.bat');
    expect(s.existing.some((st) => /venv\s+\.venv/.test(JSON.stringify(st.commands)))).toBe(false);
    expect(s.check.code).toContain('sys.version_info >= (3, 11)');
    expect(s.check.code).toContain('# expected: [-1.5 -2.5]');
  });

  it('sort ten cards, five on each side, with anomaly detection on both', () => {
    const cards = camp.sorter!.cards;
    expect(cards).toHaveLength(10);
    expect(cards.filter((c) => c.answer === 'supervised')).toHaveLength(5);
    const anomaly = cards.filter((c) => /anomaly/i.test(c.task));
    expect(new Set(anomaly.map((c) => c.answer))).toEqual(new Set(['supervised', 'unsupervised']));
    for (const c of cards) {
      expect(c.scenario).toMatch(c.answer === 'supervised' ? /(marked|recorded|confirmed|actually)/ : /no (labels|category|segments|login was ever labelled)/);
      expect(c.labels === 'none').toBe(c.answer === 'unsupervised');
    }
  });

  it('list twenty distinct terms, with the optimizer defined without gradients', () => {
    const terms = camp.vocabulary!.terms;
    expect(terms).toHaveLength(20);
    expect(new Set(terms.map((t) => t.term)).size).toBe(20);
    expect(terms.find((t) => t.term === 'optimizer')!.definition).not.toMatch(/gradient|slope|derivative/i);
    expect(() => StudyKitSchema.parse({ vocabulary: { ...camp.vocabulary, terms: [terms[0], terms[0]] } })).toThrow(/twice/);
  });

  it('link only to https addresses, and the camp has the approved three resources', () => {
    // The one address that is not on the web: the caravan's cell looks for a runtime on the learner's own machine (ADR 0037).
    const local = 'http://localhost:11434/';
    for (const u of urls(STUDY_KITS).filter((x) => !x.startsWith(local))) expect(u).toMatch(/^https:\/\//);
    expect(urls(STUDY_KITS).filter((x) => x.startsWith(local))).toHaveLength(1);
    const node = JOURNEY.nodes.find((n) => n.id === 'w1-camp')!;
    expect(node.resources.map((r) => r.url)).toEqual([
      'https://developers.google.com/machine-learning/intro-to-ml',
      'https://d2l.ai/chapter_introduction/index.html',
      'https://jakevdp.github.io/PythonDataScienceHandbook/05.01-what-is-machine-learning.html',
    ]);
  });

  it('change only the camp’s wording: same activities, completion and mastery, and the task still asks for the environment and five problems', () => {
    const node = JOURNEY.nodes.find((n) => n.id === 'w1-camp')!;
    expect(node.activities).toEqual({ required: ['activeReview'], mastery: ['explainWithoutNotes', 'englishPractice'] });
    expect(node.topics[0]).toBe('Machine Learning Fundamentals');
    const task = node.steps.find((s) => s.activity === 'activeReview')!.task;
    expect(task).toMatch(/^Set up or validate your notebook environment \(run the validation cell and keep its output\)\./);
    expect(task).toContain('frame five problems from your own work');
    expect(node.completion).toBe('The environment works and the five problems are framed with inputs, targets and a success measure.');
    expect(node.mastery).toBe('You can explain the learning loop without notes and the glossary is started in English.');
  });
});

describe('the observatory kit and node (ADR 0017)', () => {
  const obs = JOURNEY.nodes.find((n) => n.id === 'w1-observatory')!;

  it('is valid, points only at real sources, and each unit sits in a step of the place', () => {
    const kit = STUDY_KITS['w1-observatory']!;
    expect(StudyKitSchema.safeParse(kit).success).toBe(true);
    expect(unknownSources(JOURNEY, kit)).toEqual([]);
    for (const u of kit.units!) expect(obs.steps.some((s) => s.activity === u.step), u.id).toBe(true);
  });

  it('a warm-up speaks for one skill, except the yard’s, whose questions cover both of its skills (ADR 0020), and the stones’, whose bronze warm-up skims only the unit on scale (ADR 0021); the Guardian’s skims only how it judges (ADR 0022); the Lantern Grove’s Gold warm-up skims only one line that decides (ADR 0027), the shrine’s only the unit on batches (ADR 0028), the tree’s only the unit on gates (ADR 0029), the hut’s only the unit on near and far (ADR 0033), the trial’s only the unit on tokens in (ADR 0034), the well’s only where the labels come from (ADR 0035), and the Titan’s only how it judges (ADR 0036)', () => {
    const SKILLS: Record<string, string[]> = { 'w1-library': ['linear-algebra'], 'w1-observatory': ['calculus'], 'w1-cottage': ['probability'], 'w1-yard': ['linear-algebra', 'calculus'], 'w1-stones': ['linear-algebra', 'probability'], 'w1-guardian': ['machine-learning'], 'w2-camp': ['linear-algebra'], 'w2-shrine': ['linear-algebra'], 'w2-tree': ['calculus'], 'w2-hut': ['linear-algebra'], 'w2-trial': ['embeddings'], 'w2-well': ['transformers'], 'w2-hydra': ['transformers'], 'w3-camp': ['probability'], 'w3-scriptorium': ['machine-learning'] };
    for (const [id, kit] of Object.entries(STUDY_KITS)) {
      if (!kit.warmup) continue;
      const skills = [...new Set(kit.units!.flatMap((u) => (u.skimWith ? [u.skimWith.skill] : [])))];
      expect(skills, id).toEqual(SKILLS[id]);
    }
    expect(Object.entries(STUDY_KITS).filter(([, k]) => k.warmup).map(([id]) => id)).toEqual(Object.keys(SKILLS));
  });

  it('has the four approved resources, the third objective and the tasks that start from the camp', () => {
    expect(obs.resources.map((r) => r.url)).toEqual([
      'https://www.3blue1brown.com/?topic=calculus',
      'https://mml-book.github.io/',
      'https://d2l.ai/chapter_preliminaries/calculus.html',
      'https://developers.google.com/machine-learning/crash-course/linear-regression/gradient-descent',
    ]);
    expect(obs.objectives.at(-1)).toContain('check a gradient numerically');
    const task = (a: string) => obs.steps.find((s) => s.activity === a)!.task;
    expect(task('guidedExercise')).toMatch(/^Start from the camp’s loss curve/);
    expect(task('guidedExercise')).toContain('(2/n) Xᵀ(ŷ − y)');
    expect(task('guidedExercise')).toContain('(1/n) Σ (pᵢ − yᵢ)·xᵢ');
    expect(task('independentExercise')).toContain('Learning Loop’s 11 tries');
  });
});

describe('the Observatory’s widget material (ADR 0017)', () => {
  const kit = STUDY_KITS['w1-observatory']!;
  const camp = STUDY_KITS['w1-camp']!;

  it('reads the camp’s own data, shared and not copied', () => {
    expect(kit.scope!.data).toEqual(camp.loop!.data);
    expect(kit.contour!.data).toEqual(camp.loop!.data);
    expect(kit.scope!.wStart).toBe(camp.loop!.wStart);
  });

  it('offers the documented choices: h, the four rates of each widget, the start and the centring', () => {
    expect(kit.scope!.hs).toEqual([1, 0.1, 0.01]);
    expect(kit.scope!.rates).toEqual([0.0001, 0.0003, 0.0006, 0.0007]);
    expect(kit.contour!.rates).toEqual([0.05, 0.25, 0.33, 0.36]);
    expect(kit.contour!.rawRate).toBe(0.0006);
    expect(kit.contour!.start).toEqual({ w: 0, b: 40 });
    const xs = kit.contour!.data.x;
    expect(kit.contour!.scale.centre).toBe(xs.reduce((s, x) => s + x, 0) / xs.length);
    expect(kit.contour!.text.convert).toBe('Same model, another ruler: w_x = w_s / 10, b_x = b_s − 3.5 · w_s.');
  });

  it('draws the centred map at equal scales, so the gradient is drawn at right angles to the contour lines', () => {
    const { w, b } = kit.contour!.window;
    expect(w[1] - w[0]).toBe(b[1] - b[0]);
  });
});

describe('the cottage kit and node (ADR 0018)', () => {
  const cot = JOURNEY.nodes.find((n) => n.id === 'w1-cottage')!;
  const kit = STUDY_KITS['w1-cottage']!;

  it('is valid, points only at real sources, and each unit sits in a step of the place', () => {
    expect(StudyKitSchema.safeParse(kit).success).toBe(true);
    expect(unknownSources(JOURNEY, kit)).toEqual([]);
    for (const u of kit.units!) expect(cot.steps.some((s) => s.activity === u.step), u.id).toBe(true);
    expect(kit.units!.flatMap((u) => (u.skimWith ? [`${u.skimWith.skill}/${u.skimWith.level}`] : []))).toEqual(['probability/bronze', 'probability/bronze']);
    expect(kit.warmup!.level).toBe('bronze');
    expect(kit.warmup!.questions).toHaveLength(5);
  });

  it('keeps the side quest as it was: kind, prerequisites, activities, XP and weeks', () => {
    expect(cot.kind).toBe('side');
    expect(cot.weeks).toBe(1);
    expect(cot.activities).toEqual({ required: ['guidedExercise'], mastery: ['activeReview', 'englishPractice'] });
    expect(cot.topics[0]).toBe('Probability');
    expect(cot.summary).not.toContain('old scholar');
  });

  it('has the four approved resources, with its own CS229 entry and the global one untouched', () => {
    expect(cot.resources.map((r) => r.url)).toEqual(['https://mml-book.github.io/', 'https://cs229.stanford.edu/', 'https://www.3blue1brown.com/lessons/bayes-theorem', 'https://seeing-theory.brown.edu/']);
    expect(cot.resources[1]!.title).toBe('Stanford CS229 — Probability review and lectures');
    for (const r of cot.resources) expect(r.note, r.title).toBeTruthy();
    // The Guardian no longer points at CS229: its course materials open only to Stanford affiliates (ADR 0022).
    expect(JOURNEY.nodes.find((n) => n.id === 'w1-guardian')!.resources.some((r) => r.url === 'https://cs229.stanford.edu/')).toBe(false);
    // The yard and the stones have their own entries too, with a note (ADR 0020, ADR 0021).
    expect(JOURNEY.nodes.find((n) => n.id === 'w1-stones')!.resources[1]).toMatchObject({ url: 'https://cs229.stanford.edu/', kind: 'course', note: expect.stringContaining('k-means') });
    expect(JOURNEY.nodes.find((n) => n.id === 'w1-yard')!.resources[0]).toMatchObject({ url: 'https://cs229.stanford.edu/', kind: 'course', note: expect.stringContaining('logistic regression') });
  });

  it('writes the Normal only as Normal(μ = …, σ = …), with σ the standard deviation', () => {
    const all = JSON.stringify(kit);
    expect(all).toContain('X ~ Normal(μ = 42, σ = 0.2)');
    expect(all).toContain('where scale is σ, not σ²');
    expect(all).not.toMatch(/N\(42|Normal\(42/);
  });

  it('compares two models by their disagreements, and never concludes they are equal', () => {
    const u8 = kit.units!.find((u) => u.id === 'how-sure')!.text;
    expect(u8).toContain('A alone is right on 8, B alone on 14');
    expect(u8).toContain('it does not show they are equal either');
  });
});

describe('the Cottage’s widget material (ADR 0018)', () => {
  const kit = STUDY_KITS['w1-cottage']!;

  it('reads the proposal’s readings, population, sample sizes, seed and paired table', () => {
    const t = kit.tally!;
    expect(t.readings).toEqual([41.8, 42.1, 41.9, 42.3, 42.0, 41.7, 42.2, 42.0, 41.9, 42.1, 42.0]);
    expect(t.misread).toBe(48);
    expect(t.population).toEqual({ mu: 42, sigma: 0.2 });
    expect(t.ns).toEqual([1, 4, 16, 64]);
    expect(t.samples).toBe(200);
    expect(t.seed).toBe(22);
    expect(t.paired).toEqual({ both: 162, onlyA: 8, onlyB: 14, neither: 16, scale: 10 });
    expect(t.stations.map((x) => x.id)).toEqual(['readings', 'samples', 'likelihood']);
    expect(JSON.stringify(t)).toContain('X ~ Normal(μ = 42, σ = 0.2)');
  });

  it('starts the Parcel Map at 2%, 90% and 5% out of a thousand parcels in a 40 × 25 grid, with the defaults among the choices', () => {
    const p = kit.parcels!;
    expect([p.total, p.cols, p.total / p.cols]).toEqual([1000, 40, 25]);
    expect([p.base, p.recall, p.fpr]).toEqual([0.02, 0.9, 0.05]);
    expect(p.bases).toContain(p.base);
    expect(p.recalls).toContain(p.recall);
    expect(p.fprs).toContain(p.fpr);
    expect(p.guesses).toEqual([0.1, 0.25, 0.5, 0.75, 0.9]);
    expect(p.stations.map((x) => x.id)).toEqual(['count', 'update']);
    expect(p.text.assumption).toContain('not independent');
  });
});

describe('the Lantern Grove kit (ADR 0027)', () => {
  const kit = STUDY_KITS['w2-camp']!;
  const node = JOURNEY.nodes.find((n) => n.id === 'w2-camp')!;

  it('stage 3: the First Lantern steps through the runs the generator makes, and both lantern widgets cite the place’s own resources', () => {
    expect(kit.lantern!.data.runs).toEqual(GATES.map((g) => train(g)));
    const own = node.resources.map((r) => r.url);
    expect(own).toContain(kit.lantern!.reference.url);
    expect(own).toContain(kit.twins!.reference.url);
    expect(kit.lantern!.stations.map((x) => x.id)).toEqual(['rule', 'side']);
    expect(kit.twins!.stations.map((x) => x.id)).toEqual(['input', 'hidden', 'flat', 'soft']);
  });

  it('is valid, points only at real sources, all in World 01, and each unit sits in a step of the place', () => {
    expect(StudyKitSchema.safeParse(kit).success).toBe(true);
    expect(unknownSources(JOURNEY, kit)).toEqual([]);
    for (const p of kit.prerequisites!) for (const s of p.sources) if (s.kind !== 'skill') expect(s.node, p.id).toMatch(/^w1-/);
    expect(kit.units!.map((u) => u.id)).toEqual(['back-at-the-fire', 'one-line', 'from-mistakes', 'and-or-xor', 'no-line', 'two-lanterns', 'without-the-bend']);
    for (const u of kit.units!) expect(node.steps.some((s) => s.activity === u.step), u.id).toBe(true);
    expect(kit.warmup!.level).toBe('gold');
    expect(kit.units!.filter((u) => u.skimWith).map((u) => [u.id, u.skimWith!.level])).toEqual([['one-line', 'gold']]);
  });

  it('keeps the checkpoint as it was: kind, prerequisites, activities, XP and weeks', () => {
    expect(node.kind).toBe('checkpoint');
    expect(node.requires).toEqual(['w1-guardian']);
    expect(node.steps.map((s) => [s.activity, ACTIVITY_XP[s.activity]])).toEqual([['activeReview', 10], ['explainWithoutNotes', 20], ['englishPractice', 20]]);
    expect(node.weeks).toBe(0.5);
    expect(node.steps[0]!.title).toBe('Light the first neuron');
  });

  it('has the three approved resources, the Cornell notes standing in for the book taken down', () => {
    expect(node.resources.map((r) => r.url)).toEqual([
      'https://www.cs.cornell.edu/courses/cs4780/2018fa/lectures/lecturenote03.html',
      'https://d2l.ai/chapter_multilayer-perceptrons/mlp.html',
      'https://www.3blue1brown.com/lessons/neural-networks',
    ]);
    expect(JSON.stringify(JOURNEY)).not.toContain('neuralnetworksanddeeplearning.com');
  });

  it('lights twelve Embers, each on a World 01 check that exists, once each', () => {
    const cards = kit.embers!.cards;
    expect(cards).toHaveLength(12);
    expect(new Set(cards.map((c) => `${c.node}/${c.check}`)).size).toBe(12);
    for (const c of cards) expect(JOURNEY.nodes.find((n) => n.id === c.node)?.checks?.some((k) => k.id === c.check), c.id).toBe(true);
    expect(new Set(cards.map((c) => c.node))).toEqual(new Set(['w1-camp', 'w1-library', 'w1-observatory', 'w1-cottage', 'w1-yard', 'w1-stones']));
    // A card on a check that does not exist is caught.
    const broken = { ...kit, embers: { ...kit.embers!, cards: [...cards, { ...cards[0]!, id: 'ghost', check: 'nowhere' }] } };
    expect(unknownSources(JOURNEY, broken)).toEqual(['embers ghost: check w1-camp/nowhere']);
  });

  it('works the numbers the units state', () => {
    const step = (z: number) => (z > 0 ? 1 : 0);
    const corners = [[0, 0], [0, 1], [1, 0], [1, 1]] as const;
    // One line that decides: AND with w = (1, 1), b = −1.5.
    expect(corners.map(([a, b]) => step(a + b - 1.5))).toEqual([0, 0, 0, 1]);
    // The two lanterns: OR and AND, then one line in the hidden space gives XOR.
    const hidden = corners.map(([a, b]) => [step(a + b - 0.5), step(a + b - 1.5)] as const);
    expect(hidden).toEqual([[0, 0], [1, 0], [1, 0], [1, 1]]);
    expect(hidden.map(([h1, h2]) => step(h1 - h2 - 0.5))).toEqual([0, 1, 1, 0]);
    // Without the bend, W₂W₁ = [0, 0].
    expect([1 * 1 + -1 * 1, 1 * 1 + -1 * 1]).toEqual([0, 0]);
    // The base-rate card: 18 of 67.
    expect([0.9 * 20, 0.05 * 980]).toEqual([18, 49]);
    expect(kit.units!.find((u) => u.id === 'no-line')!.text).toContain('w₁ + w₂ + b > −b ≥ 0');
  });
});

describe('the Great Neuron Tree kit (ADR 0029)', () => {
  const kit = STUDY_KITS['w2-tree']!;

  it('stage 3: the Roots of Blame send back the shrine’s network and check one gradient, and the Three Winds show the generator’s runs', () => {
    expect(kit.roots!.stations.map((x) => x.id)).toEqual(['chain', 'gates', 'blame', 'check']);
    expect(kit.winds!.stations.map((x) => x.id)).toEqual(['valley', 'fast', 'memory', 'correction']);
    expect(kit.roots!.net).toEqual(STUDY_KITS['w2-shrine']!.glass!.net);
    expect(kit.roots!.check).toBe(TREE_DATA.check);
    expect(kit.winds!.data).toBe(TREE_DATA);
    expect(StudyKitSchema.safeParse(kit).success).toBe(true);
  });
});

describe('the Perceptron Shrine kit (ADR 0028)', () => {
  const kit = STUDY_KITS['w2-shrine']!;
  const node = JOURNEY.nodes.find((n) => n.id === 'w2-shrine')!;

  it('stage 3: the Folding Glass follows the guided step’s network, the Four Flames show the generator’s samples, and both cite the place’s own resources', () => {
    expect(kit.glass!.stations.map((x) => x.id)).toEqual(['trace', 'bend', 'stack', 'flat']);
    expect(kit.flames!.stations.map((x) => x.id)).toEqual(['curves', 'saturation', 'dead']);
    const guided = node.steps.find((s) => s.activity === 'guidedExercise')!.task;
    expect(guided).toContain(`x = (${kit.glass!.x.join(', ')})`);
    expect(kit.flames!.data).toBe(SHRINE_DATA);
    const own = node.resources.map((r) => r.url);
    expect(own).toContain(kit.glass!.reference.url);
    expect(own).toContain(kit.flames!.reference.url);
  });

  it('is valid, points only at real sources, in World 01 and the grove, and each unit sits in a step of the place', () => {
    expect(StudyKitSchema.safeParse(kit).success).toBe(true);
    expect(unknownSources(JOURNEY, kit)).toEqual([]);
    expect(kit.prerequisites!.map((p) => p.id)).toEqual(['matmul', 'transform', 'derivatives', 'sigmoid', 'xor', 'reading']);
    for (const p of kit.prerequisites!) for (const s of p.sources) if (s.kind !== 'skill') expect(s.node, p.id).toMatch(/^w1-|^w2-camp$/);
    expect(kit.prerequisites!.find((p) => p.id === 'xor')!.sources.filter((s) => s.kind === 'check').map((s) => s.kind === 'check' && `${s.node}/${s.check}`)).toEqual(['w2-camp/limit', 'w2-camp/xor']);
    expect(kit.units!.map((u) => u.id)).toEqual(['follow-the-signal', 'a-batch', 'any-depth', 'bends-the-space', 'four-flames', 'flat-flame', 'dead-lanterns', 'without-the-bend']);
    for (const u of kit.units!) expect(node.steps.some((s) => s.activity === u.step), u.id).toBe(true);
    expect(kit.warmup!.level).toBe('gold');
    expect(kit.warmup!.questions).toHaveLength(4);
    expect(kit.units!.filter((u) => u.skimWith).map((u) => [u.id, u.skimWith!.level])).toEqual([['a-batch', 'gold']]);
  });

  it('works the numbers the units state', () => {
    const relu = (z: number) => Math.max(0, z);
    const mv = (W: number[][], x: number[]) => W.map((r) => r.reduce((s, w, i) => s + w * x[i]!, 0));
    const add = (a: number[], b: number[]) => a.map((v, i) => v + b[i]!);
    const [W1, b1, W2, b2, x] = [[[1, -1], [2, 1]], [0, -3], [[1, 1], [-1, 2]], [1, 0], [1, 2]];
    const z1 = add(mv(W1, x), b1);
    expect(z1).toEqual([-1, 1]);
    expect(add(mv(W2, z1.map(relu)), b2)).toEqual([2, 2]);
    // Without the bend: one affine map.
    const W = W2.map((r) => [0, 1].map((j) => r[0]! * W1[0]![j]! + r[1]! * W1[1]![j]!));
    expect(W).toEqual([[3, 0], [3, 3]]);
    expect(add(mv(W2, b1), b2)).toEqual([-2, -6]);
    expect(add(mv(W, x), [-2, -6])).toEqual([1, 3]);
    expect(add(mv(W2, z1), b2)).toEqual([1, 3]);
    // The batch form, XW + b with W = W₁ᵀ, gives the same pre-activations; W₁ is invertible.
    expect(add([0, 1].map((j) => x[0]! * W1[j]![0]! + x[1]! * W1[j]![1]!), b1)).toEqual([-1, 1]);
    expect(W1[0]![0]! * W1[1]![1]! - W1[0]![1]! * W1[1]![0]!).toBe(3);
    // The four flames: σ′(0) = 1/4, σ′(3) ≈ 0.045, tanh′(3) ≈ 0.010.
    const sig = (z: number) => 1 / (1 + Math.exp(-z));
    const ds = (z: number) => sig(z) * (1 - sig(z));
    expect(ds(0)).toBe(0.25);
    expect(ds(3)).toBeCloseTo(0.045, 3);
    expect(ds(5)).toBeCloseTo(0.007, 3);
    expect(1 - Math.tanh(3) ** 2).toBeCloseTo(0.01, 3);
    expect(1 - Math.tanh(5) ** 2).toBeCloseTo(0.0002, 4);
    // The tent: g(0) = 0, g(½) = 1, g(1) = 0.
    const g = (z: number) => 2 * relu(z) - 4 * relu(z - 0.5);
    expect([g(0), g(0.5), g(1)]).toEqual([0, 1, 0]);
    // 4^−5 ≈ 0.001.
    expect(4 ** -5).toBeCloseTo(0.001, 3);
    expect(kit.units!.find((u) => u.id === 'flat-flame')!.text).toContain('about 76%');
  });
});

describe('one file per place (src/content/kits/)', () => {
  // Every place file, found on disk rather than listed by hand: a file left out of PLACE_KITS shows up here.
  const files = import.meta.glob<{ PLACE_KIT: PlaceKit }>('./kits/w[0-9]-*.ts', { eager: true });
  const byName = Object.entries(files).map(([path, m]) => [path.replace(/^.*\/(.*)\.ts$/, '$1'), m.PLACE_KIT] as const);

  it('names each file by the place its kit belongs to', () => {
    expect(byName.length).toBeGreaterThan(0);
    for (const [name, p] of byName) expect(p.place, name).toBe(name);
  });

  it('puts every place file, and only those, in STUDY_KITS, each kit from its own file', () => {
    expect(Object.keys(STUDY_KITS).sort()).toEqual(byName.map(([name]) => name).sort());
    for (const [name, p] of byName) {
      expect(PLACE_KITS, name).toContain(p);
      expect(STUDY_KITS[name], name).toEqual(StudyKitSchema.parse(p.kit));
    }
  });

  it('gives each place one kit', () => {
    const places = PLACE_KITS.map((p) => p.place);
    expect(new Set(places).size).toBe(places.length);
  });

  it('keeps every place in the journey', () => {
    for (const p of PLACE_KITS) expect(JOURNEY.nodes.some((n) => n.id === p.place), p.place).toBe(true);
  });
});
