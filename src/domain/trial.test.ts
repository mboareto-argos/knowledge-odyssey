import { describe, expect, it } from 'vitest';

import { ACTIVITY_XP, type RubricLevel } from '../content/balance';
import { ASSISTANTS } from '../content/assistants';
import { JOURNEY } from '../content/journey';
import { LEARNER } from '../content/learner';
import { commandFor, STUDY_KITS, StudyKitSchema } from '../content/studyKits';
import { TRIAL_DATA } from '../content/trialData.data';
import { trialData } from '../../scripts/trial-data';
import { concat } from './attention';
import { joinParts } from './evidence';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal } from './journal';
import { currentStep, fourTotemsPrompt, gazingCirclePrompt, lessonPrompt, partReviewPrompt } from './prompts';
import { guardianReadiness, route } from './readiness';

/** The Trial of Attention's content (ADR 0034): the project in five parts, its checks, its kit, “Ready for the Titan?” and the widgets’ data. */
const J = JOURNEY;
const trial = J.nodes.find((n) => n.id === 'w2-trial')!;
const kit = STUDY_KITS['w2-trial']!;
const PARTS = ['Part 1 — Attention by hand', 'Part 2 — Heads and the mask', 'Part 3 — The block', 'Part 4 — A character-level mini-GPT', 'Part 5 — Reading and breaking it'];
const LONG = 'Thirty characters at the very least, with numbers: 0.42.';

let clock = Date.UTC(2026, 11, 21);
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
/** Every step of a place recorded, its parts labelled where its checks ask for them. */
const all = (id: string): Command[] => {
  const n = J.nodes.find((x) => x.id === id)!;
  return [...n.activities.required, ...n.activities.mastery].map((activity) => {
    const names = (n.checks ?? []).filter((c) => c.activity === activity && c.part).map((c) => c.part!);
    return { type: 'record', node: id, activity, evidence: names.length ? parts(names) : LONG };
  });
};

/** World 01 done, the Guardian defeated, and World 02 up to the tree and the hut recorded: the trial is open. */
const opened = () => {
  const boss = J.nodes.find((n) => n.id === 'w1-guardian')!;
  const scores = Object.fromEntries(boss.rubric!.map((c) => [c.id, 'meets' as const]));
  const notes = Object.fromEntries(boss.rubric!.map((c) => [c.id, LONG]));
  return run(
    EMPTY_JOURNAL,
    ...['w1-camp', 'w1-library', 'w1-observatory', 'w1-cottage', 'w1-yard'].flatMap(all),
    { type: 'fightBoss', node: 'w1-guardian', scores, notes },
    ...['w2-camp', 'w2-shrine', 'w2-tree', 'w2-hut'].flatMap(all),
  );
};
const record = (activity: 'practicalChallenge' | 'englishPresentation', evidence: string): Command => ({ type: 'record', node: 'w2-trial', activity, evidence });
const mark = (check: string, level: RubricLevel = 'meets', node = 'w2-trial'): Command => ({ type: 'markCheck', node, check, level });
const advice = (j: Journal, opts?: { warmup?: boolean }) => Object.fromEntries(route(J, fold(J, j), kit, opts).map((s) => [s.unit.id, s]));

