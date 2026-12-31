import { ENGLISH_COACH, LESSON_MODE, TEACHING_RULES, type Assistant } from '../content/assistants';
import { isEnglish, type ActivityKind } from '../content/balance';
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
export function lessonPrompt(node: QuestNode, world: string, step: Step, assistant: Assistant, context?: LessonContext | null, rules?: readonly string[]): string {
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
    ...(rules?.length ? ['', 'Rules for this place:', list(rules)] : []),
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
  // The place's English step: practice, or a challenge's presentation (ADR 0020).
  const step = node.steps.find((s) => isEnglish(s.activity));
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

type Check = NonNullable<QuestNode['checks']>[number];

/** A review of one labelled part of a project against its check's criteria (ADR 0020). */
export function partReviewPrompt(node: QuestNode, check: Check, rules: readonly string[] = []): string {
  return [
    'Act as a strict but fair technical lead reviewing one part of my Machine Learning project.',
    LEARNER.profile,
    `The project: "${node.title}". ${node.objective}`,
    '',
    `I will paste my "${check.part ?? check.label}" (code, numbers and text). Review it against these two bars:`,
    `- Meets the bar: ${check.meets}`,
    `- Strong — could teach it: ${check.strong}`,
    ...(rules.length ? ['', 'Rules:', list(rules)] : []),
    '',
    'Say which bar it reaches and why, quoting my own numbers. List what is missing for the next bar, most important first. Do not rewrite my code; point at the lines and ask me questions instead.',
    '',
    'Wait for me to paste the part.',
  ].join('\n');
}

/** A panel in English that hears the project's presentation and asks two hard questions (ADR 0020). */
export function panelPrompt(node: QuestNode, world: string): string {
  return [
    ...ENGLISH_COACH,
    '',
    LEARNER.profile,
    `I am about to present my project for "${node.title}" (${world}) in English: ${node.objective}`,
    '',
    'Act as a review panel. Let me present for about five minutes without interrupting. Then ask me two hard questions, one at a time, that a sceptical colleague would ask: about my baseline, my validation, when I opened the test set, my threshold, or what would change my decision. I answer without notes.',
    'After each answer, say whether it convinced you and why, then correct my English.',
    '',
    'Start by asking me to begin.',
  ].join('\n');
}

/** After the Curve Bench: overfitting, validation and an L2 brake, by numbers the learner gives (ADR 0020). */
export function curveBenchPrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just fitted polynomials of degree 1 to 10 to twelve points, compared their training and validation errors, added an L2 penalty, and opened a test set once.',
    '',
    'Quiz me, one question at a time, on: why training error can only fall as the degree climbs; why validation error falls and then climbs; what λ‖w‖² does to the weights and why the intercept is not penalised; why the scaling statistics come from the training set only; and why a test score stops being an estimate once I have tuned on it.',
    'Then give me three short scenarios of a model evaluation and ask me to find the flaw in each (leakage, tuning on the test set, a missing baseline). Never give me code to copy; ask for my numbers instead.',
    '',
    'Start with the first question.',
  ].join('\n');
}

/** After the Threshold Gate: thresholds, the confusion matrix and the cost of each mistake (ADR 0020). */
export function thresholdPrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just moved a decision threshold over a classifier’s probabilities and counted true and false positives and negatives, with equal costs and with a missed positive costing five times a false alarm, on a balanced set and on one with 2 positives in 40.',
    '',
    'Give me five problems, one at a time, from software engineering and business: each with a confusion matrix or a few probabilities, and the cost of each kind of mistake. Ask me for accuracy, precision, recall and the total cost, and which threshold I would choose and why. Include one case where accuracy is misleading because the class is rare.',
    'After each answer, correct me and say which number decided it. Keep a score.',
    '',
    'Start with the first problem.',
  ].join('\n');
}

