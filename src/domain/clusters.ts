import { mulberry32, normal } from './stats';

/**
 * Clustering at the Standing Stones (ADR 0021, docs/proposals/w1-stones-adaptive.md
 * §8). Pure functions. The room only evaluates: it assigns each pebble to its
 * nearest marker and sums the inertia, the equivalent of `predict`. Lloyd's
 * algorithm itself runs only in the generator (scripts/stones-data.ts) and the
 * tests, never in the game: it is what the learner writes.
 */

export type Vec = readonly number[];

export const sqDist = (a: Vec, b: Vec): number => a.reduce((s, x, i) => s + (x - b[i]!) ** 2, 0);
export const dist = (a: Vec, b: Vec): number => Math.sqrt(sqDist(a, b));

/** The index of each point's nearest centre; a tie goes to the lower index. */
export function assign(points: readonly Vec[], centres: readonly Vec[]): number[] {
  return points.map((p) => {
    let best = 0;
    let bd = Infinity;
    centres.forEach((c, k) => {
      const d = sqDist(p, c);
      if (d < bd) [best, bd] = [k, d];
    });
    return best;
  });
}

/** Σ‖xᵢ − c(i)‖²: the summed squared distance from each point to its own centre. */
export const inertia = (points: readonly Vec[], centres: readonly Vec[], labels: readonly number[]): number =>
  points.reduce((s, p, i) => s + sqDist(p, centres[labels[i]!]!), 0);

/** Each group's mean; a group left empty keeps its centre where it was. */
export function means(points: readonly Vec[], labels: readonly number[], previous: readonly Vec[]): number[][] {
  const dim = previous[0]!.length;
  const sum = previous.map(() => new Array<number>(dim).fill(0));
  const n = previous.map(() => 0);
  points.forEach((p, i) => {
    const k = labels[i]!;
    n[k]!++;
    p.forEach((x, j) => (sum[k]![j]! += x));
  });
  return sum.map((s, k) => (n[k] ? s.map((x) => x / n[k]!) : [...previous[k]!]));
}

export const sameLabels = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Lloyd's algorithm from given centres: the centres after every move, the
 * first being the start. It stops when an assignment changes nothing, so the
 * last two entries give the same groups.
 */
export function lloyd(points: readonly Vec[], init: readonly Vec[], maxMoves = 100): number[][][] {
  const path: number[][][] = [init.map((c) => [...c])];
  let labels = assign(points, path[0]!);
  for (let m = 0; m < maxMoves; m++) {
    path.push(means(points, labels, path.at(-1)!));
    const next = assign(points, path.at(-1)!);
    if (sameLabels(next, labels)) break;
    labels = next;
  }
  return path;
}

/** The groups and the inertia where a path ends. */
export function finalOf(points: readonly Vec[], path: readonly (readonly Vec[])[]): { labels: number[]; inertia: number } {
  const c = path.at(-1)!;
  const labels = assign(points, c);
  return { labels, inertia: inertia(points, c, labels) };
}

/**
 * The mean silhouette: for each point, (b − a) / max(a, b), with a its mean
 * distance to the rest of its group and b to the nearest other group. A point
 * alone in its group scores 0, as in scikit-learn. Undefined (null) for one group.
 */
export function silhouette(points: readonly Vec[], labels: readonly number[]): number | null {
  const ks = [...new Set(labels)];
  if (ks.length < 2) return null;
  const size = new Map(ks.map((k) => [k, labels.filter((l) => l === k).length]));
  let total = 0;
  points.forEach((p, i) => {
    const own = labels[i]!;
    if (size.get(own) === 1) return;
    const sums = new Map(ks.map((k) => [k, 0]));
    points.forEach((q, j) => {
      if (j !== i) sums.set(labels[j]!, sums.get(labels[j]!)! + dist(p, q));
    });
    const a = sums.get(own)! / (size.get(own)! - 1);
    const b = Math.min(...ks.filter((k) => k !== own).map((k) => sums.get(k)! / size.get(k)!));
    total += (b - a) / Math.max(a, b);
  });
  return total / points.length;
}

export interface Scaling {
  readonly mean: number[];
  /** The standard deviation dividing by n, as np.std and StandardScaler. */
  readonly sd: number[];
}

