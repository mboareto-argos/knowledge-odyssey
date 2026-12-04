import { describe, expect, it } from 'vitest';

import { INTERIORS } from './interiors';
import { JOURNEY } from './journey';
import { unknownSources } from '../domain/readiness';
import { commandFor, OPERATING_SYSTEMS, STUDY_KITS, StudyKitSchema } from './studyKits';

const camp = STUDY_KITS['w1-camp']!;
const urls = (k: object) => JSON.stringify(k).match(/https?:\/\/[^"\s)]+/g) ?? [];

describe('study kits', () => {
  it('give every kit and explorable point the material it reads', () => {
    for (const room of INTERIORS) {
      const kit = STUDY_KITS[room.place];
      for (const p of room.points) {
        if (p.kind === 'kit') expect(kit?.setup, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'learningLoop') expect(kit?.loop, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'labelSorter') expect(kit?.sorter, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'slopeScope') expect(kit?.scope, `${room.place}/${p.id}`).toBeDefined();
        if (p.widget === 'contourTable') expect(kit?.contour, `${room.place}/${p.id}`).toBeDefined();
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
    for (const u of urls(STUDY_KITS)) expect(u).toMatch(/^https:\/\//);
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

  it('a warm-up speaks for one skill: in a kit with a warm-up, every skimWith names the same skill', () => {
    for (const [id, kit] of Object.entries(STUDY_KITS)) {
      if (!kit.warmup) continue;
      const skills = new Set(kit.units!.flatMap((u) => (u.skimWith ? [u.skimWith.skill] : [])));
      expect(skills.size, id).toBe(1);
    }
    expect(Object.entries(STUDY_KITS).filter(([, k]) => k.warmup).map(([id]) => id)).toEqual(['w1-library', 'w1-observatory']);
  });

  it('has the four approved resources, the third objective and the tasks that start from the camp', () => {
    expect(obs.resources.map((r) => r.url)).toEqual([
      'https://www.3blue1brown.com/topics/calculus',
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
