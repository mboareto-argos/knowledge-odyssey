import { describe, expect, it } from 'vitest';

import { ACTIVITY_XP, type RubricLevel } from '../content/balance';
import { interiorOf } from '../content/interiors';
import { JOURNEY } from '../content/journey';
import { STUDY_KITS } from '../content/studyKits';
import { apply, EMPTY_JOURNAL, fold, type Command, type Journal } from './journal';
import { duelPrompt, examinerPrompt, ledgerPrompt, mockOralPrompt } from './prompts';
import { guardianReadiness, route, unknownSources, weakestCriterion } from './readiness';

/** The Titan's hollow, stage 2 (ADR 0036): the node unchanged but for its task and resources, the kit, the shared map, the block's proof and the prompts. */
const J = JOURNEY;
const titan = J.nodes.find((n) => n.id === 'w2-hydra')!;
const kit = STUDY_KITS['w2-hydra']!;
const hollow = interiorOf('w2-hydra')!;
const LONG = 'Thirty characters at the very least, with numbers: 0.42.';

let clock = Date.UTC(2026, 11, 23);
const now = () => new Date((clock += 60_000));
function run(journal: Journal, ...cmds: Command[]): Journal {
  for (const c of cmds) {
    const r = apply(J, journal, c, now());
    if (!r.ok) throw new Error(`${c.type}: ${r.error}`);
    journal = r.journal;
  }
  return journal;
}
/** Evidence that names every labelled part, for the steps that ask for them. */
const evidence = (id: string, activity: string) => {
  const parts = (J.nodes.find((n) => n.id === id)!.checks ?? []).filter((c) => c.activity === activity && c.part).map((c) => `${c.part}\n${LONG}`);
  return parts.length ? parts.join('\n') : LONG;
};
const all = (id: string): Command[] => {
  const n = J.nodes.find((x) => x.id === id)!;
  return [...n.activities.required, ...n.activities.mastery].map((activity) => ({ type: 'record', node: id, activity, evidence: evidence(id, activity) }));
};
const fight = (id: string, level: RubricLevel): Command => {
  const r = J.nodes.find((n) => n.id === id)!.rubric!;
  return { type: 'fightBoss', node: id, scores: Object.fromEntries(r.map((c) => [c.id, level])), notes: Object.fromEntries(r.map((c) => [c.id, LONG])) };
};
/** Everything the Titan needs, recorded without a single check marked. */
const world = () =>
  run(EMPTY_JOURNAL, ...['w1-camp', 'w1-library', 'w1-observatory', 'w1-cottage', 'w1-yard'].flatMap(all), fight('w1-guardian', 'meets'), ...['w2-camp', 'w2-shrine', 'w2-tree', 'w2-hut', 'w2-trial'].flatMap(all));
const mark = (node: string, check: string, level: RubricLevel): Command => ({ type: 'markCheck', node, check, level });

const UNIT_OF: Record<string, string> = { explain: 'say-it', solve: 'solve-it', implement: 'regrow-it', analyse: 'judge-it', justify: 'defend-it' };

describe('the Titan’s node', () => {
  it('keeps its kind, its requirement, its one step, its rubric and its XP, and has no checks', () => {
    expect(titan.kind).toBe('boss');
    expect(titan.requires).toContain('w2-trial');
    expect(titan.weeks).toBe(1);
    expect(titan.activities).toEqual({ required: ['bossPassed'], mastery: [] });
    expect(ACTIVITY_XP.bossPassed).toBe(100);
    expect(titan.rubric!.map((c) => c.id)).toEqual(['explain', 'solve', 'implement', 'analyse', 'justify']);
    expect(titan.checks).toBeUndefined();
  });

  it('names, in its task, the point of the hollow that prepares each criterion', () => {
    for (const c of kit.guardian!.criteria) {
      const q = hollow.points.find((p) => p.id === c.at)!;
      expect(titan.steps[0]!.task, c.id).toContain(`(the ${q.label})`);
    }
  });

  it('has four resources, each with a kind and a note', () => {
    expect(titan.resources.map((r) => r.url)).toEqual([
      'https://arxiv.org/abs/1706.03762',
      'https://arxiv.org/abs/2002.04745',
      'https://d2l.ai/chapter_attention-mechanisms-and-transformers/transformer.html',
      'https://nlp.seas.harvard.edu/annotated-transformer/',
    ]);
    for (const r of titan.resources) expect(r.note && r.kind, r.title).toBeTruthy();
  });
});