export function scalingOf(points: readonly Vec[]): Scaling {
  const d = points[0]!.length;
  const mean = Array.from({ length: d }, (_, j) => points.reduce((s, p) => s + p[j]!, 0) / points.length);
  const sd = mean.map((m, j) => Math.sqrt(points.reduce((s, p) => s + (p[j]! - m) ** 2, 0) / points.length));
  return { mean, sd };
}

/** z = (x − μ) / σ, feature by feature, with the given statistics. */
export const standardise = (points: readonly Vec[], s: Scaling): number[][] => points.map((p) => p.map((x, j) => (x - s.mean[j]!) / s.sd[j]!));

/** The best of several Lloyd runs, each started from k distinct points drawn with the seed. */
export function bestOf(points: readonly Vec[], k: number, restarts: number, seed: number): number[][] {
  const rng = mulberry32(seed);
  let best: { c: number[][]; inertia: number } | null = null;
  for (let r = 0; r < restarts; r++) {
    const picked = new Set<number>();
    while (picked.size < k) picked.add(Math.floor(rng() * points.length));
    const path = lloyd(points, [...picked].map((i) => points[i]!));
    const f = finalOf(points, path);
    if (!best || f.inertia < best.inertia - 1e-9) best = { c: path.at(-1)!, inertia: f.inertia };
  }
  return best!.c;
}

// ─── The generator ─────────────────────────────────────────────────────────

export interface StonesConfig {
  readonly seed: number;
  /** The three groups of the Sorting Ring: centre, spread (σ) and size. */
  readonly groups: readonly { readonly centre: readonly [number, number]; readonly sd: number; readonly n: number }[];
  readonly outlier: readonly [number, number];
  readonly restarts: number;
  readonly maxK: number;
}

export interface Start {
  readonly id: string;
  readonly label: string;
  /** The centres after every move, from the start; without and with the outlier. */
  readonly path: number[][][];
  readonly pathOutlier: number[][][];
}

export interface StonesData {
  readonly seed: number;
  readonly ring: { readonly points: number[][]; readonly outlier: number[]; readonly starts: Start[] };
  /** The best centres for each K from 1, on the Sorting Ring's pebbles. */
  readonly chooseK: { readonly centres: number[][][] };
  /** Stones measured in height (cm) and weathering (0–1), and the K = 2 centres in raw and standardised units. */
  readonly scale: { readonly points: number[][]; readonly scaling: Scaling; readonly raw: number[][]; readonly standard: number[][] };
  /** Two rings: their points, which ring each is on (hidden until revealed), and the K = 2 centres. */
  readonly rings: { readonly points: number[][]; readonly labels: number[]; readonly centres: number[][] };
}

const r3 = (x: number) => Math.round(x * 1000) / 1000;
const r4 = (x: number) => Math.round(x * 10000) / 10000;
const round = (ps: readonly Vec[], f = r3) => ps.map((p) => p.map(f));
const roundPath = (path: readonly (readonly Vec[])[]) => path.map((c) => round(c, r4));

/** Farthest-first: a seeded first pebble, then each next one the farthest from those picked (the idea behind k-means++, without its randomness). */
function farthestFirst(points: readonly Vec[], k: number, first: number): number[][] {
  const out = [[...points[first]!]];
  while (out.length < k) {
    let best = 0;
    let bd = -1;
    points.forEach((p, i) => {
      const d = Math.min(...out.map((c) => sqDist(p, c)));
      if (d > bd) [best, bd] = [i, d];
    });
    out.push([...points[best]!]);
  }
  return out;
}

