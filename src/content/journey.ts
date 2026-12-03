import type { ActivityKind } from './balance';
import { JourneySchema, type Journey, type NodeKind, type QuestNode } from './schema';
import { ITEMS } from './items';
import { SKILL_GROUPS, SKILLS } from './skills';

/**
 * The journey: six worlds, seven places each. DEMO CONTENT — the quest texts
 * are placeholders built from the curriculum topics, to be replaced by the real
 * plan. They claim nothing about what has been studied: progress lives
 * elsewhere and starts empty.
 *
 * Inside a world: checkpoint → first main → second main → boss. The side quest
 * and the discovery open after the first main; the challenge after the second;
 * the boss needs both mains and the challenge. Each world's checkpoint needs
 * the previous world's boss.
 */

interface Stop {
  place: string;
  title: string;
  summary: string;
  topics: string[];
  objectives: string[];
  completion?: string;
}

interface WorldPlan {
  id: string;
  name: string;
  theme: string;
  boss: string;
  checkpoint: Stop;
  main: [Stop, Stop];
  side: Stop;
  challenge: Stop;
  discovery: Stop;
  bossStop: Stop;
  rubric: Rubric;
}

/** Required activities complete a place; mastery activities prove mastery. */
const ACTIVITIES: Record<NodeKind, { required: ActivityKind[]; mastery: ActivityKind[] }> = {
  checkpoint: { required: ['activeReview'], mastery: ['explainWithoutNotes'] },
  main: { required: ['guidedExercise', 'independentExercise'], mastery: ['explainWithoutNotes'] },
  side: { required: ['guidedExercise'], mastery: ['activeReview'] },
  discovery: { required: ['activeReview'], mastery: ['explainWithoutNotes'] },
  challenge: { required: ['practicalChallenge'], mastery: ['englishPresentation'] },
  boss: { required: ['bossPassed'], mastery: [] },
};

type Rubric = NonNullable<QuestNode['rubric']>;

/** The four things every boss checks (from the brief), worded per world. */
function rubric(explain: string, solve: string, implement: string, justify: string): Rubric {
  return [
    { id: 'explain', label: 'Explain the concepts', description: explain },
    { id: 'solve', label: 'Solve exercises', description: solve },
    { id: 'implement', label: 'Implement a solution', description: implement },
    { id: 'justify', label: 'Justify technical decisions', description: justify },
  ];
}

const COMPLETION: Record<NodeKind, string> = {
  checkpoint: 'Review the previous stage and explain its key ideas without notes.',
  main: 'Solve the exercises on your own and explain the concepts without notes.',
  side: 'Finish the guided exercises and one active review session.',
  discovery: 'Write a short note on what you found and why it matters.',
  challenge: 'Build the practical project and present it in English.',
  boss: 'Pass the boss rubric: explain, solve, implement and justify.',
};

