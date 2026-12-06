import { STONES_DATA } from '../stonesData.data';
import type { PlaceKit, StudyKit } from './schema';
import { CALC_SILVER, camp, campCheck, CC_BY, cottage, cottageCheck, LA_GOLD, LA_SILVER, library, libraryCheck, ML_BRONZE, observatoryCheck, PROB_BRONZE } from './shared';

/**
 * The Standing Stones (ADR 0021, docs/proposals/w1-stones-adaptive.md): k-means
 * from scratch on unlabelled data, and reading its groups without inventing
 * meaning. Nothing here depends on the yard.
 */
const STONES: StudyKit = {
  prerequisites: [
    { id: 'framing', label: 'Framing a problem', sources: [campCheck('framing'), { kind: 'skill', ...ML_BRONZE }, camp('activeReview')] },
    { id: 'vectors', label: 'Vectors, distances and similarity', sources: [libraryCheck('similarity'), { kind: 'skill', ...LA_SILVER }] },
    { id: 'describe', label: 'Describing data', sources: [cottageCheck('describe'), { kind: 'skill', ...PROB_BRONZE }, cottage('guidedExercise')] },
    { id: 'descent', label: 'Gradient descent', sources: [observatoryCheck('descent'), { kind: 'skill', ...CALC_SILVER }] },
    { id: 'english', label: 'Technical English', sources: [libraryCheck('math-reading'), campCheck('glossary'), library('englishPractice'), camp('englishPractice')] },
  ],
  units: [
    {
      id: 'no-answers',
      title: 'No answers to learn from',
      text: 'At the camp you sorted cards into supervised and unsupervised. Here there is no label at all: only the inputs. Clustering proposes groups of examples that lie close together, and a proposal is a hypothesis about the data, not an answer. Nobody can tell you the groups are right; you can only show they are useful, stable, and honest about what they miss.',
      step: 'activeReview',
      intro: true,
      needs: ['framing'],
      stretch: 'Name a problem from your own work where you have no labels, and say what a useful group would let you do that you cannot do now.',
    },
    {
      id: 'pebbles-as-vectors',
      title: 'Pebbles as vectors',
      text: 'Each example is a vector of features, and how alike two examples are is the distance between their vectors. Two customers spend (12, 3) and (4, 9) thousand on fresh food and milk: the Euclidean distance is √((12 − 4)² + (3 − 9)²) = √(64 + 36) = 10. In NumPy, the distances from every point to every centre come from one broadcast: np.linalg.norm(X[:, None, :] − C[None, :, :], axis=2) has shape (n, k).',
      step: 'activeReview',
      needs: ['vectors'],
      skimWith: LA_GOLD,
      reinforce: 'First compute by hand the distance between (1, 2) and (4, 6), then write it as np.linalg.norm(a − b) and check you get 5.',
      stretch: 'Write the squared distances without the (n, k, d) array, from ‖x‖² − 2x·c + ‖c‖², and compare the memory both use on 100,000 points.',
    },
    {
      id: 'scale',
      title: 'Scale decides the distance',
      text: 'A distance adds the features’ differences, so the feature with the largest numbers decides it. Spending in euros (0 to 100,000) swamps a count of visits (0 to 10). Standardise each feature first, z = (x − μ) / σ, so each counts in standard deviations. With whose statistics? The data you cluster, computed once and kept: a new point is scaled with the same μ and σ before it is assigned. A strongly skewed feature (most customers spend little, a few spend a lot) is often logged first, log(1 + x), then standardised.',
      step: 'activeReview',
      needs: ['describe'],
      skimWith: PROB_BRONZE,
      reinforce: 'Standardise four values by hand: 2, 4, 4 and 6. The mean is 4 and the standard deviation (dividing by n, as np.std does) is √2 ≈ 1.41, so the z-scores are −1.41, 0, 0 and 1.41.',
    },
    {
      id: 'assign-move',
      title: 'Assign, then move',
      text: 'K-means (Lloyd’s algorithm) repeats two steps. Assign: each point goes to its nearest centre. Move: each centre goes to the mean of its points. Six pebbles on a line, 1, 2, 3, 8, 9 and 10, with centres starting at 1 and 4. Assign: {1, 2} and {3, 8, 9, 10}. Move: 1.5 and 7.5. Assign: {1, 2, 3} and {8, 9, 10}. Move: 2 and 9. Assign again: nothing changes, so it has converged. Before each step, predict which points will change side.',
      step: 'activeReview',
      needs: ['vectors'],
      reinforce: 'First find the mean of (1, 2), (3, 4) and (5, 0) by hand, (3, 2), and say why the mean is the point that minimises the summed squared distance to them.',
      stretch: 'Run the same six pebbles from centres 1 and 2, and from 9 and 10: do they reach the same groups?',
    },
    {
      id: 'inertia-restarts',
      title: 'Inertia and restarts',
      text: 'The inertia is the summed squared distance from each point to its centre, Σ‖xᵢ − c(i)‖². On the six pebbles, measured after every assign and every move, it goes 79, 29.5, 11.5 and 4. It can never rise: assigning to the nearest centre can only shorten each distance, and moving a centre to the mean is the best place for it. So k-means always stops, but where it stops depends on the start: a local minimum, not the best one. Run it from several starts and keep the lowest inertia. Spreading the first centres apart (k-means++) helps; it is still a heuristic.',
      step: 'activeReview',
      needs: ['vectors'],
      reinforce: 'First compute the inertia of the six pebbles with centres 1.5 and 7.5 and the groups {1, 2} and {3, 8, 9, 10}: 0.25 + 0.25 + 20.25 + 0.25 + 2.25 + 6.25 = 29.5.',
      stretch: 'Show that k-means is coordinate descent on the inertia: the assignment minimises it over the groups with the centres fixed, the move minimises it over the centres with the groups fixed. Why can this not get stuck in a cycle?',
    },
    {
      id: 'choosing-k',
      title: 'Choosing K',
      text: 'K is yours to choose, and the inertia cannot choose it: it always falls as K rises, and reaches 0 when every point is its own group. Plot it against K and look for an elbow, where adding a group stops paying. The silhouette of a point is s = (b − a) / max(a, b), where a is its mean distance to its own group and b to the nearest other group: with a = 2 and b = 6, s ≈ 0.67. The mean silhouette runs from −1 to 1. Neither number decides alone; your argument does, and a K that moves when you change the seed is a warning.',
      step: 'activeReview',
      needs: ['describe'],
      reinforce: 'First compute the silhouette by hand for a point with a = 3 and b = 4 (0.25), and one with a = 4 and b = 3 (−0.25): what does the sign say?',
      stretch: 'Compute the silhouette of every point in NumPy from the distance matrix, and match sklearn.metrics.silhouette_score.',
    },
    {
      id: 'reading',
      title: 'Reading the groups',
      text: 'Read a group by its feature means, in the original units, before you give it a name; and keep the name as a hypothesis. K-means draws straight boundaries halfway between centres, so it fails on rings and moons, on groups of very different sizes or spreads, and outliers pull the centres. A group is not a category: when a hidden label exists, compare them and explain the difference without forcing a match. Then say what your groups cannot tell you.',
      step: 'explainWithoutNotes',
      needs: ['framing'],
      reinforce: 'First take the camp’s framing again: the inputs, and what nobody labelled. Then read two made-up group means and say what you would want to check before naming them.',
      stretch: 'Run DBSCAN (from scikit-learn) on the two rings where k-means failed, and explain in a paragraph why a density-based method sees them.',
    },
  ],
  warmup: {
    intro: 'Four quick questions, on paper, before the stones. Check each answer honestly. If all four are right, the unit on scale is yours to skim today.',
    questions: [
      { q: 'What is the Euclidean distance between (1, 2) and (4, 6)?', a: '√(3² + 4²) = 5.' },
      { q: 'Heights have a mean of 170 cm and a standard deviation of 10 cm. What is the z-score of 185 cm?', a: '(185 − 170) / 10 = 1.5.' },
      { q: 'Two features, unscaled: yearly income in euros (0 to 100,000) and age in years (18 to 90). Which one decides the Euclidean distance between two people?', a: 'The income: its differences are thousands of times larger, so the age barely counts until both are scaled.' },
      { q: 'What is the mean of the points (1, 2), (3, 4) and (5, 0)?', a: '(3, 2).' },
    ],
    level: 'bronze',
  },
  datasets: {
    intro: 'Bring your own dataset if it meets the checklist, or take the default: Wholesale customers, for Parts 2 to 4. Part 1 and the failure case use 2D points you generate yourself.',
    criteria: [
      'An open licence stated at the source (CC BY 4.0 or CC0), cited with its DOI.',
      'Between 100 and 20,000 rows, and 3 to 20 numeric features.',
      'A label you can hide: kept out of the clustering, and used only in Part 4.',
      'No missing values, or their handling documented.',
      'No IDs or columns that only repeat another one.',
      'Your NumPy k-means runs in seconds with several restarts.',
    ],
    items: [
      { name: 'Wholesale customers', role: 'Default for Parts 2 to 4', rows: 440, features: 6, target: 'Channel and Region, hidden until Part 4', licence: CC_BY, doi: '10.24432/C5030X', url: 'https://archive.ics.uci.edu/dataset/292/wholesale+customers', citation: 'Cardoso, M. (2013). UCI Machine Learning Repository.', note: 'The page lists Channel among the features and Region as the target: leave both out and cluster on the six spending columns. Spending is skewed: try log(1 + x) before standardising.' },
      { name: 'Seeds', role: 'Alternative', rows: 210, features: 7, target: 'variety of wheat (three kinds), hidden', licence: CC_BY, doi: '10.24432/C5H30K', url: 'https://archive.ics.uci.edu/dataset/236/seeds', citation: 'Charytanowicz, M., Niewczas, J., Kulczycki, P., Kowalski, P. and Lukasik, S. (2010). UCI Machine Learning Repository.', note: 'Seven measurements of each kernel. Three known varieties make a fair test of “a group is not a category”.' },
      { name: 'Wine', role: 'Alternative', rows: 178, features: 13, target: 'cultivar (three kinds), hidden', licence: CC_BY, doi: '10.24432/C5PC7J', url: 'https://archive.ics.uci.edu/dataset/109/wine', citation: 'Aeberhard, S. and Forina, M. (1992). UCI Machine Learning Repository.', note: 'Thirteen features on very different scales (proline in the hundreds, hue near 1): without standardising, one feature decides everything.' },
    ],
    checked: 'Licences, sizes and DOIs as stated on each UCI page, checked on 2026-12-04. The Seeds page gives no feature count in its table; its description lists the seven measurements.',
  },
  ring: {
    data: STONES_DATA.ring,
    stations: [
      { id: 'step', label: 'Step', text: 'Three markers on sixty pebbles. Assign: each pebble takes the colour of its nearest marker. Move: each marker goes to the mean of its colour. Then again, until nothing changes.' },
      { id: 'starts', label: 'Starts', text: 'Four ways to place the same three markers. Each runs to the end on its own; compare where they stop.' },
      { id: 'outlier', label: 'Outlier', text: 'One pebble lies far from the rest. Put it on the ring and run the first start again.' },
    ],
    text: {
      predict: 'Before you assign: which pebbles will change colour?',
      never: 'The inertia never rose: an assignment can only shorten each distance, and a move puts each marker at the best place for its pebbles.',
      converged: 'Nothing changed colour: k-means has converged. It cannot go lower from here — which is not the same as the best grouping.',
      starts: 'Every start stops, but not in the same place: k-means finds a local minimum. So run it from several starts and keep the lowest inertia. Spreading the first markers apart (k-means++) helps, without a guarantee.',
      outlier: 'The mean listens to every pebble, so a single far one pulls its marker away from its group. Look for outliers before you cluster, and say what you did with them.',
    },
    reference: { title: 'Google for Developers — Clustering', url: 'https://developers.google.com/machine-learning/clustering', kind: 'course', note: 'The official short course: what clustering is for, preparing and scaling features, k-means and its limits.' },
  },
  lens: {
    scale: STONES_DATA.scale,
    chooseK: { points: STONES_DATA.ring.points, centres: STONES_DATA.chooseK.centres },
    rings: STONES_DATA.rings,
    stations: [
      { id: 'scale', label: 'Scale', text: 'Fifty stones, measured in height (cm) and weathering (0 to 1). Ask for two groups, in raw units and standardised.' },
      { id: 'k', label: 'Choose K', text: 'The Sorting Ring’s sixty pebbles, grouped with K from 1 to 8. Read the inertia and the silhouette, then argue for a K.' },
      { id: 'shapes', label: 'Shapes and names', text: 'Two rings, one inside the other. Ask k-means for two groups, then reveal what nobody told it.' },
    ],
    text: {
      raw: 'In raw units a difference of 100 cm swamps any difference in weathering: height decides the groups alone.',
      standard: 'Standardised, each feature counts in standard deviations, and the worn and the fresh stones appear. Whose mean and spread? Those of the stones you group, kept to scale any new one.',
      k: 'The inertia only falls as K rises, so it cannot choose K alone: look for where adding a group stops paying. The silhouette is highest where groups are tight and apart. Neither knows what a group means: that argument is yours.',
      shapes: 'K-means draws a straight boundary halfway between two markers, so it cuts both rings in half. By its own measure it did well; its groups are just not the rings.',
      reveal: 'These are the rings. Methods based on density, such as DBSCAN, follow shapes like these; k-means cannot. A group is a hypothesis: read its means before you name it.',
    },
    reference: { title: 'scikit-learn User Guide — Clustering', url: 'https://scikit-learn.org/stable/modules/clustering.html', kind: 'docs', note: 'Its first figure runs ten algorithms on the same shapes, rings included: see where k-means fails and density-based methods do not.' },
  },
  tutor: [
    'Lead me through each step instead of giving it to me, and never hand me finished code: review the code I write.',
    'Before every run, ask me to predict what will happen: “Which points will move?”',
    'Never suggest scikit-learn for k-means itself: NumPy only. scikit-learn is allowed only to check my results.',
    'Ask me for an argument for every choice of feature and of K.',
    'Never let me name a group before I have read its feature means.',
    'With every conclusion, ask me for one limitation.',
  ],
};

export const PLACE_KIT: PlaceKit = { place: 'w1-stones', kit: STONES };
