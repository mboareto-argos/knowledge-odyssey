import type { Skill, SkillGroup } from './schema';

/**
 * The skill tree. DEMO CONTENT, like the quest texts: drawn from the
 * curriculum topics, to be replaced by the real plan. It claims nothing about
 * what has been studied — mastery lives in the journal and starts empty.
 *
 * Mastery is assessed on its own: completing the places that teach a skill,
 * or beating a boss, never grants it. A skill opens for assessment once one of
 * its places has been started and the skills it builds on have Bronze.
 */

export const SKILL_LEVELS = ['bronze', 'silver', 'gold'] as const;
export type SkillLevel = (typeof SKILL_LEVELS)[number];

export interface MasteryCriterion {
  readonly id: string;
  readonly label: string;
  /** What the learner is asked to write as evidence. */
  readonly prompt: string;
}

export interface MasteryLevel {
  readonly name: string;
  /** What this level means (from the brief). */
  readonly meaning: string;
  /** Each needs written evidence; all of them make the level. */
  readonly criteria: readonly MasteryCriterion[];
}

export const MASTERY: Readonly<Record<SkillLevel, MasteryLevel>> = {
  bronze: {
    name: 'Bronze',
    meaning: 'Recognises and explains the basic concepts.',
    criteria: [{ id: 'explain', label: 'Explain the basics', prompt: 'Explain the core ideas in your own words, without notes, as you would to someone new to them.' }],
  },
  silver: {
    name: 'Silver',
    meaning: 'Solves problems and implements solutions.',
    criteria: [
      { id: 'solve', label: 'Solve problems', prompt: 'Which problems did you solve on your own, and how?' },
      { id: 'implement', label: 'Implement a solution', prompt: 'What did you implement, and how did you check that it works? Link the code if you can.' },
    ],
  },
  gold: {
    name: 'Gold',
    meaning: 'Can teach it, compare approaches and defend technical decisions.',
    criteria: [
      { id: 'teach', label: 'Teach it', prompt: 'Who did you teach, or what did you write for others? What questions came up?' },
      { id: 'compare', label: 'Compare approaches', prompt: 'Which approaches did you compare, and when does each one win?' },
      { id: 'defend', label: 'Defend a decision', prompt: 'Which technical decision did you defend, and with what arguments?' },
    ],
  },
};

export const SKILL_GROUPS: SkillGroup[] = [
  { id: 'fundamentals', name: 'AI Fundamentals', summary: 'The mathematics and core ideas every model rests on.' },
  { id: 'deep-learning', name: 'Deep Learning', summary: 'Neural networks, how they learn, and the transformer.' },
  { id: 'engineering', name: 'AI Engineering', summary: 'Building with LLMs: retrieval, agents, evaluation and production.' },
  { id: 'research', name: 'Research Frontier', summary: 'Reading, reproducing and extending research.' },
];

export const SKILLS: Skill[] = [
  // AI Fundamentals
  { id: 'linear-algebra', group: 'fundamentals', name: 'Linear Algebra', summary: 'Vectors, matrices and matrices as transformations.', places: ['w1-library'], builds: [] },
  { id: 'calculus', group: 'fundamentals', name: 'Calculus', summary: 'Derivatives, gradients and gradient descent.', places: ['w1-observatory'], builds: [] },
  { id: 'probability', group: 'fundamentals', name: 'Probability', summary: 'Distributions, expectation, variance and Bayes’ rule.', places: ['w1-cottage'], builds: [] },
  {
    id: 'machine-learning',
    group: 'fundamentals',
    name: 'Machine Learning',
    summary: 'Fitting models, and why they overfit or generalise.',
    places: ['w1-yard', 'w1-stones'],
    builds: ['linear-algebra', 'calculus', 'probability'],
  },
  // Deep Learning
  { id: 'neural-networks', group: 'deep-learning', name: 'Neural Networks', summary: 'Perceptrons, layers and activation functions.', places: ['w2-shrine'], builds: ['machine-learning'] },
  { id: 'backpropagation', group: 'deep-learning', name: 'Backpropagation', summary: 'How errors flow backwards and weights learn.', places: ['w2-tree'], builds: ['neural-networks', 'calculus'] },
  { id: 'embeddings', group: 'deep-learning', name: 'Embeddings', summary: 'Tokenisation and turning tokens into vectors.', places: ['w2-hut'], builds: ['linear-algebra'] },
  {
    id: 'transformers',
    group: 'deep-learning',
    name: 'Transformers',
    summary: 'Attention, the transformer block, pretraining.',
    places: ['w2-trial', 'w2-well'],
    builds: ['backpropagation', 'embeddings'],
  },
  // AI Engineering
  {
    id: 'prompting',
    group: 'engineering',
    name: 'LLM APIs and Prompting',
    summary: 'Prompts, structured outputs and function calling.',
    places: ['w3-scriptorium'],
    builds: ['transformers'],
  },
  { id: 'rag', group: 'engineering', name: 'RAG', summary: 'Chunking, vector search, reranking and grounded answers.', places: ['w3-mill', 'w3-sphinx'], builds: ['prompting', 'embeddings'] },
  { id: 'fine-tuning', group: 'engineering', name: 'Fine-tuning', summary: 'When adapting a model beats prompting, and how.', places: ['w3-archive', 'w2-well'], builds: ['transformers'] },
  { id: 'local-models', group: 'engineering', name: 'Local Models', summary: 'Running and comparing open models on your own machine.', places: ['w3-stall'], builds: ['prompting'] },
  { id: 'agents', group: 'engineering', name: 'Agents', summary: 'Tool calling, MCP, planning, memory and context.', places: ['w4-forge', 'w4-lighthouse'], builds: ['prompting'] },
  {
    id: 'multi-agent',
    group: 'engineering',
    name: 'Multi-agent Systems',
    summary: 'Agents working together, autonomy limits and human approval.',
    places: ['w4-relay', 'w4-roost', 'w4-shrine'],
    builds: ['agents'],
  },
  { id: 'evaluation', group: 'engineering', name: 'Evaluation', summary: 'Datasets, graders and catching regressions.', places: ['w5-foundry', 'w3-sphinx'], builds: ['rag'] },
  { id: 'observability', group: 'engineering', name: 'Observability', summary: 'Tracing and seeing inside a running AI system.', places: ['w5-hall'], builds: ['evaluation'] },
  { id: 'production', group: 'engineering', name: 'Production', summary: 'Deploying, scaling, latency and cost.', places: ['w5-line', 'w5-booth'], builds: ['observability'] },
  { id: 'ai-security', group: 'engineering', name: 'AI Security', summary: 'Prompt injection and defending AI systems.', places: ['w5-scrap'], builds: ['agents'] },
  // Research Frontier
  { id: 'papers', group: 'research', name: 'Reading Papers', summary: 'Reading, reproducing and critiquing research.', places: ['w6-lens'], builds: ['transformers'] },
  { id: 'inference', group: 'research', name: 'Inference Optimisation', summary: 'Quantisation and faster inference.', places: ['w6-compass'], builds: ['production'] },
  { id: 'multimodal', group: 'research', name: 'Multimodal AI', summary: 'Models that see, hear and read.', places: ['w6-tree'], builds: ['transformers'] },
  {
    id: 'applied-research',
    group: 'research',
    name: 'Applied Research',
    summary: 'Asking a question, running the experiment, writing it up.',
    places: ['w6-stairs', 'w6-monolith'],
    builds: ['papers', 'evaluation'],
  },
];