const PLANS: WorldPlan[] = [
  {
    id: 'w1',
    name: 'The Foundations',
    theme: 'Fields, hills, a great library and an observatory.',
    boss: 'The Mathematical Guardian',
    checkpoint: { place: 'w1-camp', title: 'Trailhead: Setting Out', summary: 'Map the journey ahead and set up your study routine and tools.', topics: ['Study plan', 'Python and notebooks'], objectives: ['Set up a notebook environment', 'Describe the six worlds in your own words'] },
    main: [
      { place: 'w1-library', title: 'Vectors and Matrices', summary: 'Linear algebra as the language of models: vectors, matrices and the operations between them.', topics: ['Linear algebra', 'Vectors and matrices', 'Matrix multiplication'], objectives: ['Compute dot products and matrix products by hand', 'Explain a matrix as a transformation'] },
      { place: 'w1-observatory', title: 'Derivatives and Gradients', summary: 'How functions change, and how gradients point the way downhill.', topics: ['Derivatives', 'Gradients', 'Gradient descent'], objectives: ['Differentiate common functions', 'Run gradient descent on a small function by hand'] },
    ],
    side: { place: 'w1-cottage', title: 'Probability and Statistics', summary: 'Distributions, expectation and variance: reasoning under uncertainty.', topics: ['Probability', 'Statistics'], objectives: ['Compute expectation and variance', 'Explain Bayes’ rule with an example'] },
    challenge: { place: 'w1-yard', title: 'Regression from Scratch', summary: 'Fit linear and logistic regression with your own gradient descent.', topics: ['Regression', 'Classification', 'Gradient descent'], objectives: ['Implement linear regression without a library', 'Compare train and test error'] },
    discovery: { place: 'w1-stones', title: 'Overfitting and Generalisation', summary: 'Why a model that remembers everything learns nothing new.', topics: ['Overfitting', 'Generalisation', 'Regularisation'], objectives: ['Show overfitting on a toy dataset', 'Explain the bias–variance trade-off'] },
    bossStop: { place: 'w1-guardian', title: 'The Mathematical Guardian', summary: 'Final assessment of the foundations of machine learning.', topics: ['Linear algebra', 'Calculus', 'Probability', 'ML fundamentals'], objectives: ['Explain the concepts without notes', 'Solve the exercise set', 'Implement a model end to end', 'Justify your choices'] },
    rubric: rubric(
      'Without notes, explain vectors and matrices as transformations, what a gradient is, and why models overfit.', 'Solve a set of matrix products, derivatives and probability questions with no reference open.', 'Implement linear regression with your own gradient descent and show train versus test error.', 'Defend your choice of learning rate, features and how you checked for overfitting.'),
  },
  {
    id: 'w2',
    name: 'The Neural Universe',
    theme: 'A forest of neurons, shrines and living networks.',
    boss: 'The Transformer Titan',
    checkpoint: { place: 'w2-camp', title: 'Lantern Grove: Looking Back', summary: 'Consolidate the foundations before going deep.', topics: ['Review of World 1'], objectives: ['Explain gradient descent and overfitting without notes'] },
    main: [
      { place: 'w2-shrine', title: 'Perceptrons and Activations', summary: 'From a single neuron to layers, and the non-linearities that make them work.', topics: ['Neural networks', 'Perceptrons', 'Activation functions'], objectives: ['Build a perceptron by hand', 'Compare ReLU, sigmoid and tanh'] },
      { place: 'w2-tree', title: 'Backpropagation', summary: 'How errors flow backwards and weights learn.', topics: ['Backpropagation', 'Deep learning'], objectives: ['Derive backprop for a two-layer network', 'Train a small MLP from scratch'] },
    ],
    side: { place: 'w2-hut', title: 'Embeddings and Tokenisation', summary: 'Turning text into tokens and tokens into vectors.', topics: ['Tokenisation', 'Embeddings'], objectives: ['Train a tiny tokenizer', 'Explore an embedding space'] },
    challenge: { place: 'w2-trial', title: 'Attention by Hand', summary: 'Implement scaled dot-product attention and a transformer block.', topics: ['Attention', 'Transformers'], objectives: ['Implement attention in plain code', 'Present the transformer block in English'] },
    discovery: { place: 'w2-well', title: 'Pretraining and Fine-tuning', summary: 'What large models learn first, and how they are adapted.', topics: ['Pretraining', 'Fine-tuning'], objectives: ['Summarise how pretraining works', 'Compare full fine-tuning and adapters'] },
    bossStop: { place: 'w2-hydra', title: 'The Transformer Titan', summary: 'Final assessment of neural networks and transformers.', topics: ['Neural networks', 'Backpropagation', 'Attention', 'Transformers'], objectives: ['Explain the transformer without notes', 'Implement a small transformer', 'Justify design choices'] },
    rubric: rubric(
      'Explain backpropagation and attention without notes.', 'Derive gradients for a small network by hand.', 'Implement a small transformer block.', 'Justify your architecture and training choices.'),
  },
  {
    id: 'w3',
    name: 'The LLM Frontier',
    theme: 'A city of scribes, digital libraries and research halls.',
    boss: 'The Knowledge Devourer',
    checkpoint: { place: 'w3-camp', title: 'Caravan Rest: Looking Back', summary: 'Consolidate deep learning before building with LLMs.', topics: ['Review of World 2'], objectives: ['Explain attention without notes'] },
    main: [
      { place: 'w3-scriptorium', title: 'LLM APIs and Prompting', summary: 'Calling models well: prompts, structured outputs and function calling.', topics: ['LLM APIs', 'Prompt engineering', 'Structured outputs', 'Function calling'], objectives: ['Get validated JSON from a model', 'Call a function from a model response'] },
      { place: 'w3-mill', title: 'RAG Pipelines', summary: 'Retrieval-augmented generation: chunking, vector search and reranking.', topics: ['RAG', 'Vector databases', 'Chunking', 'Reranking'], objectives: ['Build a RAG pipeline over your own notes', 'Measure retrieval quality'] },
    ],
    side: { place: 'w3-stall', title: 'Local Models', summary: 'Running open models on your own machine.', topics: ['Local models'], objectives: ['Run a local model', 'Compare it with a hosted one'] },
    challenge: { place: 'w3-sphinx', title: 'A Question-Answering Service', summary: 'Ship a small RAG service with evaluation.', topics: ['RAG', 'Evaluation'], objectives: ['Build and evaluate the service', 'Present the design in English'] },
    discovery: { place: 'w3-archive', title: 'Fine-tuning an LLM', summary: 'When fine-tuning beats prompting, and when it does not.', topics: ['Fine-tuning'], objectives: ['Write a decision note: prompt, RAG or fine-tune'] },
    bossStop: { place: 'w3-spire', title: 'The Knowledge Devourer', summary: 'Final assessment of LLM engineering.', topics: ['Prompting', 'RAG', 'Vector databases', 'Fine-tuning'], objectives: ['Explain RAG trade-offs', 'Implement a robust pipeline', 'Defend your choices'] },
    rubric: rubric(
      'Explain RAG, prompting and fine-tuning trade-offs.', 'Diagnose failing retrieval cases.', 'Implement a robust RAG pipeline with evaluation.', 'Defend prompt versus RAG versus fine-tuning for a case.'),
  },
  {
    id: 'w4',
    name: 'Agentic Realms',
    theme: 'An archipelago of outposts, portals and automated ruins.',
    boss: 'The Autonomous Overlord',
    checkpoint: { place: 'w4-camp', title: 'Harbour Camp: Looking Back', summary: 'Consolidate LLM engineering before building agents.', topics: ['Review of World 3'], objectives: ['Explain function calling and RAG without notes'] },
    main: [
      { place: 'w4-forge', title: 'Tools and Tool Calling', summary: 'Giving models tools, and the MCP protocol that connects them.', topics: ['Tools', 'Tool calling', 'MCP'], objectives: ['Build a tool-using agent', 'Expose a tool over MCP'] },
      { place: 'w4-lighthouse', title: 'Planning and Execution', summary: 'Agentic workflows: plans, loops, memory and context.', topics: ['Agentic workflows', 'Planning', 'Memory', 'Context management'], objectives: ['Build a plan–act–check loop', 'Manage context over a long task'] },
    ],
    side: { place: 'w4-roost', title: 'Human in the Loop', summary: 'Where people approve, correct and steer agents.', topics: ['Human-in-the-loop'], objectives: ['Add an approval step to an agent'] },
    challenge: { place: 'w4-relay', title: 'A Multi-agent System', summary: 'Several agents passing work between them.', topics: ['Multi-agent systems'], objectives: ['Build two cooperating agents', 'Present the architecture in English'] },
    discovery: { place: 'w4-shrine', title: 'Autonomy and Decisions', summary: 'How much should an agent decide on its own?', topics: ['Autonomy', 'Decision making'], objectives: ['Write a note on autonomy levels'] },
    bossStop: { place: 'w4-kraken', title: 'The Autonomous Overlord', summary: 'Final assessment of agentic systems.', topics: ['Tools', 'Planning', 'Memory', 'Multi-agent systems'], objectives: ['Explain agent architectures', 'Implement a reliable agent', 'Justify autonomy limits'] },
    rubric: rubric(
      'Explain agent architectures and tool calling.', 'Design a plan for a long multi-step task.', 'Implement a reliable tool-using agent.', 'Justify where the agent may act alone and where a person approves.'),
  },
  {
    id: 'w5',
    name: 'The Production Empire',
    theme: 'An industrial metropolis of factories, servers and infrastructure.',
    boss: 'The Production Colossus',
    checkpoint: { place: 'w5-post', title: 'Maintenance Post: Looking Back', summary: 'Consolidate agents before taking AI to production.', topics: ['Review of World 4'], objectives: ['Explain tool calling and planning without notes'] },
    main: [
      { place: 'w5-foundry', title: 'Evaluation Frameworks', summary: 'Measuring AI systems: datasets, graders and regressions.', topics: ['AI engineering', 'Evaluation frameworks'], objectives: ['Build an evaluation suite', 'Catch a regression with it'] },
      { place: 'w5-hall', title: 'Observability and Tracing', summary: 'Seeing inside a running AI system.', topics: ['Observability', 'Tracing'], objectives: ['Trace a multi-step request', 'Build a quality dashboard'] },
    ],
    side: { place: 'w5-booth', title: 'Latency, Cost and Caching', summary: 'Making AI fast and affordable.', topics: ['Latency', 'Cost', 'Caching', 'Model routing'], objectives: ['Cut latency with caching', 'Route between models by cost'] },
    challenge: { place: 'w5-line', title: 'Deploy at Scale', summary: 'Ship an AI service and keep it up under load.', topics: ['Deploy', 'Scalability'], objectives: ['Deploy with monitoring', 'Present the runbook in English'] },
    discovery: { place: 'w5-scrap', title: 'Prompt Injection and Security', summary: 'Attacks on AI systems and how to defend.', topics: ['Prompt injection', 'Security'], objectives: ['Reproduce an injection', 'Write the mitigation'] },
    bossStop: { place: 'w5-colossus', title: 'The Production Colossus', summary: 'Final assessment of AI engineering in production.', topics: ['Evaluation', 'Observability', 'Security', 'Deploy'], objectives: ['Explain a production design', 'Operate it under failure', 'Justify trade-offs'] },
    rubric: rubric(
      'Explain evaluation, observability and security in production.', 'Find the cause of a regression from traces.', 'Operate a deployed service through a failure.', 'Justify cost, latency and quality trade-offs.'),
  },
  {
    id: 'w6',
    name: 'Beyond Intelligence',
    theme: 'Floating islands, cosmic structures and unknown technology.',
    boss: 'The Final Intelligence',
    checkpoint: { place: 'w6-camp', title: 'Starfall Camp: Looking Back', summary: 'Consolidate production engineering before research.', topics: ['Review of World 5'], objectives: ['Explain evaluation and observability without notes'] },
    main: [
      { place: 'w6-lens', title: 'Reading Papers', summary: 'How to read, reproduce and critique research.', topics: ['Scientific research', 'Reading papers'], objectives: ['Summarise a paper in one page', 'Reproduce one result'] },
      { place: 'w6-compass', title: 'Inference Optimisation', summary: 'Quantisation and faster inference.', topics: ['Inference optimisation', 'Quantisation'], objectives: ['Quantise a model and measure the cost', 'Explain the accuracy trade-off'] },
    ],
    side: { place: 'w6-tree', title: 'Multimodal AI', summary: 'Models that see, hear and read.', topics: ['Multimodal AI'], objectives: ['Build a small multimodal demo'] },
    challenge: { place: 'w6-stairs', title: 'Applied Research Project', summary: 'Ask a question, run the experiment, write it up.', topics: ['Applied research'], objectives: ['Run the experiment', 'Present the findings in English'] },
    discovery: { place: 'w6-monolith', title: 'Emerging Architectures', summary: 'What may come after the transformer.', topics: ['Emerging architectures', 'Advanced local models'], objectives: ['Write a note on one new architecture'] },
    bossStop: { place: 'w6-singularity', title: 'The Final Intelligence', summary: 'The last assessment of the journey.', topics: ['Research', 'Optimisation', 'Multimodal AI'], objectives: ['Explain your research', 'Defend it against questions'] },
    rubric: rubric(
      'Explain your research question and method.', 'Reproduce a published result.', 'Implement the experiment end to end.', 'Defend your findings against questions.'),
  },
];

