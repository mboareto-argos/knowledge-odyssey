import { describe, expect, it } from 'vitest';

import { ACTIVITY_XP, type ActivityKind, type RubricLevel } from '../content/balance';
import { ASSISTANTS } from '../content/assistants';
import { JOURNEY } from '../content/journey';
import { LEARNER } from '../content/learner';
import { HUT_DATA } from '../content/hutData.data';
import { commandFor, STUDY_KITS, StudyKitSchema } from '../content/studyKits';
import { hutData } from '../../scripts/hut-data';
import { joinParts } from './evidence';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal } from './journal';
import { currentStep, lessonPrompt, mergeLoomPrompt, partReviewPrompt, setupHelpPrompt, sporeFieldPrompt } from './prompts';
import { route } from './readiness';

/** The Hermit's Toadstool's content (ADR 0033, stage 2): the guided step in three parts, its checks, its kit and the tiktoken setup. */
const J = JOURNEY;
const hut = J.nodes.find((n) => n.id === 'w2-hut')!;
const kit = STUDY_KITS['w2-hut']!;
const GUIDED = ['Part 1 — Your own BPE', 'Part 2 — Against a production tokenizer', 'Part 3 — A space of meaning'];
const GROVE_PARTS = ['Part 1 — World 1 from memory', 'Part 2 — The perceptron rule', 'Part 3 — XOR, and why'];
const SHRINE_PARTS = ['Part 1 — The forward pass', 'Part 2 — Four activations', 'Part 3 — Saturation and dead units'];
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
const all = (id: string): Command[] => {
  const n = J.nodes.find((x) => x.id === id)!;
  return [...n.activities.required, ...n.activities.mastery].map((activity) => ({ type: 'record', node: id, activity, evidence: LONG }));
};
const parts = (names: string[]) => joinParts(names, Object.fromEntries(names.map((p) => [p, LONG])));

/** World 01 done, the Guardian defeated, the grove and the shrine recorded: the hut is open, and the tree has not been visited. */
const opened = () => {
  const boss = J.nodes.find((n) => n.id === 'w1-guardian')!;
  const scores = Object.fromEntries(boss.rubric!.map((c) => [c.id, 'meets' as const]));
  const notes = Object.fromEntries(boss.rubric!.map((c) => [c.id, LONG]));
  return run(
    EMPTY_JOURNAL,
    ...['w1-camp', 'w1-library', 'w1-observatory', 'w1-cottage', 'w1-yard'].flatMap(all),
    { type: 'fightBoss', node: 'w1-guardian', scores, notes },
    { type: 'record', node: 'w2-camp', activity: 'activeReview', evidence: parts(GROVE_PARTS) },
    { type: 'record', node: 'w2-shrine', activity: 'guidedExercise', evidence: LONG },
    { type: 'record', node: 'w2-shrine', activity: 'independentExercise', evidence: parts(SHRINE_PARTS) },
  );
};
const record = (activity: ActivityKind, evidence: string): Command => ({ type: 'record', node: 'w2-hut', activity, evidence });
const mark = (check: string, level: RubricLevel = 'meets'): Command => ({ type: 'markCheck', node: 'w2-hut', check, level });
const advice = (j: Journal, opts?: { warmup?: boolean }) => Object.fromEntries(route(J, fold(J, j), kit, opts).map((s) => [s.unit.id, s]));

describe('the hut’s node', () => {
  it('keeps its kind, requirement, activities, weeks and XP: a side place opened by the shrine, and required before the trial', () => {
    expect(hut.kind).toBe('side');
    expect(hut.requires).toEqual(['w2-shrine']);
    expect(J.nodes.find((n) => n.id === 'w2-trial')!.requires).toContain('w2-hut');
    expect(hut.weeks).toBe(1);
    expect(hut.steps.map((s) => s.activity)).toEqual(['guidedExercise', 'activeReview', 'englishPractice']);
    expect(hut.steps.map((s) => s.title)).toEqual(['Build a tokenizer', 'Recall the pipeline', 'Listen and summarise']);
    expect(hut.steps.reduce((t, s) => t + ACTIVITY_XP[s.activity], 0)).toBe(50);
  });

  it('has the five checks of the proposal: three parts for the guided step, none for the rest', () => {
    expect(hut.checks!.map((c) => [c.id, c.activity, c.part ?? null])).toEqual([
      ['bpe', 'guidedExercise', GUIDED[0]],
      ['production', 'guidedExercise', GUIDED[1]],
      ['embeddings', 'guidedExercise', GUIDED[2]],
      ['pipeline', 'activeReview', null],
      ['summary', 'englishPractice', null],
    ]);
  });

  it('names the production tokenizer, the GloVe vectors read with NumPy, and one section of the video', () => {
    const steps = Object.fromEntries(hut.steps.map((s) => [s.activity, s.task]));
    expect(steps.guidedExercise).toMatch(/^Record three labelled parts\./);
    for (const k of ['(1) Your own BPE', '(2) Against a production tokenizer', '(3) A space of meaning', 'decode(encode(t)) == t', "tiktoken's o200k_base", 'tokens per word', 'GloVe', 'with NumPy', "'Word Similarity and Analogy'", 'own words out']) expect(steps.guidedExercise).toContain(k);
    expect(steps.guidedExercise).not.toContain('gensim');
    expect(steps.activeReview).toContain('bytes, tokens, ids, rows of the embedding table');
    expect(steps.englishPractice).toContain("'Let's build the GPT Tokenizer'");
    expect(steps.englishPractice).toContain('giving the minutes');
  });

  it('has the three approved resources, minbpe with a note, and the whole course gone', () => {
    expect(hut.resources.map((r) => r.url)).toEqual(['https://github.com/karpathy/minbpe', 'https://huggingface.co/learn/llm-course/chapter6/5', 'https://d2l.ai/chapter_natural-language-processing-pretraining/similarity-analogy.html']);
    expect(hut.resources[0]!.note).toContain('basic.py');
    expect(hut.resources[1]!.note).toContain('Training algorithm');
    expect(hut.resources[2]!.note).toContain('Applying Pretrained Word Vectors');
  });
});

