import { SHRINE_DATA } from '../shrineData.data';
import type { PlaceKit, StudyKit } from './schema';
import { CALC_SILVER, campCheck, groveCheck, LA_GOLD, LA_SILVER, libraryCheck, ML_SILVER, NN_BRONZE, observatoryCheck, READING_BRONZE, yardCheck } from './shared';

/**
 * The Perceptron Shrine (ADR 0028, docs/proposals/w2-shrine-adaptive.md):
 * World 02's first main place. Where the grove ended — two hidden lanterns
 * bend the space — the shrine gives the layers a matrix form and an
 * activation: a vectorised forward pass of any depth, the four activations
 * and their derivatives, saturation and dead units, and why any depth without
 * a bend is one affine map. Nothing is trained here: every weight is given.
 *
 * The shrine's network, used by the units, the guided step and the Folding
 * Glass: W₁ = [[1, −1], [2, 1]], b₁ = (0, −3), a ReLU, W₂ = [[1, 1], [−1, 2]],
 * b₂ = (1, 0). For x = (1, 2): z₁ = (−1, 1), h = (0, 1), out = (2, 2); without
 * the ReLU, W₂W₁ = [[3, 0], [3, 3]], W₂b₁ + b₂ = (−2, −6) and out = (1, 3).
 */
