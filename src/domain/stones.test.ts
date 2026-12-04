import { describe, expect, it } from 'vitest';

import { ACTIVITY_XP, type ActivityKind, type RubricLevel } from '../content/balance';
import { ASSISTANTS } from '../content/assistants';
import { JOURNEY } from '../content/journey';
import { MASTERY } from '../content/skills';
import { STUDY_KITS, StudyKitSchema } from '../content/studyKits';
import { joinParts, partsOf } from './evidence';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal } from './journal';
import { currentStep, lensStonePrompt, lessonPrompt, partReviewPrompt, readingPrompt, sortingRingPrompt } from './prompts';
import { LEARNER } from '../content/learner';
import { STONES_DATA } from '../content/stonesData.data';
import { newVisit, visitReducer } from '../app/interior/visit';
import { route, unknownSources } from './readiness';

/** The Standing Stones' content (ADR 0021, stage 2): the survey in four parts, its checks and its kit. */
const J = JOURNEY;
const stones = J.nodes.find((n) => n.id === 'w1-stones')!;
const kit = STUDY_KITS['w1-stones']!;
const PARTS = ['Part 1 — K-means from scratch', 'Part 2 — Features and scale', 'Part 3 — Choosing K', 'Part 4 — Reading the groups'];
const LONG = 'Thirty characters at the very least, with numbers: 0.42.';

let clock = Date.UTC(2026, 11, 4);
const now = () => new Date((clock += 60_000));
function run(journal: Journal, ...cmds: Command[]): Journal {
  for (const c of cmds) {
    const r = apply(J, journal, c, now());
    if (!r.ok) throw new Error(`${c.type}: ${r.error}`);
    journal = r.journal;
  }
  return journal;
}
const all = (id: string): Command[] => {
  const n = J.nodes.find((x) => x.id === id)!;
  return [...n.activities.required, ...n.activities.mastery].map((activity) => ({ type: 'record', node: id, activity, evidence: LONG }));
};
const assess = (skill: string, level: 'bronze' | 'silver' | 'gold'): Command => ({
  type: 'assessSkill',
  skill,
  level,
  evidence: Object.fromEntries(MASTERY[level].criteria.map((c) => [c.id, LONG])),
});
/** The camp and the library done, and the Vector Lens earned: the stones are open. */
const opened = () => run(EMPTY_JOURNAL, ...all('w1-camp'), ...all('w1-library'), assess('linear-algebra', 'bronze'), assess('linear-algebra', 'silver'));
const record = (evidence: string, activity: ActivityKind = 'activeReview'): Command => ({ type: 'record', node: 'w1-stones', activity, evidence });
const mark = (check: string, level: RubricLevel = 'meets'): Command => ({ type: 'markCheck', node: 'w1-stones', check, level });
const parted = (skip: string[] = []) => joinParts(PARTS.filter((p) => !skip.includes(p)), Object.fromEntries(PARTS.map((p) => [p, LONG])));

describe('the stones’ node', () => {
  it('keeps its kind, activities and XP: a discovery worth 50', () => {
    expect(stones.kind).toBe('discovery');
    expect(stones.activities).toEqual({ required: ['activeReview'], mastery: ['explainWithoutNotes', 'englishPractice'] });
    expect(ACTIVITY_XP.activeReview + ACTIVITY_XP.explainWithoutNotes + ACTIVITY_XP.englishPractice).toBe(50);
  });

  it('has the six checks of the proposal: four parts for the survey, none for the rest', () => {
    expect(stones.checks!.map((c) => [c.id, c.activity, c.part ?? null])).toEqual([
      ['lloyd', 'activeReview', PARTS[0]],
      ['scale', 'activeReview', PARTS[1]],
      ['choose-k', 'activeReview', PARTS[2]],
      ['reading', 'activeReview', PARTS[3]],
      ['geometry', 'explainWithoutNotes', null],
      ['post', 'englishPractice', null],
    ]);
    expect(partsOf(stones, 'activeReview')).toEqual(PARTS);
    expect(partsOf(stones, 'explainWithoutNotes')).toEqual([]);
  });

  it('asks for the survey in four labelled parts, NumPy for k-means and scikit-learn only to check', () => {
    const step = stones.steps.find((s) => s.activity === 'activeReview')!;
    expect(step.title).toBe('Survey the stones');
    for (let i = 1; i <= 4; i++) expect(step.task).toContain(`(${i})`);
    expect(step.task).toContain('scikit-learn only to check');
    expect(stones.steps.find((s) => s.activity === 'explainWithoutNotes')!.title).toBe('Explain the geometry');
    expect(stones.steps.find((s) => s.activity === 'englishPractice')!.title).toBe('Write a short post');
  });

  it('lists the four checked resources, with its own CS229 entry', () => {
    expect(stones.resources.map((r) => r.url)).toEqual([
      'https://numpy.org/doc/stable/user/absolute_beginners.html',
      'https://cs229.stanford.edu/',
      'https://developers.google.com/machine-learning/clustering',
      'https://scikit-learn.org/stable/modules/clustering.html',
    ]);
    for (const r of stones.resources) expect(r.note, r.title).toBeTruthy();
  });
});

