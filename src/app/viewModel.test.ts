import { beforeEach, describe, expect, it } from 'vitest';

import { JOURNEY } from '../content/journey';
import { PLAYER_DEFAULTS } from '../content/player';
import { EMPTY_JOURNAL, fold } from '../domain/journal';
import { demoCompleteCurrent, demoJournal } from './demo';
import { revealsFor, useApp } from './store';
import { feedbackLines, heroStop, hud, inventory, itemUsable, nodePanel, quickItems, skillStatusLine, skillTree, worldPanel } from './viewModel';

const EMPTY = fold(JOURNEY, EMPTY_JOURNAL);
const EVIDENCE = 'Recalled the definitions of span and rank; mixed up column and row space once.';
const initial = useApp.getState();
beforeEach(() => useApp.setState(initial, true));

describe('HUD', () => {
  it('starts honest: level 1, no XP, nothing completed, first boss far away', () => {
    expect(hud(JOURNEY, EMPTY, 'Ana')).toMatchObject({ name: 'Ana', level: 1, title: 'Curious Mind', xp: 0, completed: 0, total: 42, worldsCleared: 0, demo: false });
    expect(hud(JOURNEY, EMPTY, 'Ana').boss).toMatchObject({ done: 0, needed: 3, open: false });
  });

  it('starts the app on an empty journal with the default name', () => {
    const s = useApp.getState();
    expect(s.journal).toEqual(EMPTY_JOURNAL);
    expect(s.demo).toBeNull();
    expect(s.name).toBe(PLAYER_DEFAULTS.name);
  });

  it('keeps names tidy and bounded', () => {
    useApp.getState().rename('   A   very   long   explorer name indeed  ');
    expect(useApp.getState().name.length).toBeLessThanOrEqual(PLAYER_DEFAULTS.maxNameLength);
    useApp.getState().rename('   ');
    expect(useApp.getState().name).toBe(PLAYER_DEFAULTS.name);
  });

  it('refuses to open a locked world', () => {
    useApp.getState().openWorld('w3');
    expect(useApp.getState().view).toBe('overworld');
    useApp.getState().openWorld('w1');
    expect(useApp.getState().view).toBe('w1');
  });

  it('marks demo XP as demo data', () => {
    expect(hud(JOURNEY, fold(JOURNEY, demoJournal(JOURNEY, 'midJourney')), 'Ana').demo).toBe(true);
  });
});

describe('missions in the store', () => {
  it('records evidence, earns XP once and queues feedback', () => {
    const app = useApp.getState();
    expect(app.startMission('w1-camp')).toBeNull();
    expect(useApp.getState().ledger.xp).toBe(0);
    expect(app.recordActivity('w1-camp', 'activeReview', 'watched it')).toMatch(/characters/);
    expect(app.recordActivity('w1-camp', 'activeReview', EVIDENCE)).toBeNull();
    const s = useApp.getState();
    expect(s.ledger.xp).toBe(10);
    expect(s.progress.nodes['w1-camp']).toBe('completed');
    expect(feedbackLines(JOURNEY, s.feedback.at(-1)!.outcome).map((l) => l.text)).toEqual(['+10 XP', 'Completed: The Learning Problem', 'Unlocked: Vectors and Matrices']);
  });
});

describe('explorer position', () => {
  it('stands at the first camp on a fresh start', () => {
    expect(heroStop(JOURNEY, EMPTY.progress, 'overworld')).toBe('w1');
    expect(heroStop(JOURNEY, EMPTY.progress, 'w1')).toBe('w1-camp');
  });

  it("waits at a world's camp when the current place is elsewhere", () => {
    const mid = fold(JOURNEY, demoJournal(JOURNEY, 'midJourney')).progress;
    expect(heroStop(JOURNEY, mid, 'w1')).toBe('w1-camp');
    expect(heroStop(JOURNEY, mid, 'overworld')).toBe('w2');
  });

  it('moves on when the current place is completed (demo)', () => {
    const p = fold(JOURNEY, demoCompleteCurrent(JOURNEY, EMPTY_JOURNAL)).progress;
    expect(p.nodes['w1-camp']).toBe('completed');
    expect(heroStop(JOURNEY, p, 'w1')).not.toBe('w1-camp');
  });
});

