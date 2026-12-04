/**
 * Balance. Every number that rewards learning lives here and nowhere else.
 * XP is earned by recorded evidence of an activity, never by opening a lesson.
 */
export const ACTIVITY_XP = {
  activeReview: 10,
  guidedExercise: 20,
  independentExercise: 20,
  explainWithoutNotes: 20,
  practicalChallenge: 30,
  englishPresentation: 30,
  englishPractice: 20,
  bossPassed: 100,
} as const;

export type ActivityKind = keyof typeof ACTIVITY_XP;

export const ACTIVITY_LABEL: Record<ActivityKind, string> = {
  activeReview: 'Active review',
  guidedExercise: 'Study with exercises',
  independentExercise: 'Independent exercise',
  explainWithoutNotes: 'Explain it without notes',
  practicalChallenge: 'Practical challenge',
  englishPresentation: 'Technical presentation in English',
  englishPractice: 'English practice',
  bossPassed: 'Boss fight passed',
};

/**
 * The English activities: practice in most places, a presentation in a
 * challenge. A room's English point shows the place's English step, whichever
 * it is, and its practice point shows the rest (ADR 0020).
 */
export const ENGLISH_ACTIVITIES: readonly ActivityKind[] = ['englishPractice', 'englishPresentation'];
export const isEnglish = (a: ActivityKind): boolean => ENGLISH_ACTIVITIES.includes(a);

/** What the learner is asked to record as evidence for each activity. */
export const ACTIVITY_PROMPT: Record<ActivityKind, string> = {
  activeReview: 'What did you recall without looking, and what did you get wrong?',
  guidedExercise: 'Which exercises did you solve? Paste results or a link.',
  independentExercise: 'Which problem did you solve on your own, and how?',
  explainWithoutNotes: 'Write the explanation as you gave it, without notes.',
  practicalChallenge: 'Link the code or describe what you built and how you tested it.',
  englishPresentation: 'Where did you present it (recording, slides, audience)?',
  englishPractice: 'What did you read, hear, say or write in English? Paste it or link the recording, and note what was hard.',
  bossPassed: 'Recorded by the boss fight.',
};

/** Evidence shorter than this is not evidence. */
export const EVIDENCE_MIN_CHARS = 30;

/**
 * Levels: total XP needed to reach each level (index 0 = level 1).
 * The whole journey offers 2,820 XP (470 per world), so the last level is
 * reachable only near the end.
 */
export const LEVEL_XP = [0, 80, 180, 300, 460, 640, 840, 1070, 1320, 1600, 1900, 2240, 2600] as const;

/** Title unlocked from a level on. */
export const LEVEL_TITLES: readonly { readonly from: number; readonly title: string }[] = [
  { from: 1, title: 'Curious Mind' },
  { from: 3, title: 'Apprentice' },
  { from: 5, title: 'Problem Solver' },
  { from: 7, title: 'Engineer' },
  { from: 9, title: 'Architect' },
  { from: 11, title: 'Researcher' },
  { from: 13, title: 'AI Master' },
];

/** How well a boss criterion was demonstrated. */
export const RUBRIC_LEVELS = ['notYet', 'meets', 'strong'] as const;
export type RubricLevel = (typeof RUBRIC_LEVELS)[number];
export const RUBRIC_LABEL: Record<RubricLevel, string> = {
  notYet: 'Not yet',
  meets: 'Meets the bar',
  strong: 'Strong — could teach it',
};

/** A boss falls when every criterion reaches this; it is mastered when every one is strong. */
export const BOSS_PASS_LEVEL: RubricLevel = 'meets';
export const BOSS_MASTERY_LEVEL: RubricLevel = 'strong';
