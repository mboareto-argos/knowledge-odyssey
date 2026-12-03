/**
 * Who the journey is for. Lesson prompts tell the AI tutor this, so lessons
 * start from what the learner already knows. Edit it to fit another learner.
 */
export const LEARNER = {
  /** First-person, as the learner would introduce themself to a tutor. */
  profile:
    'I am a senior software engineer with a Computer Engineering degree and more than seven years of professional development experience (C#, .NET, microservices, SQL and PostgreSQL, React, Docker, Azure). My AI knowledge is intermediate and my English is advanced.',
  /** A study session, so a lesson can be sized to it. */
  session: '1h30 to 2 hours a day',
} as const;
