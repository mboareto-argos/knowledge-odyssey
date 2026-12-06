import type { PlaceKit, StudyKit } from './schema';
import { camp, campCheck, LA_BRONZE } from './shared';

/**
 * The Great Library: what it builds on from the camp, and seven units from
 * the vector to linear models in matrix form. See
 * docs/proposals/w1-library-adaptive.md (§4, §5).
 */
const LIBRARY: StudyKit = {
  prerequisites: [
    { id: 'ml-basics', label: 'Machine Learning basics', sources: [campCheck('framing'), camp('activeReview')] },
    { id: 'loop', label: 'The learning loop', sources: [campCheck('loop'), camp('explainWithoutNotes')] },
    { id: 'python', label: 'Python, NumPy and Jupyter', sources: [campCheck('env'), camp('activeReview')] },
    { id: 'english', label: 'Technical reading in English', sources: [{ kind: 'skill', skill: 'technical-reading', level: 'silver' }, campCheck('glossary'), camp('englishPractice')] },
  ],
  units: [
    {
      id: 'vectors-as-data',
      title: 'Vectors as data',
      text: 'One example is a vector of features: a house is [size, rooms, age]. Add and scale vectors, measure a vector’s length (its norm) and the distance between two examples. The Learning Loop’s single input, size, becomes one entry of a vector with many features.',
      step: 'guidedExercise',
      intro: true,
      needs: ['ml-basics'],
      skimWith: LA_BRONZE,
      reinforce: 'Before the operations, take two of your camp problems: list their features and target, and write one example of each as a vector.',
    },
    {
      id: 'combining-vectors',
      title: 'Combining vectors',
      text: 'Linear combinations, span and basis: every vector of the plane is a mix of two basis vectors. This is what lets you read a matrix by where it sends the basis.',
      step: 'guidedExercise',
      intro: true,
      needs: [],
      skimWith: LA_BRONZE,
    },
    {
      id: 'dot-product',
      title: 'The dot product',
      text: 'Algebraically, a sum of products; geometrically, how much two vectors point the same way. It gives similarity and projection — and a prediction: the camp’s time = w × size + b becomes ŷ = w·x + b.',
      step: 'guidedExercise',
      needs: ['loop'],
      skimWith: LA_BRONZE,
      reinforce: 'Rebuild the camp’s loss with vectors: for its six examples, write the errors e = ŷ − y as one vector and compute MSE = e·e / n by hand.',
      stretch: 'Project one vector onto another by hand, and explain why the projection is the closest point on that line.',
    },
    {
      id: 'matrices-as-tables',
      title: 'Matrices as tables',
      text: 'A dataset is a matrix X with one row per example and one column per feature, and Xw gives every prediction at once. Write it with loops first, then as one NumPy expression.',
      step: 'independentExercise',
      needs: ['python'],
      setupHelp: 'w1-camp',
      reinforce: 'First get the camp’s validation cell running again; then multiply a 3×2 matrix by a vector in plain Python before you reach for NumPy.',
      stretch: 'Time the loop and the NumPy versions on a 10,000 × 50 matrix, and explain the difference.',
    },
    {
      id: 'transformations',
      title: 'Matrices as transformations',
      text: 'The columns of a matrix are where the basis vectors land. Plot a 2D grid under a rotation, a shear and a projection — and predict each picture before you plot it.',
      step: 'independentExercise',
      needs: [],
    },
    {
      id: 'composition',
      title: 'Composition, inverse and determinant',
      text: 'A product of matrices is one transformation after another, so order matters. The transpose swaps rows and columns, the inverse undoes a transformation, and the determinant is how much it scales area — zero when it squashes the plane flat.',
      step: 'guidedExercise',
      needs: [],
    },
    {
      id: 'linear-models',
      title: 'Linear models in matrix form',
      text: 'Write the camp’s model for all six examples at once: ŷ = Xw + b and MSE = ‖Xw + b − y‖² / n, and check that NumPy gives the loop’s numbers. This is the form the observatory differentiates next.',
      step: 'independentExercise',
      needs: ['loop', 'ml-basics'],
      reinforce: 'Start from one example: write its prediction and squared error, then stack the six rows into X and watch the same numbers appear.',
      stretch: 'With b fixed at 20, solve the camp data in closed form, w = xᵀ(y − b) / xᵀx, and compare it with the optimiser’s 11 tries.',
    },
    {
      id: 'reading-maths',
      title: 'Reading the maths in English',
      text: 'MML section 2.7 is written in mathematical English: definitions, notation and short proofs. Read it slowly, add the new terms to your glossary, and summarise it in your own words.',
      step: 'englishPractice',
      needs: ['english'],
      reinforce: 'Add ten linear-algebra terms to your glossary first — vector, scalar, span, basis, linear map, transpose, inverse, determinant, projection, orthogonal — each with your own definition and an example sentence.',
      stretch: 'After the 150-word summary, explain one paragraph of section 2.7 to a non-specialist in 80 words.',
    },
  ],
  warmup: {
    intro: 'Five quick questions, on paper, before you open a book. Check each answer honestly. If all five are right, the first units are yours to skim today.',
    questions: [
      { q: 'What is the dot product of (2, 3) and (4, −1)?', a: '2·4 + 3·(−1) = 5.' },
      { q: 'What is A·x for A = [[1, 2], [0, 1]] and x = (3, 1)?', a: '(1·3 + 2·1, 0·3 + 1·1) = (5, 1).' },
      { q: 'What is the transpose of [[1, 2, 3], [4, 5, 6]]?', a: '[[1, 4], [2, 5], [3, 6]] — rows become columns.' },
      { q: 'What is the determinant of [[3, 1], [2, 4]]?', a: '3·4 − 1·2 = 10: the matrix scales areas by 10.' },
      { q: 'What does [[0, −1], [1, 0]] do to the plane?', a: 'It rotates it a quarter turn (90°) anticlockwise: (1, 0) goes to (0, 1), and (0, 1) to (−1, 0).' },
    ],
  },
};

export const PLACE_KIT: PlaceKit = { place: 'w1-library', kit: LIBRARY };
