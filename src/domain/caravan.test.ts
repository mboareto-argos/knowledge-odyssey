import { describe, expect, it } from 'vitest';

import { ACTIVITY_XP, type RubricLevel } from '../content/balance';
import { ASSISTANTS } from '../content/assistants';
import { interiorOf } from '../content/interiors';
import { JOURNEY } from '../content/journey';
import { LEARNER } from '../content/learner';
import { MASTERY } from '../content/skills';
import { STUDY_KITS, StudyKitSchema } from '../content/studyKits';
import { joinParts } from './evidence';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal } from './journal';
import { nodeState } from './progress';
import { currentStep, diceRugPrompt, emberReviewPrompt, lessonPrompt, partReviewPrompt, setupHelpPrompt, tollScalePrompt } from './prompts';
import { route, unknownSources } from './readiness';
import { reviewOrder } from './review';

/** The Caravan Rest's content (ADR 0037): the review in four parts, its checks, its kit, its cards and its prompts. */
const J = JOURNEY;
const caravan = J.nodes.find((n) => n.id === 'w3-camp')!;
const kit = STUDY_KITS['w3-camp']!;
const PARTS = ['Part 1 — World 2 from memory', 'Part 2 — The first message', 'Part 3 — The dice', 'Part 4 — The long road'];
const LONG = 'Thirty characters at the very least, with numbers: 0.42.';

let clock = Date.UTC(2026, 11, 30);
const now = () => new Date((clock += 60_000));
function run(journal: Journal, ...cmds: Command[]): Journal {
  for (const c of cmds) {
    const r = apply(J, journal, c, now());
    if (!r.ok) throw new Error(`${c.type}: ${r.error}`);
    journal = r.journal;
  }
  return journal;
}
const parts = (names: string[]) => joinParts(names, Object.fromEntries(names.map((p) => [p, LONG])));
const all = (id: string): Command[] => {
  const n = J.nodes.find((x) => x.id === id)!;
  return [...n.activities.required, ...n.activities.mastery].map((activity) => {
    const names = (n.checks ?? []).filter((c) => c.activity === activity && c.part).map((c) => c.part!);
    return { type: 'record', node: id, activity, evidence: names.length ? parts(names) : LONG };
  });
};
const fight = (id: string): Command => {
  const rubric = J.nodes.find((n) => n.id === id)!.rubric!;
  return { type: 'fightBoss', node: id, scores: Object.fromEntries(rubric.map((c) => [c.id, 'meets' as const])), notes: Object.fromEntries(rubric.map((c) => [c.id, LONG])) };
};
const beforeTitan = () =>
  run(EMPTY_JOURNAL, ...['w1-camp', 'w1-library', 'w1-observatory', 'w1-cottage', 'w1-yard'].flatMap(all), fight('w1-guardian'), ...['w2-camp', 'w2-shrine', 'w2-tree', 'w2-hut', 'w2-trial'].flatMap(all));
const opened = () => run(beforeTitan(), fight('w2-hydra'));
const mark = (check: string, level: RubricLevel, node = 'w3-camp'): Command => ({ type: 'markCheck', node, check, level });
const advice = (j: Journal, opts?: { warmup?: boolean }) => Object.fromEntries(route(J, fold(J, j), kit, opts).map((s) => [s.unit.id, s]));

describe('the caravan’s node', () => {
  it('keeps its kind, activities, weeks and XP, and opens with the Titan’s defeat', () => {
    expect(caravan.kind).toBe('checkpoint');
    expect(caravan.weeks).toBe(0.5);
    expect(caravan.steps.map((s) => [s.activity, ACTIVITY_XP[s.activity]])).toEqual([['activeReview', 10], ['explainWithoutNotes', 20], ['englishPractice', 20]]);
    expect(nodeState(J, fold(J, beforeTitan()).progress, 'w3-camp')).toBe('locked');
    expect(nodeState(J, fold(J, opened()).progress, 'w3-camp')).toBe('available');
  });

  it('asks for the cost before the calls, enough trials, and sampling the learner can see; it names no provider and no price', () => {
    const task = caravan.steps[0]!.task;
    for (const k of ['(1) World 2 from memory', '(2) The first message', '(3) The dice', '(4) The long road', 'predict its total tokens and cost first', 'logits you can see', 'whether your model accepts the two parameters', '10 times each', 'Estimate the cost of the 90 calls before', '95% interval', 'never record a key'])
      expect(task, k).toContain(k);
    expect(JSON.stringify([caravan.steps, caravan.checks])).not.toMatch(/OpenAI|Anthropic|Claude|GPT-\d|Gemini|\$\d/);
  });

  it('has four resources, each with a kind and a note, and a check for each part', () => {
    expect(caravan.resources.map((r) => r.url)).toEqual(['https://huggingface.co/learn/llm-course/chapter1/8', 'https://huggingface.co/blog/how-to-generate', 'https://arxiv.org/abs/2307.03172', 'https://arxiv.org/abs/2404.06654']);
    expect(caravan.resources.every((r) => r.note && r.kind)).toBe(true);
    expect(caravan.checks!.flatMap((c) => c.part ?? [])).toEqual(PARTS);
  });

  it('refuses a mark on a part not written, and marks earn nothing', () => {
    const partial = run(opened(), { type: 'record', node: 'w3-camp', activity: 'activeReview', evidence: parts(PARTS.slice(0, 3)) });
    expect(apply(J, partial, mark('dice', 'meets'), now()).ok).toBe(true);
    expect(apply(J, partial, mark('haystack', 'meets'), now())).toMatchObject({ ok: false, error: expect.stringContaining(PARTS[3]!) });
    let j = run(opened(), ...all('w3-camp'));
    const before = fold(J, j).xp;
    j = run(j, ...caravan.checks!.map((c) => mark(c.id, 'strong')));
    expect(fold(J, j).xp).toBe(before);
    expect(fold(J, j).records['w3-camp']!.xp).toBe(50);
  });
});