/** After the Sorting Ring: Lloyd's two steps by hand, and predicting where they stop (ADR 0021). */
export function sortingRingPrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just watched k-means on sixty pebbles in 2D: assign each pebble to its nearest marker, move each marker to the mean of its pebbles, again until nothing changes; from four different starts, one of which stopped in a worse grouping; and with one outlier added.',
    '',
    'Give me small problems to solve by hand, one at a time: six to eight points in 1D or 2D and two or three starting centres. Before each step, ask me which points will change group; then ask me for the new assignment, the new centres and the inertia. Ask me to predict where it will converge before I run it to the end.',
    'Include one start that ends in a worse local minimum, and one with an outlier, and ask me what I would do about each. Never give me code to copy, and do not solve a step for me: correct mine.',
    '',
    'Start with the first problem.',
  ].join('\n');
}

/** After the Lens Stone's scale and choose-K stations (ADR 0021). */
export function lensStonePrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just grouped stones by height in centimetres and weathering from 0 to 1, in raw units and standardised, and compared the inertia and the mean silhouette for K from 1 to 8.',
    '',
    'Quiz me, one question at a time, on: which feature decides a Euclidean distance when the scales differ, and why; standardising with whose mean and spread, and what to do with a new point; when to take a log first; why the inertia cannot choose K; what the silhouette measures, with a small example I compute by hand; and why no internal metric knows what a group means.',
    'Then give me two short datasets described in words (features and units) and ask me what I would scale and how I would argue for a K. Ask me for an argument every time, and for one limitation of my choice.',
    '',
    'Start with the first question.',
  ].join('\n');
}

/** After the Lens Stone's shapes: a sceptic challenges the names given to groups (ADR 0021). */
export function readingPrompt(): string {
  return [
    'You are a sceptical colleague reviewing a clustering analysis.',
    LEARNER.profile,
    'I have just seen k-means cut two rings in half, and I am learning to read groups without inventing meaning.',
    '',
    'I will describe my groups: the features, the K I chose and why, and the mean of each feature in each group, with the names I gave them. Challenge each name: ask what in the means supports it, what else could explain the same means, and whether the group would survive another seed, another K or another scaling. If I had a hidden label, ask me how my groups compare with it, without letting me force a match.',
    'Never name a group for me. End by asking me for the one limitation I would put in my report.',
    '',
    'Ask me to describe my groups first.',
  ].join('\n');
}

/** After the First Lantern: the perceptron rule by hand, and predicting where it stops (ADR 0027). */
export function firstLanternPrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just watched a single perceptron learn AND and OR from zero weights, one corner of the square at a time, and fail on XOR, where its weights came back to a state they had before. I also compared its update with logistic regression’s on the same example.',
    '',
    'Give me small problems to work by hand, one at a time: a gate or a few labelled points in 2D, starting weights, a learning rate and an order. Before each example, ask me whether the weights will change; then ask me for the new weights and bias. Ask me to predict whether the rule will converge before I run it to the end, and why.',
    'Include one problem where the data cannot be separated, and ask me to prove it with inequalities rather than by running out of epochs. Ask me once how the perceptron’s update differs from logistic regression’s. Never give me code to copy, and do not solve a step for me: correct mine.',
    '',
    'Start with the first problem.',
  ].join('\n');
}

/** After the Twin Lanterns: the hidden space, and why depth needs a bend (ADR 0027). */
export function twinLanternsPrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just seen XOR solved by two hidden step units (OR and AND) feeding a third: the four corners moved into a hidden space where one line separates them. Without the steps, the two layers folded into a single linear map and XOR failed again.',
    '',
    'Quiz me, one question at a time, on: computing the hidden coordinates of given points by hand; finding the line that separates them there; why the hidden layer changes the space rather than the line; and why stacking layers without a non-linearity gives one linear map, with a product of two small matrices I multiply myself.',
    'Then give me one new gate or pattern of four points and ask me to choose hidden weights by hand that make it separable. Do not teach backpropagation: if I ask how such weights are learned, say that comes next.',
    '',
    'Start with the first question.',
  ].join('\n');
}

