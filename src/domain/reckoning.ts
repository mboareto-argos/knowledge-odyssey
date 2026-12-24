import { mulberry32 } from './stats';

/**
 * The Reckoning Tablets' problems (ADR 0022, docs/proposals/w1-guardian-adaptive.md
 * §8.1): fixed lists drawn once from a seed by scripts/guardian-data.ts. The
 * room only parses an answer and compares it with the stored one, within the
 * problem's tolerance. Each problem also stores its classic slips — the
 * answers a known mistake gives — so a test can check that no slip passes.
 *
 * Each world's boss has its own kinds of problem: World 01's are below, and
 * World 02's in transformerProblems.ts (ADR 0036). Drawing, parsing and
 * marking are the same for all.
 */

export const PROBLEM_KINDS = ['matmul', 'det', 'chain', 'gradient', 'descent', 'bayes', 'expectation', 'variance', 'likelihood', 'norm'] as const;

export interface Slip {
  readonly value: number;
  /** The mistake that gives this value. */
  readonly note: string;
}

export interface Problem {
  readonly id: string;
  readonly kind: string;
  readonly text: string;
  readonly answer: number;
  /** 0 for an integer; otherwise the decimals asked for. */
  readonly decimals: number;
  readonly slips: readonly Slip[];
}

export interface TabletList {
  readonly id: string;
  readonly label: string;
  readonly hard: boolean;
  readonly problems: readonly Problem[];
}

/** How far an answer may be from the stored one: exact for an integer, otherwise a little over half the last decimal asked for. */
export const tolerance = (p: Pick<Problem, 'decimals'>): number => (p.decimals === 0 ? 1e-9 : 0.6 * 10 ** -p.decimals);

/** A typed answer as a number: an integer, a decimal (point or comma) or a fraction such as -3/4; null if it is none of those. */
export function parseAnswer(s: string): number | null {
  const t = s.trim().replace(/\s+/g, '').replace(/−/g, '-').replace(',', '.');
  if (!t) return null;
  const num = /^[+-]?(\d+\.?\d*|\.\d+)$/;
  if (num.test(t)) return Number(t);
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+))\/([+-]?(?:\d+\.?\d*|\.\d+))$/.exec(t);
  if (m) {
    const d = Number(m[2]);
    return d === 0 ? null : Number(m[1]) / d;
  }
  return null;
}

export const isRight = (p: Pick<Problem, 'answer' | 'decimals'>, v: number | null): boolean => v !== null && Math.abs(v - p.answer) <= tolerance(p);

/** The slip a wrong answer matches, if any. */
export const slipOf = (p: Problem, v: number | null): Slip | null => (v === null || isRight(p, v) ? null : (p.slips.find((s) => Math.abs(v - s.value) <= tolerance(p)) ?? null));

// ─── Drawing the lists ─────────────────────────────────────────────────────

export type Rng = () => number;
export const int = (rng: Rng, lo: number, hi: number): number => lo + Math.floor(rng() * (hi - lo + 1));
export const pick = <T>(rng: Rng, xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)]!;
export const nonzero = (rng: Rng, lo: number, hi: number): number => {
  for (;;) {
    const v = int(rng, lo, hi);
    if (v !== 0) return v;
  }
};
/** A number as the tablets print it: a true minus sign. */
export const n = (v: number): string => (v < 0 ? `−${-v}` : `${v}`);
export const mat = (m: readonly (readonly number[])[]): string => `[${m.map((r) => `[${r.map(n).join(', ')}]`).join(', ')}]`;
export const vec = (v: readonly number[]): string => `(${v.map(n).join(', ')})`;
export const round = (v: number, d: number): number => Math.round(v * 10 ** d) / 10 ** d;
/** ax + b, written as a person would. */
const lin = (a: number, b: number, x = 'x'): string => `${a === 1 ? '' : a === -1 ? '−' : n(a)}${x}${b === 0 ? '' : b > 0 ? ` + ${b}` : ` − ${-b}`}`;
/** A leading coefficient: 1 and −1 are left as the sign alone. */
const coef = (a: number): string => (a === 1 ? '' : a === -1 ? '−' : n(a));
export const ASK: Record<number, string> = { 0: '', 1: ' (one decimal)', 2: ' (two decimals)', 3: ' (three decimals)', 4: ' (four decimals)' };