describe('the trial’s node', () => {
  it('keeps its kind, requirements, activities, weeks and XP: the challenge after the tree and the hut, required by the Titan', () => {
    expect(trial.kind).toBe('challenge');
    expect([...trial.requires].sort()).toEqual(['w2-hut', 'w2-tree']);
    expect(J.nodes.find((n) => n.id === 'w2-hydra')!.requires).toContain('w2-trial');
    expect(trial.weeks).toBe(2);
    expect(trial.steps.map((s) => s.activity)).toEqual(['practicalChallenge', 'englishPresentation']);
    expect(trial.steps.reduce((t, s) => t + ACTIVITY_XP[s.activity], 0)).toBe(60);
  });

  it('has the six checks of the proposal: five parts for the project, the presentation on its own', () => {
    expect(trial.checks!.map((c) => [c.id, c.activity, c.part ?? null])).toEqual([
      ['attention', 'practicalChallenge', PARTS[0]],
      ['heads', 'practicalChallenge', PARTS[1]],
      ['block', 'practicalChallenge', PARTS[2]],
      ['mini-gpt', 'practicalChallenge', PARTS[3]],
      ['reading', 'practicalChallenge', PARTS[4]],
      ['presentation', 'englishPresentation', null],
    ]);
  });

  it('names the check against PyTorch, the corpus, the causality test and the ablation', () => {
    const steps = Object.fromEntries(trial.steps.map((s) => [s.activity, s.task]));
    for (const k of ['without nn.MultiheadAttention', 'tiny Shakespeare', '(1) Attention by hand', '(2) Heads and the mask', '(3) The block', '(4) A character-level mini-GPT', '(5) Reading and breaking it', 'scaled_dot_product_attention', 'under 1e-5', 'the owl saw it', 'causality test', 'ln(vocabulary size)', '90/10', 'same budget, seed and split'])
      expect(steps.practicalChallenge).toContain(k);
    expect(steps.englishPresentation).toContain('Part 5 ablation');
    expect(trial.completion).toContain('five parts');
  });

  it('has the four approved resources: the lecture and its code instead of nanoGPT, D2L by section title, the paper left to the Titan', () => {
    expect(trial.resources.map((r) => r.url)).toEqual([
      'https://www.youtube.com/watch?v=kCc8FmEb1nY',
      'https://github.com/karpathy/ng-video-lecture',
      'https://d2l.ai/chapter_attention-mechanisms-and-transformers/index.html',
      'https://jalammar.github.io/illustrated-transformer/',
    ]);
    expect(trial.resources[1]!.note).toContain('gpt.py');
    for (const t of ['Queries, Keys, and Values', 'Attention Scoring and Masking', 'Self-Attention and Multiple Heads', 'Positional Information', 'The Transformer Block']) expect(trial.resources[2]!.note).toContain(t);
    expect(trial.resources.every((r) => r.note)).toBe(true);
    expect(JSON.stringify(J.nodes)).not.toContain('nanoGPT');
    expect(J.nodes.find((n) => n.id === 'w2-hydra')!.resources.map((r) => r.url)).toContain('https://arxiv.org/abs/1706.03762');
  });
});

describe('a trial check with a part, in the journal', () => {
  it('is marked when its part is there, and refused when it is missing', () => {
    const j = run(opened(), record('practicalChallenge', parts(PARTS.slice(0, 4))));
    for (const c of ['attention', 'heads', 'block', 'mini-gpt']) expect(apply(J, j, mark(c), now()).ok, c).toBe(true);
    expect(apply(J, j, mark('reading'), now())).toMatchObject({ ok: false, error: expect.stringContaining('Part 5 — Reading and breaking it') });
  });

  it('marks earn nothing: the trial still pays 60 XP', () => {
    let j = run(opened(), record('practicalChallenge', parts(PARTS)), record('englishPresentation', LONG));
    const before = fold(J, j);
    j = run(j, ...trial.checks!.map((c) => mark(c.id, 'strong')));
    const after = fold(J, j);
    expect(after.xp).toBe(before.xp);
    expect(after.records['w2-trial']!.xp).toBe(60);
    expect(Object.keys(after.records['w2-trial']!.checks)).toHaveLength(6);
  });
});

