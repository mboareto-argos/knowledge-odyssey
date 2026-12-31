import type { ActivityKind } from './balance';
import { JourneySchema, type Journey, type NodeKind, type QuestNode } from './schema';
import { ITEMS } from './items';
import { SKILL_GROUPS, SKILLS } from './skills';

/**
 * The journey: a 12-month plan in six worlds of seven places, for an
 * experienced software engineer (C#/.NET, distributed systems, SQL, cloud)
 * becoming an AI engineer, at about 1.5–2 hours a day. English is a track
 * across every place, not a world of its own. See docs/CONTENT_PLAN.md and
 * ADR 0013.
 *
 * This file is content only: it claims nothing about what has been studied.
 * Progress lives in the journal and starts empty.
 *
 * Inside a world: checkpoint → first main → second main. The side quest and
 * the discovery open after the first main, the challenge after the second;
 * the boss needs both mains and the challenge. A world can add prerequisites
 * (`extra`) where a side or discovery holds essential content. Each world's
 * checkpoint needs the previous world's boss. The one place per world that
 * gear opens (items.ts) holds an optional deep dive, never essential content.
 */

/** Required activities complete a place; mastery activities prove mastery (unchanged per kind, so saves stay valid). */
const ACTIVITIES: Record<NodeKind, { required: ActivityKind[]; mastery: ActivityKind[] }> = {
  checkpoint: { required: ['activeReview'], mastery: ['explainWithoutNotes', 'englishPractice'] },
  main: { required: ['guidedExercise', 'independentExercise'], mastery: ['explainWithoutNotes', 'englishPractice'] },
  side: { required: ['guidedExercise'], mastery: ['activeReview', 'englishPractice'] },
  discovery: { required: ['activeReview'], mastery: ['explainWithoutNotes', 'englishPractice'] },
  challenge: { required: ['practicalChallenge'], mastery: ['englishPresentation'] },
  boss: { required: ['bossPassed'], mastery: [] },
};

/** A step: its title and the specific task (what to do, what to hand in). */
type Step = readonly [title: string, task: string];
type Steps = Partial<Record<ActivityKind, Step>>;
type Resource = import('./schema').Resource;

interface Stop {
  place: string;
  title: string;
  /** Narrative description of the place, in the world's terms. */
  summary: string;
  objective: string;
  weeks: number;
  topics: string[];
  objectives: string[];
  steps: Steps;
  completion: string;
  mastery: string;
  resources: Resource[];
  checks?: Check[];
}

type Check = NonNullable<QuestNode['checks']>[number];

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
  /** Extra prerequisites for places holding essential content (node id → node ids). */
  extra?: Record<string, string[]>;
}

type Rubric = NonNullable<QuestNode['rubric']>;

/** The five things every boss checks, worded per world. */
function rubric(explain: string, solve: string, implement: string, analyse: string, justify: string): Rubric {
  return [
    { id: 'explain', label: 'Explain the concepts', description: explain },
    { id: 'solve', label: 'Solve problems', description: solve },
    { id: 'implement', label: 'Implement a solution', description: implement },
    { id: 'analyse', label: 'Analyse critically', description: analyse },
    { id: 'justify', label: 'Justify technical decisions', description: justify },
  ];
}

const R = {
  la3b1b: { title: '3Blue1Brown — Essence of Linear Algebra', url: 'https://www.3blue1brown.com/?topic=linear-algebra', kind: 'video', note: 'A short animated series that builds the geometric intuition: vectors, linear transformations, matrix multiplication as composition, determinants.' },
  calc3b1b: { title: '3Blue1Brown — Essence of Calculus', url: 'https://www.3blue1brown.com/?topic=calculus', kind: 'video', note: 'Chapters 1–4 build the intuition: what a derivative is, the rules seen geometrically, and the chain rule.' },
  d2lCalculus: { title: 'Dive into Deep Learning — Calculus', url: 'https://d2l.ai/chapter_preliminaries/calculus.html', kind: 'book', note: 'Derivatives, partial derivatives, gradients and the chain rule as code uses them, with plots.' },
  googleGd: { title: 'Google for Developers — Gradient descent', url: 'https://developers.google.com/machine-learning/crash-course/linear-regression/gradient-descent', kind: 'course', note: 'The official crash-course pages on gradient descent and on choosing the learning rate, with interactive exercises.' },
  nn3b1b: { title: '3Blue1Brown — Neural Networks', url: 'https://www.3blue1brown.com/?topic=neural-networks' },
  mml: { title: 'Mathematics for Machine Learning (Deisenroth, Faisal, Ong)', url: 'https://mml-book.github.io/', kind: 'book', note: 'The free textbook for the formal side, with exercises: linear algebra, analytic geometry, calculus and probability for ML.' },
  cs229Models: { title: 'Stanford CS229 — Machine Learning', url: 'https://cs229.stanford.edu/', kind: 'course', note: 'The lecture notes on linear regression, logistic regression and generalisation: the derivations you rebuild here, in full.' },
  mlccOverfitting: { title: 'Google for Developers — Datasets, generalization, and overfitting', url: 'https://developers.google.com/machine-learning/crash-course/overfitting', kind: 'course', note: 'The official crash-course module on splitting data, generalisation, overfitting and L2 regularisation.' },
  mlccThresholds: { title: 'Google for Developers — Thresholds and the confusion matrix', url: 'https://developers.google.com/machine-learning/crash-course/classification/thresholding', kind: 'course', note: 'How a threshold turns probabilities into decisions, and the four cells of the confusion matrix.' },
  cs229Probability: { title: 'Stanford CS229 — Probability review and lectures', url: 'https://cs229.stanford.edu/', kind: 'course', note: 'The probability review notes and the lectures on generalised linear models and maximum likelihood, in English — also this place’s listening practice.' },
  cs229Clustering: { title: 'Stanford CS229 — Machine Learning', url: 'https://cs229.stanford.edu/', kind: 'course', note: 'The lecture notes on unsupervised learning: the k-means algorithm, its distortion function and why it only finds a local minimum.' },
  mlccClustering: { title: 'Google for Developers — Clustering', url: 'https://developers.google.com/machine-learning/clustering', kind: 'course', note: 'The official short course: what clustering is for, preparing and scaling features, similarity measures, k-means and its limits.' },
  sklearnPitfalls: { title: 'scikit-learn User Guide — Common pitfalls and recommended practices', url: 'https://scikit-learn.org/stable/common_pitfalls.html', kind: 'docs', note: 'Data leakage, with examples: split before any preprocessing, and never fit anything on the test data. The flaws the Guardian asks you to find.' },
  sklearnClustering: { title: 'scikit-learn User Guide — Clustering', url: 'https://scikit-learn.org/stable/modules/clustering.html', kind: 'docs', note: 'Only to check your own k-means and silhouette, and for the figure comparing algorithms on shapes where k-means fails.' },
  bayes3b1b: { title: '3Blue1Brown — Bayes’ theorem', url: 'https://www.3blue1brown.com/lessons/bayes-theorem', kind: 'video', note: 'Bayes’ rule seen as areas and counts: the clearest picture of how evidence updates a belief.' },
  seeingTheory: { title: 'Seeing Theory (Brown University)', url: 'https://seeing-theory.brown.edu/', kind: 'course', note: 'Interactive visual chapters on probability, distributions, the central limit theorem and inference.' },
  googleIntroMl: { title: 'Google for Developers — Introduction to Machine Learning', url: 'https://developers.google.com/machine-learning/intro-to-ml', kind: 'course', note: 'A short official course: what ML is, and supervised, unsupervised, reinforcement and generative learning.' },
  d2lIntro: { title: 'Dive into Deep Learning — Introduction', url: 'https://d2l.ai/chapter_introduction/index.html', kind: 'book', note: "Read 'Key Components' (data, models, objective functions, optimisation) and 'Kinds of Machine Learning Problems'." },
  pdshWhatIsMl: { title: 'Python Data Science Handbook — What Is Machine Learning?', url: 'https://jakevdp.github.io/PythonDataScienceHandbook/05.01-what-is-machine-learning.html', kind: 'book', note: 'A free book chapter with clear supervised and unsupervised examples; its early chapters also cover Jupyter and NumPy.' },
  d2l: { title: 'Dive into Deep Learning', url: 'https://d2l.ai/', kind: 'book', note: 'An interactive deep learning book where every idea comes with runnable code.' },
  d2lLinalg: { title: 'Dive into Deep Learning — Linear Algebra', url: 'https://d2l.ai/chapter_preliminaries/linear-algebra.html', kind: 'book', note: 'Scalars, vectors, matrices and tensors as code uses them, with reductions, dot products and norms.' },
  numpy: { title: 'NumPy — the absolute basics for beginners', url: 'https://numpy.org/doc/stable/user/absolute_beginners.html', kind: 'docs', note: 'The official guide to arrays, shapes, broadcasting and the matrix operations you will check your own code against.' },
  micrograd: { title: 'Karpathy — micrograd', url: 'https://github.com/karpathy/micrograd' },
  d2lBackprop: { title: 'Dive into Deep Learning — Backpropagation', url: 'https://d2l.ai/chapter_multilayer-perceptrons/backprop.html', kind: 'book', note: "Read '4.3.1 Computational Graphs' and '4.3.2 Backpropagation through an MLP', down to 'Checking the Backward Pass on a Minibatch'." },
  pytorchBasics: { title: 'PyTorch — Learn the Basics', url: 'https://docs.pytorch.org/tutorials/beginner/basics/intro.html', kind: 'docs', note: "The official tutorial, on Fashion-MNIST: work through 'Datasets & DataLoaders', 'Build the Neural Network', 'Automatic Differentiation with torch.autograd' and 'Optimizing Model Parameters'." },
  cs4780Perceptron: { title: 'Cornell CS4780 — Lecture 3: The Perceptron (Weinberger)', url: 'https://www.cs.cornell.edu/courses/cs4780/2018fa/lectures/lecturenote03.html', kind: 'course', note: 'The perceptron as a hyperplane, its update rule seen geometrically, and the proof that it converges when the data can be separated.' },
  d2lMlp: { title: 'Dive into Deep Learning — Multilayer Perceptrons', url: 'https://d2l.ai/chapter_multilayer-perceptrons/mlp.html', kind: 'book', note: "Read 'Limits of Linear Models: The XOR Problem' and 'Hidden Layers', down to 'Solving XOR with Two ReLU Units'." },
  nn3b1bIntro: { title: '3Blue1Brown — But what is a neural network?', url: 'https://www.3blue1brown.com/lessons/neural-networks', kind: 'video', note: 'The first lesson of the series: neurons as numbers, layers, weights and biases, and why a network is a function.' },
  cs231nNn1: { title: 'CS231n — Neural Networks Part 1', url: 'https://cs231n.github.io/neural-networks-1/', kind: 'course', note: "Read 'Commonly used activation functions' (sigmoid, tanh, ReLU and the units that die, Leaky ReLU) and 'Example feed-forward computation'." },
  colahManifolds: { title: 'Colah — Neural Networks, Manifolds, and Topology', url: 'https://colah.github.io/posts/2014-03-NN-Manifolds-Topology/', kind: 'site', note: "Read 'Continuous Visualization of Layers' and 'Topology of tanh Layers': a layer stretches, shifts and squeezes the space, and never folds it while W is invertible." },
  minbpe: { title: 'Karpathy — minbpe', url: 'https://github.com/karpathy/minbpe' },
  hfBpe: { title: 'Hugging Face LLM Course — Byte-Pair Encoding tokenization', url: 'https://huggingface.co/learn/llm-course/chapter6/5', kind: 'course', note: "Read 'Training algorithm' and 'Tokenization algorithm' with pen and paper, then 'Implementing BPE'." },
  d2lAnalogy: { title: 'Dive into Deep Learning — Word Similarity and Analogy', url: 'https://d2l.ai/chapter_natural-language-processing-pretraining/similarity-analogy.html', kind: 'book', note: "Read 'Loading Pretrained Word Vectors' and 'Applying Pretrained Word Vectors': nearest neighbours by cosine, and analogies, with GloVe." },
  buildGpt: { title: 'Karpathy — Let’s build GPT: from scratch, in code, spelled out', url: 'https://www.youtube.com/watch?v=kCc8FmEb1nY', kind: 'video', note: 'The lecture that builds this very project: a bigram baseline, attention as a weighted average, the mask, the heads, the block, and training on tiny Shakespeare. Watch it in parts, writing each piece yourself before you watch it written.' },
  ngLecture: { title: 'Karpathy — ng-video-lecture', url: 'https://github.com/karpathy/ng-video-lecture', kind: 'code', note: 'The lecture’s code (bigram.py, gpt.py) and its input.txt. Write your own first, then compare with gpt.py.' },
  d2lAttention: { title: 'Dive into Deep Learning — Attention', url: 'https://d2l.ai/chapter_attention-mechanisms-and-transformers/index.html', kind: 'book', note: "Read 'Queries, Keys, and Values', 'Attention Scoring and Masking', 'Self-Attention and Multiple Heads' and 'Positional Information', then 'The Transformer Block' in the next chapter." },
  illustrated: { title: 'The Illustrated Transformer (Jay Alammar)', url: 'https://jalammar.github.io/illustrated-transformer/', kind: 'site', note: 'Query, Key and Value, the scores, the softmax and the heads, drawn step by step: read it before the code, up to the residuals.' },
  attention: { title: 'Attention Is All You Need (Vaswani et al., 2017)', url: 'https://arxiv.org/abs/1706.03762' },
  preLn: { title: 'On Layer Normalization in the Transformer Architecture (Xiong et al., 2020)', url: 'https://arxiv.org/abs/2002.04745', kind: 'paper', note: 'Post-LN against pre-LN: why the first needs a learning-rate warm-up, and what the second changes. Read the abstract and the introduction, then ask what the experiments cover.' },
  d2lBlock: { title: 'Dive into Deep Learning — The Transformer Block', url: 'https://d2l.ai/chapter_attention-mechanisms-and-transformers/transformer.html', kind: 'book', note: 'The block piece by piece: the feed-forward network, the residual connections and the layer norms. For review, before you close everything and write yours.' },
  annotated: { title: 'The Annotated Transformer (Harvard NLP)', url: 'https://nlp.seas.harvard.edu/annotated-transformer/', kind: 'code', note: 'The original paper beside working PyTorch. Open it only after your block passes its tests, and compare.' },
  hfLlm: { title: 'Hugging Face — LLM Course', url: 'https://huggingface.co/learn/llm-course' },
  hfTransfer: { title: 'Hugging Face LLM Course — How do Transformers work?', url: 'https://huggingface.co/learn/llm-course/chapter1/4', kind: 'course', note: "Read 'Transfer Learning' (pretraining, fine-tuning and why the second is cheaper) and 'Architectures vs. checkpoints'." },
  d2lFineTuning: { title: 'Dive into Deep Learning — Fine-Tuning', url: 'https://d2l.ai/chapter_computer-vision/fine-tuning.html', kind: 'book', note: "Read 'Steps'. Its example classifies images, but the idea is the same: copy the trained weights, then keep training on the small dataset." },
  hfAgents: { title: 'Hugging Face — Agents Course', url: 'https://huggingface.co/learn/agents-course' },
  effectiveAgents: { title: 'Anthropic — Building effective agents', url: 'https://www.anthropic.com/research/building-effective-agents' },
  mcp: { title: 'Model Context Protocol — specification and docs', url: 'https://modelcontextprotocol.io' },
  lostMiddle: { title: 'Lost in the Middle (Liu et al., 2023)', url: 'https://arxiv.org/abs/2307.03172' },
  rag: { title: 'Retrieval-Augmented Generation (Lewis et al., 2020)', url: 'https://arxiv.org/abs/2005.11401' },
  pgvector: { title: 'pgvector', url: 'https://github.com/pgvector/pgvector' },
  lora: { title: 'LoRA (Hu et al., 2021)', url: 'https://arxiv.org/abs/2106.09685' },
  peft: { title: 'Hugging Face PEFT docs', url: 'https://huggingface.co/docs/peft' },
  llamacpp: { title: 'llama.cpp', url: 'https://github.com/ggml-org/llama.cpp' },
  ollama: { title: 'Ollama', url: 'https://ollama.com' },
  react: { title: 'ReAct (Yao et al., 2022)', url: 'https://arxiv.org/abs/2210.03629' },
  owasp: { title: 'OWASP Top 10 for LLM Applications', url: 'https://genai.owasp.org/llm-top-10/' },
  otel: { title: 'OpenTelemetry — GenAI semantic conventions', url: 'https://opentelemetry.io/docs/specs/semconv/gen-ai/' },
  judge: { title: 'Judging LLM-as-a-Judge (Zheng et al., 2023)', url: 'https://arxiv.org/abs/2306.05685' },
  sre: { title: 'Google SRE Book', url: 'https://sre.google/sre-book/table-of-contents/' },
  keshav: { title: 'How to Read a Paper (S. Keshav)', url: 'https://web.stanford.edu/class/ee384m/Handouts/HowtoReadPaper.pdf' },
  qlora: { title: 'QLoRA (Dettmers et al., 2023)', url: 'https://arxiv.org/abs/2305.14314' },
  vllm: { title: 'vLLM documentation', url: 'https://docs.vllm.ai' },
  clip: { title: 'CLIP (Radford et al., 2021)', url: 'https://arxiv.org/abs/2103.00020' },
  llava: { title: 'Visual Instruction Tuning — LLaVA (Liu et al., 2023)', url: 'https://arxiv.org/abs/2304.08485' },
  mamba: { title: 'Mamba (Gu and Dao, 2023)', url: 'https://arxiv.org/abs/2312.00752' },
  moe: { title: 'Switch Transformers (Fedus et al., 2021)', url: 'https://arxiv.org/abs/2101.03961' },
  gpt2: { title: 'Language Models are Unsupervised Multitask Learners (GPT-2)', url: 'https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf', kind: 'paper', note: 'Read the abstract and the introduction for this place’s English practice: what the authors claim a language model learns without being told the task.' },
  arxiv: { title: 'arXiv — cs.CL, cs.LG, cs.AI', url: 'https://arxiv.org' },
} satisfies Record<string, Resource>;

