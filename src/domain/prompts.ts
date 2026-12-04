import { ENGLISH_COACH, LESSON_MODE, TEACHING_RULES, type Assistant } from '../content/assistants';
import type { ActivityKind } from '../content/balance';
import { LEARNER } from '../content/learner';
import type { QuestNode } from '../content/schema';
import type { Os, SetupPath } from '../content/studyKits';
import type { NodeRecord } from './journal';
import type { LessonContext } from './readiness';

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

/** The professor's subject: the place's first topic, “for Machine Learning” unless it already says so. */
const subject = (topic: string) => (/machine learning/i.test(topic) ? topic : `${topic} for Machine Learning`);

/** The lines a lesson gains from what earlier places say (none without a context). */
function adapted(c: LessonContext | null | undefined): string[] {
  if (!c) return [];
  const part = (title: string, items: readonly string[]) => (items.length ? ['', title, list(items)] : []);
  return [
    ...part('What I have already shown:', c.shown),
    ...part('Where I need more care:', c.care),
    ...part('Skip quickly over what I already know:', c.skim),
    ...part('Go further on:', c.further),
    '',
    'Adapt the lesson to this: do not re-teach what I have shown, spend more time where I need care, and keep the exercises and their criteria the same.',
  ];
}

/** A lesson on one step of a place, for one assistant, adapted to what earlier places say when a context is given. */
export function lessonPrompt(node: QuestNode, world: string, step: Step, assistant: Assistant, context?: LessonContext | null): string {
  const mode = LESSON_MODE[step.activity as ActivityKind];
  return [
    `Act as a rigorous university-level professor of ${subject(node.topics[0]!)}, and as an interactive tutor.`,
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
    ...adapted(context),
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

/** Speaking practice in English on what a place teaches, adapted to what earlier places say when a context is given. */
export function englishPrompt(node: QuestNode, world: string, context?: LessonContext | null): string {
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
    ...adapted(context),
    '',
    'Start now with your first question.',
  ].join('\n');
}

/** More supervised-or-unsupervised scenarios, after the Sorting Crates. */
export function sorterPrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I am learning to tell supervised from unsupervised problems.',
    '',
    'Give me 10 short, realistic scenarios from software engineering and business, one at a time. Each scenario must say clearly whether the data comes with labels (the answer to predict) or not. After each one, wait for my answer: supervised or unsupervised, the inputs, the labels (if any) and the task type (regression, classification, clustering, anomaly detection, dimensionality reduction).',
    '',
    'Then correct me, explaining which part of the scenario decides it. Include at least one anomaly-detection case with labels and one without. Keep a score and, at the end, list the patterns I keep missing.',
    '',
    'Start with the first scenario.',
  ].join('\n');
}

/** More derivatives, after the Great Telescope: each answer checked with a numerical slope. */
export function derivativesPrompt(): string {
  return [
    'You are my calculus tutor for Machine Learning.',
    LEARNER.profile,
    '',
    'Give me 10 functions to differentiate, one at a time, from easy to hard: polynomials, exp and log, products, the chain rule, and finally the sigmoid and a squared error.',
    '',
    'After each answer, do not just say right or wrong: ask me to check it with a numerical slope at one point, (f(x + h) − f(x)) / h with a small h, then correct me and explain which rule I missed. Keep a score and, at the end, list the rules I keep getting wrong.',
    '',
    'Start with the first function.',
  ].join('\n');
}

/** Read my loss curve, after the Contour Table: too small, good, too large, or a bug. */
export function lossCurvePrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    '',
    'I am implementing gradient descent. I will paste the loss after each step for one or more learning rates.',
    '',
    'For each run, tell me whether the rate looks too small, good or too large, or whether the curve suggests a bug (for example a wrong sign, or a missing 2/n for squared error or 1/n for cross-entropy in the dataset gradient), and ask me one question that would confirm it before you explain. Then suggest what to try next and why.',
    '',
    'Wait for my numbers.',
  ].join('\n');
}

const SYSTEM: Record<Os, string> = { unix: 'macOS / Linux', powershell: 'Windows with PowerShell', cmd: 'Windows with CMD' };
const PATH: Record<SetupPath, string> = {
  fresh: 'I am setting it up from scratch.',
  existing: 'I already have Python and want to validate my existing setup without recreating it.',
};

/** Help with the Outfitter's Table: diagnose a Python environment on one system, from scratch or an existing one. */
export function setupHelpPrompt(os: Os, path: SetupPath, validationCell: string): string {
  return [
    `I am preparing a Python environment for Machine Learning study on ${SYSTEM[os]}. ${PATH[path]}`,
    'The goal: Python 3.11+, a virtual environment, NumPy, JupyterLab and Matplotlib, installed with `python -m pip` into that environment.',
    '',
    'Help me diagnose step by step. Before suggesting anything, ask me for the exact command I ran and its full output. Prefer official tooling (venv, pip) and explain why each fix works.',
    '',
    'Done means this cell runs in JupyterLab:',
    '```python',
    validationCell,
    '```',
  ].join('\n');
}

/** A spoken quiz on the Vocabulary Line's terms. */
export function vocabularyPrompt(terms: readonly string[]): string {
  return [
    ...ENGLISH_COACH,
    '',
    `Quiz me on these Machine Learning terms, in English: ${terms.join(', ')}.`,
    '',
    'For each, ask me to define it in my own words and use it in a sentence about my work. Correct the definition and my grammar, give pronunciation tips for a Brazilian Portuguese speaker when useful, then give a crisper version. Mix the order and come back to the ones I miss.',
  ].join('\n');
}