describe('a stones check with a part, in the journal', () => {
  it('is marked when its part is there, and refused when it is missing', () => {
    const j = run(opened(), record(parted([PARTS[2]!])));
    expect(apply(J, j, mark('lloyd'), now()).ok).toBe(true);
    expect(apply(J, j, mark('choose-k'), now())).toMatchObject({ ok: false, error: expect.stringContaining('Part 3 — Choosing K') });
  });

  it('evidence without any header (the demo’s) is marked as a whole', () => {
    const j = run(opened(), record('The whole survey in one paragraph: k-means, scaling, K and the groups.'));
    for (const id of ['lloyd', 'scale', 'choose-k', 'reading']) expect(apply(J, j, mark(id), now()).ok, id).toBe(true);
  });

  it('marks earn nothing: the stones still pay 50 XP', () => {
    let j = run(opened(), record(parted()), record(LONG, 'explainWithoutNotes'), record(LONG, 'englishPractice'));
    const before = fold(J, j);
    j = run(j, ...['lloyd', 'scale', 'choose-k', 'reading', 'geometry', 'post'].map((c) => mark(c, 'strong')));
    const after = fold(J, j);
    expect(after.ignored).toBe(0);
    expect(after.xp).toBe(before.xp);
    expect(after.records['w1-stones']!.xp).toBe(50);
    expect(Object.keys(after.records['w1-stones']!.checks)).toHaveLength(6);
  });
});

describe('the stones’ kit', () => {
  it('is valid: five prerequisites, seven units, a Bronze warm-up of four, every source real', () => {
    expect(StudyKitSchema.safeParse(kit).success).toBe(true);
    expect(unknownSources(J, kit)).toEqual([]);
    expect(kit.prerequisites!.map((p) => p.id)).toEqual(['framing', 'vectors', 'describe', 'descent', 'english']);
    expect(kit.units!.map((u) => u.id)).toEqual(['no-answers', 'pebbles-as-vectors', 'scale', 'assign-move', 'inertia-restarts', 'choosing-k', 'reading']);
    expect(kit.units!.map((u) => u.step)).toEqual([...Array(6).fill('activeReview'), 'explainWithoutNotes']);
    for (const u of kit.units!) expect(stones.steps.some((s) => s.activity === u.step), u.id).toBe(true);
    expect(kit.warmup!.questions).toHaveLength(4);
    expect(kit.warmup!.level).toBe('bronze');
    // Nothing here depends on the yard.
    expect(JSON.stringify(kit.prerequisites)).not.toContain('w1-yard');
  });

  it('the warm-up skims only the unit on scale; Linear Algebra Gold skims the vectors', () => {
    const l = fold(J, opened());
    const base = Object.fromEntries(route(J, l, kit).map((s) => [s.unit.id, s.advice]));
    const warm = Object.fromEntries(route(J, l, kit, { warmup: true }).map((s) => [s.unit.id, s.advice]));
    expect(Object.entries(warm).filter(([id, a]) => a !== base[id]).map(([id]) => id)).toEqual(['scale']);
    expect(warm.scale).toBe('skim');
    expect(base['pebbles-as-vectors']).not.toBe('skim');
    const gold = fold(J, run(opened(), assess('linear-algebra', 'gold')));
    expect(route(J, gold, kit).find((s) => s.unit.id === 'pebbles-as-vectors')!.advice).toBe('skim');
  });

  it('a weak describe reinforces the unit on scale with a z-score by hand', () => {
    const j = run(opened(), ...all('w1-observatory'), ...all('w1-cottage'), { type: 'markCheck', node: 'w1-cottage', check: 'describe', level: 'notYet' });
    const by = Object.fromEntries(route(J, fold(J, j), kit).map((s) => [s.unit.id, s]));
    expect(by.scale!.advice).toBe('reinforce');
    expect(by.scale!.extra).toContain('2, 4, 4 and 6');
  });

  it('a strong descent takes inertia further, to coordinate descent', () => {
    const j = run(opened(), ...all('w1-observatory'), { type: 'markCheck', node: 'w1-observatory', check: 'descent', level: 'strong' });
    const step = route(J, fold(J, j), kit).find((s) => s.unit.id === 'inertia-restarts')!;
    // Its other need, vectors, is strong too: the library's similarity check is not marked, so the Silver skill speaks.
    expect(step.advice).toBe('stretch');
    expect(step.extra).toContain('coordinate descent');
  });

  it('lists three open datasets, the default first, each with its licence and DOI', () => {
    const d = kit.datasets!;
    expect(d.items.map((x) => [x.name, x.rows, x.features, x.doi])).toEqual([
      ['Wholesale customers', 440, 6, '10.24432/C5030X'],
      ['Seeds', 210, 7, '10.24432/C5H30K'],
      ['Wine', 178, 13, '10.24432/C5PC7J'],
    ]);
    for (const x of d.items) expect(x.licence, x.name).toBe('CC BY 4.0');
    expect(d.items[0]!.role).toMatch(/^Default/);
  });
});

