import { TREE_DATA } from '../treeData.data';
import type { PlaceKit, StudyKit } from './schema';
import { CALC_GOLD, CALC_SILVER, LA_SILVER, libraryCheck, NN_BRONZE, observatoryCheck, shrineCheck } from './shared';

/**
 * The Great Neuron Tree (ADR 0029, docs/proposals/w2-tree-adaptive.md):
 * World 02's second main place. Where the shrine ended — a signal sent forward
 * through given weights — the tree sends the blame back: the chain rule on a
 * graph, backpropagation through the shrine's own network, a scalar autograd
 * checked against central differences, then real training in PyTorch with
 * three optimisers, initialisation and batch normalisation.
 *
 * The shrine's network with a softmax and cross-entropy for class 0, at
 * x = (1, 2): out = (2, 2), p = (0.5, 0.5), L = ln 2; δ₂ = (−0.5, 0.5),
 * ∂L/∂W₂ = [[0, −0.5], [0, 0.5]], ∂L/∂h = (−1, 0.5), δ₁ = (0, 0.5) (the first
 * unit is dark), ∂L/∂W₁ = [[0, 0], [0.5, 1]], ∂L/∂b₁ = (0, 0.5).
 */

const VALIDATION_CELL = `import sys
import torch
import torchvision

print("Python     ", sys.version.split()[0])
print("Interpreter", sys.executable)
print("PyTorch    ", torch.__version__)
print("torchvision", torchvision.__version__)
device = "cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu"
print("Device     ", device)

assert sys.version_info >= (3, 11), "Python 3.11 or newer is needed"
x = torch.tensor(2.0, requires_grad=True)
y = x ** 3
y.backward()
print(x.grad)  # expected: tensor(12.)`;

const ACTIVATE = { unix: 'source .venv/bin/activate', powershell: '.venv\\Scripts\\Activate.ps1', cmd: '.venv\\Scripts\\activate.bat' };
const POLICY_NOTE = { os: 'powershell', text: 'If activation is blocked by the execution policy, run Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass — it only affects this terminal window — or use CMD.' } as const;
const CPU_NOTE = { os: 'unix', text: 'On Linux without an NVIDIA GPU, install the CPU-only build instead: python -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu. The default Linux build brings the CUDA libraries, several gigabytes you would not use. On macOS the default build is the right one.' } as const;

const PYTORCH_LOCAL = { title: 'PyTorch — Get Started Locally', url: 'https://pytorch.org/get-started/locally/', kind: 'docs', note: 'The official install selector: choose Stable, your system, Pip, Python and your compute platform (CPU when you have no NVIDIA GPU).' } as const;
const PYTORCH_BASICS = { title: 'PyTorch — Learn the Basics', url: 'https://docs.pytorch.org/tutorials/beginner/basics/intro.html', kind: 'docs', note: 'The official tutorial this place’s training loop follows, on Fashion-MNIST.' } as const;
const VENV = { title: 'Python — Virtual Environments and Packages', url: 'https://docs.python.org/3/tutorial/venv.html', kind: 'docs', note: 'What a virtual environment is, and how to create and activate one.' } as const;

