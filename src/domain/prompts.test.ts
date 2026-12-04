import { describe, expect, it } from 'vitest';

import { ASSISTANTS } from '../content/assistants';
import { JOURNEY } from '../content/journey';
import { LEARNER } from '../content/learner';
import { STUDY_KITS } from '../content/studyKits';
import { bayesDrillPrompt, claimsPrompt, currentStep, derivativesPrompt, likelihoodLabPrompt, englishPrompt, lessonPrompt, lossCurvePrompt, setupHelpPrompt, sorterPrompt, vocabularyPrompt } from './prompts';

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

  it('use the place’s English step, a challenge’s presentation too (ADR 0020)', () => {
    const yard = JOURNEY.nodes.find((n) => n.id === 'w1-yard')!;
    expect(yard.steps.some((s) => s.activity === 'englishPractice')).toBe(false);
    const t = englishPrompt(yard, 'W1');
    expect(t).toContain(`My written task for this place, to discuss afterwards: ${yard.steps.find((s) => s.activity === 'englishPresentation')!.task}`);
    // The rooms built so far have practice, never a presentation: their prompts keep their practice step.
    for (const id of ['w1-camp', 'w1-library', 'w1-observatory', 'w1-cottage']) {
      const n = JOURNEY.nodes.find((x) => x.id === id)!;
      expect(n.steps.some((s) => s.activity === 'englishPresentation'), id).toBe(false);
      expect(englishPrompt(n, 'W1')).toContain(n.steps.find((s) => s.activity === 'englishPractice')!.task);
    }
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

describe('the English prompt with a context (ADR 0017)', () => {
  const obs = JOURNEY.nodes.find((n) => n.id === 'w1-observatory')!;
  const cot = JOURNEY.nodes.find((n) => n.id === 'w1-cottage')!;
  const ctx = { shown: [], care: ['Technical English', 'Thinking aloud in English: Add these eleven terms to your glossary first.'], skim: [], further: [] };

  it('is exactly the same without one', () => {
    for (const n of [lib, obs, cot]) {
      const t = englishPrompt(n, 'W1');
      expect(englishPrompt(n, 'W1', null)).toBe(t);
      expect(englishPrompt(n, 'W1', undefined)).toBe(t);
      expect(t).not.toContain('Adapt the lesson');
      expect(t.endsWith(`${n.steps.find((s) => s.activity === 'englishPractice')!.task}\n\nStart now with your first question.`)).toBe(true);
    }
  });

  it('adds the same sections as a lesson, before the first question, the same every time', () => {
    const t = englishPrompt(obs, 'W1', ctx);
    expect(t).toBe(englishPrompt(obs, 'W1', ctx));
    expect(t).toContain('Where I need more care:\n- Technical English\n- Thinking aloud in English: Add these eleven terms');
    expect(t).not.toContain('What I have already shown:');
    expect(t.indexOf('Where I need more care:')).toBeGreaterThan(t.indexOf('My written task'));
    expect(t.trimEnd().endsWith('Start now with your first question.')).toBe(true);
  });
});

describe('the Observatory’s widget prompts (ADR 0017)', () => {
  it('carry the learner’s profile and end on what to do first', () => {
    for (const t of [derivativesPrompt(), lossCurvePrompt()]) expect(t).toContain(LEARNER.profile);
    expect(derivativesPrompt()).toContain('(f(x + h) − f(x)) / h');
    expect(derivativesPrompt().endsWith('Start with the first function.')).toBe(true);
  });

  it('name the dataset gradient’s 2/n for squared error and 1/n for cross-entropy', () => {
    const t = lossCurvePrompt();
    expect(t).toContain('2/n for squared error');
    expect(t).toContain('1/n for cross-entropy');
    expect(t.endsWith('Wait for my numbers.')).toBe(true);
  });
});

describe('the Cottage’s widget prompts (ADR 0018)', () => {
  it('carry the learner’s profile and end on what to do first', () => {
    for (const t of [bayesDrillPrompt(), likelihoodLabPrompt(), claimsPrompt()]) expect(t).toContain(LEARNER.profile);
    expect(bayesDrillPrompt().endsWith('Start with the first problem.')).toBe(true);
    expect(likelihoodLabPrompt().endsWith('Start with part 1.')).toBe(true);
    expect(claimsPrompt().endsWith('Start with step 1.')).toBe(true);
  });

  it('ask for an estimate and both methods, state the second clue’s rates and independence', () => {
    const t = bayesDrillPrompt();
    expect(t).toContain('with Bayes’ rule and with counts out of 1,000');
    expect(t).toContain('independent given the true class');
    expect(t).toContain('sensitivity and false-positive rate');
  });

  it('write the Normal with σ as the standard deviation, as NumPy’s scale', () => {
    const t = likelihoodLabPrompt();
    expect(t).toContain('X ~ Normal(mu = 42, sigma = 0.2)');
    expect(t).toContain('scale is the standard deviation');
    expect(t).toContain('w ≈ 1.483, b ≈ 20.6');
  });

  it('never conclude two models are equal, and ask for paired disagreements', () => {
    const t = claimsPrompt();
    expect(t).toContain('Never conclude that two models are equal');
    expect(t).toContain('paired comparison');
  });
});
