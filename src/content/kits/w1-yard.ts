import { CURVE_DATA } from '../curveBench.data';
import type { PlaceKit, StudyKit } from './schema';
import { CALC_SILVER, camp, campCheck, CC_BY, cottage, cottageCheck, LA_SILVER, library, libraryCheck, observatory, observatoryCheck, PROB_SILVER } from './shared';
import { W1_GUARDIAN } from './w1-guardian';

/**
 * The Practice Pavilion (ADR 0020, docs/proposals/w1-yard-adaptive.md §3, §4,
 * §9 and §13). Nothing new to learn: the units rebuild what the camp, the
 * library, the observatory and the cottage taught, as one project. The
 * prerequisites read a check first, because all three earlier rooms are
 * built and their evidence (which counts as “meets”) almost always exists.
 */
const YARD: StudyKit = {
  prerequisites: [
    { id: 'matrix-form', label: 'The matrix form in NumPy', sources: [libraryCheck('numpy'), { kind: 'skill', ...LA_SILVER }, library('independentExercise')] },
    { id: 'loss-gradients', label: 'Gradients of MSE and cross-entropy', sources: [observatoryCheck('loss-gradients'), observatory('guidedExercise')] },
    { id: 'descent', label: 'Gradient descent and the learning rate', sources: [observatoryCheck('descent'), { kind: 'skill', ...CALC_SILVER }, observatory('independentExercise')] },
    { id: 'likelihood', label: 'Maximum likelihood and losses', sources: [cottageCheck('likelihood'), { kind: 'skill', ...PROB_SILVER }, cottage('guidedExercise')] },
    { id: 'describe', label: 'Describing data', sources: [cottageCheck('describe'), cottage('guidedExercise')] },
    { id: 'bayes', label: 'Conditional probability and Bayes', sources: [cottageCheck('bayes'), cottage('guidedExercise')] },
    { id: 'framing', label: 'Framing a problem', sources: [campCheck('framing'), camp('activeReview')] },
    {
      id: 'english',
      label: 'Technical English',
      sources: [observatoryCheck('speaking'), cottageCheck('listen-explain'), libraryCheck('math-reading'), observatory('englishPractice'), cottage('englishPractice'), library('englishPractice')],
    },
  ],
  units: [
    {
      id: 'forward',
      title: 'The model and its forward pass',
      text: 'A linear model on n examples and d features is ŷ = Xw + b: X is n × d, w holds d weights, and b is one number added to every row. Standardise each feature first, with the training set’s mean and standard deviation only: z = (x − μ) / σ. On the Concrete data (1,030 mixes, 8 features, strength in MPa), write predict(X, w, b) as one line of NumPy, check that its shape is (n,), and check one row by hand.',
      step: 'practicalChallenge',
      intro: true,
      needs: ['matrix-form'],
      skimWith: LA_SILVER,
      reinforce: 'First go back to the library’s matrix form: put the camp’s six examples in a 6 × 1 matrix and compute every prediction with one NumPy expression. Then add a second feature column.',
      stretch: 'Fold the bias in as a column of ones, so Xw + b = X̃w̃, and say why you will still leave that weight out of the L2 penalty in Part 4.',
    },
    {
      id: 'mse-by-hand',
      title: 'MSE and its gradient, checked by hand',
      text: 'J = (1/n)·Σ(ŷᵢ − yᵢ)², with ∇w J = (2/n)·Xᵀ(ŷ − y) and ∂J/∂b = (2/n)·Σ(ŷᵢ − yᵢ). Check it by hand on two examples, x = (1, 2) and y = (1, 3), at w = 0 and b = 0: ∂J/∂w = −7 and ∂J/∂b = −4. Then check your NumPy gradient with central differences, (J(w + εeⱼ) − J(w − εeⱼ)) / 2ε with ε = 1e-5: the relative error should be under 1e-4.',
      step: 'practicalChallenge',
      needs: ['loss-gradients'],
      skimWith: CALC_SILVER,
      reinforce: 'First redo the observatory’s gradient for one example, 2(ŷ − y)·x, then average it over the two examples above, then write the average as Xᵀ(ŷ − y).',
      stretch: 'Make the check a function you can reuse for any loss, and use it again on the cross-entropy in Part 2.',
    },
    {
      id: 'own-descent',
      title: 'Your own descent loop: scaling, rate, stopping',
      text: 'The loop is w ← w − α·∇w J and b ← b − α·∂J/∂b. Three choices are yours. The scale: standardised features, from the training set only. The rate α: try 0.001, 0.01, 0.1 and 1, and plot the loss per step. When to stop: a step limit and a tolerance on the change in loss, both settled on the training set. Then compare the weights you reach with np.linalg.lstsq on the same standardised data.',
      step: 'practicalChallenge',
      needs: ['descent'],
      reinforce: 'First run the observatory’s descent again on the camp’s six examples with one parameter, and name each line of the loop. Then add the second parameter.',
      stretch: 'Run it on the raw, unscaled features with the largest rate that does not diverge, count the steps to the same loss, and explain the difference with the observatory’s Contour Table.',
    },
    {
      id: 'reading-weights',
      title: 'Reading the parameters',
      text: 'With standardised features, a weight is the change in the prediction for one standard deviation more of that feature, the others held still. Rank Concrete’s eight weights, then refit without the largest one and see which feature takes its place. Two features that move together share their weight unpredictably, and a large weight is not a cause.',
      step: 'practicalChallenge',
      needs: ['matrix-form'],
      reinforce: 'First compute by hand the prediction of a two-feature model for one row, and say what doubling one weight does to it.',
      stretch: 'Refit on five bootstrap resamples of the training set and report the spread of each weight: which ones can you trust?',
    },
    {
      id: 'sigmoid-decision',
      title: 'Scores to probabilities: sigmoid and the decision',
      text: 'Logistic regression scores z = Xw + b and turns the score into a probability, p = σ(z) = 1 / (1 + e⁻ᶻ). Compute it stably: 1 / (1 + e⁻ᶻ) when z ≥ 0, and eᶻ / (1 + eᶻ) when z < 0. The model gives probabilities; a decision needs a threshold t: say yes when p ≥ t. At t = 0.5 the boundary is where z = 0.',
      step: 'practicalChallenge',
      needs: ['likelihood'],
      reinforce: 'First recall the cottage’s Bernoulli, P(y) = pʸ(1 − p)^(1 − y). Then compute σ(0), σ(2) and σ(−2) by hand: 0.5, 0.881 and 0.119.',
      stretch: 'Plot σ(z) and its derivative σ(z)(1 − σ(z)), and show why the naive 1 / (1 + np.exp(-z)) overflows at z = −1000.',
    },
    {
      id: 'bce-from-scratch',
      title: 'Cross-entropy from the likelihood, and its gradient',
      text: 'Binary cross-entropy is the Bernoulli negative log-likelihood, averaged: J = −(1/n)·Σ[yᵢ log pᵢ + (1 − yᵢ) log(1 − pᵢ)]. Written with the score it is stable: J = (1/n)·Σ[log(1 + e^zᵢ) − yᵢzᵢ], in NumPy np.mean(np.logaddexp(0, z) - y * z). Its gradient is (1/n)·Xᵀ(p − y) for w and (1/n)·Σ(pᵢ − yᵢ) for b: prediction minus target again, without the 2. Check it with finite differences.',
      step: 'practicalChallenge',
      needs: ['likelihood', 'loss-gradients'],
      reinforce: 'First write −log P(y) for one example with p = 0.8, for y = 1 and for y = 0. Then differentiate it with respect to z, using σ′ = σ(1 − σ).',
      stretch: 'Show that log(1 + eᶻ) − yz equals the usual cross-entropy for y = 0 and y = 1, and why it never takes the log of zero.',
    },
    {
      id: 'sealed-chest',
      title: 'Train, validation, test: the sealed chest',
      text: 'Split once, first, with a recorded seed: for example 60% train, 20% validation and 20% test. Everything learnt from data — the means and spreads for scaling, the degree, λ, the threshold, when to stop — comes from the training set and is chosen on validation. The test set is the sealed chest: open it once, at the end, and write down the date. A number you tuned on is no longer an estimate of how the model generalises.',
      step: 'practicalChallenge',
      needs: ['framing'],
      reinforce: 'First frame the project as at the camp: the inputs, the target, and how you would know the model is good. Then say in one line what each of the three sets is for.',
      stretch: 'Find one way leakage could enter your project (scaling on all the data, a duplicate row in two sets, a column known only after the outcome) and show its effect by doing it wrong on purpose — on validation, never on the test set.',
    },
    {
      id: 'honest-metrics',
      title: 'Metrics that tell the truth',
      text: 'A number without a baseline is a rumour. For regression, compare the MSE with predicting the training mean, and report R² = 1 − SS_res / SS_tot. For classification, start from the confusion matrix: accuracy = (TP + TN) / N, precision = TP / (TP + FP), recall = TP / (TP + FN). With 2 positives in 40, always saying no scores 95% accuracy and 0% recall. Choose the threshold on validation from what each error costs: cost = c_FP·FP + c_FN·FN.',
      step: 'practicalChallenge',
      needs: ['describe', 'bayes'],
      reinforce: 'First go back to the cottage’s Parcel Map: precision is P(fraud | flag) and recall is P(flag | fraud). Then fill the confusion matrix for 2 positives in 40 when the model always says no.',
      stretch: 'With calibrated probabilities the cheapest threshold is t* = c_FP / (c_FP + c_FN): with a false negative five times as costly, about 0.17. Check whether your probabilities are calibrated before you use it.',
    },
    {
      id: 'complexity',
      title: 'Complexity against generalisation, and an L2 brake',
      text: 'Fit polynomials of rising degree to one feature (Concrete’s age against strength): build the powers from the standardised x, standardise each column again with training statistics, and plot the train and validation MSE by degree. The training error keeps falling; the validation error falls, then rises: that is overfitting. Then add an L2 brake, J = (1/n)·‖Xw + b − y‖² + λ‖w‖², with gradient (2/n)·Xᵀ(ŷ − y) + 2λw and b not penalised. Search λ in {0, 1e-4, 1e-3, 1e-2, 1e-1, 1} together with the degree: the lowest validation MSE wins, and a tie goes to the larger λ. Google’s crash-course page on L2 regularisation (developers.google.com/machine-learning/crash-course/overfitting/regularization) shows the same brake.',
      step: 'practicalChallenge',
      needs: ['descent'],
      reinforce: 'First take the observatory’s descent and add 2λw to the gradient of one weight. Run it with λ = 0 and λ = 1 and compare where w ends.',
      stretch: 'Replace the single validation set with 5-fold cross-validation on the training data, and compare the degree it picks and its spread across the folds.',
    },
    {
      id: 'defend-it',
      title: 'Defend your model in English',
      text: 'Five minutes in English: the problem, the model, how you validated it, and why you chose it. Use baseline, validation set, held-out test set, overfitting, regularisation, threshold, precision, recall and trade-off. End with one limitation. Then ask the panel prompt at the Speaker’s Stand for two hard questions, and answer them without notes.',
      step: 'englishPresentation',
      needs: ['english'],
      reinforce: 'First record one minute on your baseline and how far your model beats it, and note where you hesitated.',
      stretch: 'Give a two-minute version for a product manager: what the model decides, how often it is wrong and what that costs, without the words “loss” or “gradient”.',
    },
  ],
  warmup: {
    intro: 'Five quick questions, on paper, before you build. Check each answer honestly. If all five are right, the first two units are yours to skim today.',
    questions: [
      { q: 'X is 100 × 3, w has 3 entries and b is a number. What is the shape of Xw + b, and what happens to b?', a: '(100,): b is broadcast, added to every row.' },
      { q: 'Predictions (3, 5) against targets (2, 7): what is the MSE?', a: 'The errors are 1 and −2, so (1 + 4) / 2 = 2.5.' },
      { q: 'Write the gradient of the MSE with respect to w in matrix form.', a: '(2/n) Xᵀ(ŷ − y).' },
      { q: 'One feature, x = (1, 2), y = (1, 3), at w = 0 and b = 0: what are ∂J/∂w and ∂J/∂b for the MSE?', a: 'ŷ − y = (−1, −3), so ∂J/∂w = (2/2)(−1 − 6) = −7 and ∂J/∂b = (2/2)(−4) = −4.' },
      { q: 'Why standardise the features before gradient descent, and with which statistics?', a: 'Features on different scales stretch the loss into a narrow valley, where no single rate suits every direction; standardising rounds it. With the training set’s mean and spread only.' },
    ],
    level: 'silver',
  },
  datasets: {
    intro: 'Bring your own dataset if it meets the checklist, or take the default pair: Concrete for Parts 1 and 4, Breast Cancer Wisconsin for Part 2.',
    criteria: [
      'An open licence stated at the source (CC BY 4.0 or CC0), cited with its DOI.',
      'Between 300 and 20,000 rows, and 4 to 30 numeric features.',
      'A documented target: continuous for Part 1, yes/no for Part 2.',
      'No missing values, or their handling documented and fitted on the training set only.',
      'A baseline you can compute: the mean, or the majority class.',
      'No obvious leakage: no IDs, no columns known only after the outcome, no duplicates across the splits; with dates, split by time or say why not.',
      'Your NumPy gradient descent converges in seconds on standardised features.',
    ],
    items: [
      { name: 'Concrete Compressive Strength', role: 'Default for Parts 1 and 4', rows: 1030, features: 8, target: 'compressive strength (MPa)', licence: CC_BY, doi: '10.24432/C5PK67', url: 'https://archive.ics.uci.edu/dataset/165/concrete+compressive+strength', citation: 'Yeh, I. (1998). UCI Machine Learning Repository.', note: 'For Part 4, plot age against strength first: the curve is what makes a polynomial worth trying.' },
      { name: 'Breast Cancer Wisconsin (Diagnostic)', role: 'Default for Part 2', rows: 569, features: 30, target: 'diagnosis: malignant or benign', licence: CC_BY, doi: '10.24432/C5DW2B', url: 'https://archive.ics.uci.edu/dataset/17/breast+cancer+wisconsin+diagnostic', citation: 'Wolberg, W., Mangasarian, O., Street, N. and Street, W. (1993). UCI Machine Learning Repository.', note: 'Drop the ID column. A missed malignancy costs more than a false alarm, which is why the threshold matters. A teaching exercise, not a clinical tool.' },
      { name: 'Real Estate Valuation', role: 'Alternative for regression', rows: 414, features: 6, target: 'house price per unit area', licence: CC_BY, doi: '10.24432/C5J30W', url: 'https://archive.ics.uci.edu/dataset/477/real+estate+valuation+data+set', citation: 'Yeh, I. (2018). UCI Machine Learning Repository.', note: 'It has a transaction date: split by time, or say why a random split is fair.' },
      { name: 'Banknote Authentication', role: 'Alternative for classification', rows: 1372, features: 4, target: 'genuine or forged', licence: CC_BY, doi: '10.24432/C55P57', url: 'https://archive.ics.uci.edu/dataset/267/banknote+authentication', citation: 'Lohweg, V. (2012). UCI Machine Learning Repository.' },
      { name: 'Wine Quality', role: 'Alternative for both', rows: 4898, features: 11, target: 'quality score, 0 to 10', licence: CC_BY, doi: '10.24432/C56S3T', url: 'https://archive.ics.uci.edu/dataset/186/wine+quality', citation: 'Cortez, P., Cerdeira, A., Almeida, F., Matos, T. and Reis, J. (2009). UCI Machine Learning Repository.', note: 'A yes/no target comes from a cut on the score: justify where you cut. The row count is the one the page gives.' },
    ],
    checked: 'Licences, sizes and “no missing values” as stated on each UCI page, checked on 2026-12-04. Class balances are not on the pages: measure them when you load the data.',
  },
  guardian: W1_GUARDIAN,
  bench: {
    data: CURVE_DATA,
    errorCap: 0.6,
    stations: [
      { id: 'fit', label: 'Fit', text: 'The training ground: twelve measurements and a polynomial of the degree you pick, fitted to them alone. Watch the training error as the degree climbs.' },
      { id: 'choose', label: 'Choose', text: 'The ring: twelve more measurements the fit never saw. Pick the degree, and an L2 brake λ, by the validation error — then commit to one choice.' },
      { id: 'test', label: 'Open the chest', text: 'The sealed chest: twelve measurements kept apart. Break the seal once, for the choice you committed, and read the score you will report.' },
    ],
    text: {
      fit: 'Training error only falls as the degree climbs. It can only tell you how well the curve memorised these twelve points.',
      choose: 'Validation error falls, then climbs: past a point, more degree means more memorising. The brake λ holds ‖w‖ down and pulls a high degree back.',
      seal: 'This number is spent: it belongs to the choice above and is never recomputed. Explore all you like now — it is no longer a test.',
      fresh: 'In a real project you rarely get fresh data. Here, once, you may ask for a second chest for your current choice.',
      tuned: 'Had you chosen on the chest itself, it would have flattered that choice: a chest it never saw tells the truth.',
      visit: 'Each visit is a new study: the chest is sealed again when you come back. In your project, the test set is opened once — and your report says when.',
    },
    reference: { title: 'Google for Developers — Overfitting: L2 regularization', url: 'https://developers.google.com/machine-learning/crash-course/overfitting/regularization', kind: 'course', note: 'How an L2 penalty on the weights trades training fit for generalisation, and how the regularisation rate changes the model.' },
  },
  gate: {
    balanced: {
      positives: [0.95, 0.92, 0.88, 0.85, 0.81, 0.78, 0.74, 0.71, 0.68, 0.64, 0.61, 0.58, 0.55, 0.52, 0.47, 0.43, 0.38, 0.33, 0.27, 0.18],
      negatives: [0.82, 0.73, 0.66, 0.59, 0.54, 0.49, 0.45, 0.42, 0.39, 0.35, 0.31, 0.28, 0.25, 0.22, 0.19, 0.16, 0.13, 0.1, 0.07, 0.04],
    },
    imbalanced: {
      positives: [0.81, 0.44],
      negatives: [0.82, 0.73, 0.66, 0.59, 0.54, 0.49, 0.45, 0.42, 0.39, 0.35, 0.31, 0.28, 0.25, 0.22, 0.19, 0.16, 0.13, 0.1, 0.07, 0.04, 0.3, 0.26, 0.24, 0.21, 0.17, 0.15, 0.12, 0.11, 0.09, 0.08, 0.06, 0.05, 0.04, 0.03, 0.03, 0.02, 0.02, 0.01],
    },
    costs: [
      { id: 'equal', label: 'Equal costs', fp: 1, fn: 1 },
      { id: 'miss', label: 'A miss costs 5×', fp: 1, fn: 5 },
    ],
    thresholds: [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95],
    stations: [
      { id: 'balanced', label: 'Twenty and twenty', text: 'A model gave each of forty examples a probability of being positive: twenty really are, twenty are not. The gate says yes when p ≥ t. Move t and count what gets through.' },
      { id: 'imbalanced', label: 'Two in forty', text: 'The same model on a rarer problem: two positives among forty. Before you move anything, read the first row.' },
    ],
    text: {
      balanced: 'Lower the gate and you catch more positives, and let more negatives through. No threshold is right on its own: the costs decide.',
      imbalanced: 'Always saying no is 95% accurate and finds nothing. On a rare class, accuracy hides the misses: read recall and precision.',
      cost: 'With a miss five times as costly, the cheapest gate sits much lower: you accept false alarms to stop the misses.',
      bridge: 'At the cottage, the Parcel Map held recall and the false-positive rate still and moved the base rate. Here the threshold moves them both, and the cost of each mistake decides where to stop.',
    },
    reference: { title: 'Google for Developers — Thresholds and the confusion matrix', url: 'https://developers.google.com/machine-learning/crash-course/classification/thresholding', kind: 'course', note: 'How a threshold turns probabilities into decisions, and the four cells of the confusion matrix.' },
  },
  tutor: [
    'Lead me through each derivation instead of giving it to me, and never hand me finished code: review the code I write.',
    'Never suggest scikit-learn or another ML library for the model itself: NumPy only. np.linalg.lstsq and finite differences are allowed, as checks.',
    'Ask me to check every gradient numerically before I trust it.',
    'Keep asking me: “What is your baseline?” and “When did you open the test set?”',
  ],
};

export const PLACE_KIT: PlaceKit = { place: 'w1-yard', kit: YARD };