const TREE: StudyKit = {
  setup: {
    intro: 'The tree is the first place that needs PyTorch. Add it to the environment you set up at the Outfitter’s Table, or check that it is already there.',
    goal: 'Python 3.11+ in the journey’s virtual environment, with PyTorch and torchvision added to NumPy, JupyterLab and Matplotlib, installed with `python -m pip` into that environment.',
    fresh: [
      { title: 'Activate the journey’s environment', detail: 'The .venv you created at the Outfitter’s Table, in your study folder. If you never made one, go back there first: it takes two commands.', commands: ACTIVATE, note: POLICY_NOTE },
      { title: 'Check the Python version', detail: 'PyTorch publishes builds for Python 3.10 to 3.14. A newer Python may have none yet; then make the environment with 3.14.', commands: { all: 'python --version' } },
      { title: 'Install PyTorch and torchvision into it', detail: 'torchvision brings Fashion-MNIST, the dataset of this place’s training loop. The download is large: give it a few minutes.', commands: { all: 'python -m pip install torch torchvision' }, note: CPU_NOTE, link: PYTORCH_LOCAL },
      { title: 'Start JupyterLab', detail: 'From the same environment, so the notebook sees PyTorch.', commands: { all: 'python -m jupyter lab' } },
      { title: 'Run the validation cell', detail: 'Create a new notebook, 00-great-tree.ipynb, and run the cell below in it.', commands: {} },
    ],
    existing: [
      { title: 'Activate the environment you already use', detail: 'Use its own activation command. For an environment named .venv:', commands: ACTIVATE, note: POLICY_NOTE },
      { title: 'See whether PyTorch is in it', detail: 'A package that is missing is listed under “Package(s) not found”.', commands: { all: 'python -m pip show torch torchvision' } },
      { title: 'Install only what is missing', detail: 'Replace the placeholder with the missing names, for example: python -m pip install torchvision', commands: { all: 'python -m pip install <missing packages>' }, note: CPU_NOTE },
      { title: 'Run the validation cell in your notebook', detail: 'No need to recreate anything: if the cell passes, your kit is ready.', commands: {} },
    ],
    check: {
      code: VALIDATION_CELL,
      expected: 'The Python, PyTorch and torchvision versions, the interpreter’s path, the device found (cpu, cuda or mps) and tensor(12.).',
      why: 'x³ has slope 3x² = 12 at x = 2: if autograd prints 12, PyTorch is installed and computes gradients. Any device will do here; this place’s networks are small enough for a CPU.',
      then: 'Copy the output to the top of your “Train with optimisers” evidence, before Part 1.',
    },
    links: [PYTORCH_LOCAL, PYTORCH_BASICS, VENV],
  },
  prerequisites: [
    { id: 'chain', label: 'Derivatives and the chain rule', sources: [observatoryCheck('derivatives'), { kind: 'skill', ...CALC_SILVER }] },
    { id: 'loss-grad', label: 'The gradient of cross-entropy', sources: [observatoryCheck('loss-gradients'), { kind: 'skill', ...CALC_SILVER }] },
    { id: 'descent', label: 'Gradient descent and the learning rate', sources: [observatoryCheck('descent'), { kind: 'skill', ...CALC_SILVER }] },
    { id: 'forward', label: 'The forward pass', sources: [shrineCheck('forward'), shrineCheck('by-hand'), { kind: 'skill', ...NN_BRONZE }] },
    { id: 'saturation', label: 'Saturation and dead units', sources: [shrineCheck('saturation'), shrineCheck('activations'), { kind: 'skill', ...NN_BRONZE }] },
    { id: 'matmul', label: 'Matrix products in NumPy', sources: [libraryCheck('numpy'), libraryCheck('by-hand'), { kind: 'skill', ...LA_SILVER }] },
  ],
  units: [
    {
      id: 'chain-on-a-graph',
      title: 'The chain on a graph',
      text: 'Write L = (a·b + c)² as a graph of small steps: m = a·b, u = m + c, L = u². With a = 2, b = −3 and c = 10, the forward pass gives m = −6, u = 4 and L = 16. Now go back from the end. Each node knows only its own slope: ∂L/∂u = 2u = 8. The sum passes 8 on to both m and c. The product sends to each input the upstream gradient times the other input: ∂L/∂a = 8·b = −24 and ∂L/∂b = 8·a = 16. That is the chain rule, applied one node at a time from the output back: backpropagation, in small.',
      step: 'guidedExercise',
      intro: true,
      needs: ['chain'],
      reinforce: 'First go back to the chain rule at the Observatory, then differentiate a composite of three functions by hand, f(x) = (3x + 1)², step by step: at x = 1, the inner value is 4 and the slope 2·4·3 = 24.',
    },
    {
      id: 'gates',
      title: 'Gates',
      text: 'Three gates cover most of a network’s graph. Send the same upstream gradient, 2, into each, with inputs x = 3 and y = −4. An add gate passes it unchanged to both inputs: 2 and 2. A multiply gate swaps its inputs: x gets 2·y = −8 and y gets 2·x = 6. A max gate routes it all to the larger input: x gets 2 and y gets 0. A ReLU is a max with zero: it passes the gradient where z > 0 and stops it where z < 0. Learn these three and you can backpropagate through most graphs by eye.',
      step: 'guidedExercise',
      needs: ['chain'],
      skimWith: CALC_GOLD,
      reinforce: 'First compute the three gates’ gradients again with x = 1, y = 5 and an upstream gradient of 3 (add: 3 and 3; multiply: 15 and 3; max: 0 and 3).',
    },
    {
      id: 'blame-through-the-shrine',
      title: 'Blame through the shrine',
      text: 'Take the shrine’s network at x = (1, 2): z₁ = (−1, 1), h = (0, 1), out = (2, 2). Add a softmax and cross-entropy for class 0: p = (0.5, 0.5) and L = ln 2 ≈ 0.693. Go back. At the output, δ₂ = p − y = (−0.5, 0.5). The second layer’s weights get ∂L/∂W₂ = δ₂hᵀ = [[0, −0.5], [0, 0.5]], and the hidden layer gets ∂L/∂h = W₂ᵀδ₂ = (−1, 0.5). Through the ReLU, multiply by its slope: δ₁ = (−1·0, 0.5·1) = (0, 0.5). Then ∂L/∂W₁ = δ₁xᵀ = [[0, 0], [0.5, 1]] and ∂L/∂b₁ = (0, 0.5). The first row is all zeros: the unit that stayed dark gets no blame. Every gradient has the shape of its parameter.',
      step: 'guidedExercise',
      needs: ['forward', 'loss-grad'],
      reinforce: 'First redo the shrine’s forward pass at x = (1, 2) by hand (the Folding Glass, at the Trace station), then check that with a softmax, ∂L/∂logits = p − y: for p = (0.7, 0.3) and y = (1, 0), it is (−0.3, 0.3).',
    },
    {
      id: 'build-the-engine',
      title: 'Build the engine',
      text: 'A Value holds a number, its gradient (0 to start) and the Values it came from. Every operation makes a new Value and remembers how to send a gradient back to its inputs: for c = a + b, a.grad += c.grad and b.grad += c.grad; for c = a·b, a.grad += b.data·c.grad and b.grad += a.data·c.grad. backward() sorts the graph so that every node comes after its inputs, sets the output’s gradient to 1, and calls each node’s rule in reverse order. Accumulate with +=, never assign: in b = a + a, a feeds b twice and its gradient is 2, but assigning would give 1. That is micrograd: about a hundred lines that train a small network.',
      step: 'guidedExercise',
      needs: ['matmul'],
      stretch: 'Add tanh and exp as operations of their own, each with its local derivative (1 − tanh² and exp itself), and check them against micrograd’s engine.py.',
    },
    {
      id: 'check-the-gradient',
      title: 'Check the gradient',
      text: 'Never trust a gradient you wrote by hand until a number agrees with it. Nudge one parameter by h both ways and take the central difference, (L(w + h) − L(w − h)) / 2h. Compare it with your gradient by relative error, |a − n| / max(|a|, |n|): in float64, with h around 1e-5, a correct gradient gives about 1e-7 or less. Too large an h and the slope is blurred; too small and rounding takes over. Check away from the kinks: the shrine’s first unit has z = −1, and nudging W₁[0][0] by h = 1.5 pushes it past zero, so the difference reads about −0.13 where the true gradient is 0.',
      step: 'guidedExercise',
      needs: ['chain'],
      stretch: 'Show with a Taylor expansion why the forward difference, (L(w + h) − L(w)) / h, errs by about h and the central one by about h², then see it on your own engine: divide h by 10 and watch each error.',
    },
    {
      id: 'training-loop',
      title: 'The training loop in PyTorch',
      text: 'PyTorch does the engine’s work on tensors. A Dataset holds Fashion-MNIST, a DataLoader hands it out in minibatches, an nn.Module is the network and a loss function measures it. One step: pred = model(X); loss = loss_fn(pred, y); loss.backward() fills every parameter’s .grad; optimizer.step() moves the parameters; optimizer.zero_grad() empties the gradients. Forget zero_grad and each batch’s gradient is added to the last: the same += as in your engine. Report the training loss as it goes and the test accuracy after each epoch, with the model in eval mode and no gradients.',
      step: 'independentExercise',
      needs: ['descent'],
      setupHelp: 'w2-tree',
      reinforce: 'First check your environment at the Potting Bench, then follow PyTorch’s Learn the Basics through Optimizing Model Parameters, running every cell, before writing your own loop.',
    },
    {
      id: 'three-winds',
      title: 'Three winds',
      text: 'SGD steps against the gradient: w ← w − ηg. Momentum keeps a velocity, v ← βv + g, and steps w ← w − ηv: it averages about the last 1/(1 − β) gradients (10 for β = 0.9), so the zigzags across a valley cancel and the steady downhill part adds up. Adam keeps two averages, of g and of g², corrects their start (m̂ = m/(1 − β₁ᵗ), v̂ = v/(1 − β₂ᵗ)) and steps w ← w − η·m̂/(√v̂ + ε), with β₁ = 0.9, β₂ = 0.999 and ε = 1e-8 by default: each parameter’s step is about η, whatever the scale of its gradient. Compare them fairly: same model, seed and epochs, and a learning rate searched for each.',
      step: 'independentExercise',
      needs: ['descent'],
      reinforce: 'First take three steps of SGD and three of momentum by hand on f(w) = w², from w = 1 with η = 0.1 and β = 0.9, and compare where they land.',
      stretch: 'Read 9.5.3 of Dive into Deep Learning, Decoupled Weight Decay (AdamW), and explain why adding the decay to the gradient and taking it out of the gradient are not the same with Adam.',
    },
    {
      id: 'roots-that-vanish',
      title: 'Roots that vanish',
      text: 'The gradient at the first layer of a deep network is a product along the way back: a weight matrix and an activation’s slope for every layer. If each factor shrinks it, the gradient vanishes; if each grows it, it explodes. Initialisation keeps the factors near 1: Xavier draws weights with variance 2/(n_in + n_out), for tanh; He uses 2/n_in, for ReLU (Dive into Deep Learning 4.4). Log each layer’s gradient norm on the first step and the problem shows itself. Batch normalisation standardises each feature over the minibatch, then scales and shifts it with two learned parameters, and keeps a deep network trainable across a wider range of initialisations.',
      step: 'independentExercise',
      needs: ['saturation'],
      reinforce: 'First go back to the Four Flames in the Perceptron Shrine, at the Saturation station, and say what a sigmoid layer with weights of spread 1 would do to a gradient passing back through it.',
      stretch: 'Read Symmetry among Hidden Units (4.4.3) and show it: start a layer with every weight equal, train a few steps, and see that its units stay identical.',
    },
    {
      id: 'blame-explained',
      title: 'The blame, explained',
      text: 'Without notes, tell it in order. The forward pass computes and keeps every intermediate value. The backward pass starts at the loss with a gradient of 1 and walks the graph in reverse; each node multiplies what comes from above by its own local slope and hands the product to its inputs, adding where paths meet. A parameter’s gradient has its shape, and an optimiser turns it into a step: SGD by one learning rate for all, Adam by a step scaled for each parameter by the size of its own recent gradients.',
      step: 'explainWithoutNotes',
      needs: ['chain'],
      reinforce: 'First go back to the Roots of Blame, at the Blame station, and follow the blame through the shrine’s network again, naming each node’s local slope aloud.',
    },
  ],
  warmup: {
    intro: 'Four quick questions, on paper, before the roots. Check each answer honestly. If all four are right, the unit on gates is yours to skim today.',
    questions: [
      { q: 'What is d/dx (3x + 1)² at x = 1?', a: '2·(3x + 1)·3 = 24 at x = 1: the outer slope times the inner one.' },
      { q: 'What are ReLU′(−1) and σ′(0)?', a: '0 and 0.25: the ReLU is flat below zero, and σ′(0) = 0.5 × 0.5.' },
      { q: 'With a softmax and cross-entropy, p = (0.7, 0.3) and target y = (1, 0): what is ∂L/∂logits?', a: 'p − y = (−0.3, 0.3).' },
      { q: 'One SGD step from w = 2, with gradient 4 and η = 0.1: where does w land?', a: '2 − 0.1 × 4 = 1.6.' },
    ],
    level: 'gold',
  },
  roots: {
    chain: { a: 2, b: -3, c: 10 },
    gate: { x: 3, y: -4, g: 2 },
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
    target: 0,
    check: TREE_DATA.check,
    stations: [
      { id: 'chain', label: 'Chain', text: 'L = (a·b + c)², written as small steps. The values go forward; the blame comes back one knot at a time. Predict each knot’s gradient, then reveal it.' },
      { id: 'gates', label: 'Gates', text: 'The same upstream gradient reaches three gates with the same two inputs. Choose a gate and see what each input gets back.' },
      { id: 'blame', label: 'Blame', text: 'The shrine’s network at x = (1, 2), with a softmax and cross-entropy for class 0, sent back layer by layer. Guess first, then follow it.' },
      { id: 'check', label: 'Check', text: 'A gradient written by hand is only trusted once a number agrees with it. Nudge one weight by h, both ways, and compare.' },
    ],
    text: {
      chain: 'Each knot used only its own slope: the square’s 2u, the sum’s 1 for both inputs, the product’s other input. That is the chain rule, run from the output back.',
      gates: 'An add gate copies the gradient to both inputs. A multiply gate swaps its inputs: each gets the gradient times the other. A max gate, and a ReLU, sends it all to the winner and nothing to the rest.',
      blame: 'The first hidden unit stayed dark (z = −1), so its slope is 0 and its whole row of W₁ gets no blame: this step, it learns nothing. Every gradient has the shape of its parameter.',
      check: 'The central difference errs by about h², the forward one by about h, until rounding takes over at the smallest h. Around h = 1e-5, a correct gradient agrees to better than 1e-10 here.',
      kink: 'Near a ReLU’s kink the check fails for real: the nudge crosses z = 0 and the difference sees a slope the gradient never had. Check away from the kinks.',
    },
    reference: { title: 'CS231n — Backpropagation, Intuitions', url: 'https://cs231n.github.io/optimization-2/', kind: 'course', note: "Read 'Patterns in backward flow': the add, multiply and max gates, and 'Gradients for vectorized operations'." },
  },
  winds: {
    data: TREE_DATA,
    stations: [
      { id: 'valley', label: 'Valley', text: 'A long, narrow valley, f(x, y) = ½(x² + 25y²), from (−4, 1). Three leaves go down it: SGD, momentum and Adam, each at a rate of its own. Which reaches the floor first?' },
      { id: 'fast', label: 'Too fast', text: 'SGD alone, at rising learning rates. The valley curves 25 times more steeply across than along.' },
      { id: 'memory', label: 'Memory', text: 'Momentum at one learning rate, η = 0.005, with more and more memory: β from 0 (plain SGD) to 0.99.' },
      { id: 'correction', label: 'Correction', text: 'Adam’s first steps, with its bias correction and without it, at η = 0.3.' },
    ],
    text: {
      valley: 'SGD zigzags across the valley and crawls along it. Momentum averages the zigzags away and builds speed along the floor. Adam scales each coordinate by its own gradients, so it takes steps of about η in both directions. Here momentum wins; on a real network, where gradients differ wildly between parameters, Adam’s per-coordinate step is what usually pays.',
      fast: 'On a quadratic, SGD converges only while η < 2 divided by the steepest curvature: 2/25 = 0.08 here. Just below, it rattles across the valley for a long time; just above, every step overshoots a little more, until it flies off.',
      memory: 'Momentum remembers about 1/(1 − β) gradients: 1 with β = 0, 2 with 0.5, 10 with 0.9, 100 with 0.99. Too little and it crawls like SGD; too much and it overshoots and swings for a long time.',
      correction: 'Both averages start at 0, so early on they are too small. Without the correction the first step is (1 − β₁)/√(1 − β₂) ≈ 3.16 times η; with it, it is η in each coordinate, in the direction of the gradient’s sign.',
    },
    reference: { title: 'CS231n — Neural Networks Part 3', url: 'https://cs231n.github.io/neural-networks-3/', kind: 'course', note: "Read 'Gradient Checks' and 'Parameter updates': SGD, momentum and Nesterov, and per-parameter methods up to Adam." },
  },
  tutor: [
    'Lead me through each step instead of giving it to me, and never hand me finished code: review the code I write.',
    'Ask me for the shape of every gradient before any number: it is the shape of its parameter.',
    'Ask me to predict before you reveal: “Which weight gets no blame?”, “Which optimiser reaches the floor first?”',
    'Accept no gradient written by hand without a numerical check.',
    'Accept no comparison of optimisers without the same seed, the same model and a learning rate searched for each.',
  ],
};

export const PLACE_KIT: PlaceKit = { place: 'w2-tree', kit: TREE };
