import type { PlaceKit, StudyKit } from './schema';
import { CALC_BRONZE, camp, CAMP_DATA, campCheck, library, libraryCheck } from './shared';

/**
 * The Observatory: what it builds on from the camp and the library, and nine
 * units from the slope of a curve to gradient descent in NumPy. See
 * docs/proposals/w1-observatory-adaptive.md (§2–§4). One notation throughout
 * (§3.4): "the gradient" of a loss is the mean over the dataset.
 */
const OBSERVATORY: StudyKit = {
  prerequisites: [
    { id: 'loop', label: 'The learning loop', sources: [campCheck('loop'), camp('explainWithoutNotes')] },
    { id: 'ml-basics', label: 'Machine Learning basics', sources: [campCheck('framing'), camp('activeReview')] },
    { id: 'dot-product', label: 'Dot product and distance', sources: [libraryCheck('similarity'), library('explainWithoutNotes')] },
    { id: 'matrix-form', label: 'NumPy and the matrix form', sources: [libraryCheck('numpy'), library('independentExercise')] },
    { id: 'english', label: 'Technical English', sources: [libraryCheck('math-reading'), campCheck('glossary'), library('englishPractice'), camp('englishPractice')] },
  ],
  units: [
    {
      id: 'slopes',
      title: 'Slopes and rates of change',
      text: 'The camp’s loss curve has a slope at every w. Estimate it with two nearby points — (L(w + h) − L(w)) / h — and watch the estimate settle as h shrinks: that limit is the derivative. At w = 0.5 the slope is about −3,023: steep, and pointing downhill to the right.',
      step: 'guidedExercise',
      intro: true,
      needs: ['loop'],
      skimWith: CALC_BRONZE,
      reinforce: 'First recompute the camp’s MSE at w = 0.5 and w = 0.6 by hand. The change in loss divided by 0.1 is your first slope.',
    },
    {
      id: 'rules',
      title: 'The derivatives you will use',
      text: 'The few rules ML needs: power, sum and constant multiple; exp and log; and the chain rule, which differentiates a function inside a function. Finish with the sigmoid: σ′(z) = σ(z)(1 − σ(z)).',
      step: 'guidedExercise',
      needs: [],
      skimWith: CALC_BRONZE,
    },
    {
      id: 'gradient',
      title: 'Many knobs: partial derivatives and the gradient',
      text: 'With two knobs, L(w, b) is a landscape. A partial derivative is the slope along one knob with the other held still. Together they make the gradient ∇L — a vector that points uphill, steepest, at right angles to the contour lines; its length says how steep.',
      step: 'guidedExercise',
      needs: ['dot-product'],
      reinforce: 'At one point of f(w, b) = w² + 4b², compute ∇f·u for the four directions (1, 0), (0, 1), (−1, 0) and (0, −1), and find which climbs fastest.',
      stretch: 'Show with the dot product why ∇f is the steepest direction: ∇f·u = ‖∇f‖ cos θ is largest when θ = 0.',
    },
    {
      id: 'loss-gradients',
      title: 'The gradient of a loss',
      text: 'For one example, the squared error (ŷᵢ − yᵢ)² has the gradient 2(ŷᵢ − yᵢ)·xᵢ for w and 2(ŷᵢ − yᵢ) for b. The loss of the dataset is their mean, so its gradient is the mean too: ∂L/∂w = (2/n) Σ (ŷᵢ − yᵢ)·xᵢ and ∂L/∂b = (2/n) Σ (ŷᵢ − yᵢ). Then stack it, as at the library: with ŷ = Xw + b, ∇_w L = (2/n) Xᵀ(ŷ − y). Check one value: at w = 0.5 with b = 20, ∂L/∂w ≈ −3,023.',
      step: 'guidedExercise',
      needs: ['loop', 'matrix-form'],
      skimWith: { skill: 'calculus', level: 'silver' },
      reinforce: 'Derive it for one example first, then for six with a sum, and only then stack the six rows into X.',
      stretch: 'Set the gradient to zero to get the normal equations, XᵀXw = Xᵀy. With b fixed at 20 they reduce to the library’s closed form, w = xᵀ(y − b) / xᵀx ≈ 1.4967; with b free, solve for both and get w ≈ 1.483, b ≈ 20.6.',
    },
    {
      id: 'cross-entropy',
      title: 'A loss for yes or no: cross-entropy',
      text: 'For a yes/no label, the model outputs a probability pᵢ = σ(w·xᵢ + b), and each example’s loss is binary cross-entropy, ℓᵢ = −[yᵢ log pᵢ + (1 − yᵢ) log(1 − pᵢ)]. For one example the gradient is (pᵢ − yᵢ)·xᵢ for w and (pᵢ − yᵢ) for b. For the dataset, whose loss is the mean, it is (1/n) Σ (pᵢ − yᵢ)·xᵢ and (1/n) Σ (pᵢ − yᵢ) — in matrix form (1/n) Xᵀ(p − y). That is MSE’s shape, prediction minus target times input, without MSE’s factor 2. Where this loss comes from (likelihood) is the cottage’s question.',
      step: 'guidedExercise',
      needs: ['ml-basics'],
      reinforce: 'Before deriving, take one of your camp classification problems and write what the model outputs (a probability) and what the label is (0 or 1).',
      stretch: 'Show that MSE on a sigmoid adds a factor σ′(z) to the gradient, and explain why it learns slowly when it is confidently wrong.',
    },
    {
      id: 'descent',
      title: 'Stepping downhill: the learning rate',
      text: 'Gradient descent repeats one rule: w ← w − η · ∂L/∂w. On the camp’s data, from w = 0.5, try these rates: η = 0.0001 takes 15 steps to the minimum; η = 0.0003 takes 3 (the camp’s optimiser needed 11 tries); η = 0.0006 takes 27, jumping from side to side; η = 0.0007 diverges. Stop when the gradient (or the change in loss) is small enough.',
      step: 'independentExercise',
      needs: ['loop'],
      reinforce: 'Before the code, take three steps by hand with η = 0.0003 from w = 0.5, using the gradient of the loss, and write down w and the loss after each one.',
      stretch: 'Find the η that lands in one step (η = 1/a, with a = 2Σx²/n ≈ 3,033), and explain why that only works on a perfect bowl.',
    },
    {
      id: 'descent-numpy',
      title: 'Gradient descent in NumPy',
      text: 'Implement batch gradient descent for w and b with one vectorised gradient, a stopping rule and a loss history, and plot the loss per step for three rates. Check your gradient against a finite-difference estimate before you trust it. Then compare the result with the closed form: w ≈ 1.483, b ≈ 20.6.',
      step: 'independentExercise',
      needs: ['matrix-form'],
      reinforce: 'Write the loop version for the six camp examples first, check it against the gradient of the loss by hand, then replace the sum with (2/n) Xᵀ(ŷ − y).',
      stretch: 'Run it on the raw kilobytes and on sizes centred and scaled. Count the steps to the same tolerance — the Contour Table shows 20,633 against 10 — and explain the difference.',
    },
    {
      id: 'what-loss-decides',
      title: 'What the loss decides',
      text: 'The loss is what the model is told to care about. Squared error punishes large errors heavily, so one outlier pulls the line; absolute error does not. Cross-entropy punishes confident mistakes. Explain, without notes, why the same data gives different models under different losses.',
      step: 'explainWithoutNotes',
      needs: ['loop', 'ml-basics'],
      reinforce: 'First explain the camp loop aloud again (data, model, loss, optimiser), then add one sentence: the optimiser now follows the loss’s slope.',
      stretch: 'Add an outlier to the camp data (70 KB, 300 ms), fit it with squared and with absolute error, and explain the difference.',
    },
    {
      id: 'think-aloud',
      title: 'Thinking aloud in English',
      text: 'Explaining maths aloud needs its own words: slope, steep, derivative, partial derivative, gradient, learning rate, step, overshoot, converge, diverge, minimum. Say each in a sentence, record your two minutes, and listen for where you hesitated.',
      step: 'englishPractice',
      needs: ['english'],
      reinforce: 'Add these eleven terms to your glossary first, each with your own definition and an example sentence, and say each one aloud.',
      stretch: 'After the two-minute recording, record a one-minute version for a non-technical manager, without the words “derivative” or “gradient”.',
    },
  ],
  warmup: {
    intro: 'Five quick questions, on paper, before you open a book. Check each answer honestly. If all five are right, the first units are yours to skim today.',
    questions: [
      { q: 'What is the derivative of f(x) = 3x² + 2x at x = 1?', a: 'f′(x) = 6x + 2, so f′(1) = 8.' },
      { q: 'What is the slope of the line through (1, 1) and (1.1, 1.21) on y = x²?', a: '(1.21 − 1) / 0.1 = 2.1 — close to the tangent’s slope, 2.' },
      { q: 'What is the derivative of (2x + 1)²?', a: 'Chain rule: 2(2x + 1) · 2 = 4(2x + 1).' },
      { q: 'What is the gradient of f(w, b) = w² + 3wb at (1, 2)?', a: '∂f/∂w = 2w + 3b = 8 and ∂f/∂b = 3w = 3, so ∇f = (8, 3).' },
      { q: 'At w = 1 the slope of the loss is −4. With η = 0.1, where does one gradient-descent step take w?', a: 'w ← 1 − 0.1 · (−4) = 1.4: it moves right, downhill.' },
    ],
  },
  scope: {
    data: CAMP_DATA,
    wStart: 0.5,
    wRange: [0, 3],
    wStep: 0.01,
    hs: [1, 0.1, 0.01],
    rates: [0.0001, 0.0003, 0.0006, 0.0007],
    stations: [
      { id: 'slope', label: 'Slope', text: 'The camp’s loss curve, with b fixed at 20 ms. Pick a w and a width h: the secant through two nearby points leans like the curve, and as h shrinks it becomes the tangent. Its slope is the derivative.' },
      { id: 'descend', label: 'Descend', text: 'Gradient descent repeats one rule: w ← w − η · slope. Pick a learning rate η and take steps, or run them all. A run ends when w is within 0.005 of the best w, or after 60 steps.' },
      { id: 'compare', label: 'Compare', text: 'The camp’s optimiser and gradient descent, from the same w = 0.5, on the same data.' },
    ],
    compare: 'The camp’s optimiser compared neighbours; gradient descent reads the slope.',
    note: 'Why is η so small? The size goes up to 60 KB, so the curve is very steep: its second derivative is about 3,033. The Contour Table shows what to do about it.',
    reference: { title: 'Google for Developers — Hyperparameters', url: 'https://developers.google.com/machine-learning/crash-course/linear-regression/hyperparameters', kind: 'course', note: 'Learning rate, batch size and epochs, and what happens when the rate is too small or too large.' },
  },
  contour: {
    data: CAMP_DATA,
    scale: { centre: 35, unit: 10 },
    start: { w: 0, b: 40 },
    rates: [0.05, 0.25, 0.33, 0.36],
    rawRate: 0.0006,
    window: { w: [-10, 40], b: [30, 80] },
    rawWindow: { w: [-0.2, 2.2], b: [15, 45] },
    text: {
      intro: 'Now both knobs turn: the loss L(w, b) is a landscape, drawn as contour lines. The size is measured from its mean, 35 KB, in steps of 10 KB: s = (x − 35) / 10, and the model is time = w_s · s + b_s. Tap the map to see the gradient there.',
      convert: 'Same model, another ruler: w_x = w_s / 10, b_x = b_s − 3.5 · w_s.',
      why: 'Measured in KB, w multiplies numbers up to 60, so the loss reacts to w about 1,500 times more than to b, and the two are tangled. Centring untangles them; scaling evens them out.',
      bridge: 'At the training yard you will standardise every feature for this reason.',
    },
    reference: { title: 'Dive into Deep Learning — Gradient Descent', url: 'https://d2l.ai/chapter_optimization/gd.html', kind: 'book', note: 'Gradient descent in one and many dimensions, the learning rate, and why badly scaled problems are slow.' },
  },
};

export const PLACE_KIT: PlaceKit = { place: 'w1-observatory', kit: OBSERVATORY };