describe('the trial’s adaptive route', () => {
  it('has ten units over both steps, and every prerequisite is read by one', () => {
    expect(kit.units!.map((u) => [u.id, u.step])).toEqual([
      ['tokens-in', 'practicalChallenge'],
      ['asking-and-announcing', 'practicalChallenge'],
      ['scale-then-softmax', 'practicalChallenge'],
      ['only-the-past', 'practicalChallenge'],
      ['many-heads', 'practicalChallenge'],
      ['order', 'practicalChallenge'],
      ['the-block', 'practicalChallenge'],
      ['train-it', 'practicalChallenge'],
      ['read-and-break', 'practicalChallenge'],
      ['present-the-block', 'englishPresentation'],
    ]);
    const needs = new Set(kit.units!.flatMap((u) => u.needs ?? []));
    expect(kit.prerequisites!.map((p) => p.id)).toEqual(['table', 'dot', 'softmax', 'matmul', 'norm', 'autograd', 'loop', 'optimisers', 'english']);
    expect(kit.prerequisites!.map((p) => p.id).filter((id) => !needs.has(id))).toEqual([]);
  });

  it('the Silver warm-up skims only the unit on tokens in', () => {
    const j = opened();
    const base = advice(j);
    const warm = advice(j, { warmup: true });
    expect(Object.keys(warm).filter((id) => warm[id]!.advice !== base[id]!.advice)).toEqual(['tokens-in']);
    expect(warm['tokens-in']!.advice).toBe('skim');
    expect(kit.warmup!.questions).toHaveLength(5);
  });

  it('a weak softmax at the tree reinforces the scale with a softmax by hand', () => {
    const j = run(opened(), mark('by-hand', 'notYet', 'w2-tree'));
    const step = advice(j)['scale-then-softmax']!;
    expect(step.advice).toBe('reinforce');
    expect(step.extra).toContain('softmax(0, 2) = (0.119, 0.881)');
  });

  it('a weak embedding table at the hut sends the tokens back to the Spore Field', () => {
    const j = run(opened(), mark('embeddings', 'notYet', 'w2-hut'), mark('pipeline', 'notYet', 'w2-hut'));
    const step = advice(j)['tokens-in']!;
    expect(step.advice).toBe('reinforce');
    expect(step.extra).toContain('Spore Field');
  });

  it('the units hold the proposal’s numbers', () => {
    const text = (id: string) => kit.units!.find((u) => u.id === id)!.text;
    expect(text('asking-and-announcing')).toContain('(0, 4, 0, 0)');
    expect(text('scale-then-softmax')).toContain('0.096, 0.711, 0.096 and 0.096');
    expect(text('scale-then-softmax')).toContain('0.948');
    expect(text('only-the-past')).toContain('0.881');
    expect(text('only-the-past')).toContain('0.787');
    expect(text('order')).toContain('(2.845, 0.385)');
    expect(text('train-it')).toContain('824,897');
    expect(text('train-it')).toContain('10,788,929');
    expect(text('train-it')).toContain('1,003,854');
    expect(text('train-it')).toContain('from 4.36 to about 1.54');
    // The softmax of the scaled row, and the unscaled one.
    const soft = (r: number[]) => r.map((x) => Math.exp(x) / r.reduce((t, y) => t + Math.exp(y), 0));
    expect(soft([0, 2, 0, 0]).map((x) => x.toFixed(3))).toEqual(['0.096', '0.711', '0.096', '0.096']);
    expect(soft([0, 4, 0, 0])[1]!.toFixed(3)).toBe('0.948');
    expect(soft([4, 0].map((x) => x / 2))[0]!.toFixed(3)).toBe('0.881');
    expect(soft([0, 4, 0].map((x) => x / 2))[1]!.toFixed(3)).toBe('0.787');
    // The output of “it”: 0.711·(4, 0) + 0.096·(0, 4).
    const w = soft([0, 2, 0, 0]);
    expect([4 * w[1]!, 4 * w[2]!].map((x) => x.toFixed(3))).toEqual(['2.845', '0.385']);
    // The parameter counts: the lecture's gpt.py and the small CPU configuration.
    const params = (V: number, T: number, C: number, L: number) => V * C + T * C + L * (4 * C * C + C + 8 * C * C + 5 * C + 4 * C) + 2 * C + C * V + V;
    expect(params(65, 256, 384, 6)).toBe(10_788_929);
    expect(params(65, 128, 128, 4)).toBe(824_897);
    expect(Math.log(65).toFixed(2)).toBe('4.17');
  });
});

