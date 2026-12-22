import { CURVE_DATA } from '../curveBench.data';
import { GUARDIAN_DATA } from '../guardianData.data';
import type { GuardianMap, Ledger, PlaceKit, StudyKit, Tablets } from './schema';
import { at, CALC_SILVER, CC_BY, cottage, cottageCheck, LA_SILVER, library, libraryCheck, ML_SILVER, observatory, observatoryCheck, PROB_SILVER, yard, yardCheck } from './shared';

/**
 * “Ready for the Guardian?” for World 01 (ADR 0020, ADR 0022): which checks
 * speak to each of the Guardian's criteria, and the point in the Guardian's
 * hall that prepares it. One source, read by the Yard Master and by the
 * Guardian.
 */
export const W1_GUARDIAN: GuardianMap = {
  boss: 'w1-guardian',
  title: 'Ready for the Guardian?',
  intro: 'What your checks across World 01 say about each of the Guardian’s criteria.',
  note: 'This list adds no requirement and no XP; the Guardian is scored by its own rubric.',
  criteria: [
    { id: 'explain', checks: [at('library', 'transform'), at('observatory', 'gradient'), at('observatory', 'descent'), at('cottage', 'likelihood'), at('yard', 'complexity'), at('observatory', 'speaking')], at: 'speakers-dais' },
    { id: 'solve', checks: [at('library', 'by-hand'), at('observatory', 'derivatives'), at('observatory', 'loss-gradients'), at('cottage', 'bayes'), at('cottage', 'distributions')], at: 'reckoning-tablets' },
    { id: 'implement', checks: [at('yard', 'linear'), at('yard', 'logistic'), at('yard', 'evaluation')], at: 'unseen-chest' },
    { id: 'analyse', checks: [at('yard', 'evaluation'), at('cottage', 'bayes')], at: 'flawed-ledger' },
    { id: 'justify', checks: [at('yard', 'report'), at('yard', 'complexity'), at('yard', 'presentation')], at: 'examiners-table' },
  ],
};

/**
 * The Guardian's Gate (ADR 0022, docs/proposals/w1-guardian-adaptive.md §3,
 * §4, §9, §11 and §12). Nothing new is taught: each unit reviews one of the
 * rubric's criteria, resting on the checks of the rooms that taught it, and
 * a weak check sends the learner back to that room. Every source is a check
 * first, then a skill, then the evidence the check reads.
 */
const LG = GUARDIAN_DATA.ledger;
const f2 = (v: number) => v.toFixed(2);
const f3 = (v: number) => v.toFixed(3);

/** The Reckoning Tablets: the generated lists, and where each kind of problem was taught. */
const GUARDIAN_TABLETS: Tablets = {
  lists: GUARDIAN_DATA.tablets,
  kinds: [
    { kind: 'matmul', label: 'a matrix product', taught: 'the Great Library' },
    { kind: 'det', label: 'a determinant', taught: 'the Great Library' },
    { kind: 'chain', label: 'the chain rule', taught: 'the Observatory’s Great Telescope' },
    { kind: 'gradient', label: 'a gradient', taught: 'the Observatory’s Contour Table' },
    { kind: 'descent', label: 'a descent step', taught: 'the Observatory’s Contour Table' },
    { kind: 'bayes', label: 'Bayes with a base rate', taught: 'the Cottage’s Parcel Map' },
    { kind: 'expectation', label: 'an expectation', taught: 'the Cottage’s Tally Board' },
    { kind: 'variance', label: 'a variance', taught: 'the Cottage’s Tally Board' },
    { kind: 'likelihood', label: 'a likelihood', taught: 'the Cottage’s Tally Board' },
    { kind: 'norm', label: 'a norm', taught: 'the Great Library' },
  ],
  minutes: 20,
  text: {
    intro: 'Ten problems, one of each kind the Guardian asks you to solve. Work on paper, type each answer, then check the whole list. No formula is shown until the end.',
    paper: 'Fractions such as 3/4 and decimals with a point or a comma are accepted. Give the decimals asked for.',
    done: 'For every miss, go back to where it was taught and redo it on paper; only then copy the line.',
    evidence: 'Paste it into the fight’s evidence for the solve criterion.',
  },
  reference: { title: 'Mathematics for Machine Learning (Deisenroth, Faisal, Ong)', url: 'https://mml-book.github.io/', kind: 'book', note: 'Free, with exercises at the end of each chapter: linear algebra, vector calculus and probability, for more problems of every kind.' },
};