describe('panels', () => {
  it('shows a locked boss with missing prerequisites and its reward', () => {
    const boss = nodePanel(JOURNEY, EMPTY, 'w1-guardian');
    expect(boss.state).toBe('locked');
    expect(boss.bossName?.toUpperCase()).toBe('THE MATHEMATICAL GUARDIAN');
    expect(boss.prerequisites.every((r) => !r.done)).toBe(true);
    expect(boss.xp).toBe(100);
    expect(boss.action).toMatchObject({ kind: 'none', enabled: false });
  });

  it('splits activities into required and mastery, with the XP each pays', () => {
    const p = nodePanel(JOURNEY, EMPTY, 'w1-camp');
    expect(p.action.kind).toBe('start');
    expect(p.objective).toBeTruthy();
    expect(p.mastery).toBeTruthy();
    expect(p.activities.every((a) => a.step && a.step.title && a.step.task)).toBe(true);
    expect(p.activities.map((a) => [a.kind, a.required, a.xp])).toEqual([
      ['activeReview', true, 10],
      ['explainWithoutNotes', false, 20],
      ['englishPractice', false, 20],
    ]);
    expect(p.attempts).toEqual([]);
  });

  it('says how to open a locked world', () => {
    expect(worldPanel(JOURNEY, EMPTY, 'w2').unlockHint?.toUpperCase()).toContain('THE MATHEMATICAL GUARDIAN');
    expect(worldPanel(JOURNEY, EMPTY, 'w1').unlockHint).toBeNull();
  });
});

describe('skill tree', () => {
  const EV = 'Explained vectors and matrix products to a friend without notes, with two examples.';

  it('starts with every skill unmastered and closed', () => {
    const t = skillTree(JOURNEY, fold(JOURNEY, EMPTY_JOURNAL));
    expect(t.groups.map((g) => g.name)).toEqual(['AI Fundamentals', 'Deep Learning', 'LLM Engineering', 'Agentic Systems', 'Production AI', 'Research Frontier', 'Professional English']);
    expect(t.reached).toEqual({ bronze: 0, silver: 0, gold: 0 });
    const la = t.groups[0]!.skills.find((s) => s.id === 'linear-algebra')!;
    expect(la).toMatchObject({ level: null, next: 'bronze', gate: expect.stringContaining('Vectors and Matrices') });
    expect(skillStatusLine(la)).toBe('Not open yet');
  });

  it('opens a skill when its mission starts, and records mastery through the store without XP', () => {
    const s = useApp.getState();
    s.recordActivity('w1-camp', 'activeReview', EV);
    s.startMission('w1-library');
    const xp = useApp.getState().ledger.xp;
    let la = skillTree(JOURNEY, useApp.getState().ledger).groups[0]!.skills.find((x) => x.id === 'linear-algebra')!;
    expect(la.gate).toBeNull();
    expect(skillStatusLine(la)).toBe('Bronze can be recorded');
    expect(useApp.getState().assessSkill('linear-algebra', 'bronze', { explain: EV })).toBeNull();
    const after = useApp.getState();
    expect(after.ledger.xp).toBe(xp);
    la = skillTree(JOURNEY, after.ledger).groups[0]!.skills.find((x) => x.id === 'linear-algebra')!;
    expect(la).toMatchObject({ level: 'bronze', next: 'silver' });
    expect(after.feedback.at(-1)?.outcome.skill).toEqual({ id: 'linear-algebra', level: 'bronze' });
    expect(feedbackLines(JOURNEY, after.feedback.at(-1)!.outcome)).toEqual([{ kind: 'skill', text: 'Bronze mastery — Linear Algebra' }]);
    expect(skillTree(JOURNEY, after.ledger).reached).toEqual({ bronze: 1, silver: 0, gold: 0 });
  });

  it('shows demo mastery in the mid-journey demo, tagged as demo', () => {
    const l = fold(JOURNEY, demoJournal(JOURNEY, 'midJourney'));
    const t = skillTree(JOURNEY, l);
    expect(t.reached.bronze).toBeGreaterThanOrEqual(5);
    expect(t.reached.silver).toBe(1);
    expect(Object.values(l.skills).every((r) => r.assessments.every((a) => a.demo))).toBe(true);
  });
});