/** Draw every set once from the seed, and run Lloyd where the room shows its result. */
export function generateStones(c: StonesConfig): StonesData {
  const rng = mulberry32(c.seed);
  const clip = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

  // The Sorting Ring: three groups with different spreads.
  const points = round(c.groups.flatMap((g) => Array.from({ length: g.n }, () => [clip(normal(rng, g.centre[0], g.sd), 0.2, 9.8), clip(normal(rng, g.centre[1], g.sd), 0.2, 9.8)])));
  const [a, b, cc] = c.groups.map((g) => g.centre) as [readonly [number, number], readonly [number, number], readonly [number, number]];
  const random = new Set<number>();
  while (random.size < 3) random.add(Math.floor(rng() * points.length));
  const inits: { id: string; label: string; init: number[][] }[] = [
    { id: 'one-each', label: 'One in each group', init: [[a[0] + 0.8, a[1] - 0.9], [b[0] - 0.9, b[1] - 0.6], [cc[0] + 0.7, cc[1] + 0.9]] },
    { id: 'random', label: 'Three pebbles at random', init: [...random].map((i) => [...points[i]!]) },
    { id: 'spread', label: 'Spread apart (farthest first)', init: farthestFirst(points, 3, Math.floor(rng() * points.length)) },
    { id: 'crowded', label: 'Two in one group', init: [[a[0] - 0.6, a[1]], [a[0] + 0.6, a[1]], [(b[0] + cc[0]) / 2, (b[1] + cc[1]) / 2]] },
  ];
  const withOutlier = [...points, [...c.outlier]];
  const starts: Start[] = inits.map((s) => ({ id: s.id, label: s.label, path: roundPath(lloyd(points, s.init)), pathOutlier: roundPath(lloyd(withOutlier, s.init)) }));

  // Choosing K, on the same pebbles.
  const chooseK = { centres: Array.from({ length: c.maxK }, (_, i) => round(bestOf(points, i + 1, c.restarts, c.seed + i + 1), r4)) };

  // Scale: height decides in raw units; weathering, once both are standardised.
  const scalePts = round(
    Array.from({ length: 50 }, (_, i) => {
      const worn = i % 2 === 1;
      return [60 + 180 * rng(), clip(normal(rng, worn ? 0.74 : 0.22, 0.07), 0, 1)];
    }),
  );
  const scaling = scalingOf(scalePts);
  const z = standardise(scalePts, scaling);
  const scale = {
    points: scalePts,
    scaling: { mean: scaling.mean.map(r4), sd: scaling.sd.map(r4) },
    raw: round(bestOf(scalePts, 2, c.restarts, c.seed + 101), r4),
    standard: round(bestOf(z, 2, c.restarts, c.seed + 102), r4),
  };

  // Two rings around one centre.
  const ringPts: number[][] = [];
  const ringLabels: number[] = [];
  for (const [label, radius, n] of [
    [0, 1.4, 36],
    [1, 3.8, 64],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const t = (2 * Math.PI * (i + rng() * 0.6)) / n;
      const r = radius + normal(rng, 0, 0.22);
      ringPts.push([5 + r * Math.cos(t), 5 + r * Math.sin(t)]);
      ringLabels.push(label);
    }
  }
  const ringsRounded = round(ringPts);
  const rings = { points: ringsRounded, labels: ringLabels, centres: round(bestOf(ringsRounded, 2, c.restarts, c.seed + 201), r4) };

  return { seed: c.seed, ring: { points, outlier: [...c.outlier], starts }, chooseK, scale, rings };
}

// ─── What the room reads ───────────────────────────────────────────────────

/**
 * One half-step of a path: h = 0 shows the markers alone; odd h assigns to
 * the markers of move (h − 1) / 2; even h moves them, keeping the colours of
 * the assignment before. The last half-step is the assignment that changed
 * nothing.
 */
export interface HalfStep {
  readonly centres: readonly Vec[];
  readonly labels: readonly number[] | null;
  readonly inertia: number | null;
  /** Pebbles that changed colour at this assignment (null on a move or before the first). */
  readonly changed: number | null;
  readonly converged: boolean;
}

export const halfSteps = (path: readonly (readonly Vec[])[]): number => 2 * path.length;

export function halfStep(points: readonly Vec[], path: readonly (readonly Vec[])[], h: number): HalfStep {
  const at = Math.max(0, Math.min(h, halfSteps(path) - 1));
  if (at === 0) return { centres: path[0]!, labels: null, inertia: null, changed: null, converged: false };
  const i = (at - 1) >> 1;
  const labels = assign(points, path[i]!);
  if (at % 2 === 1) {
    const before = i > 0 ? assign(points, path[i - 1]!) : null;
    const changed = before ? labels.filter((l, j) => l !== before[j]).length : null;
    return { centres: path[i]!, labels, inertia: inertia(points, path[i]!, labels), changed, converged: i === path.length - 1 };
  }
  return { centres: path[i + 1]!, labels, inertia: inertia(points, path[i + 1]!, labels), changed: null, converged: false };
}

/** How many points of each true group fall in each found group: rows are true groups. */
export function crossTab(truth: readonly number[], found: readonly number[], k: number): number[][] {
  const kt = Math.max(...truth) + 1;
  const t = Array.from({ length: kt }, () => new Array<number>(k).fill(0));
  truth.forEach((g, i) => t[g]![found[i]!]!++);
  return t;
}
