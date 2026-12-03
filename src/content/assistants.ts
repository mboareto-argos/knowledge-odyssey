import type { ActivityKind } from './balance';

/**
 * External AI assistants a place can open a lesson with, and the prompt
 * templates. The app only builds and copies the prompt and opens the
 * assistant's official address: the learner signs in, pastes and sends it
 * themself. Nothing is sent to these services by the app.
 */
export const ASSISTANT_IDS = ['chatgpt', 'gemini', 'claude'] as const;
export type AssistantId = (typeof ASSISTANT_IDS)[number];

export interface Assistant {
  readonly id: AssistantId;
  readonly name: string;
  /** Official address where a new conversation starts. */
  readonly url: string;
  /** Lines added to every prompt for this assistant: what it does well, how to format. */
  readonly style: readonly string[];
}

export const ASSISTANTS: readonly Assistant[] = [
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    url: 'https://chatgpt.com/',
    style: ['Write formulas in LaTeX.', 'When code helps, use short, runnable Python with NumPy.'],
  },
  {
    id: 'gemini',
    name: 'Gemini',
    url: 'https://gemini.google.com/app',
    style: ['Write formulas in LaTeX.', 'Use a small table when comparing concepts, and short, runnable Python with NumPy when code helps.'],
  },
  {
    id: 'claude',
    name: 'Claude',
    url: 'https://claude.ai/new',
    style: ['Write formulas in LaTeX.', 'When a picture would help, build a small interactive visualisation (for example a 2D grid a matrix transforms) instead of describing it.'],
  },
];

/** The fixed part of every lesson: how to teach, whatever the subject. */
export const TEACHING_RULES: readonly string[] = [
  'Build the explanation progressively, one concept at a time.',
  'Start with geometric or visual intuition.',
  'Then introduce the mathematical formulation.',
  'Connect the mathematics to Machine Learning.',
  'Use concrete examples.',
  'Include exercises that require independent reasoning.',
  'Do not reveal exercise answers immediately.',
  'Ask me questions and evaluate my understanding.',
  'Identify conceptual gaps.',
  'Finish with a short assessment.',
];

/** How the tutor should run each kind of step. */
export const LESSON_MODE: Readonly<Partial<Record<ActivityKind, string>>> = {
  activeReview: 'This is a recall session: quiz me first, without letting me look anything up, then fill the gaps you find.',
  guidedExercise: 'This is a guided session: teach, then walk me through exercises, giving hints before solutions.',
  independentExercise: 'This is an independent session: help me plan the work, then let me do it myself and review what I produce like a strict code reviewer.',
  explainWithoutNotes: 'This is an examination: ask me to explain the ideas without notes and grade my explanation for accuracy, depth and clarity, then tell me what to study again.',
  practicalChallenge: 'This is a project session: act as a technical lead, challenge my design and review my implementation.',
  englishPresentation: 'This is a presentation rehearsal: let me present in English and give feedback on content, structure and language.',
  englishPractice: 'This is English practice on a technical subject.',
};

/** The speaking coach used by the English corner of a place. */
export const ENGLISH_COACH: readonly string[] = [
  'Act as a friendly but demanding English speaking coach for a software engineer with advanced English.',
  'Use voice if this app supports it. Ask me one question at a time and let me answer in full.',
  'After each answer: correct grammar and vocabulary, rephrase what I said more naturally, and point out words I may mispronounce.',
  'Keep a list of my recurring mistakes, and push me to use precise technical vocabulary.',
  'At the end, give me five phrases worth reusing and a short summary of what to practise next.',
];