describe('a hut check with a part, in the journal', () => {
  it('is marked when its part is there, and refused when it is missing', () => {
    const j = run(opened(), record('guidedExercise', parts(GUIDED.slice(0, 2))));
    expect(apply(J, j, mark('bpe'), now()).ok).toBe(true);
    expect(apply(J, j, mark('production'), now()).ok).toBe(true);
    expect(apply(J, j, mark('embeddings'), now())).toMatchObject({ ok: false, error: expect.stringContaining('Part 3 — A space of meaning') });
  });

  it('marks earn nothing: the hut still pays 50 XP', () => {
    let j = run(opened(), record('guidedExercise', parts(GUIDED)), record('activeReview', LONG), record('englishPractice', LONG));
    const before = fold(J, j);
    j = run(j, ...hut.checks!.map((c) => mark(c.id, 'strong')));
    const after = fold(J, j);
    expect(after.xp).toBe(before.xp);
    expect(after.records['w2-hut']!.xp).toBe(50);
    expect(Object.keys(after.records['w2-hut']!.checks)).toHaveLength(5);
  });
});

describe('the hut’s adaptive route', () => {
  it('has eight units over two steps, and every prerequisite is read by one', () => {
    expect(kit.units!.map((u) => [u.id, u.step])).toEqual([
      ['text-is-bytes', 'guidedExercise'],
      ['count-and-merge', 'guidedExercise'],
      ['encode-and-decode', 'guidedExercise'],
      ['split-first', 'guidedExercise'],
      ['price-of-a-language', 'guidedExercise'],
      ['the-table', 'guidedExercise'],
      ['near-and-far', 'guidedExercise'],
      ['string-to-vector', 'activeReview'],
    ]);
    const needs = new Set(kit.units!.flatMap((u) => u.needs ?? []));
    expect(kit.prerequisites!.map((p) => p.id)).toEqual(['numpy', 'matmul', 'similarity']);
    expect(kit.prerequisites!.map((p) => p.id).filter((id) => !needs.has(id))).toEqual([]);
  });

  it('the Gold warm-up skims only the unit on near and far', () => {
    const j = opened();
    const base = advice(j);
    const warm = advice(j, { warmup: true });
    expect(Object.keys(warm).filter((id) => warm[id]!.advice !== base[id]!.advice)).toEqual(['near-and-far']);
    expect(warm['near-and-far']!.advice).toBe('skim');
  });

  it('a weak dot product at the library reinforces near and far with a cosine by hand', () => {
    const j = run(opened(), { type: 'markCheck', node: 'w1-library', check: 'similarity', level: 'notYet' });
    const step = advice(j)['near-and-far']!;
    expect(step.advice).toBe('reinforce');
    expect(step.extra).toContain('(4, 0, 1, 0)');
  });

  it('a weak forward pass at the shrine sends the table back to the Spore Field', () => {
    const j = run(opened(), { type: 'markCheck', node: 'w2-shrine', check: 'forward', level: 'notYet' }, { type: 'markCheck', node: 'w1-library', check: 'by-hand', level: 'notYet' });
    const step = advice(j)['the-table']!;
    expect(step.advice).toBe('reinforce');
    expect(step.extra).toContain('Spore Field');
  });
});

