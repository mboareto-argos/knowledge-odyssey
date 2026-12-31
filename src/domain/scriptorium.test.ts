import { describe, expect, it } from 'vitest';

import { ASSISTANTS } from '../content/assistants';
import { ACTIVITY_XP, type RubricLevel } from '../content/balance';
import { JOURNEY } from '../content/journey';
import { LEARNER } from '../content/learner';
import { STUDY_KITS, StudyKitSchema } from '../content/studyKits';
import { joinParts } from './evidence';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal } from './journal';
import { nodeState } from './progress';
import { courierWindowPrompt, currentStep, lessonPrompt, partReviewPrompt, proofDeskPrompt, setupHelpPrompt, stencilPressPrompt } from './prompts';
import { route, unknownSources } from './readiness';

/** The Scriptorium's content (ADR 0038): two steps in two parts each, its checks, its kit and its prompts. */
const J = JOURNEY;
const hall = J.nodes.find((n) => n.id === 'w3-scriptorium')!;
const kit = STUDY_KITS['w3-scriptorium']!;
const GUIDED = ['Part 1 — The test set', 'Part 2 — The prompt log'];
const ALONE = ['Part 1 — The form', 'Part 2 — The errands'];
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
const beforeCaravan = () =>
  run(EMPTY_JOURNAL, ...['w1-camp', 'w1-library', 'w1-observatory', 'w1-cottage', 'w1-yard'].flatMap(all), fight('w1-guardian'), ...['w2-camp', 'w2-shrine', 'w2-tree', 'w2-hut', 'w2-trial'].flatMap(all), fight('w2-hydra'));
const opened = () => run(beforeCaravan(), ...all('w3-camp'));
const mark = (check: string, level: RubricLevel, node = 'w3-scriptorium'): Command => ({ type: 'markCheck', node, check, level });
const advice = (j: Journal, opts?: { warmup?: boolean }) => Object.fromEntries(route(J, fold(J, j), kit, opts).map((s) => [s.unit.id, s]));

describe('the scriptorium’s node', () => {
  it('keeps its kind, activities, weeks and XP, and opens after the Caravan Rest', () => {
    expect(hall.kind).toBe('main');
    expect(hall.weeks).toBe(1.5);
    expect(hall.steps.map((s) => s.activity)).toEqual(['guidedExercise', 'independentExercise', 'explainWithoutNotes', 'englishPractice']);
    expect(nodeState(J, fold(J, beforeCaravan()).progress, 'w3-scriptorium')).toBe('locked');
    expect(nodeState(J, fold(J, opened()).progress, 'w3-scriptorium')).toBe('available');
    const before = fold(J, opened()).xp;
    expect(fold(J, run(opened(), ...all('w3-scriptorium'))).xp - before).toBe(hall.steps.reduce((sum, s) => sum + ACTIVITY_XP[s.activity], 0));
  });

  it('seals half of the examples, forbids client data, and keeps the attack at home; it names no provider and no price', () => {
    const [guided, alone] = [hall.steps[0]!.task, hall.steps[1]!.task];
    for (const k of ['20 to work with and 20 sealed', 'at least 4 must lack', 'Before the first prompt, write the rule', 'estimate the tokens and the cost first', 'how many it broke', 'open the sealed half once', '95% interval', 'stripped of anything that identifies', 'Never record a key']) expect(guided, k).toContain(k);
    for (const k of ['validate it again in your own code', 'accepts null', 'Validate every argument before you run anything', 'a limit on the attempts and on the rounds', 'hidden instruction that you planted', 'Attack only your own code']) expect(alone, k).toContain(k);
    expect(JSON.stringify([hall.steps, hall.checks])).not.toMatch(/OpenAI|Anthropic|Claude|GPT-\d|Gemini|\$\d|invoice|ticket/i);
    // Six versions on 20 examples and one run on the sealed half.
    expect(6 * 20 + 20).toBe(140);
    expect(guided).toContain('140 calls');
  });

  it('has four resources, each with a kind and a note, and two labelled parts in each exercise', () => {
    expect(hall.resources).toHaveLength(4);
    expect(hall.resources.every((r) => r.note && r.kind)).toBe(true);
    const of = (activity: string) => hall.checks!.filter((c) => c.activity === activity).flatMap((c) => c.part ?? []);
    expect(of('guidedExercise')).toEqual(GUIDED);
    expect(of('independentExercise')).toEqual(ALONE);
  });

  it('refuses a mark on a part not written, and marks earn nothing', () => {
    const partial = run(opened(), { type: 'record', node: 'w3-scriptorium', activity: 'guidedExercise', evidence: parts([GUIDED[0]!]) });
    expect(apply(J, partial, mark('test-set', 'meets'), now()).ok).toBe(true);
    expect(apply(J, partial, mark('prompt-log', 'meets'), now())).toMatchObject({ ok: false, error: expect.stringContaining(GUIDED[1]!) });
    let j = run(opened(), ...all('w3-scriptorium'));
    const before = fold(J, j).xp;
    j = run(j, ...hall.checks!.map((c) => mark(c.id, 'strong')));
    expect(fold(J, j).xp).toBe(before);
  });
});

