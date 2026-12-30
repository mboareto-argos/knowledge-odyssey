import { GROVE_DATA } from '../groveData.data';
import type { PlaceKit, StudyKit } from './schema';
import { CALC_SILVER, cottageCheck, guardianDefeated, LA_GOLD, LA_SILVER, ML_SILVER, observatoryCheck, libraryCheck, SPEAKING_BRONZE, yard, yardCheck } from './shared';

/**
 * The Lantern Grove (ADR 0027, docs/proposals/w2-camp-adaptive.md): World
 * 02's way in. A spaced review of World 01 by recall, then the bridge from
 * logistic regression to the perceptron, and from one neuron to the reason
 * networks need layers and a non-linearity (XOR). Every prerequisite rests on
 * World 01: nothing in World 02 is done yet when the learner gets here.
 */
const GROVE: StudyKit = {
  prerequisites: [
    { id: 'world1', label: 'World 1 behind you', sources: [guardianDefeated] },
    { id: 'vectors', label: 'The dot product', sources: [libraryCheck('similarity'), { kind: 'skill', ...LA_SILVER }] },
    { id: 'transform', label: 'Matrices as transformations', sources: [libraryCheck('transform'), { kind: 'skill', ...LA_SILVER }] },
    { id: 'logistic', label: 'Logistic regression', sources: [yardCheck('logistic'), { kind: 'skill', ...ML_SILVER }, yard('practicalChallenge')] },
    { id: 'gradients', label: 'The gradients of the losses', sources: [observatoryCheck('loss-gradients'), { kind: 'skill', ...CALC_SILVER }] },
    { id: 'speaking', label: 'Speaking without a script', sources: [observatoryCheck('speaking'), cottageCheck('listen-explain'), { kind: 'skill', ...SPEAKING_BRONZE }] },
  ],
  units: [
    {
      id: 'back-at-the-fire',
      title: 'Back at the fire',
      text: 'Before anything new, write World 1 from memory: the learning loop, the gradients of MSE and of cross-entropy, why the data is split three ways, what overfitting looks like, and where a loss comes from. Only then open your notes and mark what was missing. The Embers ask the questions in order, from the check you marked weakest. Writing first and checking after is what makes it stay: rereading feels like learning and is not.',
      step: 'activeReview',
      intro: true,
      needs: ['world1'],
      reinforce: 'Take the card you missed most clearly, go back to its room in World 1, redo the point that teaches it, and write the answer again from memory the next day.',
    },
    {
      id: 'one-line',
      title: 'One line that decides',
      text: 'A neuron adds what reaches it, weighted, and lights when the sum passes a threshold: the score z = w·x + b, and the output 1 when z > 0, else 0. With w = (1, 1) and b = −1.5, the corner (1, 1) scores 0.5 and lights; (1, 0) scores −0.5 and stays dark: that is AND. Everything that lights lies on one side of the line w·x + b = 0, here x₁ + x₂ = 1.5; w is perpendicular to that line and points to the side that lights. Logistic regression has the same score and the same line: where the lantern puts a step, it puts σ(z).',
      step: 'activeReview',
      needs: ['vectors'],
      skimWith: LA_GOLD,
      reinforce: 'First compute w·x + b by hand for the four corners of the square, with w = (1, 1) and b = −0.5. Which corners light? Which gate is that?',
    },
    {
      id: 'from-mistakes',
      title: 'Learning from mistakes',
      text: 'The perceptron rule: ŷ = step(w·x + b), then w ← w + η(y − ŷ)x and b ← b + η(y − ŷ). When the lantern is right, y − ŷ = 0 and nothing moves. From w = (0, 0) and b = 0, with η = 1, the example x = (1, 1), y = 1 scores 0, stays dark, and is wrong by 1: w becomes (1, 1) and b becomes 1. Logistic regression’s step has the same shape, w ← w + η(y − σ(z))x, but it moves on every example, by how wrong the probability was: on the same example σ(0) = 0.5, so w becomes (0.5, 0.5) and b becomes 0.5.',
      step: 'activeReview',
      needs: ['logistic', 'gradients'],
      reinforce: 'First take one step of logistic regression by hand: w = (0, 0), b = 0, η = 1, the example x = (2, 0) with y = 0. σ(0) = 0.5, so w becomes (−1, 0) and b becomes −0.5. Then take the perceptron’s step on the same example: why does nothing move?',
      stretch: 'Read the statement of the perceptron convergence theorem in the CS4780 notes: if a line separates the data with a margin γ and every point lies within a radius R, the rule makes at most (R/γ)² mistakes. Say what a small margin does to that bound, and why the theorem says nothing about XOR.',
    },
    {
      id: 'and-or-xor',
      title: 'AND, OR — and XOR',
      text: 'Train the same rule on three gates, with the same settings so they compare: zero weights to start, η = 1, the corners in the order (0, 0), (0, 1), (1, 0), (1, 1), one epoch being one pass over the four. Count the mistakes in each epoch. On AND and on OR the count reaches zero and the line stops moving. On XOR, where the two mixed corners light and the other two do not, watch the weights at the start of each epoch: if they ever repeat, the rule will repeat the same epoch forever.',
      step: 'activeReview',
      needs: ['vectors'],
      reinforce: 'First run two epochs of OR by hand, writing w and b after every example, and check them on the First Lantern.',
    },
    {
      id: 'no-line',
      title: 'Why no line exists',
      text: 'For a line to draw XOR it would need four things at once. (0, 0) dark: b ≤ 0. (0, 1) lit: w₂ + b > 0. (1, 0) lit: w₁ + b > 0. (1, 1) dark: w₁ + w₂ + b ≤ 0. Add the two lit ones: w₁ + w₂ + 2b > 0, so w₁ + w₂ + b > −b ≥ 0 — which contradicts the last. No w and b can do it, so no number of epochs will: the failure is in the line, not in the training.',
      step: 'activeReview',
      needs: ['vectors'],
      reinforce: 'First write the four inequalities for AND, and show that w = (1, 1), b = −1.5 meets all four.',
    },
    {
      id: 'two-lanterns',
      title: 'Two lanterns bend the space',
      text: 'Put two lanterns before the last one. The first is OR, h₁ = step(x₁ + x₂ − 0.5); the second is AND, h₂ = step(x₁ + x₂ − 1.5). The four corners go to (h₁, h₂) = (0, 0), (1, 0), (1, 0) and (1, 1): the two mixed corners land on the same point. Now one line does it: out = step(h₁ − h₂ − 0.5) lights only at (1, 0). The hidden layer does not find a cleverer line in the old space; it moves the points into a space where one line is enough.',
      step: 'explainWithoutNotes',
      needs: ['transform'],
      reinforce: 'First compute (h₁, h₂) by hand for the four corners, then draw the line h₁ − h₂ = 0.5 among them.',
    },
    {
      id: 'without-the-bend',
      title: 'Without the bend',
      text: 'Take the steps away and keep only the weights: h = W₁x + b₁, then out = W₂h + b₂ = (W₂W₁)x + (W₂b₁ + b₂). Two layers have folded into one linear map, so one line again, however many layers you stack. With the two lanterns above, W₁ = [[1, 1], [1, 1]] and W₂ = [1, −1], so W₂W₁ = [0, 0]: without the bend the lanterns cancel, and the output is the same for every input. Depth only helps with a non-linearity between the layers.',
      step: 'explainWithoutNotes',
      needs: ['transform'],
      reinforce: 'First multiply W₂W₁ by hand for W₁ = [[1, 1], [1, 1]] and W₂ = [1, −1], and say what the result does to any input.',
      stretch: 'Write the map of three linear layers W₃(W₂(W₁x + b₁) + b₂) + b₃ as a single Wx + b, naming W and b.',
    },
  ],
  warmup: {
    intro: 'Four quick questions, on paper, before the lanterns. Check each answer honestly. If all four are right, the unit on one line that decides is yours to skim today.',
    questions: [
      { q: 'What is (2, −1)·(3, 4)?', a: '2 × 3 + (−1) × 4 = 2.' },
      { q: 'What is σ(0), the sigmoid at zero?', a: '1 / (1 + e⁰) = 0.5.' },
      { q: 'With w = (1, 1) and b = −1.5, is w·x + b positive or negative at x = (1, 0)?', a: 'Negative: 1 − 1.5 = −0.5.' },
      { q: 'For logistic regression with binary cross-entropy, what is the gradient of the loss on one example with respect to w?', a: '(σ(w·x + b) − y)·x: the prediction minus the target, times the input.' },
    ],
    level: 'gold',
  },
  lantern: {
    data: GROVE_DATA,
    stations: [
      { id: 'rule', label: 'The rule', text: 'One lantern on the four corners of the square. It lights when w·x + b > 0. After each corner it is told the answer, and it moves only if it was wrong: w ← w + (y − ŷ)x, b ← b + (y − ŷ). Choose a gate and step through it from zero weights.' },
      { id: 'side', label: 'Side by side', text: 'One epoch of AND from zero weights, the perceptron beside logistic regression. Same score, same shape of update: (y − ŷ)x for the lantern, (y − σ(z))x for the regression.' },
    ],
    text: {
      predict: 'Before the next corner: will the weights change?',
      converged: 'A whole epoch without a mistake: the line separates the gate, and the rule will never move it again.',
      loop: 'These weights were here before. It will loop forever: no line puts the two mixed corners on one side and the other two on the other.',
      side: 'The lantern moved once, on the only corner it got wrong. The regression moved on all four, a little each time, by how wrong its probability was. The perceptron is the same score with a step for a sigmoid, learning only from its mistakes.',
    },
    reference: { title: 'Cornell CS4780 — Lecture 3: The Perceptron (Weinberger)', url: 'https://www.cs.cornell.edu/courses/cs4780/2018fa/lectures/lecturenote03.html', kind: 'course', note: 'The perceptron as a hyperplane, its update rule seen geometrically, and the proof that it converges when the data can be separated.' },
  },
  twins: {
    net: {
      W1: [
        [1, 1],
        [1, 1],
      ],
      b1: [-0.5, -1.5],
      W2: [1, -1],
      b2: -0.5,
    },
    steepness: [1, 4, 10],
    stations: [
      { id: 'input', label: 'Input space', text: 'Two lanterns look at the corners. The first is OR, h₁ = step(x₁ + x₂ − 0.5); the second is AND, h₂ = step(x₁ + x₂ − 1.5). Each draws its own line.' },
      { id: 'hidden', label: 'Hidden space', text: 'Plot each corner where the two lanterns send it, (h₁, h₂). A third lantern looks only at that: out = step(h₁ − h₂ − 0.5).' },
      { id: 'flat', label: 'Remove the bend', text: 'Take the steps away and keep only the weights: h = W₁x + b₁, out = W₂h + b₂.' },
      { id: 'soft', label: 'Soften', text: 'Put a sigmoid where the step was, steeper or gentler: every score is multiplied by the steepness before σ. The output lights above one half.' },
    ],
    text: {
      input: 'Neither line alone draws XOR: OR also lights (1, 1), and AND lights only (1, 1). The two mixed corners lie between the lines.',
      hidden: 'The two mixed corners land on the same point, (1, 0), and one line now separates it from the rest. The hidden layer did not find a cleverer line in the old space: it moved the points.',
      flat: 'Depth without a bend is one line — here not even that: W₂W₁ = [0, 0], so the output is the same at every corner, and XOR is lost.',
      soft: 'Steep enough, the sigmoid still draws XOR; too gentle, and the corners blur together. The smooth bend is what the Great Neuron Tree will need to train the hidden lanterns.',
    },
    reference: { title: 'Dive into Deep Learning — Multilayer Perceptrons', url: 'https://d2l.ai/chapter_multilayer-perceptrons/mlp.html', kind: 'book', note: "Read 'Limits of Linear Models: The XOR Problem' and 'Hidden Layers', down to 'Solving XOR with Two ReLU Units'." },
  },
  embers: {
    subject: { world: 'World 1', topics: 'the learning loop, linear algebra, gradients and descent, probability, and honest evaluation' },
    intro: 'Questions from World 1, one at a time, starting from the checks you marked weakest. Answer each on paper first, then turn it over and say honestly whether you had it. What you miss shows where it was taught.',
    cards: [
      { id: 'loop', node: 'w1-camp', check: 'loop', point: 'journey-map', q: 'Name the four parts of the learning loop, and what each one does.', a: 'Data (the examples), a model (a function with parameters), a loss (how wrong its predictions are) and an optimiser (which changes the parameters to lower the loss); then round again.' },
      { id: 'dot', node: 'w1-library', check: 'similarity', point: 'desk', q: 'What does the dot product of two vectors tell you, and how is it linked to the angle between them?', a: 'a·b = ‖a‖‖b‖ cos θ: how aligned they are, scaled by their lengths. It is zero when they are perpendicular and negative when they point apart.' },
      { id: 'matrix', node: 'w1-library', check: 'transform', point: 'desk', q: 'How do you read what a 2 × 2 matrix does to the plane?', a: 'By its columns: they are where the basis vectors (1, 0) and (0, 1) land. A product of two matrices applies one transformation after the other.' },
      { id: 'loss-gradients', node: 'w1-observatory', check: 'loss-gradients', point: 'contour-table', q: 'Write the gradient with respect to w of the mean squared error, and of binary cross-entropy after a sigmoid.', a: 'MSE: (2/n) Xᵀ(ŷ − y). Cross-entropy: (1/n) Xᵀ(ŷ − y), with ŷ = σ(Xw + b). Both are (prediction − target) × input.' },
      { id: 'direction', node: 'w1-observatory', check: 'gradient', point: 'telescope', q: 'Why does gradient descent step against the gradient?', a: 'The gradient points where the loss rises fastest, so its opposite lowers it fastest — for a small enough step.' },
      { id: 'rate', node: 'w1-observatory', check: 'descent', point: 'telescope', q: 'What does a learning rate that is too small do, and one that is too large?', a: 'Too small: the loss falls slowly and may look stuck. Too large: each step overshoots, so the loss oscillates or diverges.' },
      { id: 'base-rate', node: 'w1-cottage', check: 'bayes', point: 'parcel-map', q: 'A test flags 90% of the ill and 5% of the healthy, and 2% are ill. Of 1,000 people, how many flagged are ill?', a: '20 are ill and 18 of them are flagged; 980 are healthy and 49 are flagged. So 18 of the 67 flagged are ill: about 27%.' },
      { id: 'likelihood', node: 'w1-cottage', check: 'likelihood', point: 'tally-board', q: 'Which loss do you get by maximising the likelihood of a Bernoulli model?', a: 'Binary cross-entropy: maximising the likelihood is minimising its negative log.' },
      { id: 'logistic', node: 'w1-yard', check: 'logistic', point: 'threshold-gate', q: 'What does logistic regression output, and how do you turn it into a class?', a: 'σ(w·x + b), the probability of the positive class. You compare it with a threshold, chosen on validation from what each error costs; 0.5 is only the default.' },
      { id: 'honest', node: 'w1-yard', check: 'evaluation', point: 'build-bench', q: 'Name three things an honest evaluation does.', a: 'It splits before anything else, with the seed recorded; it takes the means and spreads for scaling from the training set only; and it opens the test set once, at the end.' },
      { id: 'overfitting', node: 'w1-yard', check: 'complexity', point: 'curve-bench', q: 'How do you see overfitting on a plot, and what is one brake?', a: 'The training error keeps falling while the validation error turns up. A brake: L2 regularisation (or a simpler model, or more data).' },
      { id: 'k-means', node: 'w1-stones', check: 'lloyd', point: 'sorting-ring', q: 'What are the two steps of k-means, and why can its inertia never rise?', a: 'Assign each point to its nearest centre, then move each centre to the mean of its points. Each step can only lower the summed squared distance.' },
    ],
    done: 'That is the round. Now write the page for Part 1 without the cards, then check it against your notes.',
  },
  tutor: [
    'Lead me through each step instead of giving it to me, and never hand me finished code: review the code I write.',
    'Before every step of the rule, ask me to predict it: “Will the weights change?”',
    'Accept no conclusion about XOR without a geometric argument: “it did not converge in N epochs” is not one.',
    'In a review, ask me before you explain: let me try to recall it first.',
    'Do not teach backpropagation here: say only that the Great Neuron Tree will show how to train the hidden lanterns.',
  ],
};

export const PLACE_KIT: PlaceKit = { place: 'w2-camp', kit: GROVE };
