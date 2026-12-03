import type { Skill, SkillGroup } from './schema';

/**
 * The skill tree: technical skills in six groups and a Professional English
 * group that runs across the whole journey. Each skill says specifically
 * what Bronze, Silver and Gold mean for it; the generic evidence criteria
 * (MASTERY below) still apply to every one. See ADR 0013.
 *
 * Mastery is assessed on its own: completing the places that teach a skill,
 * or beating a boss, never grants it. A skill opens for assessment once one of
 * its places has been started and the skills it builds on have Bronze.
 * Mastery lives in the journal and starts empty.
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
  { id: 'engineering', name: 'LLM Engineering', summary: 'Building applications with language models: prompts, tools, retrieval and adaptation.' },
  { id: 'agents', name: 'Agentic Systems', summary: 'Agents that plan, act and cooperate — within limits people set.' },
  { id: 'production', name: 'Production AI', summary: 'Evaluating, observing, securing and operating AI systems.' },
  { id: 'research', name: 'Research Frontier', summary: 'Reading, reproducing and extending research.' },
  { id: 'english', name: 'Professional English', summary: 'Clear, natural and precise technical communication, practised in every world.' },
];

type L = Skill['levels'];
const lv = (bronze: string, silver: string, gold: string): L => ({ bronze, silver, gold });

export const SKILLS: Skill[] = [
  // AI Fundamentals
  {
    id: 'linear-algebra', group: 'fundamentals', name: 'Linear Algebra', summary: 'Vectors, matrices and matrices as transformations.', places: ['w1-library', 'w1-stones'], builds: [],
    levels: lv('Explain vectors, dot products and matrix products, and a matrix as a transformation, without notes.', 'Implement matrix operations from scratch and use them to solve problems (projections, distances, a linear model in matrix form).', 'Teach linear algebra through ML examples, and compare formulations (loops vs vectorised, normal equations vs gradient descent) with their trade-offs.'),
  },
  {
    id: 'calculus', group: 'fundamentals', name: 'Calculus and Optimisation', summary: 'Derivatives, gradients, loss functions and gradient descent.', places: ['w1-observatory'], builds: [],
    levels: lv('Explain derivatives, gradients and why gradient descent moves against the gradient.', 'Derive the gradients of common losses by hand and implement gradient descent that converges with a learning rate you chose.', 'Teach optimisation, compare losses and optimisers, and explain when and why training diverges or stalls.'),
  },
  {
    id: 'probability', group: 'fundamentals', name: 'Probability and Statistics', summary: 'Distributions, expectation, variance, Bayes’ rule and likelihood.', places: ['w1-cottage'], builds: [],
    levels: lv('Explain random variables, expectation, variance and Bayes’ rule with examples.', 'Solve probability problems and derive a loss from maximum likelihood.', 'Teach probabilistic reasoning in ML, and judge statistical claims (significance, variance across runs, sampling bias).'),
  },
  {
    id: 'machine-learning', group: 'fundamentals', name: 'Machine Learning', summary: 'Supervised and unsupervised learning, evaluation and generalisation.', places: ['w1-camp', 'w1-yard', 'w1-stones'], builds: ['linear-algebra', 'calculus', 'probability'],
    levels: lv('Explain the learning loop, supervised vs unsupervised learning, and over- and underfitting.', 'Build and evaluate regression, classification and clustering models from scratch, choosing models by validation.', 'Teach evaluation and generalisation, spot flawed evaluations, and defend model and metric choices for a real problem.'),
  },
  // Deep Learning
  {
    id: 'neural-networks', group: 'deep-learning', name: 'Neural Networks', summary: 'Perceptrons, layers, activations and the forward pass.', places: ['w2-camp', 'w2-shrine'], builds: ['machine-learning'],
    levels: lv('Explain perceptrons, layers, activation functions and why depth needs non-linearity.', 'Implement a vectorised multilayer network forward pass and reason about activations in practice.', 'Teach how networks represent functions, and compare architectures and activations with their trade-offs.'),
  },
  {
    id: 'backpropagation', group: 'deep-learning', name: 'Backpropagation and Training', summary: 'How errors flow backwards, and the optimisers that train deep networks.', places: ['w2-tree'], builds: ['neural-networks', 'calculus'],
    levels: lv('Explain backpropagation as the chain rule, and what SGD, momentum and Adam do.', 'Implement autograd for a small network, pass a gradient check, and train real networks in PyTorch.', 'Teach backpropagation, diagnose training problems (vanishing gradients, bad initialisation, divergence) and justify optimiser choices.'),
  },
  {
    id: 'embeddings', group: 'deep-learning', name: 'Tokens and Embeddings', summary: 'Tokenisation and turning tokens into vectors of meaning.', places: ['w2-hut', 'w3-mill'], builds: ['linear-algebra'],
    levels: lv('Explain tokenisation (BPE) and what an embedding space captures.', 'Implement a BPE tokenizer and use embeddings for similarity and retrieval.', 'Teach how tokenisation and embeddings shape model behaviour, and compare embedding models for a task with evidence.'),
  },
  {
    id: 'transformers', group: 'deep-learning', name: 'Transformers', summary: 'Attention, Query–Key–Value, the transformer block, pretraining.', places: ['w2-trial', 'w2-well'], builds: ['backpropagation', 'embeddings'],
    levels: lv('Explain attention, Query, Key and Value, and the parts of a transformer block.', 'Implement self-attention and a small transformer from scratch, and train it.', 'Teach the transformer in depth, and compare architecture variants and their effects on training and quality.'),
  },
  // LLM Engineering
  {
    id: 'prompting', group: 'engineering', name: 'Prompting and Tool Calling', summary: 'LLM APIs, context windows, prompts, structured outputs and function calling.', places: ['w3-camp', 'w3-scriptorium'], builds: ['transformers'],
    levels: lv('Explain context windows, sampling, structured outputs and how tool calling works.', 'Build prompts evaluated against a test set, schema-validated outputs and robust tool calls with error handling.', 'Teach prompt and tool design, and defend prompt choices with evaluation results and safety in mind.'),
  },
  {
    id: 'rag', group: 'engineering', name: 'Retrieval-Augmented Generation', summary: 'Chunking, vector and hybrid search, reranking and grounded answers.', places: ['w3-mill', 'w3-sphinx'], builds: ['prompting', 'embeddings'],
    levels: lv('Explain the RAG pipeline, chunking, vector databases and why RAG reduces but does not remove hallucination.', 'Build a RAG service with hybrid search and reranking, measured with retrieval and answer-quality metrics.', 'Teach RAG design, diagnose retrieval failures, and compare retrieval strategies with evidence.'),
  },
  {
    id: 'fine-tuning', group: 'engineering', name: 'Fine-tuning', summary: 'Pretraining vs fine-tuning, LoRA, and when adapting a model beats prompting.', places: ['w2-well', 'w3-archive', 'w3-spire'], builds: ['transformers'],
    levels: lv('Explain pretraining, fine-tuning and LoRA, and what each changes in a model.', 'Fine-tune a model with LoRA and compare it with prompting on the same test set.', 'Teach when to prompt, retrieve or fine-tune, and defend the choice for a real case with cost and quality numbers.'),
  },
  {
    id: 'local-models', group: 'engineering', name: 'Local Models', summary: 'Running and comparing open models on your own machine.', places: ['w3-stall'], builds: ['prompting'],
    levels: lv('Explain what open and local models are, and the trade-offs of running them yourself.', 'Run local models, call them from your code and compare them with hosted ones on your own test set.', 'Teach local deployment choices and defend hosted vs local for a case, including privacy and cost.'),
  },
  // Agentic Systems
  {
    id: 'agents', group: 'agents', name: 'Agent Architecture', summary: 'Workflows vs agents, the agent loop, tools, MCP, planning, memory and state.', places: ['w4-camp', 'w4-forge', 'w4-lighthouse'], builds: ['prompting'],
    levels: lv('Explain workflows vs agents, the agent loop, MCP, and the difference between context, memory and state.', 'Build an agent from scratch that plans, uses tools over MCP, keeps memory and resumes from saved state.', 'Teach agent design, and compare architectures and frameworks with their failure modes.'),
  },
  {
    id: 'agent-safety', group: 'agents', name: 'Human Oversight and Guardrails', summary: 'Approvals, permissions, budgets, guardrails and autonomy limits.', places: ['w4-roost', 'w4-shrine'], builds: ['agents'],
    levels: lv('Explain human-in-the-loop, least privilege and the guardrails an agent with write access needs.', 'Add approvals, permissions, budgets and validation to an agent, and show each one working.', 'Teach how to set autonomy limits, and defend them for a real case against both risk and friction.'),
  },
  {
    id: 'multi-agent', group: 'agents', name: 'Multi-agent Systems', summary: 'Orchestrators, specialists, hand-offs and shared state.', places: ['w4-relay'], builds: ['agents'],
    levels: lv('Explain multi-agent patterns (orchestrator–workers, hand-offs) and when they are worth it.', 'Build a traced multi-agent system and measure it against a single agent.', 'Teach multi-agent design and defend, with numbers, when several agents beat one.'),
  },
  // Production AI
  {
    id: 'evaluation', group: 'production', name: 'LLM Evaluation', summary: 'Evaluation datasets, graders, LLM-as-judge and regression tests.', places: ['w5-foundry', 'w3-sphinx'], builds: ['rag'],
    levels: lv('Explain evaluation datasets, code-based checks, reference scoring and LLM-as-judge with its biases.', 'Build an evaluation framework that runs in CI and catches regressions, with a calibrated judge.', 'Teach evaluation strategy, and defend metrics and datasets for a real product.'),
  },
  {
    id: 'observability', group: 'production', name: 'Observability', summary: 'Tracing, metrics and monitoring of quality, cost and latency.', places: ['w5-hall'], builds: ['evaluation'],
    levels: lv('Explain traces, metrics and the signals of silent degradation in AI systems.', 'Instrument an AI system with OpenTelemetry, build dashboards and alerts, and fix a problem found from a trace.', 'Teach AI observability and lead a blameless post-mortem.'),
  },
  {
    id: 'production', group: 'production', name: 'Production Operations', summary: 'Architecture, deployment, resilience, scalability, latency and cost.', places: ['w5-post', 'w5-line', 'w5-booth'], builds: ['observability'],
    levels: lv('Explain the architecture of a production AI system and the failure modes of its dependencies.', 'Deploy a resilient AI service within latency and cost budgets, with caching, routing and a readiness checklist.', 'Teach production AI operations, and defend cost, latency and quality trade-offs at scale.'),
  },
  {
    id: 'ai-security', group: 'production', name: 'AI Security and Privacy', summary: 'Prompt injection, data leaks, privacy and architectural defences.', places: ['w5-scrap'], builds: ['agents'],
    levels: lv('Explain prompt injection (direct and indirect), data exfiltration and privacy risks in AI systems.', 'Reproduce attacks against your own system, mitigate them and keep them as regression tests.', 'Teach AI threat modelling and defend an architecture’s security posture, including residual risk.'),
  },
  // Research Frontier
  {
    id: 'papers', group: 'research', name: 'Reading Papers and Research Method', summary: 'How research works, reading papers critically, and judging methodology.', places: ['w6-camp', 'w6-lens'], builds: ['transformers'],
    levels: lv('Explain how AI research is published and what makes a result trustworthy.', 'Read papers in three passes and write critical summaries and a reviewer-style report.', 'Teach paper reading, lead a journal club, and judge a paper’s methodology in depth.'),
  },
  {
    id: 'inference', group: 'research', name: 'Inference and Local Infrastructure', summary: 'Quantisation, compression, inference servers and local AI infrastructure.', places: ['w6-compass'], builds: ['local-models', 'transformers'],
    levels: lv('Explain quantisation, compression and what makes inference fast or slow.', 'Quantise models, benchmark them, and serve them from local infrastructure under load.', 'Teach inference optimisation and defend hardware and serving choices with measurements.'),
  },
  {
    id: 'multimodal', group: 'research', name: 'Multimodal AI', summary: 'Vision-language models and how images become tokens.', places: ['w6-tree'], builds: ['transformers'],
    levels: lv('Explain how vision-language models encode images and connect them to language.', 'Build and evaluate a vision-language application, with its failure types.', 'Teach multimodal architectures and compare approaches for a real use case.'),
  },
  {
    id: 'applied-research', group: 'research', name: 'Applied Research', summary: 'Reproducing results, emerging architectures and contributions of your own.', places: ['w6-stairs', 'w6-monolith'], builds: ['papers', 'evaluation'],
    levels: lv('Explain how to reproduce a result and what emerging architectures change compared with the transformer.', 'Reproduce a published result and extend it with your own experiment, written up as a paper.', 'Teach research practice, defend findings against questions, and make a contribution others use.'),
  },
  // Professional English
  {
    id: 'technical-reading', group: 'english', name: 'Technical Reading and Vocabulary', summary: 'Reading documentation, books and papers in English, and owning the vocabulary.', places: ['w1-camp', 'w1-library', 'w2-shrine', 'w2-well', 'w3-stall', 'w4-forge'], builds: [],
    levels: lv('Read technical texts in English and keep a glossary with your own definitions and examples.', 'Read documentation and papers at working speed and summarise them accurately in English.', 'Read critically in English, and explain dense texts to others with precise vocabulary.'),
  },
  {
    id: 'listening', group: 'english', name: 'Listening', summary: 'Understanding lectures, talks and discussions in English.', places: ['w1-cottage', 'w2-hut', 'w6-tree'], builds: [],
    levels: lv('Follow technical lectures in English, noting unfamiliar terms.', 'Understand talks without subtitles and summarise them accurately.', 'Follow fast, accented or informal technical discussions and respond to them in real time.'),
  },
  {
    id: 'speaking', group: 'english', name: 'Spontaneous Speaking', summary: 'Explaining ideas aloud in English without a script.', places: ['w1-observatory', 'w2-camp', 'w2-tree', 'w3-camp', 'w4-camp', 'w5-post', 'w6-camp'], builds: [],
    levels: lv('Explain a familiar concept aloud in English for two minutes without a script.', 'Speak about any topic of the journey for five minutes, fluently and with few hesitations.', 'Speak naturally and precisely, adapting to the audience and handling interruptions.'),
  },
  {
    id: 'technical-writing', group: 'english', name: 'Technical Writing', summary: 'Notes, posts, reports and decision documents in English.', places: ['w1-stones', 'w3-archive', 'w4-shrine', 'w5-scrap', 'w6-monolith'], builds: ['technical-reading'],
    levels: lv('Write short, correct technical notes and posts in English.', 'Write decision notes, reports and essays that are clear, structured and accurate.', 'Write documents others rely on — reports, proposals, papers — with a precise and natural style.'),
  },
  {
    id: 'technical-explanation', group: 'english', name: 'Technical Explanations', summary: 'Explaining how things work, to engineers and to non-engineers.', places: ['w3-scriptorium', 'w3-mill', 'w4-roost', 'w5-foundry', 'w6-compass'], builds: ['speaking', 'technical-reading'],
    levels: lv('Explain a mechanism in English to an engineer, step by step.', 'Explain complex systems in English to both technical and non-technical audiences, adapting the level.', 'Explain under questioning, using analogies and precise terms, so others can teach it in turn.'),
  },
  {
    id: 'architecture-discussion', group: 'english', name: 'Architecture Discussions', summary: 'Discussing designs, trade-offs and incidents in English.', places: ['w4-lighthouse', 'w5-hall', 'w5-booth'], builds: ['technical-explanation'],
    levels: lv('Describe an architecture and its trade-offs in English.', 'Take part in design discussions and post-mortems in English, arguing for and against options.', 'Lead architecture discussions in English, building agreement and handling disagreement.'),
  },
  {
    id: 'presentations', group: 'english', name: 'Technical Presentations', summary: 'Presenting projects and research in English, and taking questions.', places: ['w1-yard', 'w2-trial', 'w3-sphinx', 'w4-relay', 'w5-line', 'w6-lens', 'w6-stairs'], builds: ['technical-explanation'],
    levels: lv('Give a prepared 5-minute technical presentation in English.', 'Give 10–15 minute presentations in English and answer questions clearly.', 'Give conference-quality talks in English, engaging the audience and handling hard questions.'),
  },
  {
    id: 'professional-communication', group: 'english', name: 'Natural Professional Communication', summary: 'Communicating in English with the ease and precision of daily work.', places: ['w1-guardian', 'w2-hydra', 'w3-spire', 'w4-kraken', 'w5-colossus', 'w6-singularity'], builds: ['presentations', 'architecture-discussion', 'listening', 'technical-writing'],
    levels: lv('Defend your work orally in English in an assessment, with preparation.', 'Communicate naturally in English across meetings, writing and presentations at work.', 'Communicate in English with the clarity, nuance and confidence of a senior technical leader.'),
  },
];