/** The Flawed Ledger: three reports, their planted flaws, and the numbers the generator computed. */
const GUARDIAN_LEDGER: Ledger = {
  flaws: [
    { id: 'target-leak', label: 'The target leaks in', why: 'A feature known only after the outcome: the model reads the answer.' },
    { id: 'scaler-before-split', label: 'Preprocessing fitted before the split', why: 'The scaler saw the test rows: fit it on the training rows only, and apply it to the rest.' },
    { id: 'chosen-on-test', label: 'A choice made on the test set', why: 'What chose the model can no longer judge it: choose on validation and open the test once.' },
    { id: 'accuracy-imbalanced', label: 'Accuracy where a class is rare', why: 'Compare it with always saying the majority class, and report recall and precision.' },
    { id: 'random-split-time', label: 'A random split of data in time', why: 'The future leaks into training: train on the past and test on what follows.' },
    { id: 'duplicates', label: 'The same rows in training and test', why: 'A copied row tests memory, not generalisation.' },
  ],
  reports: [
    {
      id: 'leaky-clinic',
      title: 'The leaky clinic',
      setting: 'A clinic wants to flag a condition at the first visit.',
      lines: [
        { text: `Data: ${LG.clinic.n} patient records, ${LG.clinic.positives} of them with the condition.` },
        { text: 'Features: age, a blood marker, and treatment_started — whether treatment has begun.', flaw: 'target-leak' },
        { text: `All ${LG.clinic.n} rows were standardised to mean 0 and standard deviation 1, then split at random: ${LG.clinic.train} for training, ${LG.clinic.test} for testing.`, flaw: 'scaler-before-split' },
        { text: 'Model: logistic regression, trained by gradient descent for 300 steps.' },
        { text: 'The threshold was left at 0.5, and the test set was opened once, at the end.' },
        { text: `Reported: accuracy ${f2(LG.clinic.reported)} on the ${LG.clinic.test} test patients.` },
      ],
      numbers: [{ label: 'Test accuracy', reported: LG.clinic.reported, honest: LG.clinic.honest, better: 'higher' }],
      verdict: `treatment_started is recorded after the diagnosis, so the model reads the answer: without it, the same model scores ${f2(LG.clinic.honest)}. Fitting the scaler on the training rows alone took the score from ${f2(LG.clinic.reported)} to ${f2(LG.clinic.scalerFixed)} — a small leak at this size, and still a look at the test set. Always saying “healthy” scores ${f2(LG.clinic.majority)}.`,
    },
    {
      id: 'tuned-chest',
      title: 'The tuned chest',
      setting: 'The Practice Pavilion’s curve, fitted again and reported by someone in a hurry.',
      lines: [
        { text: `Data: the Curve Bench’s measurements — ${CURVE_DATA.train.x.length} for training, ${CURVE_DATA.validation.x.length} for validation and a chest of ${LG.chest.chestSize}.` },
        { text: `Polynomials of degree 1 to ${CURVE_DATA.degrees.length} were fitted on the training points, each with λ in {${CURVE_DATA.lambdas.join(', ')}}.` },
        { text: `Each of the ${CURVE_DATA.degrees.length * CURVE_DATA.lambdas.length} models was scored on the chest, and the lowest kept: degree ${LG.chest.tuned.degree}, λ = ${LG.chest.tuned.lambda}.`, flaw: 'chosen-on-test' },
        { text: `To make the chest larger, ${LG.chest.duplicates} training points were added to it: ${LG.chest.chestSize + LG.chest.duplicates} in all.`, flaw: 'duplicates' },
        { text: 'Error: the mean squared error, the same measure as in training.' },
        { text: `Reported: chest MSE ${f3(LG.chest.reported)}.` },
      ],
      numbers: [{ label: 'Chest MSE', reported: LG.chest.reported, honest: LG.chest.honest, better: 'lower' }],
      verdict: `The chest chose the model, so it no longer tests it: validation would have chosen degree ${LG.chest.honestChoice.degree}, λ = ${LG.chest.honestChoice.lambda}, which scores ${f3(LG.chest.honest)} on the clean chest. The copied training points flattered the tuned choice further (${f3(LG.chest.tunedClean)} without them). On a second chest nothing had seen, the tuned choice scores ${f3(LG.chest.tunedFresh)}.`,
    },
    {
      id: 'quiet-fraud',
      title: 'The quiet fraud',
      setting: 'A bank wants to catch card fraud from the merchant alone.',
      lines: [
        { text: `Data: ${LG.fraud.n} card payments over 12 months; ${LG.fraud.positives} of them (${((100 * LG.fraud.positives) / LG.fraud.n).toFixed(1)}%) are fraud.` },
        { text: 'The rows were shuffled and split at random: 75% for training, 25% for testing.', flaw: 'random-split-time' },
        { text: 'Model: flag a payment when its merchant had at least 3 frauds and a fraud rate of 10% or more in training.' },
        { text: 'Payments with no merchant recorded were to be dropped; there were none.' },
        { text: 'The test set was opened once, after the rule was fixed.' },
        { text: `Reported: accuracy ${f3(LG.fraud.randomAccuracy)}.`, flaw: 'accuracy-imbalanced' },
      ],
      numbers: [
        { label: 'Recall on fraud', reported: LG.fraud.randomRecall, honest: LG.fraud.timeRecall, better: 'higher' },
        { label: 'Accuracy', reported: LG.fraud.randomAccuracy, honest: LG.fraud.timeAccuracy, better: 'higher' },
      ],
      verdict: `With fraud this rare, always saying “not fraud” scores ${f3(LG.fraud.alwaysNo)}: the accuracy says almost nothing, and the report never says how many frauds were caught. The shuffle let the rule learn each ring’s merchants from the same months it was tested on. Trained on months 1–${LG.fraud.trainMonths} and tested on the months after, when the ring has moved to new merchants, it catches ${Math.round(100 * LG.fraud.timeRecall)}% of the frauds.`,
    },
  ],
  text: {
    intro: 'Three short evaluation reports. Flag each line you distrust and name its flaw; leave the sound lines alone. Then reveal.',
    synthetic: 'The numbers come from synthetic data made for these reports (the tuned chest reuses the Curve Bench’s): they show the size of each mistake here, not in every case.',
  },
  reference: { title: 'scikit-learn User Guide — Common pitfalls and recommended practices', url: 'https://scikit-learn.org/stable/common_pitfalls.html', kind: 'docs', note: 'Data leakage with real examples: preprocessing fitted before the split, and choices made with the test data.' },
};