function nodesOf(p: WorldPlan, previousBoss: string | undefined): QuestNode[] {
  const id = (s: Stop) => s.place;
  const node = (s: Stop, kind: NodeKind, requires: string[]): QuestNode => ({
    id: id(s),
    world: p.id,
    kind,
    place: s.place,
    title: s.title,
    summary: s.summary,
    objectives: s.objectives,
    topics: s.topics,
    requires,
    activities: ACTIVITIES[kind],
    completion: s.completion ?? COMPLETION[kind],
    ...(kind === 'boss' ? { rubric: p.rubric } : {}),
  });
  const [m1, m2] = p.main;
  return [
    node(p.checkpoint, 'checkpoint', previousBoss ? [previousBoss] : []),
    node(m1, 'main', [id(p.checkpoint)]),
    node(m2, 'main', [id(m1)]),
    node(p.side, 'side', [id(m1)]),
    node(p.discovery, 'discovery', [id(m1)]),
    node(p.challenge, 'challenge', [id(m2)]),
    node(p.bossStop, 'boss', [id(m1), id(m2), id(p.challenge)]),
  ];
}

export const JOURNEY: Journey = JourneySchema.parse({
  demo: true,
  worlds: PLANS.map((p, i) => ({ id: p.id, n: i + 1, name: p.name, theme: p.theme, boss: { name: p.boss, node: p.bossStop.place } })),
  nodes: PLANS.flatMap((p, i) => nodesOf(p, i > 0 ? PLANS[i - 1]!.bossStop.place : undefined)),
  groups: SKILL_GROUPS,
  skills: SKILLS,
  items: ITEMS,
});