describe('the trial’s kit', () => {
  const setup = kit.setup!;

  it('installs nothing: PyTorch came with the tree, and a fresh start is sent there', () => {
    const commands = [...setup.fresh, ...setup.existing].flatMap((s) => Object.values(s.commands)).join('\n');
    expect(commands).not.toContain('pip install');
    expect(setup.fresh[0]!.title).toContain('Great Neuron Tree');
    expect(commandFor(setup.existing.find((s) => s.title.startsWith('See whether'))!, 'unix')).toBe('python -m pip show torch numpy');
  });

  it('proves the kit with PyTorch’s causal attention and the whole corpus', () => {
    expect(setup.check.code).toContain('F.scaled_dot_product_attention(q, k, v, is_causal=True)');
    expect(setup.check.code).toContain('# expected: True');
    expect(setup.check.code).toContain('https://raw.githubusercontent.com/karpathy/ng-video-lecture/master/input.txt');
    expect(setup.check.code).toContain('# expected: 1115394 65');
    expect(setup.check.expected).toContain('1115394 65');
  });
});

describe('Ready for the Titan?', () => {
  const map = kit.guardian!;

  it('maps every criterion of the Titan’s rubric to World 02 checks, and is the Titan’s own map, each criterion prepared at a point of its hollow (ADR 0036)', () => {
    const hydra = J.nodes.find((n) => n.id === 'w2-hydra')!;
    expect(map.boss).toBe('w2-hydra');
    expect(map.title).toBe('Ready for the Titan?');
    expect(map.criteria.map((c) => c.id)).toEqual(hydra.rubric!.map((r) => r.id));
    expect(map).toEqual(STUDY_KITS['w2-hydra']!.guardian);
    for (const c of map.criteria) for (const x of c.checks) expect(x.node.startsWith('w2-'), `${c.id} ${x.node}`).toBe(true);
    expect(map.note).toContain('no requirement and no XP');
  });

  it('reads the trial’s own checks as they are marked', () => {
    let list = guardianReadiness(J, fold(J, opened()), map);
    const line = (id: string, check: string) => list.find((c) => c.id === id)!.lines.find((x) => x.node === 'w2-trial' && x.check === check)!;
    expect(line('implement', 'block').state).toBe('none');
    const j = run(opened(), record('practicalChallenge', parts(PARTS)), mark('block', 'strong'));
    list = guardianReadiness(J, fold(J, j), map);
    expect(line('implement', 'block').state).toBe('strong');
    expect(line('analyse', 'reading').state).toBe('unmarked');
  });
});

describe('the trial’s prompts', () => {
  const [chatgpt] = ASSISTANTS;

  it('the lesson carries the tutor rules: shapes first, a prediction, the check against PyTorch, a fair comparison', () => {
    const t = lessonPrompt(trial, 'W2', currentStep(trial, undefined), chatgpt!, null, kit.tutor);
    expect(t).toContain('Rules for this place:');
    expect(t).toContain('shape of every tensor');
    expect(t).toContain('Which stone does it look at?');
    expect(t).toContain('scaled_dot_product_attention');
    expect(t).toContain('same budget, the same seed and the same split');
  });

  it('a part review works for each of the five parts', () => {
    for (const c of trial.checks!.filter((x) => x.part)) {
      const t = partReviewPrompt(trial, c, kit.tutor);
      expect(t, c.id).toContain(`"${c.part}"`);
      expect(t.endsWith('Wait for me to paste the part.')).toBe(true);
    }
  });

  it('the widgets’ two prompts carry the learner’s profile, never hand over answers, and end on what to do first', () => {
    const [circle, totems] = [gazingCirclePrompt(), fourTotemsPrompt()];
    for (const t of [circle, totems]) {
      expect(t).toContain(LEARNER.profile);
      expect(t).toContain('Never give me the answer before I have tried');
      expect(t).toContain('never give me code to copy');
      expect(t.endsWith('Start with the first question.')).toBe(true);
    }
    expect(circle).toContain('why the mask goes before the softmax');
    expect(totems).toContain('(B, h, T, d)');
    expect(totems).toContain('without positions');
  });
});