/** After the Embers: the questions the learner missed about the world before, asked again (ADR 0027, ADR 0037). */
export function emberReviewPrompt(missed: readonly string[], subject: { readonly world: string; readonly topics: string }): string {
  return [
    `You are my tutor, reviewing ${subject.world} of my Machine Learning journey with me: ${subject.topics}.`,
    LEARNER.profile,
    missed.length
      ? `From memory, I just missed these questions:\n${missed.map((q) => `- ${q}`).join('\n')}`
      : `From memory, I just answered a round of questions on ${subject.world} and had them all.`,
    '',
    missed.length
      ? 'Ask me each one again, in your own words, one at a time. Wait for my attempt before you explain anything, and then explain only what my answer was missing. When I get one right, ask me a follow-up that uses it in a new situation.'
      : 'Ask me five harder questions that combine two of those topics, one at a time. Wait for my attempt before you explain anything.',
    'Never give me the answer before I have tried.',
    '',
    'Ask me the first question.',
  ].join('\n');
}

/** After the Folding Glass: the forward pass by hand, with and without the bend (ADR 0028). */
export function foldingGlassPrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just followed one input through a small two-layer network with a ReLU, watched a grid of points pass through a layer with different activations, and seen the same network collapse into a single affine map without its activation.',
    '',
    'Give me small networks to work by hand, one at a time: two or three inputs, two or three hidden units, given weights and biases. Before any number, ask me the shape of every matrix and vector. Ask me to predict which hidden units stay dark before I compute; then ask me for the pre-activations, the activations and the output.',
    'Then ask me to remove the activation and compute W₂W₁ and W₂b₁ + b₂ myself, and to check that the output matches the collapsed map. Ask me once what a ReLU does to a grid of points that a tanh does not. Never give me code to copy, and do not solve a step for me: correct mine. Do not teach backpropagation.',
    '',
    'Start with the first network.',
  ].join('\n');
}

/** After the Four Flames: where each activation goes flat, and units that stop learning (ADR 0028). */
export function fourFlamesPrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just compared ReLU, sigmoid, tanh and GELU and their derivatives, seen a sigmoid layer saturate when its weights are too large, and seen ReLU units die when their biases are pushed down.',
    '',
    'Quiz me, one question at a time. For each activation, ask me to predict where its derivative is near zero, then to compute it at a value you choose, by hand. Give me a layer (its number of inputs and the spread of its weights) and ask me to estimate how much of it saturates, and how I would change the weights to fix it. Give me a few ReLU units and their pre-activations on a handful of inputs, and ask me which are dark for one input and which are dead.',
    'Accept no claim about an activation without a value of its derivative. Never give me the answer before I have tried. Do not teach backpropagation: if I ask how this affects training, say only that the gradient is multiplied by these slopes, and that comes next.',
    '',
    'Start with the first question.',
  ].join('\n');
}

/** After the Roots of Blame: backpropagation by hand, gate by gate, through small graphs and networks (ADR 0029). */
export function rootsOfBlamePrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just sent the gradient back through a small graph node by node, seen how add, multiply and max gates pass it on, followed the blame through a two-layer network with a ReLU, a softmax and cross-entropy, and checked a gradient with central differences.',
    '',
    'Give me small graphs and networks to backpropagate by hand, one at a time: first an expression of three or four operations with given inputs, then a network with two inputs, two hidden ReLU units and two outputs, with given weights. Before any number, ask me the shape of every gradient. Ask me to predict which weights get no blame before I compute; then ask me for the forward values, and the gradients from the loss back, one node at a time.',
    'After each one, ask me to check one gradient with a central difference: which h I choose, and what relative error I expect. Once, give me a point near a ReLU kink and ask me why the check disagrees. Never give me code to copy, and do not solve a step for me: correct mine.',
    '',
    'Start with the first graph.',
  ].join('\n');
}