const BOSS_COMPLETION = 'Pass every criterion of the boss rubric at “Meets the bar”: explain, solve, implement, analyse and justify. XP alone never defeats a boss.';
const BOSS_MASTERY = 'Every criterion at “Strong — could teach it”. Fight again as often as you like to raise it.';

const PLANS: WorldPlan[] = [
  // ───────────────────────────── World 01 ─────────────────────────────
  {
    id: 'w1',
    name: 'The Foundations',
    theme: 'Fields, hills, a great library and an observatory.',
    boss: 'The Mathematical Guardian',
    extra: { 'w1-yard': ['w1-cottage'] },
    checkpoint: {
      place: 'w1-camp',
      title: 'The Learning Problem',
      summary: 'At the trailhead camp, the map of the whole journey is unrolled: what it means for a machine to learn from data.',
      objective: 'Describe the learning loop — data, model, loss, optimiser — and tell supervised from unsupervised problems.',
      weeks: 0.5,
      topics: ['Machine Learning Fundamentals', 'Supervised Learning', 'Unsupervised Learning', 'The Learning Loop', 'Python, NumPy and Jupyter'],
      objectives: ['Frame five real problems from your work as supervised or unsupervised, with inputs and targets', 'Set up a Python, NumPy and Jupyter environment for the journey'],
      steps: {
        activeReview: ['Frame the problems', 'Set up or validate your notebook environment (run the validation cell and keep its output). Then write, without looking anything up, the learning loop (data → model → loss → optimiser) and frame five problems from your own work: for each, say supervised or unsupervised, the inputs, the target (if any) and how you would know the model is good.'],
        explainWithoutNotes: ['Explain the loop', 'Explain in your own words, without notes, what “a model learns” means and why a loss function is needed. Record the explanation as you gave it.'],
        englishPractice: ['Start your glossary', 'Start a personal English glossary of ML terms (at least 20: feature, label, loss, gradient, overfitting…), each with a one-line definition written in English and an example sentence.'],
      },
      completion: 'The environment works and the five problems are framed with inputs, targets and a success measure.',
      mastery: 'You can explain the learning loop without notes and the glossary is started in English.',
      resources: [R.googleIntroMl, R.d2lIntro, R.pdshWhatIsMl],
      checks: [
        { id: 'env', activity: 'activeReview', label: 'Notebook environment', meets: 'The validation cell runs in your environment.', strong: 'You can recreate the environment from scratch and explain each step.' },
        { id: 'framing', activity: 'activeReview', label: 'Problem framing', meets: 'The five problems have inputs, a target (or none) and a success measure.', strong: 'You can say why each one is supervised or unsupervised, and what would change it.' },
        { id: 'loop', activity: 'explainWithoutNotes', label: 'The learning loop', meets: 'You explain data → model → loss → optimiser without notes.', strong: 'You explain why a loss is needed and what the optimiser changes, with an example.' },
        { id: 'glossary', activity: 'englishPractice', label: 'English glossary', meets: 'Twenty terms with your own definitions and example sentences.', strong: 'You use the terms naturally when you write or speak about ML.' },
      ],
    },
    main: [
      {
        place: 'w1-library',
        title: 'Vectors and Matrices',
        summary: 'The great library keeps the language every model is written in: vectors, matrices and the operations between them.',
        objective: 'Compute and interpret vector and matrix operations, and see a matrix as a transformation of space.',
        weeks: 1.5,
        topics: ['Linear Algebra', 'Vectors and Matrices', 'Matrix Operations'],
        objectives: ['Compute dot products, matrix products, transposes and inverses by hand', 'Interpret a matrix as a linear transformation and the determinant as a change of area', "Write a linear model's predictions and its MSE in matrix form, and check them in NumPy"],
        steps: {
          guidedExercise: ['Work through the operations', 'Start with vectors as feature vectors: add, scale, norm and distance. Then watch Essence of Linear Algebra chapters 1–9 and solve the matching exercises in MML chapter 2: dot products, matrix–vector and matrix–matrix products, transpose, inverse and determinant of 2×2 and 3×3 matrices, by hand. Hand in the solved set.'],
          independentExercise: ['Build it yourself', 'Without NumPy, implement vector add, dot product, matrix multiply and transpose in plain Python; check them against NumPy on random inputs. Then show, with a plotted 2D grid, what three matrices of your choice do to space (rotation, shear, projection). Finally, put the Learning Loop’s six examples in a matrix and compute every prediction and the MSE with one NumPy expression; check that it matches the loop.'],
          explainWithoutNotes: ['Explain a matrix', 'Explain without notes why matrix multiplication is the composition of two transformations, and why the dot product measures how much two vectors point the same way.'],
          englishPractice: ['Read and summarise', 'Read MML section 2.7 (linear mappings) in English and write a 150-word summary in English using the new terms in your glossary.'],
        },
        completion: 'The exercise set and your own implementations are done and checked against NumPy.',
        mastery: 'You explain matrices as transformations without notes, and the English summary is written.',
        resources: [R.la3b1b, R.mml, R.d2lLinalg, R.numpy],
        checks: [
          { id: 'by-hand', activity: 'guidedExercise', label: 'Operations by hand', meets: 'You compute products, transposes, inverses and determinants by hand, correctly.', strong: 'You work fast and catch your own mistakes by checking shapes and geometry.' },
          { id: 'numpy', activity: 'independentExercise', label: 'Vectorised NumPy', meets: 'Your plain-Python functions match NumPy on random inputs.', strong: 'You write the matrix form directly, and know when a loop is slower and why.' },
          { id: 'similarity', activity: 'explainWithoutNotes', label: 'Dot product and distance', meets: 'You explain the dot product as alignment and distance as a norm.', strong: 'You connect them to projection, and to choosing a distance for a problem.' },
          { id: 'transform', activity: 'explainWithoutNotes', label: 'Matrix as transformation', meets: 'You explain a matrix by where it sends the basis, and products as composition.', strong: 'You predict what a matrix does to the grid before plotting it.' },
          { id: 'math-reading', activity: 'englishPractice', label: 'Reading maths in English', meets: 'Your 150-word summary of MML section 2.7 is accurate.', strong: 'You can explain the section’s notation to someone else, in English.' },
        ],
      },
      {
        place: 'w1-observatory',
        title: 'Gradients and Descent',
        summary: 'From the observatory, every slope of the landscape can be measured — and followed downhill to the lowest point.',
        objective: 'Differentiate the losses models use and minimise them with gradient descent, choosing the learning rate on purpose.',
        weeks: 1.5,
        topics: ['Derivatives and Gradients', 'Loss Functions', 'Gradient Descent'],
        objectives: ['Derive the gradients of mean squared error and cross-entropy', 'Implement gradient descent and explain the effect of the learning rate', 'Read the gradient as the direction of steepest increase, and check a gradient numerically'],
        steps: {
          guidedExercise: ['Derive the gradients', 'Start from the camp’s loss curve: estimate its slope at w = 0.5 from two nearby points. Then work through Essence of Calculus (chapters 1–4) and MML chapter 5 exercises on partial derivatives, the chain rule and gradients. Derive by hand the gradient of MSE for a linear model — per example, as the mean over the dataset, and in matrix form, (2/n) Xᵀ(ŷ − y) — and of binary cross-entropy for a logistic model, (1/n) Σ (pᵢ − yᵢ)·xᵢ.'],
          independentExercise: ['Descend a loss', 'Implement batch gradient descent for a two-parameter function and for MSE on a small dataset. Plot the loss per step for three learning rates (too small, good, too large) and explain each curve. Start with the camp’s six examples and compare your steps with the Learning Loop’s 11 tries, and check your gradient against a finite-difference estimate.'],
          explainWithoutNotes: ['Explain the descent', 'Explain without notes what a gradient is, why we step against it, and why the choice of loss changes what the model learns.'],
          englishPractice: ['Think aloud in English', 'Record a 2-minute unscripted explanation in English of gradient descent, as if to a colleague. Listen back and note three words or phrases you hesitated on.'],
        },
        completion: 'Both gradients are derived and your gradient descent converges with a learning rate you chose and justified.',
        mastery: 'You explain gradients and losses without notes, and the English recording is made.',
        resources: [R.calc3b1b, R.mml, R.d2lCalculus, R.googleGd],
        checks: [
          { id: 'derivatives', activity: 'guidedExercise', label: 'Derivatives and the chain rule', meets: 'You differentiate polynomials, exp, log and the sigmoid, and composite functions with the chain rule, correctly.', strong: 'You check each derivative with a quick numerical slope and can say what each chain-rule factor means.' },
          { id: 'loss-gradients', activity: 'guidedExercise', label: 'Gradients of MSE and cross-entropy', meets: 'For MSE and for sigmoid with binary cross-entropy, you derive the gradient per example and as the dataset mean, for w and for b, and write MSE’s in matrix form, (2/n) Xᵀ(ŷ − y).', strong: 'You explain why both are (prediction − target) × input, why MSE has a 2 and cross-entropy does not, and confirm a gradient numerically.' },
          { id: 'gradient', activity: 'explainWithoutNotes', label: 'The gradient as a direction', meets: 'You explain partial derivatives, and the gradient as the direction of steepest increase, so descent steps against it.', strong: 'You show why with the dot product (∇f·u = ‖∇f‖ cos θ) and relate the gradient to contour lines.' },
          { id: 'descent', activity: 'independentExercise', label: 'Gradient descent and the learning rate', meets: 'Your gradient descent converges on MSE with a rate you chose, and you explain the too-small, good and too-large curves.', strong: 'You predict when a rate will diverge, use a stopping rule, and check your gradient with finite differences.' },
          { id: 'speaking', activity: 'englishPractice', label: 'Explaining aloud in English', meets: 'Two unscripted minutes on gradient descent, with three hesitation points noted.', strong: 'You explain it fluently with the right terms, and can adapt it for a non-specialist.' },
        ],
      },
    ],
    side: {
      place: 'w1-cottage',
      title: 'Probability and Statistics',
      summary: 'In the cartographer’s cottage, every measurement scatters and every map is a best guess: distributions, evidence and likelihood.',
      objective: 'Describe data and reason with probability — distributions, expectation, variance and Bayes’ rule — and show where common losses come from.',
      weeks: 1,
      topics: ['Probability', 'Statistics', 'Bayes’ Rule', 'Maximum Likelihood'],
      objectives: [
        'Summarise data with the right statistics, and solve conditional-probability problems with Bayes’ rule, with counts as a check',
        'Work with random variables, the Gaussian and samples, and say how sure an estimate is',
        'Show that maximum likelihood gives squared error under Gaussian noise and binary cross-entropy for yes/no labels',
      ],
      steps: {
        guidedExercise: ['Solve under uncertainty', 'Work through the MML chapter 6 exercises (or the CS229 probability review) on events, conditional probability, Bayes’ rule, random variables, expectation, variance and the Gaussian. Hand in four labelled parts. (1) Describe: the Cartographer’s twelve readings — mean, median, variance and standard deviation, with and without the misread, and which summary goes on the map. (2) Bayes: one base-rate problem solved with Bayes’ rule and with counts out of 1,000, naming P(A | B) and P(B | A). (3) Distributions: expectation and variance of a Bernoulli and one discrete variable, and a NumPy simulation of the standard error for n = 1, 4, 16 and 64 compared with σ / √n. (4) Likelihood: derive that the Gaussian MLE of the mean is the sample mean, that maximising the Gaussian likelihood of a line is minimising squared error, and that maximising the Bernoulli likelihood is minimising binary cross-entropy.'],
        activeReview: ['Recall it cold', 'A week later, without notes: write down Bayes’ rule, the mean and variance of a Bernoulli and a Gaussian, the standard error of a mean, and both MLE–loss links (Gaussian → squared error, Bernoulli → cross-entropy). Then solve one fresh base-rate problem. Check, and hand in what you wrote, what you got wrong, and the problem.'],
        englishPractice: ['Listen, then tell it back', 'Watch one lecture in English on probability or likelihood (CS229, or the 3Blue1Brown Bayes lesson), without subtitles if you can, and list the new terms with definitions. Then record a 2-minute unscripted explanation of probability versus likelihood, and note three places you hesitated. Hand in the lecture, the terms, the link to your recording and the three hesitations.'],
      },
      completion: 'The exercise set is solved, one base-rate problem is answered with Bayes’ rule and with counts, and the MLE derivations (mean, squared error, cross-entropy) are written out.',
      mastery: 'You recall the key results a week later, and you can explain probability versus likelihood aloud in English without a script.',
      resources: [R.mml, R.cs229Probability, R.bayes3b1b, R.seeingTheory],
      checks: [
        { id: 'describe', activity: 'guidedExercise', label: 'Describing data', meets: 'Part 1 of your evidence: the twelve readings’ mean, median, variance and standard deviation by hand, with and without the misread, and the median chosen for the map.', strong: 'You also say when a standard deviation misleads (skew, two peaks) and what to report instead.' },
        { id: 'bayes', activity: 'guidedExercise', label: 'Conditional probability and Bayes', meets: 'Part 2: one base-rate problem solved with Bayes’ rule and with counts out of 1,000, with the same answer, and P(A | B) told from P(B | A).', strong: 'You also read recall and precision as the two conditionals, and predict how the answer moves with the base rate.' },
        { id: 'distributions', activity: 'guidedExercise', label: 'Random variables and sampling', meets: 'Part 3: expectation and variance of a Bernoulli and a discrete variable, and a NumPy simulation whose spread of means matches σ / √n.', strong: 'You also tell random variability, an estimator’s bias and sampling bias apart, and say which one more data fixes.' },
        { id: 'likelihood', activity: 'guidedExercise', label: 'Maximum likelihood and losses', meets: 'Part 4: the Gaussian MLE of the mean derived as the sample mean, and maximising the Bernoulli likelihood shown to be minimising binary cross-entropy.', strong: 'You also show that squared error is the Gaussian negative log-likelihood up to constants, and explain probability versus likelihood.' },
        { id: 'recall', activity: 'activeReview', label: 'Recall a week later', meets: 'A week later, without notes, you wrote Bayes’ rule, the Bernoulli and Gaussian moments, the standard error and the MLE–loss links, and noted what you missed.', strong: 'You also solved the fresh base-rate problem right the first time, and can explain each result without notes.' },
        { id: 'listen-explain', activity: 'englishPractice', label: 'Listening and telling it back', meets: 'You followed a lecture in English, listed the new terms with definitions, and recorded two unscripted minutes on probability versus likelihood with three hesitations noted.', strong: 'You explain it fluently with the right terms, say how sure a result is, and can adapt it for a non-specialist.' },
      ],
    },
    challenge: {
      place: 'w1-yard',
      title: 'Models from Scratch',
      summary: 'In the training yard, everything learned so far is put to work: models built by hand and tested honestly.',
      objective: 'Build regression and classification models from scratch and prove, with proper evaluation, how well they generalise.',
      weeks: 2,
      topics: ['Regression', 'Classification', 'Overfitting and Underfitting', 'Generalization', 'Model Evaluation'],
      objectives: ['Implement linear and logistic regression with your own gradient descent', 'Show under- and overfitting and choose a model by validation, not by training error'],
      steps: {
        practicalChallenge: ['Project 1 — ML from scratch', 'Using only NumPy for the models (pandas and matplotlib only to load and plot; np.linalg.lstsq and finite differences only to check), on open datasets from the Tool Rack, split once into train, validation and test. Hand in the repository and five labelled parts. (1) Linear regression: forward pass, MSE and its gradient, your own gradient descent; validation MSE and R² against the mean baseline. (2) Logistic regression for a binary task: sigmoid, cross-entropy and its gradient; the confusion matrix, accuracy, precision and recall on validation, and the threshold you chose and why. (3) Evaluation protocol: how you split (with the seed), what was fitted on the training set only, when you opened the test set, and one leakage risk you avoided. (4) Complexity and regularisation: train and validation error by polynomial degree, then an L2 penalty; degree and λ chosen on validation, and the one test score. (5) Report: the model you chose, justified with validation numbers, and its limitations.'],
        englishPresentation: ['Present it in English', 'Give a 5-minute presentation in English of the project: problem, models, how you evaluated them and what generalisation means in your results. Record it or present it to someone.'],
      },
      completion: 'The five parts are recorded: the models run end to end, and the report justifies the chosen model with validation results.',
      mastery: 'The project is presented in English.',
      resources: [R.cs229Models, R.mml, R.mlccOverfitting, R.mlccThresholds],
      checks: [
        { id: 'linear', activity: 'practicalChallenge', part: 'Part 1 — Linear regression', label: 'Linear regression from scratch', meets: 'Forward pass, MSE and its gradient in NumPy; the loss falls; validation MSE and R² beside the mean baseline.', strong: 'You also check the gradient with finite differences (relative error under 1e-4) and compare your weights with np.linalg.lstsq.' },
        { id: 'logistic', activity: 'practicalChallenge', part: 'Part 2 — Logistic regression', label: 'Logistic regression from scratch', meets: 'Your own sigmoid, cross-entropy and gradient; the confusion matrix, accuracy, precision and recall on validation.', strong: 'You also keep the sigmoid and the cross-entropy numerically stable, and choose the threshold on validation from what each error costs.' },
        { id: 'evaluation', activity: 'practicalChallenge', part: 'Part 3 — Evaluation protocol', label: 'An honest evaluation', meets: 'You split before anything else, with the seed recorded; the means and spreads for scaling come from the training set only; the test set was opened once, on a date you give.', strong: 'You also name a leakage risk and how you avoided it, and choose your metric with the class balance in mind.' },
        { id: 'complexity', activity: 'practicalChallenge', part: 'Part 4 — Complexity and regularisation', label: 'Complexity and an L2 brake', meets: 'A plot of train and validation error by polynomial degree, and the degree chosen by validation.', strong: 'You also search a grid of λ with b left unpenalised, justify the choice, and show what it does to ‖w‖.' },
        { id: 'report', activity: 'practicalChallenge', part: 'Part 5 — Report', label: 'The report', meets: 'Your choice of model justified with validation numbers, and the test score reported once.', strong: 'You also state the limitations, and what would change your decision.' },
        { id: 'presentation', activity: 'englishPresentation', label: 'Presenting it in English', meets: 'Five minutes in English: the problem, the model, how you validated it, and your choice.', strong: 'You also answer, without notes, two hard questions from the mentor’s prompt.' },
      ],
    },
    discovery: {
      place: 'w1-stones',
      title: 'Clusters in the Stones',
      summary: 'Behind the standing stones, runes only the Vector Lens can read reveal groups that no one labelled.',
      objective: 'Find structure in unlabelled data with k-means, and know when clustering fails.',
      weeks: 0.5,
      topics: ['Unsupervised Learning', 'Clustering'],
      objectives: ['Implement k-means from scratch', 'Choose k with the elbow method or silhouette and explain the limits of k-means'],
      steps: {
        activeReview: ['Survey the stones', 'With NumPy for k-means itself (pandas and matplotlib only to load and plot; scikit-learn only to check), record four labelled parts. (1) K-means from scratch: vectorised assignment and update, the inertia at every iteration, several initialisations and the best one kept; on a generated 2D set, compared with sklearn.cluster.KMeans as a check only. (2) Features and scale: on a real dataset from the Cairn of Tablets, the features you keep and why, the columns you drop, standardisation (and a log where a feature is skewed), and what happens without it. (3) Choosing K: the inertia and the mean silhouette for each K, the K you choose with an argument, and what the metrics cannot tell you. (4) Reading the groups: the feature means of each group, a provisional name for each marked as a hypothesis, one case where k-means fails (rings or moons in 2D), and a comparison with a hidden label that shows a group is not a category.'],
        explainWithoutNotes: ['Explain the geometry', 'Explain without notes why k-means is about distances between vectors, and why it needs the number of clusters in advance.'],
        englishPractice: ['Write a short post', 'Write a 300-word post in English comparing supervised and unsupervised learning, with one example of each from your own work.'],
      },
      completion: 'The four parts are recorded: k-means runs from scratch, the features are scaled with a reason, K is chosen with a stated argument, and the groups are read with a failure case shown.',
      mastery: 'You explain the geometry without notes and the English post is written.',
      resources: [R.numpy, R.cs229Clustering, R.mlccClustering, R.sklearnClustering],
      checks: [
        { id: 'lloyd', activity: 'activeReview', part: 'Part 1 — K-means from scratch', label: 'K-means from scratch', meets: 'Vectorised assignment and update in NumPy; the inertia never rises from one iteration to the next; the best of several initialisations kept.', strong: 'You also match sklearn’s result on the 2D set, and explain why the inertia can never rise.' },
        { id: 'scale', activity: 'activeReview', part: 'Part 2 — Features and scale', label: 'Features and scale', meets: 'Each feature kept or dropped with a reason; the features standardised; the groups without standardising shown beside them.', strong: 'You also treat the skew (a log) and say which feature would dominate the distance without scaling, and why.' },
        { id: 'choose-k', activity: 'activeReview', part: 'Part 3 — Choosing K', label: 'Choosing K', meets: 'The inertia curve and the mean silhouette for each K; K chosen with an argument.', strong: 'You also compute the silhouette in NumPy and match sklearn, and show how the choice of K moves between seeds.' },
        { id: 'reading', activity: 'activeReview', part: 'Part 4 — Reading the groups', label: 'Reading the groups', meets: 'The feature means of each group; every name marked as a hypothesis; one failure case shown.', strong: 'You also compare the groups with the hidden label and explain the difference without forcing a match.' },
        { id: 'geometry', activity: 'explainWithoutNotes', label: 'The geometry, without notes', meets: 'Why k-means is about distances between vectors, and why it needs K in advance.', strong: 'You also describe it as a descent that alternates the two steps, and why that ends in a local minimum.' },
        { id: 'post', activity: 'englishPractice', label: 'The post in English', meets: 'A 300-word post comparing supervised and unsupervised learning, with one example of each.', strong: 'It is also clear and precise, and states one limitation of clusters with care.' },
      ],
    },
    bossStop: {
      place: 'w1-guardian',
      title: 'The Mathematical Guardian',
      summary: 'The Guardian of the Foundations lets no one pass who cannot show, step by step, how a model learns.',
      objective: 'Show that you understand how a model learns, the mathematics behind it, and how to check that it generalises.',
      weeks: 1,
      topics: ['Linear Algebra', 'Calculus', 'Probability', 'Model Evaluation'],
      objectives: ['Explain how a model learns without notes', 'Solve a mathematics set without references', 'Implement and evaluate a model end to end', 'Critique a flawed evaluation', 'Defend your choices'],
      steps: {
        bossPassed: ['Face the Guardian', 'Prepare each criterion in the Guardian’s hall, then fight. Explain: a 20-minute oral explanation in English, without notes, of how a model learns (the Speaker’s Dais). Solve: a timed set of matrix, derivative and probability problems with no references (the Reckoning Tablets). Implement: a dataset you have not used before, modelled and evaluated end to end (the Unseen Chest). Analyse: a flawed evaluation to critique (the Flawed Ledger). Justify: your choices defended to a sceptical examiner (the Examiner’s Table). Score yourself honestly against the rubric — or ask a colleague to.'],
      },
      completion: BOSS_COMPLETION,
      mastery: BOSS_MASTERY,
      resources: [R.mml, R.mlccOverfitting, R.mlccThresholds, R.sklearnPitfalls],
    },
    rubric: rubric(
      'Without notes, explain matrices as transformations, gradients and gradient descent, where losses come from (likelihood), and why models overfit.',
      'Solve a timed set of matrix products, derivatives, gradients and probability questions (Bayes, expectation, variance) with no reference open.',
      'On a dataset you have not seen, implement a model from scratch, evaluate it on a held-out test set and report the right metrics.',
      'Find what is wrong in a given flawed evaluation (data leakage, test set used for tuning, wrong metric for imbalance) and explain its consequences.',
      'Defend your choice of model, features, learning rate, regularisation and metrics, and say what would change your mind.',
    ),
  },

  // ───────────────────────────── World 02 ─────────────────────────────
  {
    id: 'w2',
    name: 'The Neural Universe',
    theme: 'A forest of neurons, shrines and living networks.',
    boss: 'The Transformer Titan',
    extra: { 'w2-trial': ['w2-hut'] },
    checkpoint: {
      place: 'w2-camp',
      title: 'From Lines to Neurons',
      summary: 'In the lantern grove, the first neuron glows: a line that decides, and the problem it cannot solve alone.',
      objective: 'Connect logistic regression to the perceptron and explain why a single neuron cannot learn XOR.',
      weeks: 0.5,
      topics: ['Perceptrons', 'Review of World 1'],
      objectives: ['Recall World 1 from memory and find your gaps', 'Implement the perceptron learning rule', 'Show and explain the XOR failure'],
      steps: {
        activeReview: ['Light the first neuron', 'With NumPy only, record three labelled parts. (1) World 1 from memory: without notes, one page on the learning loop, the gradients of MSE and of cross-entropy, why data is split into training, validation and test sets, what overfitting is and how you see it, and one line on likelihood; then check it against your notes and list what was missing, with the World 1 room each gap comes from. (2) The perceptron rule: implement it (the score vectorised, a loop over the examples), train it on AND and OR from zero weights, and plot the weights and the boundary after each epoch, with the epoch where the errors reach zero. (3) XOR, and why: run the same rule on XOR, show that the errors never reach zero and that the weights come back to a state they had before, and write the geometric reason: the four inequalities a line would need, and why they contradict each other.'],
        explainWithoutNotes: ['Explain the limit', 'Explain without notes how a perceptron relates to logistic regression (the same score, a step instead of a sigmoid, an update only on mistakes), and why stacking neurons with a non-linearity solves XOR while stacking them without one does not.'],
        englishPractice: ['Review in English', 'Record a 3-minute review of World 1 in English, without notes, as an introduction for someone joining you now.'],
      },
      completion: 'The three parts are recorded: World 1 is recalled from memory and checked, the perceptron learns AND and OR, and the XOR failure is shown and explained geometrically.',
      mastery: 'You explain the limit without notes and the English review is recorded.',
      resources: [R.cs4780Perceptron, R.d2lMlp, R.nn3b1bIntro],
      checks: [
        { id: 'recall-w1', activity: 'activeReview', part: 'Part 1 — World 1 from memory', label: 'World 1 from memory', meets: 'One page written without notes on the learning loop, the two gradients, the split of the data and overfitting; checked afterwards, with the gaps listed by room.', strong: 'You also went back to your two weakest gaps and wrote each again from memory.' },
        { id: 'perceptron', activity: 'activeReview', part: 'Part 2 — The perceptron rule', label: 'The perceptron rule', meets: 'The rule in NumPy; AND and OR reach zero errors from zero weights; the boundary plotted after each epoch.', strong: 'You also say in which epoch each converges, and why the order of the examples changes the path but not the fact that it converges.' },
        { id: 'xor', activity: 'activeReview', part: 'Part 3 — XOR, and why', label: 'XOR, and why', meets: 'On XOR the errors never reach zero; the weights shown coming back to an earlier state; the reason written with the four inequalities.', strong: 'You also solve XOR with two hidden units whose weights you chose by hand, and show the four points in the hidden space.' },
        { id: 'limit', activity: 'explainWithoutNotes', label: 'The limit, without notes', meets: 'Without notes: a perceptron is logistic regression with a step, learning only from mistakes; one line cannot separate XOR; two layers with a non-linearity can.', strong: 'You also explain why taking the non-linearity away folds the layers into a single linear map.' },
        { id: 'review-talk', activity: 'englishPractice', label: 'The review in English', meets: 'Three minutes in English, without notes, reviewing World 1 for someone who joins you now, with three hesitations noted.', strong: 'You are also fluent, use the right terms, and end by linking World 1 to what World 2 builds.' },
      ],
    },
    main: [
      {
        place: 'w2-shrine',
        title: 'Layers and Activations',
        summary: 'In the neural shrine, neurons stand in layers, and each layer bends the space a little more.',
        objective: 'Build the forward pass of a multilayer network and reason about activation functions.',
        weeks: 1.5,
        topics: ['Neural Networks', 'Activation Functions', 'Forward Propagation'],
        objectives: ['Implement a vectorised forward pass for an MLP', 'Compare ReLU, sigmoid, tanh and GELU, including saturation and dead units', 'Explain why depth needs a non-linearity'],
        steps: {
          guidedExercise: ['Follow the signal', "Work through Dive into Deep Learning's 'Hidden Layers' (4.1.2) and 'Computational Graphs' (4.3.1), where the forward pass is laid out step by step. Write the forward pass of a 2-layer network as matrix operations, naming the shape of every term, and compute by hand the output of the shrine's network for x = (1, 2): W₁ = [[1, −1], [2, 1]], b₁ = (0, −3), a ReLU, then W₂ = [[1, 1], [−1, 2]], b₂ = (1, 0)."],
          independentExercise: ['Build the forward pass', "With NumPy and Matplotlib, record three labelled parts. (1) The forward pass: write forward(X, layers, act), vectorised (one matrix product per layer for the whole batch), for any number of layers, the last one without an activation; check it against your hand calculation and on a 3-layer network over a batch, with the shapes asserted. (2) Four activations: plot ReLU, sigmoid, tanh and GELU and their derivatives (two columns, φ and φ′); mark the maximum of σ′, GELU's slope at 0 and its minimum, and write one line per function on where it goes flat. (3) Saturation and dead units: with your own network and random inputs, measure the fraction of a sigmoid layer's pre-activations beyond |z| > 3 with weights of standard deviation 1 and of 1/√d, and count the ReLU units that never light when the biases are pushed down; then write one paragraph on what each would do to training."],
          explainWithoutNotes: ['Explain the layers', 'Explain without notes why a network without non-linearities is one affine map whatever its depth (show W₂W₁ and W₂b₁ + b₂), and what an activation does to the space between two layers: a ReLU folds it, a tanh squeezes it without folding.'],
          englishPractice: ['Read the chapter in English', "Read Dive into Deep Learning's 'Multilayer Perceptrons' (4.1) in English and write ten new terms in your glossary, each with an example sentence of your own."],
        },
        completion: 'The three parts are recorded: your forward pass matches the hand calculation, the four activations and their derivatives are plotted and explained, and saturation and dead units are measured on your own network.',
        mastery: 'You explain why depth needs a non-linearity without notes, and the glossary grew.',
        resources: [{ ...R.d2lMlp, note: "Read '4.1.2 Hidden Layers', '4.1.3 Expressive Power' (with 'Depth and Space Folding') and '4.1.4 Activation Functions'." }, R.cs231nNn1, R.colahManifolds],
        checks: [
          { id: 'by-hand', activity: 'guidedExercise', label: 'The signal by hand', meets: 'The forward pass of the given network written as matrix operations, with the shapes, and computed by hand to the output (2, 2).', strong: 'You also redo it without the ReLU, reach (1, 3), and show it is W₂W₁x + W₂b₁ + b₂.' },
          { id: 'forward', activity: 'independentExercise', part: 'Part 1 — The forward pass', label: 'The forward pass', meets: 'A vectorised forward pass for any depth; it matches the hand calculation; the shapes are checked.', strong: 'You also run a whole batch with one matrix product per layer and explain how the bias is broadcast.' },
          { id: 'activations', activity: 'independentExercise', part: 'Part 2 — Four activations', label: 'Four activations', meets: 'The four functions and their derivatives plotted; the maximum of σ′ and GELU’s slope at 0 marked.', strong: 'You also mark GELU’s minimum and say which derivative goes above 1, and where.' },
          { id: 'saturation', activity: 'independentExercise', part: 'Part 3 — Saturation and dead units', label: 'Saturation and dead units', meets: 'The saturated fraction with weights of standard deviation 1 and 1/√d; the dead ReLU units counted with the biases pushed down.', strong: 'You also link both to the gradient (φ′ ≈ 0) and propose a fix for each.' },
          { id: 'no-bend', activity: 'explainWithoutNotes', label: 'Without the bend', meets: 'Without notes: without an activation any depth is one affine map; with one, each layer bends the space.', strong: 'You also show the collapse with W₂W₁ and tell apart what a ReLU and a tanh do to a grid.' },
          { id: 'glossary', activity: 'englishPractice', label: 'The chapter in English', meets: 'D2L 4.1 read in English; ten new terms with sentences of your own.', strong: 'You also write one paragraph in English, without notes, on saturation and dead units, using the terms.' },
        ],
      },
      {
        place: 'w2-tree',
        title: 'Backpropagation',
        summary: 'Through the roots of the great tree, errors flow backwards, and every weight learns its share of the blame.',
        objective: 'Derive and implement backpropagation, and train real networks with modern optimisers.',
        weeks: 2,
        topics: ['Backpropagation', 'Optimization Algorithms', 'Deep Learning'],
        objectives: ['Build a scalar autograd engine and train a small network with it', 'Compare SGD, momentum and Adam; train an MLP in PyTorch'],
        steps: {
          guidedExercise: ['Derive the backward pass', "Record two labelled parts. (1) Blame by hand: work through Dive into Deep Learning's 'Backpropagation' (4.3), from 'Computational Graphs' (4.3.1) to 'Backpropagation through an MLP' (4.3.2). Then take the shrine's network (W₁ = [[1, −1], [2, 1]], b₁ = (0, −3), a ReLU, W₂ = [[1, 1], [−1, 2]], b₂ = (1, 0)) with x = (1, 2), a softmax and cross-entropy for class 0, and compute by hand, from the output back, δ₂, ∂L/∂W₂, ∂L/∂h, δ₁ and ∂L/∂W₁, naming the shape of each. (2) Your own autograd: following Karpathy's micrograd, write a scalar Value with +, *, **, relu and a backward that walks the graph in topological order and accumulates gradients; redo part 1 with it, then check every gradient of a small MLP against central differences, with a relative error below 1e-6."],
          independentExercise: ['Train with optimisers', "With PyTorch on Fashion-MNIST, record three labelled parts. (1) The training loop: following PyTorch's 'Learn the Basics', train an MLP with the full loop (DataLoader, model, loss, zero_grad, backward, step) and report the training loss and the test accuracy per epoch. (2) Three optimisers: with the same model, seed and number of epochs, train with SGD, SGD with momentum (β = 0.9) and Adam, after a short learning-rate search for each; plot the three loss curves together and say which won, and why. (3) Initialisation and normalisation: build a deeper network (5 to 8 layers), initialise it with weights too small, too large and with Xavier or He, and log each layer's gradient norm on the first step; then add batch normalisation and report what changed."],
          explainWithoutNotes: ['Explain backprop', 'Explain without notes how backpropagation applies the chain rule, and why Adam adapts the step per parameter.'],
          englishPractice: ['Explain the chain rule', 'Record a 3-minute explanation in English of backpropagation on a 2-layer network, with a drawing. No script.'],
        },
        completion: 'The two parts of the guided step and the three of the independent one are recorded: your gradients by hand match your own autograd, it passes a gradient check, and the PyTorch comparison of optimisers and initialisations is reported.',
        mastery: 'You explain backpropagation and Adam without notes, and the recording is made.',
        resources: [{ ...R.micrograd, kind: 'code', note: 'Rebuild Value and its backward yourself first, then compare with engine.py; demo.ipynb trains a small MLP with it.' }, R.d2lBackprop, R.pytorchBasics],
        checks: [
          { id: 'by-hand', activity: 'guidedExercise', part: 'Part 1 — Blame by hand', label: 'Blame by hand', meets: 'The gradients of the shrine’s network from the output back, with the shapes, down to ∂L/∂W₁ = [[0, 0], [0.5, 1]].', strong: 'You also explain why the first row of ∂L/∂W₁ is zero, and write the general rule ∂L/∂W = δhᵀ.' },
          { id: 'autograd', activity: 'guidedExercise', part: 'Part 2 — Your own autograd', label: 'Your own autograd', meets: 'A Value with +, *, **, relu and a backward in topological order; it reproduces part 1; a central-difference check with a relative error below 1e-6.', strong: 'You also show the bug of assigning a gradient instead of accumulating it (a node used twice), and how the choice of h changes the error.' },
          { id: 'training-loop', activity: 'independentExercise', part: 'Part 1 — The training loop', label: 'The training loop', meets: 'An MLP on Fashion-MNIST with the full loop; the training loss and the test accuracy per epoch.', strong: 'You also explain each line of the loop, and what goes wrong without zero_grad.' },
          { id: 'optimisers', activity: 'independentExercise', part: 'Part 2 — Three optimisers', label: 'Three optimisers', meets: 'SGD, momentum and Adam on the same model, seed and epochs; a learning rate searched for each; the three loss curves on one plot.', strong: 'You also explain the result with momentum’s window of 1/(1 − β) steps and Adam’s per-coordinate step, and show a learning rate that diverges.' },
          { id: 'init-norm', activity: 'independentExercise', part: 'Part 3 — Initialisation and normalisation', label: 'Initialisation and normalisation', meets: 'A deep network with three initialisation scales and with batch normalisation; each layer’s gradient norm on the first step.', strong: 'You also link the result to the product of slopes across the layers, and justify Xavier or He by the activation.' },
          { id: 'explain', activity: 'explainWithoutNotes', label: 'Backprop, without notes', meets: 'Without notes: the chain rule run backwards through a graph, and why Adam adapts the step for each parameter.', strong: 'You also draw the three gates (add, multiply, max) and Adam’s first step with and without bias correction.' },
          { id: 'talk', activity: 'englishPractice', label: 'The chain rule, aloud', meets: 'Three unscripted minutes in English on backpropagation in a 2-layer network, with a drawing; three hesitations noted.', strong: 'You are also fluent with the right terms, and adapt the explanation for someone outside the field.' },
        ],
      },
    ],
    side: {
      place: 'w2-hut',
      title: 'Tokens and Embeddings',
      summary: 'In the word-weaver’s hut, text is cut into tokens and every token gets a place in a space of meaning.',
      objective: 'Turn text into tokens with BPE and reason about embedding spaces.',
      weeks: 1,
      topics: ['Tokenization', 'Embeddings'],
      objectives: ['Implement byte-pair encoding training and encoding', 'Measure similarity in an embedding space and explain what it captures'],
      steps: {
        guidedExercise: ['Build a tokenizer', "Record three labelled parts. (1) Your own BPE: following the BasicTokenizer of Karpathy's minbpe and the Hugging Face course's 'Byte-Pair Encoding tokenization', write train, encode and decode on UTF-8 bytes; train it on a text of your own (your World 1 and World 2 notes will do) and list its first 10 merges; then check that decode(encode(t)) == t on a text you did not train on, with Portuguese and an emoji in it. (2) Against a production tokenizer: take one paragraph in English, the same paragraph in Portuguese and a piece of code; count their tokens with your tokenizer and with tiktoken's o200k_base, in a table of tokens per word; show one word as both tokenizers split it, and write one paragraph on the differences (the size of the training text, the split before merging, the language). (3) A space of meaning: following Dive into Deep Learning's 'Word Similarity and Analogy', load the 50-dimensional GloVe vectors (the Spore Satchel's file) with NumPy; find the nearest neighbours of five words of your choice by cosine, one analogy that works and one that fails, leaving the question's own words out of the answers, and compute one cosine by hand, from the two vectors, that matches your code's."],
        activeReview: ['Recall the pipeline', 'Without notes, write the path from a string to the vectors a model reads: bytes, tokens, ids, rows of the embedding table. Then check it against your notes and list what was missing.'],
        englishPractice: ['Listen and summarise', "Watch one section of Karpathy's 'Let's build the GPT Tokenizer' in English (the whole video is over two hours: choose about twenty minutes) and write a 200-word summary in English, giving the minutes you summarised."],
      },
      completion: 'The three parts are recorded: your BPE tokenizer round-trips text it never saw, its token counts are compared with a production tokenizer, and the embedding experiments are reported.',
      mastery: 'You recall the pipeline without notes and the summary is written.',
      resources: [{ ...R.minbpe, kind: 'code', note: 'Write BasicTokenizer yourself first, then compare with minbpe/basic.py; minbpe/regex.py is the split before merging of Part 2.' }, R.hfBpe, R.d2lAnalogy],
      checks: [
        { id: 'bpe', activity: 'guidedExercise', part: 'Part 1 — Your own BPE', label: 'Your own BPE', meets: 'A byte-level BPE with train, encode and decode; its first 10 merges listed; decode(encode(t)) == t on a text outside the training text, with Portuguese and an emoji.', strong: 'You also show that applying the merges out of order changes the result, and explain how a tie between two pairs is broken.' },
        { id: 'production', activity: 'guidedExercise', part: 'Part 2 — Against a production tokenizer', label: 'Against a production tokenizer', meets: 'English, Portuguese and code counted by both tokenizers in a table of tokens per word; one word shown as both split it; a paragraph on the differences.', strong: 'You also link the difference to cost and to the context window, and show a merge that crosses a space when nothing splits the text first.' },
        { id: 'embeddings', activity: 'guidedExercise', part: 'Part 3 — A space of meaning', label: 'A space of meaning', meets: 'The nearest neighbours of five words in GloVe 50; one analogy that works and one that fails, the question’s words left out; one cosine computed by hand that matches the code.', strong: 'You also show a pair where the cosine and the dot product disagree, and why an analogy’s nearest answer is often one of its own words.' },
        { id: 'pipeline', activity: 'activeReview', label: 'The pipeline, from memory', meets: 'Without notes: string, bytes, tokens, ids, rows of the embedding table; checked afterwards, with the gaps listed.', strong: 'You also say where the split before merging and the special tokens come in.' },
        { id: 'summary', activity: 'englishPractice', label: 'The summary in English', meets: 'A 200-word summary in English of one section of the tokenizer video, with its minutes.', strong: 'It is also precise in its terms, and checks one claim of the video against code you ran.' },
      ],
    },
    challenge: {
      place: 'w2-trial',
      title: 'Attention, Built by Hand',
      summary: 'In the trial arena, the explorer must build the mechanism that rules this world: attention.',
      objective: 'Implement self-attention and a small transformer, and explain how Query, Key and Value produce attention.',
      weeks: 2,
      topics: ['Attention Mechanism', 'Query, Key and Value', 'Self-Attention', 'Transformer Architecture'],
      objectives: ['Implement scaled dot-product and multi-head self-attention with a causal mask', 'Train a character-level mini-GPT and explain each part of the block'],
      steps: {
        practicalChallenge: ['Project 2 — A didactic transformer', 'In PyTorch, without nn.MultiheadAttention (torch.nn.functional.scaled_dot_product_attention only to check), on tiny Shakespeare from the Torch Brazier or a corpus of your own with its source. Hand in the code and five labelled parts. (1) Attention by hand: your own attention(q, k, v, mask=None), softmax(QKᵀ/√d)V, checked against scaled_dot_product_attention on random float32 tensors on the CPU, with and without a causal mask (largest difference under 1e-5), and the Gazing Circle’s “the owl saw it” redone by hand and in code. (2) Heads and the mask: a multi-head self-attention module (projections, a view and transpose to (B, h, T, d), the causal mask, concatenation and an output projection), with the shape printed at every step, and a causality test: changing the last token leaves every earlier output unchanged. (3) The block: token and position embeddings, a pre-LN block (x + attn(ln(x)), then x + mlp(ln(x)), with an MLP four times wider), several blocks stacked, a final layer norm and the output head; the parameter count checked by hand. (4) A character-level mini-GPT: trained with a 90/10 split; the training and validation loss curves; the starting loss against ln(vocabulary size); the configuration, the device and the training time; 500 sampled characters. (5) Reading and breaking it: an attention map of one head over a sample, with a sentence on what it looks at; one ablation on the same budget, seed and split (no position embeddings, or post-LN instead of pre-LN), the two validation curves compared and explained.'],
        englishPresentation: ['Present the block in English', 'Give a 5-minute talk in English: “How a transformer block works”: how Query, Key and Value produce the attention weights, the mask, the heads and the block, using your own attention map and your Part 5 ablation as examples. Record it or present it to someone, then answer two hard questions.'],
      },
      completion: 'The five parts are recorded: your attention matches PyTorch’s, the mini-GPT trains and samples, and the attention map and the ablation are shown.',
      mastery: 'The talk is given in English.',
      resources: [R.buildGpt, R.ngLecture, R.d2lAttention, R.illustrated],
      checks: [
        { id: 'attention', activity: 'practicalChallenge', part: 'Part 1 — Attention by hand', label: 'Attention by hand', meets: 'Your own softmax(QKᵀ/√d)V, matching scaled_dot_product_attention with and without a causal mask (largest difference under 1e-5); “the owl saw it” redone by hand and in code.', strong: 'You also show the softmax saturating without the scale, and keep it stable by subtracting the row’s maximum.' },
        { id: 'heads', activity: 'practicalChallenge', part: 'Part 2 — Heads and the mask', label: 'Heads and the mask', meets: 'Multi-head self-attention without nn.MultiheadAttention, the shape printed at every step, and a causality test that passes.', strong: 'You also count the layer’s parameters by hand, and explain why C must divide by the number of heads.' },
        { id: 'block', activity: 'practicalChallenge', part: 'Part 3 — The block', label: 'The block', meets: 'Token and position embeddings and a pre-LN block with residuals and a four-times MLP, stacked; the parameter count checked.', strong: 'You also explain what each residual and each layer norm is for, and how layer norm differs from batch norm.' },
        { id: 'mini-gpt', activity: 'practicalChallenge', part: 'Part 4 — A character-level mini-GPT', label: 'A character-level mini-GPT', meets: 'Trained with a 90/10 split; training and validation curves; the starting loss beside ln(vocabulary size); the configuration, device, time and 500 sampled characters.', strong: 'You also justify the configuration by your budget, and show what the temperature does to the samples.' },
        { id: 'reading', activity: 'practicalChallenge', part: 'Part 5 — Reading and breaking it', label: 'Reading and breaking it', meets: 'An attention map with a sentence on what the head looks at; one ablation on the same budget, seed and split, the two validation curves compared.', strong: 'You also link the ablation’s result to what attention cannot see on its own, or to the stability of training.' },
        { id: 'presentation', activity: 'englishPresentation', label: 'Presenting the block in English', meets: 'Five minutes in English: Query, Key and Value, the mask, the heads and the block, with your own attention map.', strong: 'You also answer, without notes, two hard questions from the mentor’s prompt.' },
      ],
    },
    discovery: {
      place: 'w2-well',
      title: 'The Deep Well',
      summary: 'Only gauntlets strong enough to lift its lid reach the deep well, where models drink from oceans of text.',
      objective: 'Explain pretraining and fine-tuning, and see the difference on a model you trained yourself.',
      weeks: 0.5,
      topics: ['Pretraining', 'Fine-Tuning'],
      objectives: ['Pretrain a tiny language model, then fine-tune it on a narrow domain', 'Compare fine-tuning with training from scratch on the same small text', 'Measure what the model forgets'],
      steps: {
        activeReview: ['Pretrain, then adapt', 'With a character-level GPT in PyTorch, record three labelled parts. (1) The base: a model pretrained on tiny Shakespeare, its weights saved; use your mini-GPT from the Trial of Attention, or, if you have not built one yet, the lecture’s gpt.py cut down to C = 128, 4 heads, 4 layers and context 128, and say which. Give its validation loss on Shakespeare and on the new text, before any fine-tuning. (2) The second water: fine-tune it on a small text, split 90/10 (Alice’s Adventures in Wonderland, or a text of your own with its source), and train the same architecture from scratch on that text for the same number of steps; plot the two validation curves together. (3) What was kept, what was lost: the validation loss on Shakespeare after fine-tuning beside the one from Part 1, samples from the same prompts and seed before and after, and a paragraph on what changed. If you use your own notes, keep anything confidential out of what you paste to an AI tutor.'],
        explainWithoutNotes: ['Explain the two phases', 'Explain without notes what a model learns in pretraining and where its labels come from, what fine-tuning changes, and what can be lost (catastrophic forgetting).'],
        englishPractice: ['Read a paper intro', 'Read the abstract and introduction of the GPT-2 paper in English and explain its main claim in 150 words of English, in your own words.'],
      },
      completion: 'The three parts are recorded: the base is trained and saved, fine-tuning is compared with training from scratch, and what was forgotten is measured.',
      mastery: 'You explain the two phases without notes and summarised the paper in English.',
      resources: [R.gpt2, R.hfTransfer, R.d2lFineTuning, R.ngLecture],
      checks: [
        { id: 'base', activity: 'activeReview', part: 'Part 1 — The base', label: 'The base', meets: 'A base trained on tiny Shakespeare and saved; which model it is (your mini-GPT or the lecture’s gpt.py); its validation loss on both texts before fine-tuning.', strong: 'You also explain why the loss on the new text starts higher, and what you did with the characters the base has never seen.' },
        { id: 'adapt', activity: 'activeReview', part: 'Part 2 — The second water', label: 'The second water', meets: 'Fine-tuning and training from scratch on the same small text, with the same validation split and number of steps; the two curves on one plot.', strong: 'You also mark where each curve starts to rise, and say at which step you would stop and why.' },
        { id: 'kept-lost', activity: 'activeReview', part: 'Part 3 — What was kept, what was lost', label: 'What was kept, what was lost', meets: 'The validation loss on the old text before and after fine-tuning; samples from the same prompts and seed.', strong: 'You also reduce the loss of the old text (fewer steps, a lower learning rate or some of it mixed back in), and show what that costs.' },
        { id: 'two-phases', activity: 'explainWithoutNotes', label: 'The two phases, without notes', meets: 'What pretraining teaches and where its labels come from, what fine-tuning changes, and what catastrophic forgetting is.', strong: 'You also say when training from scratch would be the better choice, with an example.' },
        { id: 'paper', activity: 'englishPractice', label: 'The GPT-2 introduction in English', meets: '150 words in English with the paper’s main claim, in your own words.', strong: 'You also separate what the paper claims from what it shows, and name one limit.' },
      ],
    },
    bossStop: {
      place: 'w2-hydra',
      title: 'The Transformer Titan',
      summary: 'Many-headed and ancient, the Titan answers only to those who can rebuild it piece by piece.',
      objective: 'Show that you understand neural networks and the transformer architecture in depth, from the gradients up.',
      weeks: 1,
      topics: ['Neural Networks', 'Backpropagation', 'Attention', 'Transformers'],
      objectives: ['Explain backpropagation and attention without notes', 'Derive gradients by hand', 'Implement a transformer block from memory', 'Critique architecture choices', 'Justify design decisions'],
      steps: {
        bossPassed: ['Face the Titan', 'Prepare each criterion in the Hollow of Many Layers, then fight. Explain: a 20-minute oral explanation in English, without notes, of backpropagation, activations and attention (the Whispering Hollow). Solve: a timed set on the gradients of a small network, attention weights and the shapes of multi-head attention, with no references (the Shed Scales). Implement: a transformer block written from memory, checked against PyTorch’s own with the same weights, and trained briefly (the Regrowth Bed). Analyse: two architecture variants compared on the same budget, split and seeds, and what the result does not prove (the Duelling Heads). Justify: depth, width, optimiser and learning-rate schedule defended for a given budget (the Questioning Stump). Score yourself honestly against the rubric — or ask a colleague to.'],
      },
      completion: BOSS_COMPLETION,
      mastery: BOSS_MASTERY,
      resources: [
        { ...R.attention, kind: 'paper', note: "Read '3 Model Architecture' with pen and paper, then 'Table 3', the variations the authors tried: an ablation on one budget." },
        R.preLn,
        R.d2lBlock,
        R.annotated,
      ],
    },
    rubric: rubric(
      'Without notes, explain backpropagation, the role of activations, and how Query, Key and Value produce attention in a transformer block.',
      'Derive by hand the gradients of a small network and the shapes at every step of multi-head attention.',
      'Implement a transformer block from memory, test it against a reference, and train it briefly.',
      'Compare two architecture variants (normalisation placement, positional encodings, attention heads) and their effect on training and quality.',
      'Justify your architecture and training choices (depth, width, optimiser, learning-rate schedule) for a given budget.',
    ),
  },

  // ───────────────────────────── World 03 ─────────────────────────────
  {
    id: 'w3',
    name: 'The LLM Frontier',
    theme: 'A city of scribes, digital libraries and research halls.',
    boss: 'The Knowledge Devourer',
    checkpoint: {
      place: 'w3-camp',
      title: 'Talking to Models',
      summary: 'At the caravan rest, travellers trade messages with distant oracles — each answer measured in tokens and coin.',
      objective: 'Use LLM APIs deliberately: tokens, context windows, sampling and cost.',
      weeks: 0.5,
      topics: ['LLM APIs', 'Context Windows', 'Review of World 2'],
      objectives: ['Recall World 2 from memory and find your gaps', 'Call an LLM API with streaming, and predict and measure tokens, cost and time', 'Apply temperature and top-p to a distribution you can see', 'Measure recall in long contexts, with enough trials to conclude something'],
      steps: {
        activeReview: ['Measure the oracle', "In Python or C#, with any provider or a local open model, record four labelled parts. (1) World 2 from memory: without notes, one page from a text to its next token (tokens, embeddings, positions, attention with its mask, the block, the softmax), how gradients flow back, and what pretraining learns; then check it against your notes and list what was missing, with the World 2 room each gap comes from. (2) The first message: write a client that streams the answer and logs, for each call, the model, the tokens in and out, the cost at today's price (with its date), the time to the first token and the total time. Then hold a conversation of 10 turns: predict its total tokens and cost first, and put the measured ones beside them. (3) The dice: write temperature and top-p yourself over logits you can see (your mini-GPT's, or an open model's) and sample with three settings. Then read in your provider's documentation whether your model accepts the two parameters, and count how many different answers 10 identical calls give. (4) The long road: hide a made-up fact in filler text and ask for it, at 3 lengths (such as 2, 8 and 32 thousand tokens; shorter on a local model) and 3 positions (start, middle, end), 10 times each, with a new fact and new text every time. Estimate the cost of the 90 calls before you run them. Report a table of hits with a 95% interval for each cell, and one sentence on what it lets you conclude. Never send private or client text, and never record a key."],
        explainWithoutNotes: ['Explain the limits', 'Explain without notes what fills the context window (the answer included), why cost and latency grow with it, why a conversation costs more on every turn, and why facts in the middle of a long context are easier to miss. Say what you measured and what you only read.'],
        englishPractice: ['Review in English', 'Record a 3-minute English explanation, without notes, of how a transformer generates text token by token, and note three hesitations.'],
      },
      completion: 'The four parts are recorded: World 2 is recalled from memory and checked, the client streams and logs tokens, cost and time, the sampling is your own, and the long-context table comes with its intervals.',
      mastery: 'You explain context limits without notes and the English review is recorded.',
      resources: [
        { title: 'Hugging Face LLM Course — Deep dive into Text Generation Inference', url: 'https://huggingface.co/learn/llm-course/chapter1/8', kind: 'course', note: "Read 'The Two-Phase Inference Process' and 'Key Performance Metrics': why the first token takes longer than the rest." },
        { title: 'Hugging Face — How to generate text', url: 'https://huggingface.co/blog/how-to-generate', kind: 'site', note: "Read 'Sampling' (where temperature comes in) and 'Top-p (nucleus) sampling', for Part 3." },
        { ...R.lostMiddle, kind: 'paper', note: 'For Part 4: read sections 1 and 2. The models are from 2023: take the method, not the ranking.' },
        { title: 'RULER: What’s the Real Context Size of Your Long-Context Language Models? (Hsieh et al., 2024)', url: 'https://arxiv.org/abs/2404.06654', kind: 'paper', note: 'Read the abstract and the introduction: what a needle-in-a-haystack test does not measure.' },
      ],
      checks: [
        { id: 'recall-w2', activity: 'activeReview', part: 'Part 1 — World 2 from memory', label: 'World 2 from memory', meets: 'One page written without notes, from a text to its next token, with the gradients and pretraining; checked afterwards, with the gaps listed by room.', strong: 'You also went back to your two weakest gaps and wrote each again from memory.' },
        { id: 'client', activity: 'activeReview', part: 'Part 2 — The first message', label: 'The first message', meets: 'A client that streams; tokens in and out, cost and both times logged for each call; a conversation of 10 turns with its predicted and measured tokens and cost.', strong: 'You also explain the gap between the two, and measure what prefix caching changes, or show why it does not apply.' },
        { id: 'dice', activity: 'activeReview', part: 'Part 3 — The dice', label: 'The dice', meets: 'Your own temperature and top-p over visible logits, sampled with three settings; what your model’s API accepts, with the page you read; the different answers in 10 identical calls.', strong: 'You also explain why temperature zero does not guarantee the same answer from a hosted model.' },
        { id: 'haystack', activity: 'activeReview', part: 'Part 4 — The long road', label: 'The long road', meets: 'Three lengths by three positions, 10 trials each, with new facts and new text; hits with a 95% interval; a conclusion the numbers support.', strong: 'You also repeat the longest length with two facts to combine, and compare.' },
        { id: 'limits', activity: 'explainWithoutNotes', label: 'The limits, without notes', meets: 'Without notes: what fills the window, why cost and time grow with it and with every turn, and why the middle is easier to miss.', strong: 'You also separate what you measured from what you only read.' },
        { id: 'review-talk', activity: 'englishPractice', label: 'Token by token, in English', meets: 'Three minutes in English, without notes, on how a transformer generates text token by token, with three hesitations noted.', strong: 'You are also fluent, and link the explanation to what an API charges for.' },
      ],
    },
    main: [
      {
        place: 'w3-scriptorium',
        title: 'Prompts, Schemas and Tools',
        summary: 'In the scriptorium, scribes write instructions so precise that the oracle answers in perfect forms — and calls the right tools.',
        objective: 'Get reliable, structured results from models and let them call your functions safely.',
        weeks: 1.5,
        topics: ['Prompt Engineering', 'Structured Outputs', 'Function Calling', 'Tool Calling'],
        objectives: ['Build a small test set with a sealed half, and compare prompts on it', 'Get JSON that follows a schema, and check what the schema cannot', 'Write the tool loop by hand: the model proposes; your code validates, runs and answers', 'Recognise an instruction hidden in a tool’s result, and limit what it could do'],
        steps: {
          guidedExercise: ['Iterate on a prompt', "Pick an extraction task you know well, on data that is public, invented or stripped of anything that identifies a person or a client. Record two labelled parts. (1) The test set: 40 examples with their right answers, 20 to work with and 20 sealed in a file you do not open. In each half, at least 4 must lack one of the values you ask for. Before the first prompt, write the rule that decides whether an answer is right. (2) The prompt log: estimate the tokens and the cost first (six versions on 20 examples and one run on the sealed half are 140 calls), then write at least five versions of the system prompt: instructions, context, examples, output format. For each one, log what changed and why, its score on the 20 working examples, and how many examples it fixed and how many it broke against the version before. Choose one version, open the sealed half once, and report that score with a 95% interval, whatever it is. A local open model is enough. Never record a key."],
          independentExercise: ['Schemas and tools', "In Python or C#, record two labelled parts. (1) The form: make the same task return JSON that follows a schema, with your provider's structured outputs, and validate it again in your own code. A value that may be missing stays a required field that accepts null. On the working examples, count apart the answers that break the schema, the wrong values, and the values invented where there was none. (2) The errands: write the tool loop yourself, without a framework, with two tools, one that reads (such as a lookup in a small table) and one that calculates. Validate every argument before you run anything, give the model an error it can act on, and set a limit on the attempts and on the rounds. Show three complete traces: one that works, one where a tool keeps failing, and one where a tool's result carries a hidden instruction that you planted. Attack only your own code, with your own data."],
          explainWithoutNotes: ['Explain tool calling', 'Explain without notes how a model “calls” a function: who proposes, who validates and who runs it; what a schema guarantees and what it does not; and why what a tool returns cannot be trusted just because you called the tool.'],
          englishPractice: ['Write and defend a prompt', 'Write your final system prompt in clear English, then record a 2-minute defence, in English, of each instruction in it. Note three hesitations.'],
        },
        completion: 'The chosen prompt has its score on the sealed half, the outputs are validated in your code with the three kinds of error counted, and the three traces show the tool loop working, failing and refusing.',
        mastery: 'You explain tool calling without notes and defended the prompt in English.',
        resources: [
          { title: 'Anthropic — Define success criteria and build evaluations', url: 'https://platform.claude.com/docs/en/test-and-evaluate/develop-tests', kind: 'docs', note: 'For the test set: read how a criterion becomes something you can measure. It holds for any provider.' },
          { title: 'JSON Schema — Creating your first schema', url: 'https://json-schema.org/learn/getting-started-step-by-step', kind: 'docs', note: 'For the form: properties, required fields and nested data. Your provider accepts only part of the standard.' },
          { title: 'OWASP — LLM01: Prompt Injection', url: 'https://genai.owasp.org/llmrisk/llm01-prompt-injection/', kind: 'site', note: 'For the third trace: read about indirect injection, then the list of ways to limit the damage.' },
          { title: 'Simon Willison — The lethal trifecta for AI agents', url: 'https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/', kind: 'site', note: 'Private data, untrusted content and a way out: why holding all three is the danger.' },
        ],
        checks: [
          { id: 'test-set', activity: 'guidedExercise', part: 'Part 1 — The test set', label: 'The test set', meets: 'Forty examples with their right answers, half of them sealed; at least 4 in each half lack a value; the rule for a right answer is written before the first prompt.', strong: 'You also had a second reading, by someone else or by you days later, and settled the disagreements.' },
          { id: 'prompt-log', activity: 'guidedExercise', part: 'Part 2 — The prompt log', label: 'The prompt log', meets: 'At least five versions, each with its reason, its score, and the examples it fixed and broke; the sealed half opened once and reported with a 95% interval.', strong: 'You also explain the gap between the working score and the sealed one.' },
          { id: 'form', activity: 'independentExercise', part: 'Part 1 — The form', label: 'The form', meets: 'JSON that follows a schema, validated again in your code; a missing value comes back as null; broken, wrong and invented answers counted apart.', strong: 'You also compare with and without the schema, on the same prompt and the same examples.' },
          { id: 'errands', activity: 'independentExercise', part: 'Part 2 — The errands', label: 'The errands', meets: 'Two tools with validated arguments, errors the model can act on and a limit; three complete traces: one that works, one that fails, one with a hidden instruction.', strong: 'You also have a tool that changes something, with a human approval and a key that stops it from running twice.' },
          { id: 'it-only-asks', activity: 'explainWithoutNotes', label: 'It only asks, without notes', meets: 'Without notes: who proposes, who validates and who runs; what the schema guarantees and what it does not; why a tool’s result is not trusted.', strong: 'You also walk through one attack on your own code and say what stops it.' },
          { id: 'defence', activity: 'englishPractice', label: 'The prompt, defended', meets: 'The final prompt in clear English, two minutes defending each instruction, and three hesitations noted.', strong: 'You also name, for each instruction, the example in your log that made you write it.' },
        ],
      },
      {
        place: 'w3-mill',
        title: 'The Retrieval Mill',
        summary: 'The mill grinds whole libraries into chunks and stores them by meaning, ready to feed the oracle.',
        objective: 'Build a RAG pipeline over your own documents and choose chunking and embeddings on evidence.',
        weeks: 2,
        topics: ['RAG Architecture', 'Embeddings in Practice', 'Vector Databases', 'Document Chunking'],
        objectives: ['Index documents in PostgreSQL with pgvector', 'Compare chunking strategies and embedding models with a retrieval test set'],
        steps: {
          guidedExercise: ['Build the pipeline', 'Index a document set you know well (docs from your work, or a public manual) into PostgreSQL with pgvector: load, chunk, embed, store, retrieve top-k and generate an answer with citations. Draw the architecture.'],
          independentExercise: ['Chunk on evidence', 'Write 30 questions with the passages that answer them. Measure recall@5 for three chunking strategies (fixed size, by heading, with overlap) and two embedding models, and choose one with the numbers.'],
          explainWithoutNotes: ['Explain RAG', 'Explain without notes why RAG reduces hallucination but does not remove it, and what an embedding model must be good at for retrieval.'],
          englishPractice: ['Explain it to a non-engineer', 'Record a 3-minute English explanation of RAG for a non-technical manager: what it is, what it costs and what can go wrong.'],
        },
        completion: 'The pipeline answers with citations and the chunking choice is backed by recall@5.',
        mastery: 'You explain RAG’s limits without notes and the non-technical explanation is recorded.',
        resources: [R.rag, R.pgvector],
      },
    ],
    side: {
      place: 'w3-stall',
      title: 'Models at Home',
      summary: 'At a market stall, a trader sells oracles small enough to carry home and run by your own fire.',
      objective: 'Run open models locally and compare them with hosted ones on quality, latency and cost.',
      weeks: 0.5,
      topics: ['Local Models'],
      objectives: ['Run an open model locally with Ollama or llama.cpp', 'Compare it with a hosted model on your own test set'],
      steps: {
        guidedExercise: ['Run it locally', 'Run two open models locally (different sizes or quantisations) with Ollama or llama.cpp, call them from your code, and compare them with a hosted model on your 20-example prompt test set: quality, latency and cost per 1,000 requests.'],
        activeReview: ['Recall the trade-offs', 'Without notes, list when a local model is the better choice and when it is not; then check against your results.'],
        englishPractice: ['Read the docs', 'Read the English documentation of the runtime you used and write a short how-to, in English, for a colleague.'],
      },
      completion: 'Two local models run and the comparison table is filled with your numbers.',
      mastery: 'You recall the trade-offs and wrote the English how-to.',
      resources: [R.ollama, R.llamacpp],
    },
    challenge: {
      place: 'w3-sphinx',
      title: 'The Sphinx’s Questions',
      summary: 'The Sphinx asks hard questions about vast archives and accepts only answers that cite their sources.',
      objective: 'Ship an enterprise-grade RAG service with advanced retrieval and measured quality.',
      weeks: 2.5,
      topics: ['Retrieval Strategies', 'Reranking', 'Hybrid Search', 'LLM Application Architecture'],
      objectives: ['Add hybrid search and a reranker, and measure their effect', 'Design the service as an application: API, ingestion, evaluation and configuration'],
      steps: {
        practicalChallenge: ['Project 3 — Enterprise RAG', 'Build a RAG service (ASP.NET Core or Python) over a realistic document set: ingestion pipeline, hybrid search (full-text plus vectors in PostgreSQL), query rewriting, a reranker, answers with citations, and a refusal when the sources do not answer. Evaluate with your question set: recall@k, answer faithfulness and correctness, before and after each improvement. Hand in the repository, an architecture diagram and the evaluation table.'],
        englishPresentation: ['Present the architecture', 'Give a 10-minute architecture presentation in English: components, data flow, the trade-offs you made and what the evaluation showed.'],
      },
      completion: 'The service answers with citations and refuses when it should, and each improvement is measured.',
      mastery: 'The architecture is presented in English.',
      resources: [R.rag, R.pgvector, R.hfLlm],
    },
    discovery: {
      place: 'w3-archive',
      title: 'When to Fine-Tune',
      summary: 'The high shelves of the archive are reached only by those whose prompts can climb no higher.',
      objective: 'Fine-tune a small model with LoRA and decide, with evidence, between prompting, RAG and fine-tuning.',
      weeks: 0.5,
      topics: ['Fine-Tuning'],
      objectives: ['Fine-tune a small open model with LoRA on a narrow task', 'Write a decision note: prompt, RAG or fine-tune'],
      steps: {
        activeReview: ['Fine-tune and compare', 'Fine-tune a small open model with LoRA (PEFT) on your extraction task and compare it with your best prompt on the same test set: quality, cost and effort. Note what fine-tuning fixed and what it did not.'],
        explainWithoutNotes: ['Explain LoRA', 'Explain without notes what LoRA trains, why it is cheap, and why fine-tuning teaches behaviour and format better than facts.'],
        englishPractice: ['Write the decision note', 'Write a one-page decision note in English: for three use cases, prompt, RAG or fine-tune — and why.'],
      },
      completion: 'The LoRA run is compared with your prompt on the same test set.',
      mastery: 'You explain LoRA without notes and the English decision note is written.',
      resources: [R.lora, R.peft],
    },
    bossStop: {
      place: 'w3-spire',
      title: 'The Knowledge Devourer',
      summary: 'Atop the spire, the Devourer swallows knowledge whole — and spits out confident nonsense to anyone who trusts it blindly.',
      objective: 'Design and implement a complete LLM application with retrieval, tools and evaluation.',
      weeks: 1,
      topics: ['Prompting', 'Tool Calling', 'RAG', 'Evaluation'],
      objectives: ['Explain RAG and prompting trade-offs', 'Diagnose failing cases', 'Build a complete application', 'Critique a flawed design', 'Defend prompt vs RAG vs fine-tuning'],
      steps: {
        bossPassed: ['Face the Devourer', 'Extend your Enterprise RAG into a complete assistant that also uses tools (for example a database query and a ticket lookup), with an evaluation run you can repeat. Diagnose its five worst failures, critique a flawed RAG design you are given, and defend in English your choice between prompting, RAG and fine-tuning for a new case. Score yourself against the rubric.'],
      },
      completion: BOSS_COMPLETION,
      mastery: BOSS_MASTERY,
      resources: [R.rag, R.judge],
    },
    rubric: rubric(
      'Without notes, explain how context windows, prompting, structured outputs, tool calling and retrieval fit together in an LLM application.',
      'Diagnose failing cases from traces: is it retrieval, chunking, the prompt, the tool or the model?',
      'Implement a complete assistant with retrieval, tools and a repeatable evaluation run.',
      'Critique a flawed RAG design (no evaluation, wrong chunking, no refusal, leaking data across tenants) and name the risks.',
      'Defend prompting vs RAG vs fine-tuning, and hosted vs local models, for a given case with cost, quality and privacy in mind.',
    ),
  },

  // ───────────────────────────── World 04 ─────────────────────────────
  {
    id: 'w4',
    name: 'Agentic Realms',
    theme: 'An archipelago of outposts, portals and automated ruins.',
    boss: 'The Autonomous Overlord',
    extra: { 'w4-kraken': ['w4-roost'] },
    checkpoint: {
      place: 'w4-camp',
      title: 'Workflows before Agents',
      summary: 'At the harbour camp, captains learn the first rule of the archipelago: not every voyage needs a ship that steers itself.',
      objective: 'Choose between fixed workflows and agents, and build the common agentic workflow patterns.',
      weeks: 0.5,
      topics: ['Agentic Workflows', 'Review of World 3'],
      objectives: ['Implement prompt chaining, routing, parallelisation and evaluator–optimiser', 'Decide for three cases whether an agent is needed'],
      steps: {
        activeReview: ['Build the patterns', 'Review RAG and tool calling without notes, then implement four workflow patterns on small tasks: prompt chaining, routing, parallelisation and evaluator–optimiser. For three real cases from your work, decide: fixed workflow or agent, and why.'],
        explainWithoutNotes: ['Explain the difference', 'Explain without notes the difference between a workflow and an agent, and what you give up when you let the model choose the steps.'],
        englishPractice: ['Review in English', 'Record a 3-minute English review, without notes, of the World 3 assistant’s architecture.'],
      },
      completion: 'The four patterns run, and the three decisions are written with reasons.',
      mastery: 'You explain workflows vs agents without notes and the English review is recorded.',
      resources: [R.effectiveAgents],
    },
    main: [
      {
        place: 'w4-forge',
        title: 'The Tool Forge',
        summary: 'In the forge, tools are hammered into shape and fitted with standard handles any agent can grip.',
        objective: 'Build an agent loop from scratch and expose tools through the Model Context Protocol.',
        weeks: 1.5,
        topics: ['Agent Architecture', 'Tools and Actions', 'MCP'],
        objectives: ['Implement a ReAct-style agent loop without a framework', 'Build an MCP server exposing your own tools and use it from an MCP client'],
        steps: {
          guidedExercise: ['Forge the loop', 'Implement an agent loop without a framework: the model proposes an action, your code runs the tool, the observation goes back, until the task is done or a step limit is hit. Give it three tools and log every step.'],
          independentExercise: ['Forge an MCP server', 'Build an MCP server (C# or Python SDK) exposing two tools and one resource from a system you know (for example a database or an internal API). Use it from an MCP client and from your own agent.'],
          explainWithoutNotes: ['Explain the architecture', 'Explain without notes the parts of an agent (model, tools, loop, memory, stop conditions) and what MCP standardises and what it does not.'],
          englishPractice: ['Read the specification', 'Read the MCP specification overview in English and explain, in 200 words of English, how a client discovers and calls a tool.'],
        },
        completion: 'Your agent loop completes tasks within its step limit, and the MCP server works from a client.',
        mastery: 'You explain agent architecture and MCP without notes and wrote the English summary.',
        resources: [R.react, R.mcp, R.hfAgents],
      },
      {
        place: 'w4-lighthouse',
        title: 'The Long Watch',
        summary: 'The lighthouse keeper plans the long watch, remembers every ship that passed and never loses track of the night.',
        objective: 'Make agents plan, remember and keep state across long, multi-step tasks.',
        weeks: 2,
        topics: ['Planning and Execution', 'Agent Memory', 'Context Management', 'State Management'],
        objectives: ['Build a plan–act–check agent for a multi-step task', 'Add short- and long-term memory, context compaction and persisted state'],
        steps: {
          guidedExercise: ['Plan the watch', 'Extend your agent with an explicit plan: it writes the plan, executes step by step, checks each result and re-plans on failure. Run it on a task with at least eight steps.'],
          independentExercise: ['Remember and resume', 'Add memory (a scratchpad in the context, plus long-term notes retrieved by search), compact the context when it grows past a budget, and persist the agent’s state so it can stop and resume. Show a run that is interrupted and resumed correctly.'],
          explainWithoutNotes: ['Explain memory and state', 'Explain without notes the difference between the model’s context, the agent’s memory and the system’s state, and how each can go wrong.'],
          englishPractice: ['Discuss the architecture', 'Hold (or record yourself playing both sides of) a 10-minute architecture discussion in English: where the agent’s state should live and why.'],
        },
        completion: 'The agent plans, re-plans on failure, and resumes after an interruption.',
        mastery: 'You explain context, memory and state without notes and held the English discussion.',
        resources: [R.hfAgents, R.effectiveAgents],
      },
    ],
    side: {
      place: 'w4-roost',
      title: 'Watchers on the Cliff',
      summary: 'From the cliff roost, the watchers see every agent’s move — and stop the ones that go too far.',
      objective: 'Keep people in control of agents: approvals, permissions, budgets and guardrails.',
      weeks: 1,
      topics: ['Human-in-the-loop', 'Reliability and Guardrails'],
      objectives: ['Add approval steps and per-tool permissions to your agent', 'Add budgets, input and output validation, and safe failure'],
      steps: {
        guidedExercise: ['Put people in the loop', 'Add to your agent: an approval step for risky actions, per-tool permissions (read-only vs write), a budget for steps, tokens and money, validation of tool inputs and model outputs, and a safe stop. Show one run where each guardrail fires.'],
        activeReview: ['Recall the guardrails', 'Without notes, list the guardrails an agent with write access needs, then compare with what you built and fill the gaps.'],
        englishPractice: ['Explain your limits', 'Record a 3-minute English explanation of the autonomy limits you chose and the risk each one prevents.'],
      },
      completion: 'Each guardrail is shown firing in a run.',
      mastery: 'You recall the guardrails without notes and explained your limits in English.',
      resources: [R.effectiveAgents, R.owasp],
    },
    challenge: {
      place: 'w4-relay',
      title: 'The Relay of Agents',
      summary: 'At the relay station, messages pass from agent to agent across the islands — and none may be lost on the way.',
      objective: 'Design and build a multi-agent system with an orchestrator, specialists and traceable hand-offs.',
      weeks: 2,
      topics: ['Multi-Agent Systems', 'Agent Orchestration'],
      objectives: ['Build an orchestrator that delegates to specialist agents', 'Trace every hand-off and compare with a single agent on the same tasks'],
      steps: {
        practicalChallenge: ['Project 4 — Multi-agent intelligence system', 'Build a multi-agent system for a real research or support task: an orchestrator that plans and delegates to at least three specialists (for example a researcher using your RAG, an analyst using a database tool, and a reviewer that checks the result), with structured hand-offs, shared state and tracing. Compare it with a single agent on ten tasks: quality, cost and time. Hand in the repository, the trace of one full run and the comparison.'],
        englishPresentation: ['Present the system', 'Give a 10-minute presentation in English of the system’s architecture and of when multiple agents are worth their cost.'],
      },
      completion: 'The system completes the tasks with traced hand-offs, and the single-agent comparison is measured.',
      mastery: 'The system is presented in English.',
      resources: [R.hfAgents, R.effectiveAgents],
    },
    discovery: {
      place: 'w4-shrine',
      title: 'The Sunken Autonomy',
      summary: 'Deep under the waves, a sunken shrine runs on its own, day and night — only a sealed suit reaches it.',
      objective: 'Run agents in the background on schedules, with recovery and self-correction.',
      weeks: 0.5,
      topics: ['Autonomous Workflows'],
      objectives: ['Run an agent on a schedule with retries and resumable state', 'Add self-checks and a report for a person to review'],
      steps: {
        activeReview: ['Let it run', 'Turn one of your agents into a scheduled background job: it runs daily, resumes after failures, checks its own results against criteria, and writes a report a person reviews. Let it run for a week and review the reports.'],
        explainWithoutNotes: ['Explain the risks', 'Explain without notes what changes when no one is watching an agent run, and which guardrails become mandatory.'],
        englishPractice: ['Write a short post', 'Write a 400-word post in English on the benefits and risks of autonomous workflows, using your week of reports as evidence.'],
      },
      completion: 'The agent ran for a week on its own and its reports were reviewed.',
      mastery: 'You explain the risks without notes and the English post is written.',
      resources: [R.effectiveAgents],
    },
    bossStop: {
      place: 'w4-kraken',
      title: 'The Autonomous Overlord',
      summary: 'The Overlord rises from the deep with a thousand arms, each acting on its own — it must be faced with an agent that knows its limits.',
      objective: 'Design and implement an autonomous agent that uses tools, manages context, executes multi-step tasks and respects limits on its autonomy.',
      weeks: 1,
      topics: ['Agent Architecture', 'Planning', 'Memory', 'Guardrails', 'Multi-agent Systems'],
      objectives: ['Explain agent architectures', 'Plan a long task', 'Implement a reliable agent with permissions', 'Critique an unsafe agent', 'Justify autonomy limits'],
      steps: {
        bossPassed: ['Face the Overlord', 'Build the Autonomous Agent: tools with permissions, managed context and memory, multi-step execution with re-planning, approvals for risky actions, budgets and a full trace. Run it on five tasks, critique an unsafe agent design you are given, and defend in English where your agent may act alone. Score yourself against the rubric.'],
      },
      completion: BOSS_COMPLETION,
      mastery: BOSS_MASTERY,
      resources: [R.effectiveAgents, R.mcp],
    },
    rubric: rubric(
      'Without notes, explain agent architecture, tool calling, MCP, planning, memory and state, and when a workflow beats an agent.',
      'Design the plan, tools and checkpoints for a long multi-step task, and handle a failing step.',
      'Implement an autonomous agent with tools, permissions, managed context, re-planning, approvals and budgets.',
      'Critique an unsafe agent design (unlimited write access, no budget, no trace, prompt injection through tools) and its failure modes.',
      'Justify where the agent may act alone and where a person approves, and the trade-off between autonomy and reliability.',
    ),
  },

  // ───────────────────────────── World 05 ─────────────────────────────
  {
    id: 'w5',
    name: 'The Production Empire',
    theme: 'An industrial metropolis of factories, servers and infrastructure.',
    boss: 'The Production Colossus',
    extra: { 'w5-colossus': ['w5-scrap'] },
    checkpoint: {
      place: 'w5-post',
      title: 'Blueprints of an AI System',
      summary: 'At the maintenance post, the empire’s engineers keep the blueprints of every machine — and where each one can break.',
      objective: 'Design the reference architecture of a production AI system, building on your distributed-systems experience.',
      weeks: 0.5,
      topics: ['AI System Architecture', 'Review of World 4'],
      objectives: ['Draw a reference architecture: gateway, orchestration, retrieval, tools, evaluation and telemetry', 'Map each component to a service you know (queues, caches, databases)'],
      steps: {
        activeReview: ['Draw the blueprint', 'Review agents without notes, then draw the reference architecture of your World 3–4 assistant as a production system: LLM gateway, orchestration, retrieval, tools, evaluation, telemetry, secrets, queues and caches. Mark every external dependency and its failure mode.'],
        explainWithoutNotes: ['Explain the differences', 'Explain without notes what makes an AI system different from the microservices you already run: non-determinism, cost per request, quality you must measure.'],
        englishPractice: ['Review in English', 'Record a 3-minute English review, without notes, of your multi-agent system’s design.'],
      },
      completion: 'The architecture is drawn with every dependency and failure mode marked.',
      mastery: 'You explain what is different about AI systems without notes, and the English review is recorded.',
      resources: [R.sre],
    },
    main: [
      {
        place: 'w5-foundry',
        title: 'The Evaluation Foundry',
        summary: 'In the foundry, every model is cast, tested and stamped — nothing leaves without passing the gauges.',
        objective: 'Build an evaluation framework that catches quality regressions before they ship.',
        weeks: 2,
        topics: ['LLM Evaluation', 'Evaluation Datasets'],
        objectives: ['Build a versioned evaluation dataset from real cases', 'Combine code checks, reference answers and a calibrated LLM judge, run in CI'],
        steps: {
          guidedExercise: ['Cast the datasets', 'Build a versioned evaluation dataset for your assistant: real and synthetic cases, edge cases and known failures, each with what a good answer must contain. Write code-based checks first, then reference-based scoring.'],
          independentExercise: ['Project 5 — LLM evaluation framework', 'Build an evaluation framework: datasets, runners, code checks, an LLM-as-judge calibrated against 30 answers you graded yourself (report the agreement), and a regression report per change, run in CI. Use it to catch a regression you introduce on purpose.'],
          explainWithoutNotes: ['Explain the gauges', 'Explain without notes the biases of LLM-as-judge and how to calibrate and check one.'],
          englishPractice: ['Read and explain a method', 'Read the evaluation method of the LLM-as-a-Judge paper in English and explain it to a colleague in a 3-minute recording.'],
        },
        completion: 'The framework runs in CI and caught the regression you introduced.',
        mastery: 'You explain judge biases without notes and the English explanation is recorded.',
        resources: [R.judge],
      },
      {
        place: 'w5-hall',
        title: 'The Watch Hall',
        summary: 'In the watch hall, every machine of the empire reports its state on great glowing boards.',
        objective: 'See inside a running AI system with tracing, metrics and alerts on quality, cost and latency.',
        weeks: 1.5,
        topics: ['Observability', 'Tracing', 'Monitoring'],
        objectives: ['Instrument LLM and tool calls with OpenTelemetry', 'Build dashboards and alerts on quality, cost and latency'],
        steps: {
          guidedExercise: ['Trace every call', 'Instrument your assistant with OpenTelemetry following the GenAI conventions: a trace per request with spans for retrieval, each LLM call (tokens, model, cost) and each tool call. View it in a tracing backend.'],
          independentExercise: ['Watch the boards', 'Build a dashboard of latency percentiles, tokens, cost per request, error rate and an online quality signal (sampled evals or user feedback), with two alerts. Find a real slow or expensive request from its trace and fix it.'],
          explainWithoutNotes: ['Explain what to watch', 'Explain without notes which signals tell you an AI system is degrading when nothing is “down”.'],
          englishPractice: ['Run a post-mortem', 'Write and present in English a blameless post-mortem of the problem you found, in the usual format: impact, timeline, root cause, actions.'],
        },
        completion: 'Requests are traced end to end, and a problem was found from a trace and fixed.',
        mastery: 'You explain silent degradation without notes and presented the post-mortem in English.',
        resources: [R.otel, R.sre],
      },
    ],
    side: {
      place: 'w5-booth',
      title: 'Routing and Caching',
      summary: 'Past the heat of the server racks, the booth decides which engine takes each job — and remembers answers already given.',
      objective: 'Cut cost and latency with caching and model routing without losing quality.',
      weeks: 0.5,
      topics: ['Caching', 'Model Routing'],
      objectives: ['Add exact and semantic caching with Redis', 'Route requests between a small and a large model, validated by your evaluation suite'],
      steps: {
        guidedExercise: ['Cache and route', 'Add an exact cache and a semantic cache (Redis) to your assistant, and a router that sends easy requests to a smaller model. Measure with your evaluation suite and dashboards: cost, latency and quality before and after.'],
        activeReview: ['Recall the risks', 'Without notes, list how caching and routing can quietly hurt quality or leak data, then check your implementation against the list.'],
        englishPractice: ['Discuss the trade-off', 'Record a 5-minute English discussion of the cost-vs-quality trade-off, with your numbers.'],
      },
      completion: 'Caching and routing are on, and cost, latency and quality are measured before and after.',
      mastery: 'You recall the risks without notes and discussed the trade-off in English.',
      resources: [R.judge],
    },
    challenge: {
      place: 'w5-line',
      title: 'The Production Line',
      summary: 'On the production line, machines run day and night — they must survive failures, load and the bill at the end of the month.',
      objective: 'Deploy an AI service that is resilient, scalable and within budgets for latency and cost.',
      weeks: 2,
      topics: ['Deployment', 'Scalability', 'Resilience', 'Latency Optimization', 'Cost Optimization', 'Production Readiness'],
      objectives: ['Deploy with retries, timeouts, fallbacks and rate limits', 'Load-test against latency and cost budgets and pass a production-readiness review'],
      steps: {
        practicalChallenge: ['Deploy at scale', 'Deploy your assistant to Azure (or another cloud) as a production service: containers, secrets, timeouts, retries with backoff, a fallback model, rate limits, streaming, and budgets for latency and cost per request. Load-test it, inject a provider outage, and pass your own production-readiness checklist (security, evals, observability, runbook, rollback). Hand in the repository, the load-test results and the checklist.'],
        englishPresentation: ['Present the runbook', 'Present the service’s runbook in English, in 10 minutes: how it is deployed, watched, scaled and recovered.'],
      },
      completion: 'The service survives the injected outage within its budgets and passes the readiness checklist.',
      mastery: 'The runbook is presented in English.',
      resources: [R.sre, R.otel],
    },
    discovery: {
      place: 'w5-scrap',
      title: 'The Scrapyard Breach',
      summary: 'In the scrapyard, attackers hide instructions in the junk — and an unwary machine obeys them.',
      objective: 'Attack and defend AI systems: prompt injection, data leaks and privacy.',
      weeks: 1,
      topics: ['Prompt Injection', 'AI Security', 'Data Privacy'],
      objectives: ['Reproduce direct and indirect prompt injection against your own assistant', 'Mitigate it, and handle personal data correctly'],
      steps: {
        activeReview: ['Breach and defend', 'Using the OWASP Top 10 for LLM applications, attack your own assistant: a direct injection, an indirect injection through a retrieved document or tool result, and an attempt to exfiltrate data. Then mitigate (least privilege, isolation of untrusted content, output checks, approvals) and add the attacks to your evaluation suite. Also redact personal data in logs and traces.'],
        explainWithoutNotes: ['Explain the threat', 'Explain without notes why prompt injection cannot be fully solved by prompting, and which architectural defences actually reduce the risk.'],
        englishPractice: ['Write the security report', 'Write the security report in English: findings, severity, mitigations and residual risk.'],
      },
      completion: 'Three attacks are reproduced, mitigated and kept as regression tests; personal data is redacted.',
      mastery: 'You explain the threat without notes and the English security report is written.',
      resources: [R.owasp],
    },
    bossStop: {
      place: 'w5-colossus',
      title: 'The Production Colossus',
      summary: 'The Colossus runs the whole empire — reliable, secure and affordable, or not at all.',
      objective: 'Design, implement, evaluate and operate an AI application with reliability, security, cost, performance and maintenance in mind.',
      weeks: 1,
      topics: ['Evaluation', 'Observability', 'Security', 'Deployment', 'Cost'],
      objectives: ['Explain a production design', 'Find a regression from traces', 'Operate a service through failure', 'Critique a production setup', 'Justify trade-offs'],
      steps: {
        bossPassed: ['Face the Colossus', 'Run a game day on your production service: present its design in English, find the cause of a regression someone else introduces (or you introduce blind) from traces and evals, recover from an outage within your budgets, critique a flawed production setup you are given, and defend your cost, latency and quality trade-offs. Score yourself against the rubric.'],
      },
      completion: BOSS_COMPLETION,
      mastery: BOSS_MASTERY,
      resources: [R.sre, R.owasp],
    },
    rubric: rubric(
      'Without notes, explain how evaluation, observability, security, caching, routing and resilience fit together in a production AI system.',
      'Find the root cause of a quality or cost regression from traces, dashboards and evaluation results.',
      'Operate the deployed service through an injected failure, staying within latency and cost budgets.',
      'Critique a flawed production setup (no evals in CI, secrets in prompts, no rate limits, personal data in logs) and rank the risks.',
      'Justify cost, latency, quality and security trade-offs, and what you would change at ten times the load.',
    ),
  },

  // ───────────────────────────── World 06 ─────────────────────────────
  {
    id: 'w6',
    name: 'Beyond Intelligence',
    theme: 'Floating islands, cosmic structures and unknown technology.',
    boss: 'The Final Intelligence',
    checkpoint: {
      place: 'w6-camp',
      title: 'How Research Works',
      summary: 'At the starfall camp, the explorer learns to read the sky: where new knowledge comes from, and how to tell signal from noise.',
      objective: 'Understand how AI research is produced, published and verified, and set up a sustainable reading routine.',
      weeks: 0.5,
      topics: ['Scientific Research', 'Review of World 5'],
      objectives: ['Map where AI research is published and how it is reviewed', 'Set up a weekly paper-reading routine and a notes system'],
      steps: {
        activeReview: ['Read the sky', 'Review World 5 without notes, then map the research landscape: arXiv categories, main conferences, how peer review works, what reproducibility means. Set up a weekly routine (a feed, a reading slot, a notes template) and follow it for two weeks.'],
        explainWithoutNotes: ['Explain how to trust a result', 'Explain without notes what makes a published AI result trustworthy: baselines, ablations, variance across seeds, released code.'],
        englishPractice: ['Review in English', 'Record a 3-minute English review, without notes, of your production service’s architecture.'],
      },
      completion: 'The landscape is mapped and the reading routine ran for two weeks.',
      mastery: 'You explain how to trust a result without notes and the English review is recorded.',
      resources: [R.arxiv, R.keshav],
    },
    main: [
      {
        place: 'w6-lens',
        title: 'Reading the Papers',
        summary: 'Through the great lens, the faint print of research comes into focus — claims, evidence and what is missing.',
        objective: 'Read AI papers critically and judge their methodology.',
        weeks: 1.5,
        topics: ['Reading AI Papers', 'Research Methodology'],
        objectives: ['Read papers in three passes and write a one-page critical summary', 'Identify baselines, ablations, metrics and threats to validity'],
        steps: {
          guidedExercise: ['Read in three passes', 'Using Keshav’s three-pass method, read three papers (one classic, for example Attention Is All You Need, and two recent ones in your area) and write a one-page critical summary of each: question, method, evidence, what is missing.'],
          independentExercise: ['Judge the method', 'For one recent paper, check its methodology in depth: are the baselines fair, do the ablations support the claims, is there variance across runs, could the result be data leakage? Write a reviewer-style report with a recommendation.'],
          explainWithoutNotes: ['Explain a paper', 'Explain one of the papers without notes in five minutes, including its weakest point.'],
          englishPractice: ['Journal club', 'Present one paper in English in a 10-minute journal-club format (to a group or recorded).'],
        },
        completion: 'Three critical summaries and one reviewer report are written.',
        mastery: 'You explain a paper without notes and presented it in English.',
        resources: [R.keshav, R.attention],
      },
      {
        place: 'w6-compass',
        title: 'Smaller, Faster, Local',
        summary: 'The compass points the way to engines that are smaller and faster — and run on ground you control.',
        objective: 'Optimise inference and build local AI infrastructure, measuring the quality you trade for speed.',
        weeks: 2,
        topics: ['Inference Optimization', 'Quantization', 'Model Compression', 'Local AI Infrastructure'],
        objectives: ['Quantise a model and measure speed, memory and quality', 'Serve models locally with an inference server behind your own API'],
        steps: {
          guidedExercise: ['Shrink the engine', 'Quantise an open model to 8-bit and 4-bit (GGUF or bitsandbytes) and benchmark memory, tokens per second and quality on your evaluation set. Read about distillation and pruning and summarise when each is used.'],
          independentExercise: ['Project 6a — Local AI infrastructure', 'Build local AI infrastructure: an inference server (vLLM or llama.cpp) with batching, behind an OpenAI-compatible API, with your evaluation suite and monitoring pointed at it. Measure throughput and latency under load and compare cost per 1,000 requests with a hosted model.'],
          explainWithoutNotes: ['Explain the trade-off', 'Explain without notes what quantisation does to weights, why it saves memory and time, and when it hurts quality.'],
          englishPractice: ['Explain it in English', 'Record a 3-minute English explanation of quantisation for an engineering manager deciding on hardware.'],
        },
        completion: 'The quantisation benchmark is reported and the local stack serves requests under load.',
        mastery: 'You explain the trade-off without notes and the English explanation is recorded.',
        resources: [R.vllm, R.llamacpp, R.qlora],
      },
    ],
    side: {
      place: 'w6-tree',
      title: 'Eyes and Words',
      summary: 'The cosmic tree sees as well as it reads: its leaves are images, its roots are words.',
      objective: 'Understand and use vision-language models, and evaluate what they get wrong.',
      weeks: 1,
      topics: ['Multimodal AI', 'Vision-Language Models'],
      objectives: ['Explain how images are encoded for a language model', 'Build and evaluate a small vision-language application'],
      steps: {
        guidedExercise: ['Open its eyes', 'Read the CLIP and LLaVA papers (abstract, method, figures), then build a small application with a vision-language model: document or screenshot understanding from your work. Evaluate it on 30 images you labelled and list its failure types.'],
        activeReview: ['Recall the architecture', 'Without notes, draw how an image becomes tokens a language model can attend to, then check against the papers.'],
        englishPractice: ['Listen and summarise', 'Watch an English talk on multimodal models and write a 200-word summary in English.'],
      },
      completion: 'The application runs and its evaluation lists the failure types.',
      mastery: 'You recall the architecture without notes and the summary is written.',
      resources: [R.clip, R.llava],
    },
    challenge: {
      place: 'w6-stairs',
      title: 'The Applied Research Ascent',
      summary: 'The floating stairs climb past the edge of the known — each step an experiment that must hold your weight.',
      objective: 'Run an applied research project: reproduce a published result and extend it.',
      weeks: 2.5,
      topics: ['Applied Research'],
      objectives: ['Reproduce a published result and report any differences', 'Extend it with your own experiment and write it up as a paper'],
      steps: {
        practicalChallenge: ['Project 6b — Applied research', 'Choose a recent, reproducible paper close to your interests. Reproduce its main result (or a scaled-down version), report any differences honestly, then extend it with one experiment of your own (a new dataset, an ablation, a new application). Write it up as a 4–6 page paper with code and data released.'],
        englishPresentation: ['Present at a conference', 'Give a 15-minute conference-style talk in English on your project, and take questions.'],
      },
      completion: 'The reproduction and the extension are done, with the write-up and code released.',
      mastery: 'The work is presented in English as a conference talk.',
      resources: [R.arxiv, R.keshav],
    },
    discovery: {
      place: 'w6-monolith',
      title: 'The Monolith’s Riddle',
      summary: 'In the dark between islands stands a monolith covered in signs of what might come after the transformer — only a star visor can read them.',
      objective: 'Understand emerging architectures and techniques, and compare them with the transformer.',
      weeks: 0.5,
      topics: ['Advanced Model Architectures', 'Emerging AI Techniques'],
      objectives: ['Explain mixture-of-experts and state-space models', 'Compare them with the transformer on cost, quality and use'],
      steps: {
        activeReview: ['Read the riddle', 'Read the Switch Transformers and Mamba papers (and one recent technique of your choice, for example reasoning models or diffusion language models). Write a comparison table with the transformer: compute, memory, context length, quality, maturity.'],
        explainWithoutNotes: ['Explain one architecture', 'Explain without notes how a mixture-of-experts layer routes tokens, or how a state-space model avoids quadratic attention.'],
        englishPractice: ['Write an essay', 'Write a 600-word technical essay in English: which of these ideas you expect to matter in two years, and why.'],
      },
      completion: 'The comparison table is filled from the papers.',
      mastery: 'You explain one architecture without notes and the English essay is written.',
      resources: [R.moe, R.mamba],
    },
    bossStop: {
      place: 'w6-singularity',
      title: 'The Final Intelligence',
      summary: 'At the singularity, the last intelligence waits — it asks not what you learned, but what you can discover.',
      objective: 'Investigate an emerging technology, understand its scientific basis, reproduce key experiments and make a contribution of your own.',
      weeks: 1,
      topics: ['Research', 'Reproduction', 'Optimisation', 'Contribution'],
      objectives: ['Explain your research', 'Reproduce a result', 'Build your contribution', 'Critique related work', 'Defend your findings'],
      steps: {
        bossPassed: ['Face the Final Intelligence', 'Choose an emerging technology, investigate its scientific basis, reproduce a key experiment, and deliver a contribution of your own (an application, a tool, a benchmark or a write-up others can use). Defend it in English against questions, critiquing related work. Score yourself against the rubric.'],
      },
      completion: BOSS_COMPLETION,
      mastery: BOSS_MASTERY,
      resources: [R.keshav, R.arxiv],
    },
    rubric: rubric(
      'Without notes, explain the scientific basis of the technology you investigated and how it relates to the transformer and to what you built this year.',
      'Reproduce a key published experiment and explain any differences from the reported results.',
      'Deliver a working contribution of your own: an application, tool, benchmark or experiment others can use.',
      'Critique the related work: strengths, weaknesses, missing baselines and threats to validity.',
      'Defend your findings and your choices of method against questions, and say what you would do next.',
    ),
  },
];

