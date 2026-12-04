import { describe, expect, it } from 'vitest';

import { ASSISTANTS } from '../content/assistants';
import { JOURNEY } from '../content/journey';
import { LEARNER } from '../content/learner';
import { STUDY_KITS } from '../content/studyKits';
import { currentStep, englishPrompt, lessonPrompt, setupHelpPrompt, sorterPrompt, vocabularyPrompt } from './prompts';

const lib = JOURNEY.nodes.find((n) => n.id === 'w1-library')!;
const done = (...kinds: string[]) => ({ activities: Object.fromEntries(kinds.map((k) => [k, { at: '2026-12-01T00:00:00Z', evidence: 'x', xp: 0, demo: false }])), checks: {}, attempts: [], xp: 0 });

describe('lesson prompts', () => {
  it('follow the place: the next step without evidence, required first', () => {
    expect(currentStep(lib, undefined).activity).toBe('guidedExercise');
    expect(currentStep(lib, done('guidedExercise')).activity).toBe('independentExercise');
    expect(currentStep(lib, done('guidedExercise', 'independentExercise')).activity).toBe('explainWithoutNotes');
  });

  it('are built from the place’s real data and change with the step', () => {
    const [chatgpt] = ASSISTANTS;
    const a = lessonPrompt(lib, 'World 01 — The Foundations', currentStep(lib, undefined), chatgpt!);
    const b = lessonPrompt(lib, 'World 01 — The Foundations', currentStep(lib, done('guidedExercise')), chatgpt!);
    expect(a).toContain('professor of Linear Algebra');
    expect(a).toContain(LEARNER.profile);
    for (const t of [...lib.topics, ...lib.objectives, lib.objective]) expect(a).toContain(t);
    expect(a).toContain(lib.steps.find((s) => s.activity === 'guidedExercise')!.task);
    expect(a).toContain('Do not reveal exercise answers immediately.');
    expect(b).toContain(lib.steps.find((s) => s.activity === 'independentExercise')!.task);
    expect(b).not.toEqual(a);
  });

  it('carry each assistant’s own settings, and every assistant has an official https address', () => {
    const step = currentStep(lib, undefined);
    const texts = ASSISTANTS.map((x) => lessonPrompt(lib, 'W1', step, x));
    expect(new Set(texts).size).toBe(ASSISTANTS.length);
    expect(ASSISTANTS.map((x) => new URL(x.url).hostname)).toEqual(['chatgpt.com', 'gemini.google.com', 'claude.ai']);
  });

  it('give an English speaking practice on the place', () => {
    const t = englishPrompt(lib, 'W1');
    expect(t).toContain('English speaking coach');
    expect(t).toContain(lib.objective);
    expect(t).toContain(lib.steps.find((s) => s.activity === 'englishPractice')!.task);
  });

  it('name the professor’s subject once: “for Machine Learning” only when the topic lacks it', () => {
    const camp = JOURNEY.nodes.find((n) => n.id === 'w1-camp')!;
    const t = lessonPrompt(camp, 'W1', currentStep(camp, undefined), ASSISTANTS[0]!);
    expect(t).toContain('professor of Machine Learning Fundamentals, and as an interactive tutor.');
    expect(t).not.toContain('for Machine Learning, and');
    expect(lessonPrompt(lib, 'W1', currentStep(lib, undefined), ASSISTANTS[0]!)).toContain('professor of Linear Algebra for Machine Learning, and');
  });

  it('give the camp’s study prompts: more scenarios, setup help per system and path, and a vocabulary quiz', () => {
    const s = sorterPrompt();
    expect(s).toContain(LEARNER.profile);
    expect(s).toContain('one anomaly-detection case with labels and one without');
    const kit = STUDY_KITS['w1-camp']!;
    const cell = kit.setup!.check.code;
    const ps = setupHelpPrompt('powershell', 'fresh', cell);
    expect(ps).toContain('Windows with PowerShell. I am setting it up from scratch.');
    expect(ps).toContain(cell);
    expect(ps).toContain('`python -m pip`');
    expect(setupHelpPrompt('cmd', 'existing', cell)).toContain('Windows with CMD. I already have Python and want to validate my existing setup without recreating it.');
    expect(setupHelpPrompt('unix', 'fresh', cell)).toContain('macOS / Linux');
    const terms = kit.vocabulary!.terms.map((x) => x.term);
    const v = vocabularyPrompt(terms);
    expect(v).toContain('English speaking coach');
    expect(v).toContain(terms.join(', '));
  });
});