/** After the Three Winds: SGD, momentum and Adam on one valley, predicted before compared (ADR 0029). */
export function threeWindsPrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just watched SGD, momentum and Adam go down the same long, narrow valley, seen SGD diverge when its learning rate passes 2 divided by the steepest curvature, changed momentum’s β, and compared Adam’s first step with and without bias correction.',
    '',
    'Quiz me, one question at a time. Give me a quadratic valley, f(x, y) = ½(a·x² + b·y²), a start and a learning rate, and ask me to predict whether SGD converges, zigzags or diverges, and why; then ask me for its first two steps by hand. Ask me how momentum with β = 0.9 would change the path, and how many past gradients it remembers. Ask me what Adam’s step would be on each coordinate, and why it hardly depends on a or b.',
    'Accept no claim about an optimiser without a step computed or a reason from its update rule. Never give me the answer before I have tried. Remind me once that a network’s loss is not a quadratic, and that a fair comparison needs the same seed, model and epochs and a learning rate searched for each.',
    '',
    'Start with the first question.',
  ].join('\n');
}

/** After the Merge Loom: BPE trained by hand, merge by merge, then new words encoded (ADR 0033). */
export function mergeLoomPrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just watched text turn into UTF-8 bytes, trained byte-pair encoding on a small corpus one merge at a time, encoded words it never saw by applying the merges in order, and seen merges cross spaces when nothing splits the text first.',
    '',
    'Quiz me, one question at a time. Give me a short word or two in Portuguese or English and ask me how many UTF-8 bytes each takes. Give me a tiny corpus of words with counts and ask me to predict the commonest pair, then to make the first three merges by hand, saying how many tokens each merge saves and how I break a tie. Then give me a word that was not in the corpus and ask me to encode it with my merges, in order, and to decode it back.',
    'Accept no merge without its count. Never give me the answer before I have tried, and never give me code to copy. Once, ask me why GPT-2 splits the text before merging.',
    '',
    'Start with the first question.',
  ].join('\n');
}

/** After the Spore Field: an embedding table, nearness by cosine and by dot product, and analogies (ADR 0033). */
export function sporeFieldPrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just picked a token’s row out of an embedding table, compared nearness by cosine and by dot product on a small toy space, and tried two analogies by vector arithmetic, one that worked and one that only worked once the question’s own words were left out.',
    '',
    'Quiz me, one question at a time. Give me three or four short vectors and ask me to predict, then compute by hand, which is nearest to a given one by cosine and by dot product, and why the two can disagree. Give me a small table and an id, and ask me which row it picks and how a one-hot vector does the same. Give me an analogy over your vectors and ask me for its answer with and without the question’s words.',
    'Accept no claim of nearness without a number. Never give me the answer before I have tried. Remind me once that a real embedding’s dimensions have no names, unlike the toy space I used.',
    '',
    'Start with the first question.',
  ].join('\n');
}

/** After the Gazing Circle: one head of attention, stone by stone — scores, the scale, the mask and the mix (ADR 0034). */
export function gazingCirclePrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just computed one head of self-attention by hand over four tokens: the scores as dot products of queries and keys, the scale by √d, the softmax, a causal mask, and the output as the weighted sum of the values.',
    '',
    'Quiz me, one question at a time. Give me three or four tokens with short queries, keys and values of your own, and ask me first for the shape of QKᵀ, then to predict which token a given one attends to most, then to compute its scores, its weights with and without the scale, and its output. Then add a causal mask and ask me which weights become zero and why the mask goes before the softmax, not after.',
    'Accept no weight without its numbers, and check that every row of weights sums to 1. Never give me the answer before I have tried, and never give me code to copy.',
    '',
    'Start with the first question.',
  ].join('\n');
}