describe('the Titan’s kit', () => {
  it('points only at real places, checks and skills, and never at the optional Moonwell', () => {
    expect(unknownSources(J, kit)).toEqual([]);
    expect(JSON.stringify(kit.prerequisites)).not.toContain('w2-well');
  });

  it('reviews each criterion in one unit, resting on the checks the map reads for it', () => {
    expect(kit.units!.map((u) => u.id)).toEqual(['how-it-judges', ...Object.values(UNIT_OF)]);
    expect(kit.units!.every((u) => u.step === 'bossPassed')).toBe(true);
    for (const c of kit.guardian!.criteria) {
      const u = kit.units!.find((x) => x.id === UNIT_OF[c.id])!;
      expect(u.needs, c.id).toEqual(c.checks.map((x) => `${x.node.slice(3)}-${x.check}`));
      expect(u.reinforce && u.stretch, c.id).toBeTruthy();
    }
    // Each prerequisite reads first the very check its name says.
    for (const p of kit.prerequisites!) {
      const s = p.sources[0]!;
      expect(s.kind === 'check' && `${s.node.slice(3)}-${s.check}`, p.id).toBe(p.id);
    }
  });

  it('leads each criterion to the point that prepares it', () => {
    const at = Object.fromEntries(kit.guardian!.criteria.map((c) => [c.id, hollow.points.find((p) => p.id === c.at)!]));
    expect([at.explain!.kind, at.solve!.widget, at.implement!.kind, at.analyse!.widget, at.justify!.kind]).toEqual(['english', 'reckoningTablets', 'practice', 'duellingHeads', 'lesson']);
  });

  it('adapts: evidence alone is core, a weak check sends its units back to its room, and the warm-up skims only how it judges', () => {
    const base = fold(J, world());
    expect(route(J, base, kit).map((s) => s.advice)).toEqual(['core', 'core', 'core', 'core', 'core', 'core']);
    const r = route(J, fold(J, run(world(), mark('w2-trial', 'heads', 'notYet'))), kit);
    expect(r.filter((s) => s.advice === 'reinforce').map((s) => s.unit.id)).toEqual(['solve-it', 'regrow-it']);
    expect(route(J, base, kit, { warmup: true }).map((s) => s.advice)).toEqual(['skim', 'core', 'core', 'core', 'core', 'core']);
    expect(kit.warmup!.questions.map((q) => q.q.split(':')[0])).toEqual(['Explain', 'Solve', 'Implement', 'Analyse', 'Justify']);
  });

  it('puts the weakest criterion first', () => {
    const list = (j: Journal) => weakestCriterion(guardianReadiness(J, fold(J, j), kit.guardian!));
    expect(list(run(world(), mark('w2-trial', 'mini-gpt', 'notYet')))).toBe('justify');
    const marks = [...new Set(kit.guardian!.criteria.flatMap((c) => c.checks.map((x) => `${x.node}/${x.check}`)))].map((k) => mark(...(k.split('/') as [string, string]), 'strong'));
    expect(list(run(world(), ...marks))).toBeNull();
  });

  it('falls when every criterion meets the bar, and opens World 03', () => {
    const r = apply(J, world(), fight('w2-hydra', 'meets'), now());
    expect(r.ok && r.outcome).toMatchObject({ xp: 100, worldsOpened: ['w3'], completed: ['w2-hydra'] });
  });
});

describe('the block’s proof', () => {
  const proof = kit.proof!;

  it('states the contract its code reads, and never shows a block', () => {
    const contract = proof.contract.join(' ');
    for (const name of ['query', 'key', 'value', 'proj', 'norm1', 'norm2', 'up', 'down']) {
      expect(proof.code, name).toContain(`mine.${name}`);
      expect(contract, name).toMatch(new RegExp(`\\b${name}\\b`));
    }
    expect(proof.code).toContain('norm_first=True');
    expect(proof.code).not.toMatch(/class Block|def forward|softmax|masked_fill/);
    // Copied to a file, so plain ASCII but for nothing: no curly quotes slip into Python.
    expect(proof.code).toMatch(/^[\x20-\x7e\n]+$/);
  });

  it('shows why the reference matters: it catches every defect, and the no-peek test misses three', () => {
    expect(proof.tests).toHaveLength(4);
    expect(proof.broken).toHaveLength(6);
    expect(proof.broken.every((b) => b.gap > 1e-5)).toBe(true);
    expect(proof.broken.filter((b) => b.blind)).toHaveLength(3);
    // Every broken block trained too, and the one that reads the future ends lowest.
    expect(proof.broken.every((b) => b.loss < 3)).toBe(true);
    expect([...proof.broken].sort((a, b) => a.loss - b.loss)[0]!.defect).toBe('No mask');
  });
});

describe('the Titan’s prompts, and the Guardian’s unchanged', () => {
  const guardian = J.nodes.find((n) => n.id === 'w1-guardian')!;
  const hall = STUDY_KITS['w1-guardian']!;

  it('the oral connects to the whole of each boss’s talk', () => {
    const t = mockOralPrompt(titan, kit.oral!.blocks[2]!, kit.oral!.minutes, kit.oral!.whole);
    expect(t).toContain('another part of how a transformer is built and learns.');
    expect(mockOralPrompt(guardian, hall.oral!.blocks[1]!, 20, hall.oral!.whole)).toContain('another part of how a model learns.');
  });

  it('the examiner gives the Titan’s learner a budget, and the Guardian’s still asks for the project', () => {
    const t = examinerPrompt(titan, kit.tutor, kit.examiner!.defend);
    expect(t).toContain('First invent a budget for me');
    expect(t).toContain('Start by giving me the budget.');
    expect(t).not.toContain('the threshold');
    for (const r of kit.tutor!) expect(t).toContain(r);
    const g = examinerPrompt(guardian, hall.tutor, hall.examiner?.defend);
    expect(g).toContain('the regularisation, the threshold and the metric');
    expect(g).toContain('Ask me to describe my project first.');
  });

  it('a duel asks for the design before any result, and names no flaw', () => {
    const d = duelPrompt();
    expect(d).toContain('never by naming it');
    expect(d).toContain('say that it is invented');
    expect(d).not.toBe(ledgerPrompt());
  });
});