const GUARDIAN: StudyKit = {
  prerequisites: [
    { id: 'transform', label: 'Matrices as transformations', sources: [libraryCheck('transform'), { kind: 'skill', ...LA_SILVER }, library('explainWithoutNotes')] },
    { id: 'by-hand', label: 'Matrix operations by hand', sources: [libraryCheck('by-hand'), { kind: 'skill', ...LA_SILVER }, library('guidedExercise')] },
    { id: 'gradient', label: 'The gradient as a direction', sources: [observatoryCheck('gradient'), { kind: 'skill', ...CALC_SILVER }, observatory('explainWithoutNotes')] },
    { id: 'derivatives', label: 'Derivatives and the chain rule', sources: [observatoryCheck('derivatives'), { kind: 'skill', ...CALC_SILVER }, observatory('guidedExercise')] },
    { id: 'loss-gradients', label: 'Gradients of MSE and cross-entropy', sources: [observatoryCheck('loss-gradients'), observatory('guidedExercise')] },
    { id: 'descent', label: 'Gradient descent and the learning rate', sources: [observatoryCheck('descent'), { kind: 'skill', ...CALC_SILVER }, observatory('independentExercise')] },
    { id: 'likelihood', label: 'Maximum likelihood and losses', sources: [cottageCheck('likelihood'), { kind: 'skill', ...PROB_SILVER }, cottage('guidedExercise')] },
    { id: 'bayes', label: 'Conditional probability and Bayes', sources: [cottageCheck('bayes'), { kind: 'skill', ...PROB_SILVER }, cottage('guidedExercise')] },
    { id: 'distributions', label: 'Random variables and sampling', sources: [cottageCheck('distributions'), { kind: 'skill', ...PROB_SILVER }, cottage('guidedExercise')] },
    { id: 'linear', label: 'Linear regression from scratch', sources: [yardCheck('linear'), { kind: 'skill', ...ML_SILVER }, yard('practicalChallenge')] },
    { id: 'logistic', label: 'Logistic regression from scratch', sources: [yardCheck('logistic'), { kind: 'skill', ...ML_SILVER }, yard('practicalChallenge')] },
    { id: 'evaluation', label: 'An honest evaluation', sources: [yardCheck('evaluation'), yard('practicalChallenge')] },
    { id: 'complexity', label: 'Complexity and an L2 brake', sources: [yardCheck('complexity'), yard('practicalChallenge')] },
    { id: 'report', label: 'The project report', sources: [yardCheck('report'), yard('practicalChallenge')] },
    { id: 'speaking', label: 'Explaining aloud in English', sources: [observatoryCheck('speaking'), observatory('englishPractice')] },
    { id: 'presentation', label: 'Presenting a project in English', sources: [yardCheck('presentation'), yard('englishPresentation')] },
  ],
  units: [
    {
      id: 'how-it-judges',
      title: 'How the Guardian judges',
      text: 'The Guardian asks five questions — explain, solve, implement, analyse, justify — and rates each one Not yet, Meets the bar, or Strong: could teach it. It falls when all five meet the bar, each backed by evidence of at least a few lines: a link, a number, what you did. All five strong masters it. A fight that fails costs nothing and stays in your history; read what held, prepare it in this hall, and come back. Rate yourself honestly — or ask a colleague to.',
      step: 'bossPassed',
      intro: true,
      needs: [],
      skimWith: ML_SILVER,
    },
    {
      id: 'say-it',
      title: 'Say it without notes (explain)',
      text: 'Twenty minutes in English, no notes, on how a model learns, in four blocks: matrices as transformations of the input; the gradient as the direction of steepest increase, and descent stepping against it; where a loss comes from — the negative log-likelihood, giving MSE and cross-entropy; and why models overfit, and what validation and L2 do about it. Prepare it at the Speaker’s Dais: one sentence per block first, then the whole, recorded once.',
      step: 'bossPassed',
      needs: ['transform', 'gradient', 'descent', 'likelihood', 'complexity', 'speaking'],
      reinforce: 'A check behind this is Not yet: go back to its room first — the Library for matrices, the Observatory’s Slope Scope for the gradient and its Contour Table for descent, the Cottage for likelihood, the Practice Pavilion’s Curve Bench for overfitting — and explain that one block aloud before the whole talk.',
      stretch: 'Give the talk to someone who has not studied it, and answer their questions without notes. Then cut it to five minutes without losing a block.',
    },
    {
      id: 'solve-it',
      title: 'Solve against the clock (solve)',
      text: 'With no reference open: a product of two matrices, a 2 × 2 determinant, a derivative with the chain rule, a gradient at a point and one descent step, Bayes with a base rate, an expectation and a variance, the likelihood of a coin, a norm. Paper first, then check. Twenty minutes for ten problems is the pace; every mistake is redone until it is right, and the redo is part of your evidence.',
      step: 'bossPassed',
      needs: ['by-hand', 'derivatives', 'loss-gradients', 'bayes', 'distributions'],
      reinforce: 'A check behind this is Not yet: redo that room’s exercise first — the Library’s operations by hand, the Observatory’s derivatives and loss gradients, the Cottage’s Parcel Map for Bayes and its Tally Board for distributions — then take the timed set.',
      stretch: 'Take the harder set: derive the gradient of the cross-entropy by hand, and a posterior after two pieces of evidence.',
    },
    {
      id: 'model-it',
      title: 'Model what you have not seen (implement)',
      text: 'Take a dataset you did not use in the Practice Pavilion, from the Unseen Chest or your own that meets its checklist. Split first, with a recorded seed, and seal the test set. Compute a baseline. Fit your own NumPy model — linear or logistic, as the target asks — scaled with training statistics, tuned on validation. Open the test set once, report the right metrics against the baseline, and write down when you opened it.',
      step: 'bossPassed',
      needs: ['linear', 'logistic', 'evaluation'],
      reinforce: 'A check behind this is Not yet: go back to the Practice Pavilion’s Build Bench and redo that part of the project on the same data before you take a new dataset.',
      stretch: 'Give yourself two hours, start to finish, as in the fight: time each stage and see where it goes.',
    },
    {
      id: 'find-the-flaw',
      title: 'Find the flaw (analyse)',
      text: 'An evaluation can be wrong in quiet ways: the target leaking in through a column known only afterwards; scaling or selection fitted before the split; the degree or the threshold chosen on the test set; accuracy reported where one class is rare; a random split of data that has a time order; the same rows in train and test. For each flaw, say what it does to the number reported — always too good — and how to fix it. Practise on the Flawed Ledger.',
      step: 'bossPassed',
      needs: ['evaluation', 'bayes'],
      reinforce: 'A check behind this is Not yet: go back to the Practice Pavilion’s Threshold Gate and the Cottage’s Parcel Map — precision is a conditional probability, and a rare class is a base rate.',
      stretch: 'Take a published evaluation from your own work or a blog post, and find one thing it does not tell you that you would need to trust it.',
    },
    {
      id: 'defend-it',
      title: 'Defend every choice (justify)',
      text: 'For each choice — the model, the features, the learning rate, the regularisation, the threshold, the metric — say what you chose, the number that supports it, and what you would have chosen otherwise. Then answer the hardest question: what would change your mind? A choice without a number is a preference. Practise against the examiner at the Examiner’s Table.',
      step: 'bossPassed',
      needs: ['report', 'complexity', 'presentation'],
      reinforce: 'A check behind this is Not yet: go back to the Practice Pavilion’s report and presentation, and add one number to every choice in it.',
      stretch: 'Argue for the choice you did not make, as well as you can, then say why yours still wins — or does not.',
    },
  ],
  warmup: {
    intro: 'Five quick questions, one per criterion, on paper. Check each answer honestly. If all five are right, how the Guardian judges is yours to skim today.',
    questions: [
      { q: 'Explain: in two sentences, what does a gradient tell you, and why does the learning rate matter?', a: 'It points in the direction in which the loss rises fastest, so descent steps against it. Too large a rate overshoots or diverges; too small crawls.' },
      { q: 'Solve: A = [[1, 2], [3, 4]] and v = (1, 1). What is Av? And the derivative of (3x − 1)² at x = 1?', a: 'Av = (3, 7). The derivative is 2(3x − 1)·3, which is 12 at x = 1.' },
      { q: 'Implement: a new dataset arrives. What do you do before training anything?', a: 'Split off the test set with a recorded seed and seal it, compute a baseline, and look only at the training data: types, missing values, the target’s balance.' },
      { q: 'Analyse: a fraud classifier reports 98% accuracy, and 2% of the cases are fraud. What do you ask first?', a: 'For the confusion matrix, recall and precision: always saying “no fraud” also scores 98%.' },
      { q: 'Justify: validation MSE is 4.1 for degree 3 with λ = 0, and 4.0 for degree 9 with λ = 0.01. Which do you pick, and why?', a: 'Degree 3: a difference of 0.1 on one validation split is probably noise, so the simpler model wins unless cross-validation shows degree 9 ahead every time.' },
    ],
    level: 'silver',
  },
  datasets: {
    intro: 'For the implement criterion: a dataset you did not use in the Practice Pavilion. Take a default — Airfoil Self-Noise for a regression, Rice for a classification — or bring your own that meets the checklist.',
    criteria: [
      'Not one you used in the Practice Pavilion.',
      'An open licence stated at the source (CC BY 4.0 or CC0), cited with its DOI.',
      'Between 300 and 20,000 rows, and 4 to 30 numeric features.',
      'A documented target: continuous for a regression, yes/no for a classification.',
      'No missing values, or their handling documented and fitted on the training set only.',
      'A baseline you can compute: the mean, or the majority class.',
      'No obvious leakage: no IDs, no columns known only after the outcome, no duplicates across the splits.',
    ],
    items: [
      { name: 'Airfoil Self-Noise', role: 'Default for a regression', rows: 1503, features: 5, target: 'scaled sound pressure level (dB)', licence: CC_BY, doi: '10.24432/C5VW2C', url: 'https://archive.ics.uci.edu/dataset/291/airfoil+self+noise', citation: 'Brooks, T., Pope, D. and Marcolini, M. (1989). UCI Machine Learning Repository.', note: 'Wind-tunnel measurements of aerofoil blade sections; the five inputs are on very different scales, so standardise them with training statistics.' },
      { name: 'Rice (Cammeo and Osmancik)', role: 'Default for a classification', rows: 3810, features: 7, target: 'variety: Cammeo or Osmancik', licence: CC_BY, doi: '10.24432/C5MW4Z', url: 'https://archive.ics.uci.edu/dataset/545/rice+cammeo+and+osmancik', citation: 'Cinar, I. and Koklu, M. (2019). UCI Machine Learning Repository.', note: 'Seven shape measurements of each grain, taken from images. Measure the class balance when you load it.' },
      { name: 'Combined Cycle Power Plant', role: 'Alternative for a regression', rows: 9568, features: 4, target: 'net hourly electrical energy output (MW)', licence: CC_BY, doi: '10.24432/C5002N', url: 'https://archive.ics.uci.edu/dataset/294/combined+cycle+power+plant', citation: 'Tüfekci, P. and Kaya, H. (2014). UCI Machine Learning Repository.', note: 'Hourly readings over six years: a random split mixes neighbouring hours, so say why it is fair or split by time.' },
      { name: 'Raisin', role: 'Alternative for a classification', rows: 900, features: 7, target: 'variety: Kecimen or Besni', licence: CC_BY, doi: '10.24432/C5660T', url: 'https://archive.ics.uci.edu/dataset/850/raisin', citation: 'Cinar, I., Koklu, M. and Tasdemir, S. (2020). UCI Machine Learning Repository.' },
    ],
    checked: 'Licences, sizes, DOIs and “no missing values” as stated on each UCI page, checked on 2026-12-04. Class balances are not on the pages: measure them when you load the data.',
    protocol: [
      'Split first, with a recorded seed, before you look at anything: train, validation and a sealed test set.',
      'Compute the baseline on the training set: the mean, or the majority class.',
      'Look at the training data only: types, missing values, the target’s balance.',
      'Fit your own NumPy model, scaled with training statistics; choose everything on validation.',
      'Open the test set once, report the right metrics against the baseline, and write down when you opened it.',
    ],
  },
  guardian: W1_GUARDIAN,
  tablets: GUARDIAN_TABLETS,
  ledger: GUARDIAN_LEDGER,
  oral: {
    intro: 'The explain criterion is twenty minutes in English, without notes, on how a model learns. Say each block’s sentence first; then give the whole, and record it once.',
    minutes: 20,
    blocks: [
      { id: 'transformations', title: 'Matrices as transformations', oneLine: 'A model’s first move is a matrix: it turns each input into a new vector, and Xw is that turn applied to every example at once.', covers: ['A matrix as a function that stretches, rotates and projects', 'Xw + b for n examples in one product, and the shapes', 'The dot product as similarity'] },
      { id: 'descent', title: 'Gradients and descent', oneLine: 'The gradient says which way the loss rises fastest; descent takes small steps the other way, and the learning rate decides how small.', covers: ['A derivative as a slope, and the chain rule', 'The gradient as a direction', 'The descent loop, a rate too large or too small, and scaling the features'] },
      { id: 'losses', title: 'Where losses come from', oneLine: 'A loss is how unlikely the model finds the data: minimising the negative log-likelihood gives MSE for Gaussian noise and cross-entropy for yes/no.', covers: ['Likelihood and why we take the log', 'MSE from Gaussian noise', 'Cross-entropy from the Bernoulli, and the sigmoid'] },
      { id: 'generalisation', title: 'Why models overfit', oneLine: 'A model can fit its training data better than the world it came from; validation catches it, and a brake like L2 holds it back.', covers: ['Training against validation error as complexity grows', 'The sealed test set, opened once', 'L2 regularisation, and choosing λ on validation'] },
    ],
  },
  tutor: [
    'Act as an examiner, not a teacher: ask one question at a time and wait for my answer.',
    'Never give me the answer. When I am wrong, ask a question that shows me where.',
    'For every choice I state, ask for the number that supports it.',
    'End every topic by asking: “What would change your mind?”',
    'Only at the end, rate me on the five criteria — explain, solve, implement, analyse, justify — as Not yet, Meets the bar or Strong, with one reason each.',
  ],
};

export const PLACE_KIT: PlaceKit = { place: 'w1-guardian', kit: GUARDIAN };