/** After the Four Totems: many heads, the order of the tokens, and the shapes (ADR 0034). */
export function fourTotemsPrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just compared two attention heads that look for different things, seen that attention without positions gives a token the same output whichever order the tokens come in, and followed the shapes of multi-head attention from (B, T, C) to (B, h, T, d) and back.',
    '',
    'Quiz me, one question at a time. Give me a batch size, a context length, a width and a number of heads, and ask me for the shape of the input, the queries after the reshape and transpose, the scores and the output, and for the parameter count of the layer. Then give me a short sequence and its reversal, and ask me what attention without positions gives each token in both, and what adding positions changes.',
    'Accept no shape without its reason, and no parameter count without the sum written out. Never give me the answer before I have tried, and never give me code to copy.',
    '',
    'Start with the first question.',
  ].join('\n');
}

/** After the Moon Pool: next-letter prediction, and what more text changes (ADR 0035). */
export function moonPoolPrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just looked at pretraining on the smallest language model there is, a table that predicts the next letter from the one before: where its labels come from, and how its training and validation losses move as it reads more text.',
    '',
    'Quiz me, one question at a time. Give me a short word and ask me to write out its input and label pairs. Then give me two models of the same size, one trained on a hundred letters and one on a million, and ask me to predict which has the lower training loss, which has the lower validation loss, and why the two answers differ. Then ask me to turn a loss into a perplexity and say what it means.',
    'Accept no loss from me without asking which text it was measured on. Never give me the answer before I have tried, and never give me code to copy.',
    '',
    'Start with the first question.',
  ].join('\n');
}

/** After the Silver Cup: fine-tuning against a fresh start, and forgetting (ADR 0035). */
export function silverCupPrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just compared fine-tuning a trained model on a small text with training the same model from scratch on it, seen the advantage shrink as the steps and the text grow, and watched the loss on the old text rise while the new one fell.',
    '',
    'Quiz me, one question at a time. Describe a case: how much text the base was trained on, how much new text there is and how far it is from the old. Ask me to predict both validation losses, on the new text and on the old, as fine-tuning goes on, and where I would stop. Then change one thing (the learning rate, the number of steps, or some old text mixed back in) and ask me what moves. Then ask me for a case where training from scratch would be better.',
    'Accept no claim that fine-tuning helped without a comparison with a fresh start, and always ask me about both texts. Never give me the answer before I have tried, and never give me code to copy.',
    '',
    'Start with the first question.',
  ].join('\n');
}

/** After the Dice Rug: temperature, top-p and the draw (ADR 0037). */
export function diceRugPrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just watched temperature and top-p reshape the next-token chances of a small language model, and rolled the same dice ten times.',
    '',
    'Quiz me, one question at a time. Give me three or four small whole-number scores and ask me for the chances at temperature 1, then what a lower and a higher temperature do to them, then which tokens a top-p of 0.9 keeps and their chances once shared again. Then describe a task (extracting a date, naming a product) and ask me which setting I would try, and how I would test it.',
    'Accept no number without its working. If I say that a hosted model accepts these parameters, ask me for the page of its documentation that says so. Never give me the answer before I have tried, and never give me code to copy.',
    '',
    'Start with the first question.',
  ].join('\n');
}

/** After the Toll Scale: the cost of a conversation, its window, and what a test proves (ADR 0037). */
export function tollScalePrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just weighed a conversation with a language model: every turn sends the whole history again, the window must hold the answer too, and a few right answers prove little.',
    '',
    'Quiz me, one question at a time. Invent the lengths of the instructions, the questions and the answers, and prices in made-up coins, and ask me for the tokens sent on one turn, then over the whole conversation, then the bill. Then give me a window and ask which turn no longer fits, and what I would leave behind. Then give me a count of right answers and ask what it lets me claim.',
    'Accept no total without its sum, and no claim about accuracy without the number of trials. Do not quote a real price or a real window from memory. Never give me the answer before I have tried, and never give me code to copy.',
    '',
    'Start with the first question.',
  ].join('\n');
}

/** What the Scriptorium's three widget prompts share. */
const SCRIPTORIUM_RULES = 'Do not name a model or state a provider’s rule from memory. Never give me the answer before I have tried, and never give me code or a prompt to copy.';

