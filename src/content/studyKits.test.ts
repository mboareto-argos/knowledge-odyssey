import { describe, expect, it } from 'vitest';

import { INTERIORS } from './interiors';
import { JOURNEY } from './journey';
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
