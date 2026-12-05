import { choose, errorOn, fitAt, mse, type CurveData } from './models';
import { mulberry32, normal } from './stats';

/**
 * The Flawed Ledger's numbers (ADR 0022, docs/proposals/w1-guardian-adaptive.md
 * §8.2): three evaluation reports, each scored as reported — flaws in — and
 * honestly, on synthetic data drawn once by scripts/guardian-data.ts. The room
 * only shows them.
 */

export const FLAWS = ['target-leak', 'scaler-before-split', 'chosen-on-test', 'accuracy-imbalanced', 'random-split-time', 'duplicates'] as const;
export type Flaw = (typeof FLAWS)[number];

type Rng = () => number;

/** Shuffle a copy (Fisher–Yates). */
function shuffled<T>(rng: Rng, xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;

// ─── The leaky clinic ──────────────────────────────────────────────────────

export interface Scaler {
  readonly mean: readonly number[];
  readonly sd: readonly number[];
}
export const scalerOf = (rows: readonly (readonly number[])[]): Scaler => {
  const d = rows[0]!.length;
  const mean = Array.from({ length: d }, (_, j) => rows.reduce((s, r) => s + r[j]!, 0) / rows.length);
  const sd = mean.map((m, j) => Math.sqrt(rows.reduce((s, r) => s + (r[j]! - m) ** 2, 0) / rows.length) || 1);
  return { mean, sd };
};
const scale = (r: readonly number[], s: Scaler): number[] => r.map((x, j) => (x - s.mean[j]!) / s.sd[j]!);
const sigmoid = (z: number): number => 1 / (1 + Math.exp(-z));

/** Logistic regression by full-batch gradient descent on the mean log loss, from zero weights. */
export function fitLogistic(X: readonly (readonly number[])[], y: readonly number[], steps: number, rate: number): { w: number[]; b: number } {
  const d = X[0]!.length;
  const w = new Array<number>(d).fill(0);
  let b = 0;
  for (let t = 0; t < steps; t++) {
    const gw = new Array<number>(d).fill(0);
    let gb = 0;
    X.forEach((x, i) => {
      const e = sigmoid(x.reduce((s, v, j) => s + v * w[j]!, b)) - y[i]!;
      x.forEach((v, j) => (gw[j]! += e * v));
      gb += e;
    });
    for (let j = 0; j < d; j++) w[j]! -= (rate * gw[j]!) / X.length;
    b -= (rate * gb) / X.length;
  }
  return { w, b };
}

export interface ClinicConfig {
  readonly n: number;
  readonly prevalence: number;
  readonly train: number;
  readonly steps: number;
  readonly rate: number;
}
export interface ClinicData {
  readonly n: number;
  readonly positives: number;
  readonly train: number;
  readonly test: number;
  /** Accuracy on the test rows: as reported (leaky column, scaler on all rows), with only the scaler fixed, and honest (both fixed). */
  readonly reported: number;
  readonly scalerFixed: number;
  readonly honest: number;
  /** Always saying “healthy”, on the same test rows. */
  readonly majority: number;
}

export function generateClinic(rng: Rng, c: ClinicConfig): ClinicData {
  const rows = Array.from({ length: c.n }, () => {
    const ill = rng() < c.prevalence ? 1 : 0;
    const age = normal(rng, 52 + 6 * ill, 11);
    const marker = normal(rng, ill ? 1.1 : 0, 1);
    // Recorded after the diagnosis: almost the label itself.
    const treatment = ill ? (rng() < 0.92 ? 1 : 0) : rng() < 0.04 ? 1 : 0;
    return { x: [age, marker, treatment], y: ill };
  });
  const order = shuffled(rng, rows);
  const train = order.slice(0, c.train);
  const test = order.slice(c.train);
  const score = (cols: number[], scaler: Scaler) => {
    const pick = (r: (typeof rows)[number]) => scale(cols.map((j) => r.x[j]!), scaler);
    const fit = fitLogistic(train.map(pick), train.map((r) => r.y), c.steps, c.rate);
    const right = test.filter((r) => (sigmoid(pick(r).reduce((s, v, j) => s + v * fit.w[j]!, fit.b)) >= 0.5 ? 1 : 0) === r.y).length;
    return r4(right / test.length);
  };
  const cols = (rs: typeof rows, js: number[]) => rs.map((r) => js.map((j) => r.x[j]!));
  return {
    n: c.n,
    positives: rows.filter((r) => r.y).length,
    train: train.length,
    test: test.length,
    reported: score([0, 1, 2], scalerOf(cols(rows, [0, 1, 2]))),
    scalerFixed: score([0, 1, 2], scalerOf(cols(train, [0, 1, 2]))),
    honest: score([0, 1], scalerOf(cols(train, [0, 1]))),
    majority: r4(test.filter((r) => !r.y).length / test.length),
  };
}

// ─── The tuned chest ───────────────────────────────────────────────────────

export interface ChestData {
  /** The choice made on the chest, and the one the validation set makes. */
  readonly tuned: { readonly degree: number; readonly lambda: number };
  readonly honestChoice: { readonly degree: number; readonly lambda: number };
  readonly chestSize: number;
  readonly duplicates: number;
  /** Chest MSE as reported (choice on the chest, training points copied in), with only the copies removed, and honest (validation's choice, clean chest). */
  readonly reported: number;
  readonly tunedClean: number;
  readonly honest: number;
  /** The tuned choice on the second chest, which nothing had seen. */
  readonly tunedFresh: number;
}

/** The Curve Bench's data, reported badly: the chest chooses, and three training points are copied into it. */
export function generateChest(d: CurveData, copied: readonly number[]): ChestData {
  const t = choose(d, 'chestA');
  const h = choose(d, 'validation');
  const x = [...d.chestA.x, ...copied.map((i) => d.train.x[i]!)];
  const y = [...d.chestA.y, ...copied.map((i) => d.train.y[i]!)];
  return {
    tuned: { degree: t.degree, lambda: t.lambda },
    honestChoice: { degree: h.degree, lambda: h.lambda },
    chestSize: d.chestA.x.length,
    duplicates: copied.length,
    reported: r4(mse(d.basis, fitAt(d, t.degree, t.lambda), x, y)),
    tunedClean: r4(t.error),
    honest: r4(errorOn(d, 'chestA', h.degree, h.lambda)),
    tunedFresh: r4(errorOn(d, 'chestB', t.degree, t.lambda)),
  };
}

// ─── The quiet fraud ───────────────────────────────────────────────────────

export interface FraudConfig {
  readonly months: number;
  readonly perMonth: number;
  readonly merchants: number;
  /** The months the ring uses its first merchants; after them it moves to new ones. */
  readonly moveAfter: number;
  readonly ringSize: number;
  readonly ringShare: number;
  readonly ringFraud: number;
  readonly baseFraud: number;
  /** A merchant is flagged with at least this many frauds and this fraud rate in training. */
  readonly minFrauds: number;
  readonly minRate: number;
  readonly trainShare: number;
}
export interface FraudData {
  readonly n: number;
  readonly positives: number;
  /** Shuffled and split at random: what was reported. */
  readonly randomAccuracy: number;
  readonly randomRecall: number;
  /** Always saying “not fraud” on the random test rows. */
  readonly alwaysNo: number;
  /** Trained on the first months, tested on the last: the honest numbers. */
  readonly timeAccuracy: number;
  readonly timeRecall: number;
  readonly trainMonths: number;
}

interface Payment {
  readonly month: number;
  readonly merchant: number;
  readonly fraud: boolean;
}

export function generateFraud(rng: Rng, c: FraudConfig): FraudData {
  const pays: Payment[] = [];
  for (let month = 1; month <= c.months; month++)
    for (let i = 0; i < c.perMonth; i++) {
      const ring = rng() < c.ringShare;
      const first = month <= c.moveAfter ? 0 : c.ringSize;
      // The ring's merchants trade only with it; the others share the rest of the traffic.
      const merchant = ring ? first + Math.floor(rng() * c.ringSize) : 2 * c.ringSize + Math.floor(rng() * (c.merchants - 2 * c.ringSize));
      pays.push({ month, merchant, fraud: rng() < (ring ? c.ringFraud : c.baseFraud) });
    }
  const evaluate = (train: readonly Payment[], test: readonly Payment[]) => {
    const seen = new Map<number, { n: number; f: number }>();
    for (const p of train) {
      const s = seen.get(p.merchant) ?? { n: 0, f: 0 };
      seen.set(p.merchant, { n: s.n + 1, f: s.f + (p.fraud ? 1 : 0) });
    }
    const flagged = (m: number) => {
      const s = seen.get(m);
      return !!s && s.f >= c.minFrauds && s.f / s.n >= c.minRate;
    };
    const right = test.filter((p) => flagged(p.merchant) === p.fraud).length;
    const frauds = test.filter((p) => p.fraud);
    return { accuracy: r4(right / test.length), recall: r4(frauds.filter((p) => flagged(p.merchant)).length / frauds.length), alwaysNo: r4((test.length - frauds.length) / test.length) };
  };
  const order = shuffled(rng, pays);
  const cut = Math.round(pays.length * c.trainShare);
  const random = evaluate(order.slice(0, cut), order.slice(cut));
  const time = evaluate(
    pays.filter((p) => p.month <= c.moveAfter),
    pays.filter((p) => p.month > c.moveAfter),
  );
  return { n: pays.length, positives: pays.filter((p) => p.fraud).length, randomAccuracy: random.accuracy, randomRecall: random.recall, alwaysNo: random.alwaysNo, timeAccuracy: time.accuracy, timeRecall: time.recall, trainMonths: c.moveAfter };
}

// ─── All three ─────────────────────────────────────────────────────────────

export interface LedgerConfig {
  readonly seed: number;
  readonly clinic: ClinicConfig;
  /** Indices of the training points copied into the chest. */
  readonly copied: readonly number[];
  readonly fraud: FraudConfig;
}
export interface LedgerData {
  readonly clinic: ClinicData;
  readonly chest: ChestData;
  readonly fraud: FraudData;
}

export function generateLedger(c: LedgerConfig, curve: CurveData): LedgerData {
  const rng = mulberry32(c.seed);
  return { clinic: generateClinic(rng, c.clinic), chest: generateChest(curve, c.copied), fraud: generateFraud(rng, c.fraud) };
}

// ─── Marking a report ──────────────────────────────────────────────────────

export type Mark = Flaw | 'suspect' | null;
export type LineResult = 'found' | 'wrong-type' | 'missed' | 'false-alarm' | 'clear';

/** What a mark on a line comes to once the report is revealed. A flagged line with no type yet counts as the wrong type. */
export function lineResult(planted: Flaw | undefined, mark: Mark): LineResult {
  if (!planted) return mark ? 'false-alarm' : 'clear';
  if (!mark) return 'missed';
  return mark === planted ? 'found' : 'wrong-type';
}