describe('inventory', () => {
  it('starts empty, with every item listed and how to earn it', () => {
    const inv = inventory(JOURNEY, fold(JOURNEY, EMPTY_JOURNAL), {});
    expect(inv.held).toBe(0);
    expect(inv.total).toBe(JOURNEY.items.length);
    expect(inv.looks).toEqual([]);
    expect(inv.gear.find((g) => g.id === 'vector-lens')).toMatchObject({ held: false, how: 'Record Silver mastery in Linear Algebra.', opens: [{ id: 'w1-stones', state: 'locked' }] });
    expect(inv.relics[0]).toMatchObject({ held: false, opensWorld: 'World 02 — The Neural Universe' });
  });

  it('shows demo items as demo, worn automatically, and the panel names the gear a place needs', () => {
    const l = fold(JOURNEY, demoJournal(JOURNEY, 'midJourney'));
    const inv = inventory(JOURNEY, l, {});
    expect(inv.gear.filter((g) => g.held).map((g) => [g.id, g.worn, g.demo])).toEqual([['vector-lens', true, true]]);
    expect(inv.slots.find((s) => s.slot === 'tool')!.worn?.id).toBe('vector-lens');
    expect(inventory(JOURNEY, l, { tool: null }).looks).toEqual([]);
    expect(nodePanel(JOURNEY, l, 'w2-well').gear).toEqual([expect.objectContaining({ name: 'Gradient Gauntlets', held: false })]);
  });

  it('announces a new item', () => {
    useApp.getState().loadDemo('midJourney');
    useApp.getState().recordActivity('w2-shrine', 'independentExercise', 'Built the perceptron by hand and compared three activation functions.');
    useApp.getState().startMission('w2-tree');
    const ev = (ids: string[]) => Object.fromEntries(ids.map((k) => [k, 'Derived backprop for a two-layer network by hand and checked it numerically.']));
    useApp.getState().assessSkill('calculus', 'silver', ev(['solve', 'implement']));
    useApp.getState().assessSkill('backpropagation', 'bronze', ev(['explain']));
    expect(useApp.getState().assessSkill('backpropagation', 'silver', ev(['solve', 'implement']))).toBeNull();
    const lines = feedbackLines(JOURNEY, useApp.getState().feedback.at(-1)!.outcome);
    expect(lines).toEqual(expect.arrayContaining([{ kind: 'item', text: 'New item: Gradient Gauntlets' }, { kind: 'unlock', text: 'Unlocked: The Deep Well' }]));
  });
});

describe('item reveals', () => {
  it('queue one per place gear opens, travelling to its open world, and change no progress', () => {
    useApp.getState().loadDemo('midJourney');
    useApp.getState().recordActivity('w2-shrine', 'independentExercise', 'Built the perceptron by hand and compared three activation functions.');
    useApp.getState().startMission('w2-tree');
    const ev = (ids: string[]) => Object.fromEntries(ids.map((k) => [k, 'Derived backprop for a two-layer network by hand and checked it numerically.']));
    useApp.getState().assessSkill('calculus', 'silver', ev(['solve', 'implement']));
    useApp.getState().assessSkill('backpropagation', 'bronze', ev(['explain']));
    const before = useApp.getState().progress;
    useApp.getState().assessSkill('backpropagation', 'silver', ev(['solve', 'implement']));
    const s = useApp.getState();
    expect(s.reveals).toEqual([expect.objectContaining({ item: 'gradient-gauntlets', view: 'w2', target: 'w2-well', travel: true, before })]);
    expect(s.progress.nodes).toEqual(s.ledger.progress.nodes);
    s.finishReveal(s.reveals[0]!.id);
    expect(useApp.getState().reveals).toEqual([]);
  });

  it('play a relic towards the next world, and none for the last relic or an unknown item', () => {
    const p = fold(JOURNEY, EMPTY_JOURNAL).progress;
    expect(revealsFor('axiom-sigil', p, false)).toEqual([expect.objectContaining({ view: 'overworld', target: 'w2', travel: false })]);
    expect(revealsFor('horizon-crown', p, true)).toEqual([]);
    expect(revealsFor('nope', p, true)).toEqual([]);
  });

  it('replay on Use only where the map is open', () => {
    useApp.getState().loadDemo('midJourney');
    useApp.getState().useItem('vector-lens');
    useApp.getState().useItem('star-visor'); // World 6 is still closed
    expect(useApp.getState().reveals.map((r) => [r.item, r.target, r.travel])).toEqual([['vector-lens', 'w1-stones', true]]);
  });
});