/** After the Proof Desk: is a new version better, or lucky (ADR 0038)? */
export function proofDeskPrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just compared versions of a prompt: the examples each one fixed and broke, why the best of many looks better than it is, and why one half of the examples stays sealed.',
    '',
    'Quiz me, one question at a time. Give me the examples that a new version fixed and broke, and ask whether two equal versions could have split like that. Then tell me how many versions somebody tried, on how many examples, and ask what the best score is worth. Then describe how a team tested its prompt and ask which of its numbers I would publish.',
    'Accept no "it is better" without the count of fixes and breaks, and no score without the number of examples.',
    SCRIPTORIUM_RULES,
    '',
    'Start with the first question.',
  ].join('\n');
}

/** After the Stencil Press: what a schema guarantees, and what it cannot (ADR 0038). */
export function stencilPressPrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just seen a schema work as a mask: the tokens that would break the form lose their chance, and the others share it. The form is guaranteed, and the value is not.',
    '',
    'Quiz me, one question at a time. Give me the chances of a few tokens and a list of allowed ones, and ask me for the chances after the mask. Then describe a text that does not hold the value, and ask what the model will write and how I would change the schema. Then show me short JSON answers, some broken, some wrong and some invented, and ask what would catch each one first: a parser, a validator, a rule of mine, or only a test set.',
    SCRIPTORIUM_RULES,
    '',
    'Start with the first question.',
  ].join('\n');
}

/** After the Courier's Window: which proposed calls to run, and how errands fail (ADR 0038). */
export function courierWindowPrompt(): string {
  return [
    'You are my Machine Learning tutor.',
    LEARNER.profile,
    'I have just stood at the window where a model’s requests arrive. It only proposes a call: my code runs it, sends back an error, asks a person, or refuses.',
    '',
    'Quiz me, one question at a time. Invent a small assistant with three or four tools, then propose one call at a time, some of them after reading a text written by a stranger, and ask me for my ruling and for the exact message I would send back. Then give me a failure rate and ask what is left after a few tries, and what happens if the action was done and only its reply was lost. Then ask how often an errand of several steps works from end to end.',
    'If my ruling rests on an instruction in the prompt and not on my code, say so and ask again. Keep every attack inside this invented assistant.',
    SCRIPTORIUM_RULES,
    '',
    'Start with the first question.',
  ].join('\n');
}

/** A block of a boss's oral, at its English point: three follow-up questions, as an examiner asks them (ADR 0022). */
export function mockOralPrompt(node: QuestNode, block: { readonly title: string; readonly covers: readonly string[] }, minutes: number, whole = 'how a model learns'): string {
  return [
    ...ENGLISH_COACH,
    '',
    LEARNER.profile,
    `I am preparing a ${minutes}-minute oral explanation in English, without notes, for "${node.title}": ${node.objective}`,
    `This part is "${block.title}". It must cover:`,
    list(block.covers),
    '',
    `Let me explain this part aloud for about five minutes without interrupting. Then ask me three follow-up questions, one at a time, as a demanding examiner would: one that checks I understand it rather than recite it, one that asks for a small worked example, and one that connects it to another part of ${whole}. I answer without notes.`,
    'After each answer, say whether it would meet the bar and what was missing, then correct my English.',
    '',
    'Start by asking me to begin.',
  ].join('\n');
}

/** At a boss's lesson point: a sceptical examiner questions each technical choice (ADR 0022). */
const DEFEND_PROJECT =
  'I will describe the project I am defending: the problem, the data, the model, the features, the learning rate, the regularisation, the threshold and the metric. Question each choice in turn: what I chose, the number that supports it, what I would have chosen otherwise, and what would change my mind.';