describe('the caravan’s adaptive route', () => {
  it('has seven units over the steps, real sources, and every prerequisite read by one', () => {
    expect(StudyKitSchema.safeParse(kit).success).toBe(true);
    expect(unknownSources(J, kit)).toEqual([]);
    expect(kit.units!.map((u) => u.id)).toEqual(['back-at-the-fire', 'a-message-and-its-receipt', 'the-oracle-forgets-you', 'loaded-dice', 'how-much-proof', 'lost-on-the-long-road', 'the-limits-aloud']);
    for (const u of kit.units!) expect(caravan.steps.some((s) => s.activity === u.step), u.id).toBe(true);
    const needs = new Set(kit.units!.flatMap((u) => u.needs));
    expect(kit.prerequisites!.map((p) => p.id).filter((id) => !needs.has(id))).toEqual([]);
  });

  it('a weak mini-GPT sends the dice back to softmax by hand; the warm-up skims only how much proof is enough', () => {
    const weak = advice(run(opened(), mark('mini-gpt', 'notYet', 'w2-trial')))['loaded-dice']!;
    expect(weak.advice).toBe('reinforce');
    expect(weak.extra).toContain('softmax by hand');
    const [base, warm] = [advice(opened()), advice(opened(), { warmup: true })];
    expect(Object.values(base).map((s) => s.advice)).not.toContain('skim');
    expect(Object.keys(warm).filter((id) => warm[id]!.advice !== base[id]!.advice)).toEqual(['how-much-proof']);
    expect(MASTERY.gold).toBeDefined();
  });

  it('the units’ sums hold', () => {
    const text = (id: string) => kit.units!.find((u) => u.id === id)!.text;
    const softmax = (z: number[], t: number) => {
      const e = z.map((v) => Math.exp(v / t));
      const s = e.reduce((a, b) => a + b, 0);
      return e.map((v) => (v / s).toFixed(3));
    };
    for (const t of [1, 0.5, 2]) for (const p of softmax([2, 1, 0], t)) expect(text('loaded-dice'), `T = ${t}`).toContain(p);
    const [a, b] = softmax([2, 1, 0], 1).map(Number) as [number, number];
    expect(a).toBeLessThan(0.9);
    expect([a / (a + b), b / (a + b)].map((v) => v.toFixed(3))).toEqual(['0.731', '0.269']);
    // The conversation: every turn sends the instructions, the questions so far and the answers before it.
    const sent = (i: number) => 1000 + 200 * i + 400 * (i - 1);
    const total = (n: number) => Array.from({ length: n }, (_, i) => sent(i + 1)).reduce((x, y) => x + y, 0);
    expect([sent(1), sent(10), total(10), total(20)]).toEqual([1200, 6600, 39000, 138000]);
    expect((total(20) / total(10)).toFixed(1)).toBe('3.5');
    expect((1200 * 1 + 400 * 5) / 1e6).toBeCloseTo(0.0032, 10);
    // Clopper–Pearson: at the lower end, a rate p would give k or more hits 2.5% of the time; at the upper end, k or fewer.
    const choose = (n: number, k: number): number => (k === 0 ? 1 : (choose(n, k - 1) * (n - k + 1)) / k);
    const atMost = (k: number, n: number, p: number) => Array.from({ length: k + 1 }, (_, i) => choose(n, i) * p ** i * (1 - p) ** (n - i)).reduce((x, y) => x + y, 0);
    for (const [n, low] of [[5, 0.478], [10, 0.692], [20, 0.832]] as const) expect(low ** n).toBeCloseTo(0.025, 3);
    expect(1 - atMost(7, 10, 0.444)).toBeCloseTo(0.025, 3);
    expect(atMost(8, 10, 0.9748)).toBeCloseTo(0.025, 3);
    expect((0.8 ** 5).toFixed(2)).toBe('0.33');
    expect(text('how-much-proof')).toContain('8 of 10, from 44% to 97%');
  });
});