const SHRINE: StudyKit = {
  prerequisites: [
    { id: 'matmul', label: 'Matrix products in NumPy', sources: [libraryCheck('numpy'), libraryCheck('by-hand'), { kind: 'skill', ...LA_SILVER }] },
    { id: 'transform', label: 'Matrices as transformations', sources: [libraryCheck('transform'), { kind: 'skill', ...LA_SILVER }] },
    { id: 'derivatives', label: 'Derivatives', sources: [observatoryCheck('derivatives'), { kind: 'skill', ...CALC_SILVER }] },
    { id: 'sigmoid', label: 'The sigmoid and its derivative', sources: [yardCheck('logistic'), { kind: 'skill', ...ML_SILVER }] },
    { id: 'xor', label: 'XOR and the bend', sources: [groveCheck('limit'), groveCheck('xor'), { kind: 'skill', ...NN_BRONZE }] },
    { id: 'reading', label: 'Reading technical English', sources: [libraryCheck('math-reading'), campCheck('glossary'), { kind: 'skill', ...READING_BRONZE }] },
  ],
  units: [
    {
      id: 'follow-the-signal',
      title: 'Follow the signal',
      text: 'One input through the shrine’s network, by hand. The first layer computes z₁ = W₁x + b₁: with W₁ = [[1, −1], [2, 1]], b₁ = (0, −3) and x = (1, 2), the rows give 1·1 − 1·2 + 0 = −1 and 2·1 + 1·2 − 3 = 1, so z₁ = (−1, 1). The ReLU keeps what is positive: h = (0, 1), and the first unit stays dark for this input. The second layer computes W₂h + b₂ with W₂ = [[1, 1], [−1, 2]] and b₂ = (1, 0): out = (0 + 1 + 1, 0 + 2 + 0) = (2, 2). Name the shape of every term as you go: W₁ is 2 × 2, x is 2 × 1, and so is every vector after it.',
      step: 'guidedExercise',
      intro: true,
      needs: ['matmul'],
      reinforce: 'First go back to the Twin Lanterns in the Lantern Grove, at the Hidden station, and compute the four corners’ hidden coordinates by hand again: the same arithmetic, with steps for ReLUs.',
    },
    {
      id: 'a-batch',
      title: 'A batch is a matrix',
      text: 'Code does not push one input at a time. Stack n inputs as the rows of X (n × d) and write a layer the way Dive into Deep Learning does: H = φ(XW + b), with W of shape d × h and b of length h. That W is the transpose of the one you used by hand: for the shrine’s first layer W = W₁ᵀ = [[1, 2], [−1, 1]], and the single row X = [[1, 2]] gives XW + b = [−1, 4] + [0, −3] = [−1, 1], as before. The bias is one row added to every row of XW: NumPy broadcasts it. One matrix product per layer handles the whole batch.',
      step: 'guidedExercise',
      needs: ['matmul'],
      skimWith: LA_GOLD,
      reinforce: 'First, by hand: X = [[1, 0], [0, 1], [1, 1]] (3 × 2) and b = (10, 20). What shape is X + b in NumPy, and what is its last row? (3 × 2, and (11, 21).) Then check it in NumPy.',
    },
    {
      id: 'any-depth',
      title: 'Any depth',
      text: 'A network is a list of layers, each a pair (W, b). The forward pass is one loop: H ← φ(HW + b) for every layer but the last, and the last without an activation, because its output goes to a loss (or a softmax) that brings its own. Write forward(X, layers, act) once and it runs a 2-layer network or a 10-layer one. Assert the shapes inside the loop: the columns of H must match the rows of the next W, and most bugs here are a shape that silently broadcasts. Check it first against your hand calculation of the shrine’s network.',
      step: 'independentExercise',
      needs: ['matmul'],
    },
    {
      id: 'bends-the-space',
      title: 'Each layer bends the space',
      text: 'Draw a grid of points and push it through one layer. The affine part, Wx + b, stretches, turns and shifts it: lines stay lines and a square becomes a parallelogram. The activation is what bends it. A ReLU flattens every negative coordinate to zero, laying whole regions onto the axes: it folds the space and loses what was there. A tanh or a sigmoid squeezes the plane into a square without cutting or folding it; with W invertible (the shrine’s W₁ has determinant 3) the layer can be undone. Stacking ReLU layers folds again and again: Dive into Deep Learning’s tent, g(z) = 2·ReLU(z) − 4·ReLU(z − ½), composed m times on [0, 1], makes 2^m linear pieces with only 2m units.',
      step: 'explainWithoutNotes',
      needs: ['transform'],
      reinforce: 'First push the four corners of the square [0, 1]² through the shrine’s first layer by hand, z = W₁x + b₁, then through a ReLU, and draw both: which corners land on an axis?',
      stretch: 'Read “Topology of tanh Layers” in Colah’s post and say in two lines why a tanh layer with an invertible W can never separate two rings, however it stretches them.',
    },
    {
      id: 'four-flames',
      title: 'Four flames',
      text: 'Four activations and their slopes. ReLU, max(z, 0): slope 1 for z > 0 and 0 for z < 0. Sigmoid, σ(z): slope σ(z)(1 − σ(z)), at most 1/4, at z = 0. Tanh: slope 1 − tanh²(z), at most 1, at z = 0. GELU, z·Φ(z) with Φ the standard normal CDF: slope 1/2 at z = 0, a small dip to about −0.17 near z ≈ −0.75, and a slope of about 1.01 at z = 3, just above 1. The slope matters because it multiplies every gradient that passes through the unit on the way back: where φ′ is near zero, nothing gets through.',
      step: 'independentExercise',
      needs: ['derivatives', 'sigmoid'],
      reinforce: 'First differentiate the sigmoid by hand and show that σ′(z) = σ(z)(1 − σ(z)); then evaluate it at z = 0 and at z = 3 (0.25 and about 0.045).',
    },
    {
      id: 'flat-flame',
      title: 'When the flame goes flat',
      text: 'A sigmoid or tanh unit whose pre-activation is far from zero sits on a flat tail: at z = 3, σ′ ≈ 0.045 and tanh′ ≈ 0.010; at z = 5 they are 0.007 and 0.0002. How far z goes depends on the weights. With d = 100 inputs of variance 1 and weights of standard deviation s, z has a standard deviation of about s·√d: with s = 1 that is 10, and about 76% of the units land beyond |z| > 3; with s = 0.3 it is 3, and about 32%; with s = 1/√d = 0.1 it is 1, and about 0.3%. That is why initialisation scales the weights by the width of the layer.',
      step: 'independentExercise',
      needs: ['derivatives'],
      reinforce: 'First compute σ′ at z = 0, 1, 3 and 5, and plot them: where would you say the flame has gone flat?',
      stretch: 'Since σ′ ≤ 1/4, a gradient that passes through K sigmoid layers shrinks by at least a factor 4^−K: about 0.001 for K = 5. Read how Dive into Deep Learning’s 4.1.4 puts it, and say why a ReLU stack does not shrink the same way.',
    },
    {
      id: 'dead-lanterns',
      title: 'Dead lanterns',
      text: 'A ReLU unit is dark for an input when its z < 0, as the shrine’s first unit is for x = (1, 2); that is normal. It is dead when its z < 0 for every input: its output is always 0, its slope is always 0, and no gradient will ever reach its weights to bring it back. A bias pushed far down, or one large step during training, can do it to many units at once. Leaky ReLU, max(z, 0.01·z), keeps a small slope below zero so a dead unit can recover.',
      step: 'independentExercise',
      needs: ['matmul'],
      reinforce: 'First find an input for which the shrine’s first unit lights (z = x₁ − x₂ > 0, for example x = (2, 0)), to see that dark for one input is not dead.',
      stretch: 'CS231n warns that with a learning rate set too high, as much as 40% of a network’s ReLU units can die. Explain how one large step can push a unit’s bias so low that no input lights it again.',
    },
    {
      id: 'without-the-bend',
      title: 'Without the bend',
      text: 'Take the ReLU out of the shrine’s network: out = W₂(W₁x + b₁) + b₂ = (W₂W₁)x + (W₂b₁ + b₂). With W₂W₁ = [[3, 0], [3, 3]] and W₂b₁ + b₂ = (−2, −6), x = (1, 2) gives (1, 3) instead of (2, 2), and one layer with those weights would do exactly the same. A hundred layers without a bend fold into one affine map; only the activation between them makes depth worth having.',
      step: 'explainWithoutNotes',
      needs: ['xor'],
      reinforce: 'First go back to the Twin Lanterns in the Lantern Grove, at the Remove the bend station, and multiply their W₂W₁ by hand again.',
      stretch: 'Write three layers without activations, W₃(W₂(W₁x + b₁) + b₂) + b₃, as one Wx + b, naming W and b.',
    },
  ],
  warmup: {
    intro: 'Four quick questions, on paper, before the rows. Check each answer honestly. If all four are right, the unit on batches as matrices is yours to skim today.',
    questions: [
      { q: 'X is 32 × 3 and W is 3 × 4. What is the shape of X @ W?', a: '32 × 4: one row per input, one column per unit.' },
      { q: 'What are ReLU(−2) and ReLU(3)?', a: '0 and 3: ReLU keeps what is positive and sets the rest to zero.' },
      { q: 'What is σ′(0), the slope of the sigmoid at zero?', a: 'σ(0)(1 − σ(0)) = 0.5 × 0.5 = 0.25.' },
      { q: 'What is W₂W₁ for W₂ = [[1, 1], [−1, 2]] and W₁ = [[1, −1], [2, 1]]?', a: '[[3, 0], [3, 3]]: row (1, 1) gives (1 + 2, −1 + 1), row (−1, 2) gives (−1 + 4, 1 + 2).' },
    ],
    level: 'gold',
  },
  glass: {
    net: [
      {
        W: [
          [1, -1],
          [2, 1],
        ],
        b: [0, -3],
      },
      {
        W: [
          [1, 1],
          [-1, 2],
        ],
        b: [1, 0],
      },
    ],
    x: [1, 2],
    stations: [
      { id: 'trace', label: 'Trace', text: 'One input, x = (1, 2), through the shrine’s network: a layer of two ReLU units, then a layer left affine. Predict first, then follow it row by row.' },
      { id: 'bend', label: 'Bend', text: 'A grid of the square from −2 to 2 passes through the first layer, z = W₁x + b₁, and then through an activation. Choose one and watch what it does to the grid.' },
      { id: 'stack', label: 'Stack', text: 'Dive into Deep Learning’s tent, g(z) = 2·ReLU(z) − 4·ReLU(z − ½), is one layer of two ReLU units that folds [0, 1] onto itself. Stack it and count the pieces.' },
      { id: 'flat', label: 'Flat', text: 'The same network with its ReLUs taken out: z = W₁x + b₁ goes straight into the second layer.' },
    ],
    text: {
      trace: 'The first unit’s z is negative for this input, so the ReLU leaves it dark: dark for one input, not dead — it lights for x = (2, 0). Only the second unit passes anything on.',
      bend: 'Without a bend, the grid stays a grid: lines stay straight and parallel, the square becomes a parallelogram. A ReLU lays every negative coordinate on an axis, folding whole regions together. A sigmoid or a tanh squeezes the grid into a square without cutting or folding it, and with W₁ invertible (its determinant is 3) the layer could be undone. GELU is close to ReLU, with a soft dip just below zero.',
      stack: 'Each layer of two units doubles the pieces: 2, 4, 8, 16. One wide layer would need about as many units as pieces to draw the same saw.',
      flat: 'Two layers without a bend are one layer: W₂W₁x + W₂b₁ + b₂. However many layers you stack, without a bend they add nothing a single layer could not do.',
    },
    reference: { title: 'Colah — Neural Networks, Manifolds, and Topology', url: 'https://colah.github.io/posts/2014-03-NN-Manifolds-Topology/', kind: 'site', note: "Read 'Continuous Visualization of Layers' and 'Topology of tanh Layers': a layer stretches, shifts and squeezes the space, and never folds it while W is invertible." },
  },
  flames: {
    data: SHRINE_DATA,
    stations: [
      { id: 'curves', label: 'Curves', text: 'The four activations and their slopes. Move z and read φ(z) and φ′(z) for each: the slope is what every gradient passing through the unit is multiplied by.' },
      { id: 'saturation', label: 'Saturation', text: 'A sigmoid layer of 16 units with 100 inputs, on 256 random inputs. Choose the spread of its weights and see where its pre-activations land: past |z| > 3, the flame is flat.' },
      { id: 'dead', label: 'Dead units', text: 'Eight ReLU units on 64 random inputs. Push every bias down and count, for each unit, the inputs that light it.' },
    ],
    text: {
      curves: 'σ′ is at most 1/4, at z = 0; tanh′ at most 1. GELU passes 0 with slope ½, dips to about −0.17 near z ≈ −0.75, and its slope goes just above 1 around z = 3. ReLU’s slope is 1 or 0, nothing in between.',
      saturation: 'With d = 100 inputs, the pre-activations spread about s·√d: 10 with s = 1, 3 with s = 0.3, 1 with s = 0.1 = 1/√d. Scale the weights by the width and most units stay where the slope is.',
      dead: 'A unit that lights for no input passes nothing forward and gets no gradient back: it cannot recover. Dark for some inputs is normal; dark for all is dead.',
      leaky: 'A leaky ReLU, max(z, 0.01·z), keeps a slope of 0.01 below zero: the dead units still get a little gradient and can come back.',
    },
    reference: { title: 'CS231n — Neural Networks Part 1', url: 'https://cs231n.github.io/neural-networks-1/', kind: 'course', note: "Read 'Commonly used activation functions' (sigmoid, tanh, ReLU and the units that die, Leaky ReLU) and 'Example feed-forward computation'." },
  },
  tutor: [
    'Lead me through each step instead of giving it to me, and never hand me finished code: review the code I write.',
    'Ask me for the shape of every matrix before any number.',
    'Ask me to predict before you reveal: “Which unit stays dark?”, “How much of this layer is saturated?”',
    'Accept no claim about an activation without a value of its derivative or a plot.',
    'Do not teach backpropagation here: say only that the Great Neuron Tree will use these derivatives.',
  ],
};

export const PLACE_KIT: PlaceKit = { place: 'w2-shrine', kit: SHRINE };