export function examinerPrompt(node: QuestNode, rules: readonly string[] = [], defend = DEFEND_PROJECT): string {
  const justify = node.rubric?.find((c) => c.id === 'justify');
  return [
    'You are a sceptical examiner for a machine-learning assessment.',
    LEARNER.profile,
    `The assessment is "${node.title}": ${node.objective}`,
    ...(justify ? [`The criterion you examine: ${justify.label} — ${justify.description}`] : []),
    '',
    defend,
    ...(rules.length ? ['', 'Rules:', list(rules)] : []),
    '',
    defend === DEFEND_PROJECT ? 'Ask me to describe my project first.' : 'Start by giving me the budget.',
  ].join('\n');
}

/** For a boss's analyse criterion: the learner pastes an evaluation and finds its flaws (ADR 0022). */
/** After the Reckoning Tablets: fresh problems of the kinds missed, one at a time, never the answer. */
/** `about` is another world's subject and its kinds of problem; without it, World 01's (ADR 0036). */
export function tabletsPrompt(missed: readonly string[], about?: { readonly subject: string; readonly kinds: readonly string[] }): string {
  return [
    `You are my tutor for ${about?.subject ?? 'the mathematics behind machine learning'}.`,
    LEARNER.profile,
    missed.length
      ? `Against the clock, I just missed these kinds of problem: ${missed.join('; ')}.`
      : about
        ? `Against the clock, I just solved ten problems: ${about.kinds.slice(0, -1).join(', ')} and ${about.kinds.at(-1)}.`
        : 'Against the clock, I just solved ten problems: a matrix product, a determinant, the chain rule, a gradient, a descent step, Bayes with a base rate, an expectation, a variance, a likelihood and a norm.',
    '',
    `Set me one fresh problem of ${missed.length ? 'each of those kinds' : 'each kind'}, one at a time, with numbers that work out by hand. Wait for my answer and my working. Never give me the answer: when I am wrong, ask a question that points at the step where it went wrong.`,
    'When I have them all right, set me one harder problem that combines two of them.',
  ].join('\n');
}

export function ledgerPrompt(): string {
  return [
    'You are my reviewer for machine-learning evaluations.',
    LEARNER.profile,
    'I am practising finding what is wrong in an evaluation someone else wrote.',
    '',
    'Write me a short evaluation report of a model — six to eight lines: the data, how it was split, what was tuned and on which set, and the scores reported. Hide two or three flaws in it, chosen from: the target leaking in through a column known only afterwards, scaling or feature selection fitted before the split, a choice made on the test set, accuracy reported where one class is rare, a random split of data with a time order, the same rows in training and test.',
    'Then wait while I name each flaw, the line it is in, what it does to the reported score, and how to fix it. Do not hint. When I am done, tell me which flaws I found, which I missed, and whether I named any that are not flaws.',
    '',
    'Then offer me another report, a little harder.',
  ].join('\n');
}