export type Draft = Omit<Problem, 'id' | 'kind'>;
/** The kinds of one world, in the order a list asks them, each with how it is drawn. */
export type Makers = Readonly<Record<string, (rng: Rng, hard: boolean) => Draft | null>>;
/** Draw until the problem is well posed: the answer is finite, and every slip lands outside its tolerance and away from the other slips. */
function draw(rng: Rng, make: (rng: Rng) => Draft | null): Draft {
  for (let i = 0; i < 1000; i++) {
    const d = make(rng);
    if (d && Number.isFinite(d.answer) && d.slips.every((s) => Number.isFinite(s.value) && Math.abs(s.value - d.answer) > 2 * tolerance(d) && d.slips.every((o) => o === s || Math.abs(o.value - s.value) > 2 * tolerance(d)))) return d;
  }
  throw new Error('no well-posed problem in 1000 draws');
}

const MATHS: Record<(typeof PROBLEM_KINDS)[number], Makers[string]> = {
  matmul(rng, hard) {
    const k = 3;
    const rows = hard ? 3 : 2;
    const A = Array.from({ length: rows }, () => Array.from({ length: k }, () => int(rng, -3, hard ? 6 : 4)));
    const B = Array.from({ length: k }, () => Array.from({ length: rows }, () => int(rng, -3, hard ? 6 : 4)));
    const i = int(rng, 0, rows - 1);
    let j = int(rng, 0, rows - 1);
    if (i === j) j = (j + 1) % rows;
    const entry = (r: number, c: number) => A[r]!.reduce((s, a, t) => s + a * B[t]![c]!, 0);
    return {
      text: `A = ${mat(A)} (${rows}×3) and B = ${mat(B)} (3×${rows}). What is entry (${i + 1}, ${j + 1}) of AB — row ${i + 1}, column ${j + 1}?`,
      answer: entry(i, j),
      decimals: 0,
      slips: [{ value: entry(j, i), note: 'row and column swapped: that is entry (' + (j + 1) + ', ' + (i + 1) + ')' }],
    };
  },
  det(rng, hard) {
    if (!hard) {
      const [a, b, c, d] = [int(rng, -5, 7), nonzero(rng, -5, 7), nonzero(rng, -5, 7), int(rng, -5, 7)];
      const det = a * d - b * c;
      if (det === 0) return null;
      return { text: `What is the determinant of ${mat([[a, b], [c, d]])}?`, answer: det, decimals: 0, slips: [{ value: a * d + b * c, note: 'the products added: ad + bc instead of ad − bc' }] };
    }
    const m = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => int(rng, -3, 4)));
    const [a, b, c, d, e, f, g, h, i] = m.flat() as [number, number, number, number, number, number, number, number, number];
    const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
    if (det === 0) return null;
    return { text: `What is the determinant of ${mat(m)}?`, answer: det, decimals: 0, slips: [{ value: a * (e * i - f * h) + b * (d * i - f * g) + c * (d * h - e * g), note: 'the middle cofactor’s minus sign forgotten' }] };
  },
  chain(rng, hard) {
    if (!hard) {
      const a = pick(rng, [2, 3, -2]);
      const b = nonzero(rng, -3, 3);
      const p = pick(rng, [2, 3]);
      const c = int(rng, -1, 2);
      const inner = a * c + b;
      if (inner === 0) return null;
      return {
        text: `f(x) = (${lin(a, b)})${p === 2 ? '²' : '³'}. What is f′(${n(c)})?`,
        answer: p * a * inner ** (p - 1),
        decimals: 0,
        slips: [{ value: p * inner ** (p - 1), note: 'the inner derivative forgotten: the chain rule multiplies by it' }],
      };
    }
    const a = pick(rng, [1, 2, 3]);
    const b = pick(rng, [1, 2, 4, 5]);
    const c = pick(rng, [1, 2, -1]);
    const q = a * c * c + b;
    return {
      text: `f(x) = ln(${a === 1 ? '' : a}x² + ${b}). What is f′(${n(c)})?${ASK[2]}`,
      answer: round((2 * a * c) / q, 6),
      decimals: 2,
      slips: [{ value: 1 / q, note: 'the inner derivative forgotten: ln(u)′ = u′ / u' }],
    };
  },
  gradient(rng, hard) {
    if (!hard) {
      const [a, b, c] = [nonzero(rng, -3, 3), nonzero(rng, -4, 4), nonzero(rng, -3, 3)];
      const [p, q] = [nonzero(rng, -2, 3), nonzero(rng, -2, 3)];
      const byX = rng() < 0.5;
      const f = `${coef(a)}x² ${b < 0 ? '−' : '+'} ${Math.abs(b)}xy ${c < 0 ? '−' : '+'} ${Math.abs(c)}y²`;
      return byX
        ? { text: `f(x, y) = ${f}. What is ∂f/∂x at (${n(p)}, ${n(q)})?`, answer: 2 * a * p + b * q, decimals: 0, slips: [{ value: 2 * a * p, note: 'the cross term bxy forgotten: its x-derivative is by' }] }
        : { text: `f(x, y) = ${f}. What is ∂f/∂y at (${n(p)}, ${n(q)})?`, answer: b * p + 2 * c * q, decimals: 0, slips: [{ value: 2 * c * q, note: 'the cross term bxy forgotten: its y-derivative is bx' }] };
    }
    const [a, b] = [nonzero(rng, -3, 3), nonzero(rng, -3, 3)];
    const [p, q] = [nonzero(rng, -2, 3), nonzero(rng, -2, 3)];
    // ‖∇f‖² for f = a x²y + b y²: ∂x = 2axy, ∂y = ax² + 2by.
    const gx = 2 * a * p * q;
    const gy = a * p * p + 2 * b * q;
    return {
      text: `f(x, y) = ${coef(a)}x²y ${b < 0 ? '−' : '+'} ${Math.abs(b)}y². What is the squared length of the gradient, ‖∇f‖², at (${n(p)}, ${n(q)})?`,
      answer: gx * gx + gy * gy,
      decimals: 0,
      slips: [
        { value: (gx + gy) ** 2, note: 'the components added before squaring' },
        { value: gx * gx + (2 * b * q) ** 2, note: 'ax² left out of ∂f/∂y' },
      ],
    };
  },
  descent(rng, hard) {
    const a = int(rng, -3, 5);
    const w0 = int(rng, -3, 6);
    if (w0 === a) return null;
    const eta = pick(rng, [0.1, 0.25]);
    const step = (w: number) => w - eta * 2 * (w - a);
    const halfStep = (w: number) => w - eta * (w - a);
    const w1 = round(step(w0), 6);
    const f = `(w ${a < 0 ? '+' : '−'} ${Math.abs(a)})²`;
    if (!hard)
      return { text: `L(w) = ${f}. From w = ${n(w0)}, one step of gradient descent with learning rate ${eta}. The new w?${ASK[2]}`, answer: w1, decimals: 2, slips: [{ value: round(w0 + eta * 2 * (w0 - a), 6), note: 'a step up the slope: w − η·L′(w), not w + η·L′(w)' }, { value: round(w0 - eta * (w0 - a), 6), note: 'the 2 of the derivative forgotten' }] };
    const w2 = round(step(w1), 6);
    return { text: `L(w) = ${f}. From w = ${n(w0)}, two steps of gradient descent with learning rate ${eta}. The w after the second step?${ASK[2]}`, answer: w2, decimals: 2, slips: [{ value: w1, note: 'one step taken, not two' }, { value: round(halfStep(halfStep(w0)), 6), note: 'the 2 of the derivative forgotten' }] };
  },
  bayes(rng, hard) {
    const p = pick(rng, [0.01, 0.02, 0.05, 0.1]);
    const s = pick(rng, [0.9, 0.95, 0.99]);
    const f = pick(rng, [0.05, 0.1]);
    const post = (prior: number) => (prior * s) / (prior * s + (1 - prior) * f);
    const one = post(p);
    const pct = (x: number) => `${round(x * 100, 2)}%`;
    const setting = `A condition affects ${pct(p)} of people. A test detects it ${pct(s)} of the time and is positive for ${pct(f)} of the healthy.`;
    if (!hard) return { text: `${setting} Someone tests positive. The probability they have it?${ASK[2]}`, answer: round(one, 6), decimals: 2, slips: [{ value: s, note: 'the test’s detection rate, P(+ | ill), taken for P(ill | +): the base rate ignored' }] };
    return { text: `${setting} Someone tests positive twice, the tests independent given the condition. The probability they have it?${ASK[2]}`, answer: round(post(one), 6), decimals: 2, slips: [{ value: round(one, 6), note: 'one positive counted, not two' }, { value: s, note: 'the detection rate taken for P(ill | +)' }] };
  },
  expectation(rng, hard) {
    const ps = pick(rng, [[0.2, 0.3, 0.5], [0.5, 0.3, 0.2], [0.1, 0.6, 0.3], [0.25, 0.25, 0.5]]);
    const vs = [int(rng, -2, 3), int(rng, 1, 6), int(rng, 4, 10)];
    if (new Set(vs).size < 3) return null;
    const law = vs.map((v, i) => `${n(v)} with probability ${ps[i]}`).join(', ');
    const e = vs.reduce((t, v, i) => t + v * ps[i]!, 0);
    if (!hard) return { text: `X takes ${law}. What is E[X]?${ASK[2]}`, answer: round(e, 6), decimals: 2, slips: [{ value: round((vs[0]! + vs[1]! + vs[2]!) / 3, 6), note: 'the plain mean of the values: each weighted by its probability' }] };
    const e2 = vs.reduce((t, v, i) => t + v * v * ps[i]!, 0);
    return { text: `X takes ${law}. What is E[X²]?${ASK[2]}`, answer: round(e2, 6), decimals: 2, slips: [{ value: round(e * e, 6), note: '(E[X])² taken for E[X²]: they differ by the variance' }] };
  },
  variance(rng, hard) {
    if (!hard) {
      const xs = Array.from({ length: 5 }, () => int(rng, 0, 9));
      const m = xs.reduce((s, x) => s + x, 0) / 5;
      const ss = xs.reduce((s, x) => s + (x - m) ** 2, 0);
      if (ss === 0) return null;
      return { text: `Five readings: ${xs.join(', ')}. Their sample variance, dividing by n − 1?${ASK[2]}`, answer: round(ss / 4, 6), decimals: 2, slips: [{ value: round(ss / 5, 6), note: 'divided by n, not n − 1' }, { value: round(Math.sqrt(ss / 4), 6), note: 'the standard deviation, not the variance' }] };
    }
    const s2 = pick(rng, [2, 3, 5, 6]);
    const a = pick(rng, [-3, -2, 3, 4]);
    const b = nonzero(rng, -5, 5);
    return { text: `Var(X) = ${s2}. What is Var(${lin(a, b, 'X')})?`, answer: a * a * s2, decimals: 0, slips: [{ value: Math.abs(a) * s2, note: 'multiplied by |a|, not a²' }, { value: a * a * s2 + b, note: 'the shift added: adding a constant does not change a variance' }] };
  },
  likelihood(rng, hard) {
    const p = pick(rng, [0.6, 0.7, 0.8]);
    const len = hard ? 6 : pick(rng, [4, 5]);
    const seq = Array.from({ length: len }, () => (rng() < p ? 'H' : 'T'));
    const k = seq.filter((x) => x === 'H').length;
    if (k === 0 || k === len) return null;
    const l = p ** k * (1 - p) ** (len - k);
    let choose = 1;
    for (let i = 0; i < k; i++) choose = (choose * (len - i)) / (i + 1);
    const setting = `A coin with P(heads) = ${p} lands ${seq.join(', ')}.`;
    if (!hard) return { text: `${setting} The likelihood of exactly this sequence?${ASK[4]}`, answer: round(l, 8), decimals: 4, slips: [{ value: round(choose * l, 8), note: 'the binomial count C(n, k) included: that is the probability of k heads in any order' }] };
    return { text: `${setting} The log-likelihood of this sequence, with the natural log?${ASK[2]}`, answer: round(Math.log(l), 6), decimals: 2, slips: [{ value: round(Math.log10(l), 6), note: 'log base 10, not the natural log' }, { value: round(Math.log(choose * l), 6), note: 'the binomial count C(n, k) included' }] };
  },
  norm(rng, hard) {
    const shapes = [[3, 4], [6, 8], [5, 12], [8, 15], [1, 2, 2], [2, 3, 6], [1, 4, 8], [4, 4, 7], [2, 6, 9]];
    const v = pick(rng, shapes).map((x) => (rng() < 0.5 ? -x : x));
    const len = Math.round(Math.hypot(...v));
    if (!hard) return { text: `What is the Euclidean (L2) norm of v = ${vec(v)}?`, answer: len, decimals: 0, slips: [{ value: v.reduce((s, x) => s + Math.abs(x), 0), note: 'the L1 norm: the absolute values summed' }, { value: len * len, note: 'the squared norm: the square root left out' }] };
    const u = v.map(() => int(rng, -3, 4));
    const w = u.map((x, i) => x - v[i]!);
    return {
      text: `u = ${vec(u)} and w = ${vec(w)}. What is the distance ‖u − w‖ between them?`,
      answer: len,
      decimals: 0,
      slips: [{ value: v.reduce((s, x) => s + Math.abs(x), 0), note: 'the L1 distance: the absolute differences summed' }, { value: round(Math.abs(Math.hypot(...u) - Math.hypot(...w)), 6), note: 'the difference of the two lengths, not the length of the difference' }],
    };
  },
};

