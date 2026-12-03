import { ENGLISH_COACH, LESSON_MODE, TEACHING_RULES, type Assistant } from '../content/assistants';
import type { ActivityKind } from '../content/balance';
import { LEARNER } from '../content/learner';
import type { QuestNode } from '../content/schema';
import type { NodeRecord } from './journal';

/**
 * Prompts for external AI tutors, built from a place's own data: its title,
 * topics, objectives and the step being studied. Pure text, so the same
 * place and step always give the same prompt.
 */
export type Step = QuestNode['steps'][number];

/** The step to study next: the first one without evidence, required steps first; the last one when all are done. */
export function currentStep(node: QuestNode, record: NodeRecord | undefined): Step {
  const done = (s: Step) => !!record?.activities[s.activity];
  const order = [...node.activities.required, ...node.activities.mastery];
  const steps = order.map((a) => node.steps.find((s) => s.activity === a)!).filter((s) => s.activity !== 'englishPractice' && s.activity !== 'bossPassed');
  return steps.find((s) => !done(s)) ?? steps.at(-1) ?? node.steps[0]!;
}

const list = (items: readonly string[]) => items.map((t) => `- ${t}`).join('\n');

/** A lesson on one step of a place, for one assistant. */
export function lessonPrompt(node: QuestNode, world: string, step: Step, assistant: Assistant): string {
  const mode = LESSON_MODE[step.activity as ActivityKind];
  return [
    `Act as a rigorous university-level professor of ${node.topics[0]} for Machine Learning, and as an interactive tutor.`,
    '',
    LEARNER.profile,
    `I am studying "${node.title}" (${world}). My goal: ${node.objective}`,
    '',
    'Teach me the following subjects:',
    list(node.topics),
    '',
    'By the end I should be able to:',
    list(node.objectives),
    '',
    `Today's lesson: ${step.title}.`,
    `What I have to do: ${step.task}`,
    ...(mode ? [mode] : []),
    '',
    'Teaching requirements:',
    TEACHING_RULES.map((r, i) => `${i + 1}. ${r}`).join('\n'),
    '',
    'Do not assume that knowing how to code means I understand the underlying concepts.',
    'My goal is deep conceptual understanding, not memorization.',
    `I study ${LEARNER.session}, so size the lesson to one session.`,
    ...assistant.style,
    '',
    'Teach interactively, one concept at a time. Start now with your first question or concept.',
  ].join('\n');
}

/** Speaking practice in English on what a place teaches. */
export function englishPrompt(node: QuestNode, world: string): string {
  const step = node.steps.find((s) => s.activity === 'englishPractice');
  return [
    ...ENGLISH_COACH,
    '',
    LEARNER.profile,
    `Today's subject is "${node.title}" (${world}): ${node.topics.join(', ')}.`,
    '',
    'Speaking challenge: ask me to explain in English, with a practical Machine Learning example from my own work, the following:',
    `"${node.objective}"`,
    ...(step ? ['', `My written task for this place, to discuss afterwards: ${step.task}`] : []),
    '',
    'Start now with your first question.',
  ].join('\n');
}
