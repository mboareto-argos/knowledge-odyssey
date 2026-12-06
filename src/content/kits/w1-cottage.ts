import type { PlaceKit, StudyKit } from './schema';
import { CALC_BRONZE, camp, campCheck, library, libraryCheck, observatory, observatoryCheck, PROB_BRONZE } from './shared';

/**
 * The Cartographer's Cottage (ADR 0018, docs/proposals/w1-cottage-adaptive.md
 * §3, §6.1 and §7.2). It opens after the library alone, so it may come before
 * or after the observatory: without a sign from there, U6 and U7 stay core,
 * and their text carries the little calculus they need.
 */
const COTTAGE: StudyKit = {
  prerequisites: [
    { id: 'loop', label: 'The learning loop', sources: [campCheck('loop'), camp('explainWithoutNotes')] },
    { id: 'framing', label: 'Framing a problem', sources: [campCheck('framing'), camp('activeReview')] },
    { id: 'numpy', label: 'NumPy and vectorised code', sources: [libraryCheck('numpy'), library('independentExercise')] },
    { id: 'derivatives', label: 'Derivatives', sources: [{ kind: 'skill', ...CALC_BRONZE }, observatoryCheck('derivatives'), observatory('guidedExercise')] },
    { id: 'loss-gradients', label: 'Gradients of MSE and cross-entropy', sources: [observatoryCheck('loss-gradients'), observatory('guidedExercise')] },
    {
      id: 'english',
      label: 'Technical English',
      sources: [observatoryCheck('speaking'), libraryCheck('math-reading'), campCheck('glossary'), observatory('englishPractice'), library('englishPractice'), camp('englishPractice')],
    },
  ],
  units: [
    {
      id: 'describing',
      title: 'Describing a scatter of readings',
      text: 'The Cartographer chained the span of the river bridge twelve times: 41.8, 42.1, 41.9, 42.3, 42.0, 41.7, 42.2, 42.0, 41.9, 42.1, 42.0 and 48.0 metres. One reading was copied wrong. The mean is 42.5, but the median is 42.0. The sample standard deviation is 1.74, and without the misread it is 0.17. Compute each by hand and say which summary you would put on the map, and why.',
      step: 'guidedExercise',
      intro: true,
      needs: [],
      skimWith: PROB_BRONZE,
      stretch: 'Find a dataset from your own work with a long tail (response times, order values) and report the mean, the median and the 95th percentile. Say which one a dashboard should show.',
    },
    {
      id: 'chance',
      title: 'Chance: events and the rules',
      text: 'An event is a set of outcomes. The rules you will use: P(not A) = 1 − P(A); P(A or B) = P(A) + P(B) − P(A and B); P(A and B) = P(A) · P(B | A). A and B are independent when P(B | A) = P(B). Two fair coins: the chance of at least one head is 1 − 1/4 = 3/4.',
      step: 'guidedExercise',
      intro: true,
      needs: [],
      skimWith: PROB_BRONZE,
    },
    {
      id: 'bayes',
      title: 'A clue changes the odds: Bayes',
      text: 'A model flags fraudulent transactions. 2% are fraud. It flags 90% of fraud and 5% of honest ones. A transaction is flagged: how likely is fraud? Count it out of 1,000: 18 fraud flagged, 49 honest flagged, so 18 / 67 ≈ 26.9%. Bayes’ rule says the same: P(fraud | flag) = P(flag | fraud) · P(fraud) / P(flag). P(flag | fraud) is the model’s recall; P(fraud | flag) is its precision. They are not the same number.',
      step: 'guidedExercise',
      needs: ['framing'],
      reinforce: 'First frame the fraud model as at the camp: the input, the label, and what a flag means. Then fill the four counts (flagged or not, fraud or not) out of 1,000.',
      stretch: 'Find the base rate at which a flag means fraud more often than not (with 90% and 5% it is about 5.3%), and explain why rare classes make precision hard.',
    },
    {
      id: 'random-variables',
      title: 'Random variables: expectation and variance',
      text: 'A random variable gives a number to each outcome. A yes/no label is a Bernoulli variable: 1 with probability p, so its mean is p and its variance is p(1 − p). A measurement error is often a Gaussian: centred on μ, with about 68% within one σ, 95% within two and 99.7% within three. Expectation is linear, E[aX + b] = a E[X] + b, and Var[X] = E[X²] − E[X]². The camp’s MSE is an expectation too: the mean squared error over the examples.',
      step: 'guidedExercise',
      needs: ['loop'],
      reinforce: 'First redo the camp loop in one line each (data, model, loss, optimiser). Then, with b = 20, compute the six camp errors at w = 1.5 — they are −1, 1, −1, 1, −1, 1 — and their mean (0) and variance (1).',
      stretch: 'Show that Var[X] = E[X²] − E[X]² from the definition. Then use it on an estimator θ̂ of a fixed number θ (like the true span): its mean squared error is E[(θ̂ − θ)²] = (E[θ̂] − θ)² + Var[θ̂], bias squared plus variance, exactly. For a model predicting a noisy target y = f(x) + ε, a third term appears: the noise variance σ², which no model can remove.',
    },
    {
      id: 'samples',
      title: 'Samples and the standard error',
      text: 'The bridge has one true span, the population’s mean. Model one reading as X ~ Normal(μ = 42, σ = 0.2): a standard deviation of 0.2 m, a variance of σ² = 0.04. Each set of readings is a sample, and its mean is itself a random variable. The mean of n readings spreads with σ / √n: 0.2 for one, 0.1 for four, 0.05 for sixteen, 0.025 for sixty-four. Simulate it in NumPy — rng.normal(loc=42, scale=0.2, size=(2000, n)), where scale is σ, not σ² — take each row’s mean, and compare their spread with σ / √n. Three different things go by “error” or “bias” here. Random variability: the spread of an estimate from sample to sample, the standard error, which more readings shrink. An estimator’s bias: a rule that is off on average however many samples you take — the variance that divides by n comes out too small by a factor (n − 1)/n. Sampling bias: readings that do not represent the population — a chain measured only on dry days. More readings fix only the first.',
      step: 'guidedExercise',
      needs: ['numpy'],
      reinforce: 'Write the loop version first (one sample at a time, with random.gauss), check one sample mean by hand, then replace it with rng.normal(loc=42, scale=0.2, size=(2000, n)).mean(axis=1).',
      stretch: 'Repeat with a skewed population (an exponential): the sample means still become Gaussian as n grows. Plot it, and name the theorem.',
    },
    {
      id: 'likelihood',
      title: 'The most likely value: maximum likelihood',
      text: 'Assume each reading is the true span plus Gaussian error. For a guess μ, the likelihood is how probable the readings are under it, and its log turns the product into a sum: ℓ(μ) = −(n/2) log(2πσ²) − Σ(xᵢ − μ)² / (2σ²). Set dℓ/dμ = 0 and μ comes out as the mean: 42.0 for the eleven good readings. The most likely σ² divides by n (0.027), not by n − 1 (0.030). Probability fixes the model and asks about data; likelihood fixes the data and compares models. (New to derivatives? You only need d/dμ (x − μ)² = −2(x − μ).)',
      step: 'guidedExercise',
      needs: ['derivatives'],
      reinforce: 'First plot ℓ(μ) for the eleven readings at μ = 41.8, 41.9, …, 42.2 with σ = 0.2 held fixed, and find the peak by eye.',
      stretch: 'Derive the MLE of σ² too (Σ(xᵢ − x̄)² / n), and show that it is a biased estimator: on average it is (n − 1)/n · σ², which is why the sample variance divides by n − 1.',
    },
    {
      id: 'losses',
      title: 'Where losses come from',
      text: 'Put the model inside the likelihood. With Gaussian noise, yᵢ = w·xᵢ + b + error, the negative log-likelihood is (n/2) log(2πσ²) + Σ(yᵢ − ŷᵢ)² / (2σ²): for a fixed σ, maximising the likelihood is minimising squared error. On the camp’s data the most likely line is w ≈ 1.483 ms/KB, b ≈ 20.6 ms, the same line the observatory reached by descent, with σ² = MSE ≈ 0.914. With yes/no labels, P(yᵢ) = pᵢ^yᵢ (1 − pᵢ)^(1 − yᵢ), and the negative log-likelihood, averaged, is binary cross-entropy. Each loss is a belief about the noise.',
      step: 'guidedExercise',
      needs: ['loop', 'loss-gradients'],
      reinforce: 'First write P(y) for y = 1 and for y = 0 with p = 0.8, check that pʸ(1 − p)^(1 − y) gives both, then take −log.',
      stretch: 'Add a Gaussian prior on w and show that maximising the posterior (MAP) adds an L2 penalty to the loss: the regularisation you will use at the training yard.',
    },
    {
      id: 'how-sure',
      title: 'How sure can we be?',
      text: 'An accuracy is a mean of yes/no results, so on its own it has a standard error of √(p(1 − p)/n): model A’s 85% on 200 test examples is give or take 2.5 points. Now compare A with model B, 88%, on the same 200 examples. Because the examples are shared, the two scores are not independent — the examples both get right, or both get wrong, say nothing about which is better. Only the disagreements do: A alone is right on 8, B alone on 14. If the two models were equally good, each of those 22 would be a coin flip: about 11 ± 2.3 for B. Fourteen is about 1.3 of those spreads above 11 — easily chance. So this test gives no good evidence that B is better; it does not show they are equal either. With ten times as many examples and the same rates (140 against 80), the gap would be about 4 spreads: convincing. Two more traps: a correlation (the camp’s size and time correlate at 0.999) does not say which causes which, and a sample collected from one kind of user does not speak for the others.',
      step: 'guidedExercise',
      needs: ['framing'],
      reinforce: 'First compute the standard error of a coin’s heads rate after 100 tosses (p = 0.5): 5 points. Then count the disagreements of two models in a 2×2 table: both right, only A, only B, both wrong.',
      stretch: 'Find a published claim that one model beats another (a paper, a model card or a blog) and judge it: the test size, whether the comparison is paired, the spread across runs, and what is left unsaid. (The disagreement count above is the idea behind McNemar’s test, if you want the name.)',
    },
    {
      id: 'listen-tell',
      title: 'Listen, then tell it back',
      text: 'Listening comes before speaking. Watch one lecture in English on probability or likelihood (without subtitles if you can) and note the terms that were new. Then, without a script, explain for two minutes to a colleague the difference between probability and likelihood, using: probability distribution, conditional probability, expected value, variance, sample, population, likelihood, prior, posterior, standard error. Record it and note where you hesitated.',
      step: 'englishPractice',
      needs: ['english'],
      reinforce: 'Add the ten terms to your glossary first, each with your own definition and an example sentence, and say each one aloud.',
      stretch: 'Record a one-minute version for a product manager: what a 26.9% chance of fraud after a flag means, and how sure we are, without the words “posterior” or “likelihood”.',
    },
  ],
  warmup: {
    intro: 'Five quick questions, on paper, before you open a book. Check each answer honestly. If all five are right, the first two units are yours to skim today.',
    questions: [
      { q: 'Readings 2, 3, 3, 4 and 13: what are the mean and the median?', a: 'Mean 5, median 3 — the 13 pulls the mean, not the median.' },
      { q: 'Two fair coins: what is the chance of at least one head?', a: '1 − P(no heads) = 1 − 1/4 = 3/4.' },
      { q: '30% of emails are spam. A filter flags 80% of spam and 10% of the rest. Of 100 emails, how many are flagged, and how many of those are spam?', a: '24 spam + 7 others = 31 flagged; 24 / 31 ≈ 77% are spam.' },
      { q: 'What is the expected value of a fair die?', a: '(1 + 2 + … + 6) / 6 = 3.5.' },
      { q: 'A label is 1 with probability 0.2. What are its mean and its variance?', a: 'Mean 0.2, variance 0.2 · 0.8 = 0.16.' },
    ],
    level: 'bronze',
  },
  tally: {
    readings: [41.8, 42.1, 41.9, 42.3, 42.0, 41.7, 42.2, 42.0, 41.9, 42.1, 42.0],
    misread: 48.0,
    population: { mu: 42, sigma: 0.2 },
    ns: [1, 4, 16, 64],
    samples: 200,
    seed: 22,
    paired: { both: 162, onlyA: 8, onlyB: 14, neither: 16, scale: 10 },
    stations: [
      { id: 'readings', label: 'Readings', text: 'Twelve chainings of the river bridge, one pin each. One reading was copied wrong: switch it on and off, and watch the mean, the median and the spread.' },
      { id: 'samples', label: 'Samples', text: 'Model one reading as X ~ Normal(μ = 42, σ = 0.2): σ is the standard deviation, 0.2 m, so the variance is σ² = 0.04. Pick how many readings go into each sample, n, and draw 200 samples: the board stacks their means.' },
      { id: 'likelihood', label: 'Likelihood', text: 'Fix the readings and compare guesses: for each μ and σ, how probable are these readings under Normal(μ, σ)? The log of that is the log-likelihood ℓ, drawn below with σ held still.' },
    ],
    text: {
      readings: 'One misread moved the mean by half a metre and multiplied the spread by ten. The median did not move.',
      samples: 'Close to σ / √n, not equal: with 200 samples the spread itself wobbles by about 5%.',
      metric: 'This test gives no good evidence that B is better — and no evidence that they are equal.',
      likelihood: 'The Gaussian likelihood is squared error in disguise, so one outlier pulls it — the observatory’s lesson, from the other side.',
      bridge: 'The camp’s line works the same way: its most likely w and b under Gaussian noise are w ≈ 1.483, b ≈ 20.6 — the observatory’s minimum — with σ² = MSE ≈ 0.914.',
    },
    reference: { title: 'Dive into Deep Learning — Probability and Statistics', url: 'https://d2l.ai/chapter_preliminaries/probability.html', kind: 'book', note: 'Sampling, random variables, expectation and variance, with code you can run.' },
  },
  parcels: {
    total: 1000,
    cols: 40,
    base: 0.02,
    recall: 0.9,
    fpr: 0.05,
    bases: [0.001, 0.01, 0.02, 0.05, 0.2, 0.5],
    recalls: [0.7, 0.8, 0.9, 0.99],
    fprs: [0.01, 0.05, 0.1, 0.2],
    guesses: [0.1, 0.25, 0.5, 0.75, 0.9],
    curve: [0.001, 0.02, 0.2, 0.5],
    stations: [
      { id: 'count', label: 'Count', text: 'Each parcel is a transaction: 2% are fraud. A model flags 90% of the fraud and 5% of the honest ones. I mark each parcel; the clue marks some of them. A parcel is flagged: how likely is fraud? Guess first.' },
      { id: 'update', label: 'Update', text: 'How the answer moves with the base rate, and what a second clue adds when the first one’s answer becomes the new prior.' },
    ],
    text: {
      reveal: 'P(fraud | flag) is the model’s precision. P(flag | fraud) is its recall. They are not the same number.',
      assumption: 'If both clues come from the same signal — the same model run twice — they are not independent, and this update overstates the evidence.',
      motto: 'Yesterday’s posterior is today’s prior.',
    },
    reference: { title: 'Google for Developers — Classification: accuracy, recall, precision', url: 'https://developers.google.com/machine-learning/crash-course/classification/accuracy-precision-recall', kind: 'course', note: 'The official crash-course page on the metrics of a yes/no model, and why accuracy misleads on rare classes.' },
  },
};

export const PLACE_KIT: PlaceKit = { place: 'w1-cottage', kit: COTTAGE };