describe('the hut’s kit', () => {
  const setup = kit.setup!;

  it('adds only tiktoken to the journey’s environment: no gensim, no PyTorch', () => {
    const install = setup.fresh.find((s) => s.title.startsWith('Install tiktoken'))!;
    expect(commandFor(install, 'unix')).toBe('python -m pip install tiktoken');
    expect(commandFor(install, 'powershell')).toBe('python -m pip install tiktoken');
    const commands = [...setup.fresh, ...setup.existing].flatMap((s) => Object.values(s.commands)).join('\n');
    expect(commands).not.toMatch(/gensim|torch/);
    expect(setup.existing.map((s) => s.commands.all ?? '')).toContain('python -m pip show tiktoken numpy');
  });

  it('proves the kit with a round trip and real vectors, read with NumPy from gensim-data’s file', () => {
    expect(setup.check.code).toContain('import tiktoken');
    expect(setup.check.code).toContain('get_encoding("o200k_base")');
    expect(setup.check.code).toContain('https://github.com/RaRe-Technologies/gensim-data/releases/download/glove-wiki-gigaword-50/glove-wiki-gigaword-50.gz');
    expect(setup.check.code).not.toContain('import gensim');
    expect(setup.check.code).toContain("# expected: ['phrase', 'meaning', 'words']");
    expect(setup.check.expected).toContain('(400000, 50)');
  });

  it('its setup help asks for tiktoken, and the camp’s keeps NumPy', () => {
    const t = setupHelpPrompt('unix', 'existing', setup.check.code, setup.goal);
    expect(t).toContain('with tiktoken added');
    expect(t).toContain('o200k_base');
    const camp = STUDY_KITS['w1-camp']!.setup!;
    expect(setupHelpPrompt('unix', 'fresh', camp.check.code, camp.goal)).toContain('NumPy, JupyterLab and Matplotlib, installed');
  });
});

describe('the hut’s prompts', () => {
  const [chatgpt] = ASSISTANTS;
  it('the lesson carries the tutor rules: a prediction first, a round trip, tokens per word, the question’s words left out', () => {
    const t = lessonPrompt(hut, 'W2', currentStep(hut, undefined), chatgpt!, null, kit.tutor);
    expect(t).toContain('Rules for this place:');
    expect(t).toContain('Which pair merges next?');
    expect(t).toContain('decode(encode(t)) gives t back');
    expect(t).toContain('tokens per word');
    expect(t).toContain('question’s own words out');
  });

  it('a part review works for each of the three parts', () => {
    for (const c of hut.checks!.filter((x) => x.part)) {
      const t = partReviewPrompt(hut, c, kit.tutor);
      expect(t, c.id).toContain(`"${c.part}"`);
      expect(t.endsWith('Wait for me to paste the part.')).toBe(true);
    }
  });

  it('the widgets’ two prompts carry the learner’s profile, never hand over answers, and end on what to do first', () => {
    const [loom, field] = [mergeLoomPrompt(), sporeFieldPrompt()];
    for (const t of [loom, field]) {
      expect(t).toContain(LEARNER.profile);
      expect(t).toContain('Never give me the answer before I have tried');
      expect(t.endsWith('Start with the first question.')).toBe(true);
    }
    expect(loom).toContain('Accept no merge without its count.');
    expect(loom).toContain('never give me code to copy');
    expect(field).toContain('by cosine and by dot product');
    expect(field).toContain('dimensions have no names');
  });
});

describe('the hut’s widgets (stage 3)', () => {
  const kit = STUDY_KITS['w2-hut']!;

  it('the Merge Loom and the Spore Field show the generator’s data, station by station', () => {
    expect(kit.loom!.stations.map((x) => x.id)).toEqual(['bytes', 'merges', 'encode', 'split']);
    expect(kit.spores!.stations.map((x) => x.id)).toEqual(['lookup', 'near', 'analogy']);
    expect(kit.loom!.data).toBe(HUT_DATA.loom);
    expect(kit.spores!.data).toBe(HUT_DATA.field);
    expect(StudyKitSchema.safeParse(kit).success).toBe(true);
  });

  it('the data file is what scripts/hut-data.ts writes', () => {
    expect(JSON.parse(JSON.stringify(hutData()))).toEqual(HUT_DATA);
  });

  it('the data hold the proposal’s numbers: 129 symbols to 47, the four encodings, "the w" fourth, river before rivers', () => {
    const { loom, field } = HUT_DATA;
    expect(loom.symbols).toBe(129);
    expect(loom.merges.map((m) => m.tokens)).toEqual([116, 104, 92, 80, 70, 60, 51, 47]);
    expect(loom.merges.at(-1)!.words.map((w) => w.join('·'))).toEqual(['word', 'words', 'weave', 'weave·r', 'weav·i·n·g', 'wo·v·e·n']);
    expect(loom.encodings.map((e) => e.tokens.join('·'))).toEqual(['weave·r·s', 's·word', 'w·a·v·e·r', 'r·e·wo·v·e·n']);
    expect(loom.sentence.bytes).toBe(56);
    expect(loom.sentence.raw[3]!.pair.join('')).toBe('the w');
    expect(loom.sentence.pieces.every((m) => !/\S\s/.test(m.pair.join('')))).toBe(true);
    expect(loom.bytes.map((b) => b.bytes.length)).toEqual([4, 6, 4]);
    const lantern = field.near[0]!;
    expect([lantern.cosine[0]!.word, lantern.dot[0]!.word]).toEqual(['ember', 'lanterns']);
    expect(field.analogies.map((a) => [a.all[0]!.word, a.out[0]!.word])).toEqual([
      ['rivers', 'rivers'],
      ['river', 'rivers'],
    ]);
  });

  it('the kit’s texts agree with the data', () => {
    expect(kit.loom!.text.split).toContain('“the w”');
    expect(kit.spores!.text.fragile).toContain('river itself');
    expect(kit.spores!.text.names).toContain('have no names');
  });
});