describe('the scriptorium’s adaptive route', () => {
  it('has eight units over the steps, real sources, and every prerequisite read by one', () => {
    expect(StudyKitSchema.safeParse(kit).success).toBe(true);
    expect(unknownSources(J, kit)).toEqual([]);
    expect(kit.units!.map((u) => u.id)).toEqual(['what-counts-as-right', 'an-instruction-and-its-reasons', 'better-or-lucky', 'the-form', 'the-errand', 'when-the-errand-fails', 'whose-words-are-these', 'it-only-asks']);
    for (const u of kit.units!) expect(hall.steps.some((s) => s.activity === u.step), u.id).toBe(true);
    const needs = new Set(kit.units!.flatMap((u) => u.needs));
    expect(kit.prerequisites!.map((p) => p.id).filter((id) => !needs.has(id))).toEqual([]);
  });

  it('a weak dice check sends the form back to the Dice Rug; the warm-up skims only what is right, and better or lucky', () => {
    const weak = advice(run(opened(), mark('dice', 'notYet', 'w3-camp')))['the-form']!;
    expect(weak.advice).toBe('reinforce');
    expect(weak.extra).toContain('Dice Rug');
    const [base, warm] = [advice(opened()), advice(opened(), { warmup: true })];
    expect(Object.values(base).map((s) => s.advice)).not.toContain('skim');
    expect(Object.keys(warm).filter((id) => warm[id]!.advice !== base[id]!.advice)).toEqual(['what-counts-as-right', 'better-or-lucky']);
  });

  it('the units’ sums hold', () => {
    const text = (id: string) => kit.units!.find((u) => u.id === id)!.text;
    const choose = (n: number, k: number): number => (k === 0 ? 1 : (choose(n, k - 1) * (n - k + 1)) / k);
    const atMost = (k: number, n: number, p: number) => Array.from({ length: k + 1 }, (_, i) => choose(n, i) * p ** i * (1 - p) ** (n - i)).reduce((x, y) => x + y, 0);
    // Two equal versions: a split at least as uneven as this one, either way.
    const split = (fixed: number, broke: number) => Math.min(1, 2 * atMost(Math.min(fixed, broke), fixed + broke, 0.5));
    expect(14 + 5 - 2).toBe(17);
    expect(split(5, 2)).toBeCloseTo(0.453, 3);
    expect(split(6, 0)).toBeCloseTo(0.031, 3);
    expect(text('better-or-lucky')).toContain('45% of the time');
    // The best of ten at 70%, on 20 examples: the sum of P(best > k).
    const best = Array.from({ length: 20 }, (_, k) => 1 - atMost(k, 20, 0.7) ** 10).reduce((a, b) => a + b, 0) / 20;
    expect(best).toBeCloseTo(0.85, 2);
    // Clopper–Pearson for 17 of 20.
    expect(1 - atMost(16, 20, 0.621)).toBeCloseTo(0.025, 3);
    expect(atMost(17, 20, 0.968)).toBeCloseTo(0.025, 3);
    expect(text('better-or-lucky')).toContain('from 62% to 97%');
    expect(0.2 ** 3).toBeCloseTo(0.008, 10);
    expect(text('when-the-errand-fails')).toContain('0.8% of failures');
    expect((0.95 ** 10).toFixed(2)).toBe('0.60');
  });
});

describe('the scriptorium’s kit', () => {
  const setup = kit.setup!;

  it('its cell calls no model, reads no key, leaves the seal alone, and shows a valid lie', () => {
    const code = setup.check.code;
    expect(code).not.toMatch(/environ|API_KEY|urllib|requests|http/);
    expect(code).not.toMatch(/open\(|read_text/);
    expect(code).toContain('"a lie": {"sender": "Livia", "city": "Paris"}');
    expect(setup.check.expected).toContain('a lie valid');
    expect(setup.goal).toContain('never ask me to show you the sealed file');
    expect(setupHelpPrompt('unix', 'fresh', code, setup.goal)).toContain('Never ask me for an API key');
  });

  it('never empties a file that is already there', () => {
    const { unix, powershell, cmd } = setup.fresh.find((s) => s.title.includes('three files'))!.commands;
    expect(unix).toContain('touch');
    expect(powershell).toContain('-not (Test-Path');
    expect(cmd).toContain('if not exist scriptorium\\%f');
    expect(setup.existing[0]!.title).toContain('Seal a half');
  });
});

describe('the scriptorium’s prompts', () => {
  it('the lesson and each part’s review ask for the rule first, never write the prompt, and quote no provider from memory', () => {
    const t = lessonPrompt(hall, 'W3', currentStep(hall, undefined), ASSISTANTS[0]!, null, kit.tutor);
    for (const k of ['Rules for this place:', 'the rule that decides whether an answer is right', 'Do not write or rewrite the prompt for me', 'how many it broke', 'real client data', 'from memory: ask me to open']) expect(t, k).toContain(k);
    for (const c of hall.checks!.filter((x) => x.part)) expect(partReviewPrompt(hall, c, kit.tutor), c.id).toContain(`"${c.part}"`);
  });

  it('the widgets’ three prompts carry the learner’s profile, never hand over answers, and quote no provider from memory', () => {
    for (const t of [proofDeskPrompt(), stencilPressPrompt(), courierWindowPrompt()]) {
      expect(t).toContain(LEARNER.profile);
      expect(t).toContain('Never give me the answer before I have tried');
      expect(t).toContain('never give me code or a prompt to copy');
      expect(t).toContain('from memory');
      expect(t.endsWith('Start with the first question.')).toBe(true);
    }
    expect(courierWindowPrompt()).toContain('Keep every attack inside this invented assistant');
  });

  it('the widgets cite the place’s own resources', () => {
    const own = hall.resources.map((r) => r.url);
    for (const w of [kit.drafts!, kit.stencil!, kit.courier!]) expect(own).toContain(w.reference.url);
  });
});