describe('the caravan’s kit', () => {
  const setup = kit.setup!;

  it('never writes a key down: read from a prompt into the environment, and the cell prints names only', () => {
    const everything = JSON.stringify(setup);
    expect(everything).not.toMatch(/API_KEY\s*=\s*["']?(sk-|<|your)/i);
    expect(setup.check.code).toContain('[name for name in NAMES if os.environ.get(name)]');
    expect(setup.check.code).not.toMatch(/print\([^)]*environ/);
    for (const steps of [setup.fresh, setup.existing]) {
      const titles = steps.map((s) => s.title);
      expect(titles.indexOf('Set a spending limit before the first call')).toBeLessThan(titles.indexOf('Put the key in an environment variable'));
      expect(titles).toContain('Decide what never goes into a prompt');
    }
    expect(setup.goal).toContain('Never ask me for the key itself');
    expect(setupHelpPrompt('unix', 'fresh', setup.check.code, setup.goal)).toContain('Never ask me for the key itself');
  });

  it('offers a way with no key and no card, and calls its two paths by their own names', () => {
    expect(setup.fresh[0]!.detail).toContain('no key');
    expect(setup.paths).toEqual({ fresh: 'First access', existing: 'I already have a key' });
  });
});

describe('the caravan’s Embers', () => {
  const cards = kit.embers!.cards;

  it('lights twelve cards, each on a World 02 check that exists and a real point of its room, once each', () => {
    expect(cards).toHaveLength(12);
    expect(new Set(cards.map((c) => `${c.node}/${c.check}`)).size).toBe(12);
    for (const c of cards) {
      expect(c.node, c.id).toMatch(/^w2-/);
      expect(interiorOf(c.node)?.points.some((p) => p.id === c.point), c.id).toBe(true);
    }
  });

  it('starts from the weakest World 02 mark, and leaves the optional well out until it has evidence', () => {
    const j = run(opened(), mark('block', 'notYet', 'w2-trial'), mark('limit', 'strong', 'w2-camp'));
    const order = reviewOrder(J, fold(J, j), kit.embers!).map((c) => c.card.id);
    expect(order[0]).toBe('block');
    expect(order.at(-1)).toBe('xor');
    expect(order).not.toContain('two-phases');
    expect(order).toHaveLength(11);
  });

  it('asks the tutor about World 2, as the grove asks about World 1', () => {
    const ours = emberReviewPrompt([cards[0]!.q], kit.embers!.subject);
    expect(ours).toContain('reviewing World 2 of my Machine Learning journey');
    expect(ours).not.toContain('World 1');
    expect(emberReviewPrompt([], STUDY_KITS['w2-camp']!.embers!.subject)).toContain('a round of questions on World 1');
  });
});

describe('the caravan’s prompts', () => {
  it('the lesson and each part’s review carry the rules: cost first, no key, no facts from memory, trials and an interval', () => {
    const t = lessonPrompt(caravan, 'W3', currentStep(caravan, undefined), ASSISTANTS[0]!, null, kit.tutor);
    for (const k of ['Rules for this place:', 'predict the tokens and the cost', 'never let me paste one', 'from memory: ask me to open', 'the number of trials and an interval']) expect(t, k).toContain(k);
    for (const c of caravan.checks!.filter((x) => x.part)) expect(partReviewPrompt(caravan, c, kit.tutor), c.id).toContain(`"${c.part}"`);
  });

  it('the widgets’ two prompts carry the learner’s profile, never hand over answers, and quote nothing about a provider from memory', () => {
    for (const t of [diceRugPrompt(), tollScalePrompt()]) {
      expect(t).toContain(LEARNER.profile);
      expect(t).toContain('Never give me the answer before I have tried');
      expect(t).toContain('never give me code to copy');
      expect(t.endsWith('Start with the first question.')).toBe(true);
    }
    expect(diceRugPrompt()).toContain('the page of its documentation');
    expect(tollScalePrompt()).toContain('Do not quote a real price or a real window from memory');
  });

  it('both widgets cite the place’s own resources', () => {
    const own = caravan.resources.map((r) => r.url);
    expect(own).toContain(kit.dice!.reference.url);
    expect(own).toContain(kit.toll!.reference.url);
  });
});
