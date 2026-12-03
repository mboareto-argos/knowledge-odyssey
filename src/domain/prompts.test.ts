import { describe, expect, it } from 'vitest';

import { ASSISTANTS } from '../content/assistants';
import { JOURNEY } from '../content/journey';
import { LEARNER } from '../content/learner';
import { currentStep, englishPrompt, lessonPrompt } from './prompts';

const lib = JOURNEY.nodes.find((n) => n.id === 'w1-library')!;
const done = (...kinds: string[]) => ({ activities: Object.fromEntries(kinds.map((k) => [k, { at: '2026-12-01T00:00:00Z', evidence: 'x', xp: 0, demo: false }])), attempts: [], xp: 0 });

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
});
