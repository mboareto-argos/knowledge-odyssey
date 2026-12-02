/**
 * XP balance. Every number that rewards learning lives here and nowhere else.
 * XP is earned by recorded evidence of an activity, never by opening a lesson.
 */
export const ACTIVITY_XP = {
  activeReview: 10,
  guidedExercise: 20,
  independentExercise: 20,
  explainWithoutNotes: 20,
  practicalChallenge: 30,
  englishPresentation: 30,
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
  bossPassed: 'Boss fight passed',
};