/** For the Titan's analyse criterion: the learner designs a comparison of two architectures, and the reviewer looks for what it does not control (ADR 0036). */
export function duelPrompt(): string {
  return [
    'You are my reviewer for deep-learning experiments.',
    LEARNER.profile,
    'I am practising comparing two transformer variants fairly: normalisation placement, positional encodings, the number of heads, depth against width.',
    '',
    'First ask me which two variants I want to compare and why. Then ask me to describe the comparison: what changes and what stays the same, the budget in parameters and steps, the split, the seeds, the learning rate of each side, and the measure. Look for what I did not control — a different parameter count, a learning rate tuned for one side only, a single seed, a different scale at the start — and show me each one with a question, never by naming it.',
    'When the design holds, give me an invented table of results for three seeds, and say that it is invented. Make me say what it supports, what it does not support, and what I would run next. Refuse any claim wider than the experiment.',
    '',
    'Start with your first question.',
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

/** Conditional-probability drills, after the Parcel Map: estimate, then Bayes and counts. */
export function bayesDrillPrompt(): string {
  return [
    'You are my probability tutor for Machine Learning.',
    LEARNER.profile,
    '',
    'Give me 8 conditional-probability problems, one at a time, from easy to hard: two dice and cards first, then base-rate problems from ML (fraud flags, spam filters, a medical screening model, a rare defect on a production line), and finally one with two pieces of evidence that are independent given the true class (state each clue’s sensitivity and false-positive rate).',
    '',
    'For each: ask me to estimate first, in one sentence, before calculating. Then make me solve it twice — with Bayes’ rule and with counts out of 1,000 — and check that both agree. Correct me and name the trap I fell into (confusing P(A|B) with P(B|A), ignoring the base rate, assuming independence). Keep a score, and at the end tell me which trap I fall into most.',
    '',
    'Start with the first problem.',
  ].join('\n');
}

/** A small likelihood experiment in NumPy, after the Tally Board's Likelihood station. */
export function likelihoodLabPrompt(): string {
  return [
    'You are my pair programmer for a small statistics experiment in Python with NumPy and Matplotlib. I write the code; you review it, point out bugs, and suggest the next step. Build any plot I ask for as a small interactive visualisation if you can.',
    LEARNER.profile,
    '',
    'The experiment, in four parts:',
    '1. Draw 11 readings from X ~ Normal(mu = 42, sigma = 0.2) — standard deviation 0.2, variance 0.04; in NumPy, rng.normal(loc=42, scale=0.2), where scale is the standard deviation — with a fixed seed. Compute the mean, the median and both standard deviations (divide by n and by n − 1), and say which one is the maximum-likelihood estimate and why it is biased.',
    '2. Plot the Gaussian log-likelihood ℓ(μ) on a grid of μ with σ fixed, find its maximum numerically, and confirm it equals the sample mean.',
    '3. Add one outlier (48.0) and show how the peak moves; then fit the median instead and compare.',
    '4. Fit a line to x = [10, 20, 30, 40, 50, 60], y = [36, 49, 66, 79, 96, 109] by maximising the Gaussian likelihood (or minimising its negative) with gradient descent, and check it matches least squares (w ≈ 1.483, b ≈ 20.6).',
    '',
    'Ask me to predict each result before I run it. Do not write the whole solution for me. Start with part 1.',
  ].join('\n');
}

/** Judge real claims that one model beats another, after the Tally Board's Samples station. */
export function claimsPrompt(): string {
  return [
    'You are my research assistant for statistical thinking in Machine Learning.',
    LEARNER.profile,
    '',
    '1. Find two or three recent, real claims that one model or method beats another (a paper, a model card or an engineering blog). Give me the links and say which sources are primary.',
    '2. For each, extract: the test set size, the metric, the reported gap, whether the spread across runs or seeds is given, whether both models were tested on the same examples (a paired comparison), and how the test data was sampled.',
    '3. Help me judge each claim: estimate the standard error of the metric where you can; for a paired comparison, ask whether the disagreements are reported. Never conclude that two models are equal just because a gap is small or two intervals overlap. Say what would make the conclusion stronger.',
    '4. Suggest one short reading (a chapter or an article) on uncertainty in model evaluation, at my level.',
    '',
    'Use a small table for step 2. Do not judge the claims for me before I try. Start with step 1.',
  ].join('\n');
}

const SYSTEM: Record<Os, string> = { unix: 'macOS / Linux', powershell: 'Windows with PowerShell', cmd: 'Windows with CMD' };
const PATH: Record<SetupPath, string> = {
  fresh: 'I am setting it up from scratch.',
  existing: 'I already have Python and want to validate my existing setup without recreating it.',
};

/** Help with the Outfitter's Table: diagnose a Python environment on one system, from scratch or an existing one. */
export function setupHelpPrompt(os: Os, path: SetupPath, validationCell: string, goal = 'Python 3.11+, a virtual environment, NumPy, JupyterLab and Matplotlib, installed with `python -m pip` into that environment.'): string {
  return [
    `I am preparing a Python environment for Machine Learning study on ${SYSTEM[os]}. ${PATH[path]}`,
    `The goal: ${goal}`,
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