export interface TabletsConfig {
  readonly seed: number;
  /** The lists to draw: an id, a label and whether it is the hard one. */
  readonly lists: readonly { readonly id: string; readonly label: string; readonly hard: boolean }[];
}

/** Draw every list from one seed: each holds one problem of each kind, in the makers' order. */
export function generateTablets(c: TabletsConfig, makers: Makers = MATHS): TabletList[] {
  const rng = mulberry32(c.seed);
  return c.lists.map((l) => ({
    ...l,
    problems: Object.entries(makers).map(([kind, make]) => ({ id: `${l.id}-${kind}`.toLowerCase(), kind, ...draw(rng, (r) => make(r, l.hard)) })),
  }));
}

// ─── Marking a list ────────────────────────────────────────────────────────

export interface Marked {
  readonly right: number;
  readonly total: number;
  /** The problems missed, unanswered ones included, with the slip a wrong answer matched. */
  readonly missed: readonly { readonly problem: Problem; readonly given: number | null; readonly slip: Slip | null }[];
}

export function markList(list: TabletList, answers: Readonly<Record<string, string>>): Marked {
  const missed: Marked['missed'][number][] = [];
  let right = 0;
  for (const p of list.problems) {
    const given = parseAnswer(answers[p.id] ?? '');
    if (isRight(p, given)) right++;
    else missed.push({ problem: p, given, slip: slipOf(p, given) });
  }
  return { right, total: list.problems.length, missed };
}

/** Whole minutes, rounded up so a started minute counts. */
export const minutesOf = (ms: number): number => Math.max(1, Math.ceil(ms / 60000));

/** The line a learner copies as evidence: the list, the score, the time and what was missed. */
export function evidenceLine(list: TabletList, m: Marked, ms: number, label: (kind: string) => string, title = 'Reckoning Tablets'): string {
  const head = `${title}, ${list.label}: ${m.right}/${m.total} in ${minutesOf(ms)} min`;
  if (!m.missed.length) return `${head}; none missed.`;
  return `${head}; missed ${m.missed.map((x) => label(x.problem.kind)).join(', ')}; each redone on paper.`;
}