describe('the stones’ prompts', () => {
  const [chatgpt] = ASSISTANTS;
  it('the lesson carries the tutor rules: predict first, scikit-learn only to check, means before names', () => {
    const t = lessonPrompt(stones, 'W1', currentStep(stones, undefined), chatgpt!, null, kit.tutor);
    expect(t).toContain('Rules for this place:');
    expect(t).toContain('Which points will move?');
    expect(t).toContain('scikit-learn is allowed only to check');
    expect(t).toContain('before I have read its feature means');
    expect(t).toContain('one limitation');
  });

  it('a part review works for each of the four parts', () => {
    for (const c of stones.checks!.filter((x) => x.part)) {
      const t = partReviewPrompt(stones, c, kit.tutor);
      expect(t, c.id).toContain(`"${c.part}"`);
      expect(t.endsWith('Wait for me to paste the part.')).toBe(true);
    }
  });
});

describe('the stones’ widgets (stage 3)', () => {
  it('read the generated data as it is, with three stations each and checked references', () => {
    expect(kit.ring!.data).toEqual(STONES_DATA.ring);
    expect(kit.lens!.scale).toEqual(STONES_DATA.scale);
    expect(kit.lens!.chooseK.centres).toEqual(STONES_DATA.chooseK.centres);
    expect(kit.lens!.rings).toEqual(STONES_DATA.rings);
    expect(kit.ring!.stations.map((s) => s.id)).toEqual(['step', 'starts', 'outlier']);
    expect(kit.lens!.stations.map((s) => s.id)).toEqual(['scale', 'k', 'shapes']);
    // Both references are among the node's own checked resources.
    const urls = stones.resources.map((r) => r.url);
    expect(urls).toContain(kit.ring!.reference.url);
    expect(urls).toContain(kit.lens!.reference.url);
  });

  it('keep their state for the visit only, and change only their own slice', () => {
    const v = newVisit();
    expect(v.ring).toEqual({ station: 'step', start: null, h: 0, outlier: false });
    expect(v.lens).toEqual({ station: 'scale', standard: false, k: null, revealed: false });
    const after = visitReducer(v, { type: 'ring', next: (r) => ({ ...r, h: 3 }) });
    expect(after.ring.h).toBe(3);
    expect(after.lens).toBe(v.lens);
    expect(newVisit().ring.h).toBe(0);
  });

  it('their three prompts carry the learner’s profile, never hand over code or names, and end on what to do first', () => {
    const [ring, lens, reading] = [sortingRingPrompt(), lensStonePrompt(), readingPrompt()];
    for (const t of [ring, lens, reading]) expect(t).toContain(LEARNER.profile);
    expect(ring).toContain('which points will change group');
    expect(ring).toContain('Never give me code to copy');
    expect(ring.endsWith('Start with the first problem.')).toBe(true);
    expect(lens).toContain('why the inertia cannot choose K');
    expect(lens.endsWith('Start with the first question.')).toBe(true);
    expect(reading).toContain('Never name a group for me');
    expect(reading.endsWith('Ask me to describe my groups first.')).toBe(true);
  });
});