describe('map HUD hotbar', () => {
  it('is empty at the start: nothing is held', () => {
    const l = fold(JOURNEY, EMPTY_JOURNAL);
    expect(quickItems(JOURNEY, inventory(JOURNEY, l, {}), l.progress)).toEqual([]);
  });

  it('lists the items held, relics first, numbered 1–9, usable once their map is open', () => {
    const l = fold(JOURNEY, demoJournal(JOURNEY, 'midJourney'));
    const items = quickItems(JOURNEY, inventory(JOURNEY, l, {}), l.progress);
    const inv = inventory(JOURNEY, l, {});
    expect(items.map((i) => i.id)).toEqual([...inv.relics, ...inv.gear].filter((i) => i.held).map((i) => i.id));
    expect(items.length).toBeGreaterThan(0);
    items.forEach((it, n) => expect(it.key).toBe(n < 9 ? String(n + 1) : null));
    const relicIds = new Set(inv.relics.map((r) => r.id));
    const firstGear = items.findIndex((i) => !relicIds.has(i.id));
    if (firstGear >= 0) expect(items.slice(firstGear).every((i) => !relicIds.has(i.id))).toBe(true);
    for (const it of items) expect(it.usable).toBe(itemUsable(JOURNEY, [...inv.relics, ...inv.gear].find((i) => i.id === it.id)!, l.progress));
  });

  it('says gear is not usable until a world it opens a place in is open', () => {
    const p = fold(JOURNEY, EMPTY_JOURNAL).progress;
    expect(itemUsable(JOURNEY, { kind: 'relic', opens: [] }, p)).toBe(true);
    expect(itemUsable(JOURNEY, { kind: 'gear', opens: [{ id: 'w1-stones', title: '', world: 'w1', state: 'locked' }] }, p)).toBe(true);
    expect(itemUsable(JOURNEY, { kind: 'gear', opens: [{ id: 'w6-x', title: '', world: 'w6', state: 'locked' }] }, p)).toBe(false);
  });
});

describe('interiors in the store', () => {
  it('enters only an open place that has an interior, and leaves the map as it was', () => {
    const s = () => useApp.getState();
    s().openWorld('w1');
    s().enterInterior('w1-library');
    expect(s().interior).toBeNull(); // still locked
    s().enterInterior('w1-observatory');
    expect(s().interior).toBeNull(); // locked, and no interior
    s().enterInterior('w1-camp'); // the first place is open and has one
    expect(s()).toMatchObject({ interior: 'w1-camp', selected: 'w1-camp' });
    expect(nodePanel(JOURNEY, s().ledger, 'w1-camp').interior).toEqual({ name: 'Trailhead Camp' });
    s().leaveInterior();
    s().recordActivity('w1-camp', 'activeReview', EVIDENCE);
    s().enterInterior('w1-library');
    expect(s()).toMatchObject({ interior: 'w1-library', selected: 'w1-library', view: 'w1' });
    expect(nodePanel(JOURNEY, s().ledger, 'w1-library').interior).toEqual({ name: 'The Great Library' });
    // Evidence recorded inside is the same journal as on the map.
    expect(s().recordActivity('w1-library', 'guidedExercise', EVIDENCE)).toBeNull();
    s().leaveInterior();
    expect(s()).toMatchObject({ interior: null, selected: 'w1-library', view: 'w1' });
    expect(s().ledger.records['w1-library']!.activities.guidedExercise).toBeTruthy();
  });

  it('leaves the interior when another progress is loaded', () => {
    const s = () => useApp.getState();
    s().recordActivity('w1-camp', 'activeReview', EVIDENCE);
    s().enterInterior('w1-library');
    s().loadDemo('fresh');
    expect(s().interior).toBeNull();
  });
});