function nodesOf(p: WorldPlan, previousBoss: string | undefined): QuestNode[] {
  const id = (s: Stop) => s.place;
  const node = (s: Stop, kind: NodeKind, requires: string[]): QuestNode => {
    const acts = ACTIVITIES[kind];
    return {
      id: id(s),
      world: p.id,
      kind,
      place: s.place,
      title: s.title,
      summary: s.summary,
      objective: s.objective,
      weeks: s.weeks,
      objectives: s.objectives,
      topics: s.topics,
      requires: [...requires, ...(p.extra?.[s.place] ?? [])],
      activities: acts,
      steps: [...acts.required, ...acts.mastery].map((activity) => {
        const step = s.steps[activity];
        if (!step) throw new Error(`${s.place}: no step for ${activity}`);
        return { activity, title: step[0], task: step[1] };
      }),
      completion: s.completion,
      mastery: s.mastery,
      resources: s.resources,
      ...(s.checks ? { checks: s.checks } : {}),
      ...(kind === 'boss' ? { rubric: p.rubric } : {}),
    };
  };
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
  demo: false,
  worlds: PLANS.map((p, i) => ({ id: p.id, n: i + 1, name: p.name, theme: p.theme, boss: { name: p.boss, node: p.bossStop.place } })),
  nodes: PLANS.flatMap((p, i) => nodesOf(p, i > 0 ? PLANS[i - 1]!.bossStop.place : undefined)),
  groups: SKILL_GROUPS,
  skills: SKILLS,
  items: ITEMS,
});