describe('the trial’s widgets (stage 3)', () => {
  const [noun, verb] = TRIAL_DATA.heads as [(typeof TRIAL_DATA.heads)[0], (typeof TRIAL_DATA.heads)[0]];
  const three = (r: readonly number[]) => r.map((x) => Number(x.toFixed(3)));

  it('the Gazing Circle and the Four Totems show the generator’s data, station by station', () => {
    expect(kit.circle!.stations.map((x) => x.id)).toEqual(['scores', 'scale', 'mask', 'mix']);
    expect(kit.totems!.stations.map((x) => x.id)).toEqual(['heads', 'order', 'shapes']);
    expect(kit.circle!.data).toBe(TRIAL_DATA);
    expect(kit.totems!.data).toBe(TRIAL_DATA);
    expect(StudyKitSchema.safeParse(kit).success).toBe(true);
    expect(StudyKitSchema.safeParse({ ...kit, circle: { ...kit.circle!, data: { ...TRIAL_DATA, k: [] } } }).success).toBe(false);
  });

  it('the data file is what scripts/trial-data.ts writes', () => {
    expect(JSON.parse(JSON.stringify(trialData()))).toEqual(TRIAL_DATA);
  });

  it('one head holds the proposal’s numbers: the scores, both softmaxes, the mask and the mix', () => {
    expect(noun.scores[3]).toEqual([0, 4, 0, 0]);
    expect(three(noun.open.weights[3]!)).toEqual([0.096, 0.711, 0.096, 0.096]);
    expect(three(noun.open.unscaled[3]!)[1]).toBe(0.948);
    expect(noun.causal.weights[0]).toEqual([1, 0, 0, 0]);
    expect(three(noun.causal.weights[1]!)[0]).toBe(0.881);
    expect(three(noun.causal.weights[2]!)).toEqual([0.107, 0.787, 0.107, 0]);
    expect(three(noun.causal.out[3]!)).toEqual([2.845, 0.385]);
  });

  it('the second head brings back the verb, and side by side “it” carries both', () => {
    expect(three(verb.causal.out[3]!)).toEqual([0.385, 2.845]);
    expect(three(concat([noun.causal.out, verb.causal.out])[3]!)).toEqual([2.845, 0.385, 0.385, 2.845]);
  });

  it('two orders give “it” the same output until positions are added', () => {
    const [a, b] = TRIAL_DATA.order.cases as [(typeof TRIAL_DATA.order.cases)[0], (typeof TRIAL_DATA.order.cases)[0]];
    expect([...a.tokens].sort()).toEqual([...b.tokens].sort());
    expect(a.plain.out).toEqual(b.plain.out);
    expect([three(a.placed.out), three(b.placed.out)]).toEqual([[2.785, 0.21], [1.04, 1.657]]);
  });

  it('the scale’s table climbs without √d and holds with it, and the counts are the units’', () => {
    const { rows } = TRIAL_DATA.scale;
    expect(rows.map((r) => r.d)).toEqual([4, 16, 64, 256]);
    for (const [i, r] of rows.entries()) {
      if (i) expect(r.raw).toBeGreaterThan(rows[i - 1]!.raw);
      expect(r.scaled).toBeCloseTo(0.35, 1);
    }
    expect(TRIAL_DATA.configs.map((c) => c.total)).toEqual([824_897, 10_788_929]);
  });

  it('the texts say what holds only without a mask', () => {
    expect(kit.units!.find((u) => u.id === 'order')!.text).toContain('no mask and no positions');
    expect(kit.totems!.text.mask).toContain('leaks a little order');
    expect(kit.circle!.text.names).toContain('have no names');
  });
});
