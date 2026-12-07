import type { Vec2, Weights } from '../../domain/perceptron';

/**
 * The four corners of the square for the Lantern Grove (ADR 0027): what each
 * point wants is its shape (a square lights, a circle stays dark), and what
 * the lantern says is its fill (filled when it lights), so it reads without
 * colour. Lines are the boundaries w·x + b = 0.
 */
export interface CornerPoint {
  readonly p: Vec2;
  readonly wants: boolean;
  readonly lit: boolean;
  /** A note beside the point, such as "×2" where two corners land. */
  readonly note?: string;
}

export interface Boundary extends Weights {
  readonly cls: string;
  readonly label: string;
}

const W = 300;
const H = 220;
const PAD = { l: 30, r: 8, t: 8, b: 26 };
const LO = -0.35;
const HI = 1.35;

/** Where the line w·x + b = 0 crosses the box, or null when it misses it (or w is zero). */
export function clip({ w, b }: Weights, lo = LO, hi = HI): [Vec2, Vec2] | null {
  const pts: Vec2[] = [];
  if (w[1] !== 0) for (const x of [lo, hi]) pts.push([x, -(b + w[0] * x) / w[1]]);
  if (w[0] !== 0) for (const y of [lo, hi]) pts.push([-(b + w[1] * y) / w[0], y]);
  const inside = pts.filter(([x, y]) => x >= lo - 1e-9 && x <= hi + 1e-9 && y >= lo - 1e-9 && y <= hi + 1e-9);
  let best: [Vec2, Vec2] | null = null;
  let far = 1e-9;
  for (const a of inside)
    for (const c of inside) {
      const d = Math.hypot(a[0] - c[0], a[1] - c[1]);
      if (d > far) [far, best] = [d, [a, c]];
    }
  return best;
}

export function Corners({ label, points, lines = [], next, axes = ['x₁', 'x₂'] }: { label: string; points: readonly CornerPoint[]; lines?: readonly Boundary[]; next?: number | null; axes?: readonly [string, string] }) {
  const s = Math.min((W - PAD.l - PAD.r) / (HI - LO), (H - PAD.t - PAD.b) / (HI - LO));
  const ox = PAD.l + (W - PAD.l - PAD.r - s * (HI - LO)) / 2;
  const oy = PAD.t;
  const X = (v: number) => ox + (v - LO) * s;
  const Y = (v: number) => oy + (HI - v) * s;
  return (
    <svg className="loop-plot lantern-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <line className="axis" x1={X(LO)} y1={Y(0)} x2={X(HI)} y2={Y(0)} />
      <line className="axis" x1={X(0)} y1={Y(LO)} x2={X(0)} y2={Y(HI)} />
      {[0, 1].map((v) => (
        <g key={v}>
          <text className="tick" x={X(v)} y={Y(LO) + 11} textAnchor="middle">
            {v}
          </text>
          <text className="tick" x={X(LO) - 4} y={Y(v) + 3} textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      <text className="tick" x={X(HI) - 2} y={Y(0) - 4} textAnchor="end">
        {axes[0]}
      </text>
      <text className="tick" x={X(0) + 4} y={Y(HI) + 9}>
        {axes[1]}
      </text>
      {lines.map((l) => {
        const c = clip(l);
        if (!c) return null;
        const [a, b] = c;
        const end = a[1] > b[1] ? a : b;
        return (
          <g key={l.cls + l.label}>
            <line className={`bound ${l.cls}`} x1={X(a[0])} y1={Y(a[1])} x2={X(b[0])} y2={Y(b[1])} />
            <text className={`tick bound-label ${l.cls}`} x={Math.min(X(end[0]) + 4, W - 4 - l.label.length * 5.6)} y={Math.max(Y(end[1]) + 10, 12)}>
              {l.label}
            </text>
          </g>
        );
      })}
      {points.map((q, i) => {
        const cx = X(q.p[0]);
        const cy = Y(q.p[1]);
        const cls = `corner${q.lit ? ' lit' : ''}`;
        return (
          <g key={i}>
            {next === i && <circle className="next" cx={cx} cy={cy} r={11} />}
            {q.wants ? <rect className={cls} x={cx - 6} y={cy - 6} width={12} height={12} /> : <circle className={cls} cx={cx} cy={cy} r={6} />}
            {q.note && (
              <text className="tick" x={cx + 9} y={cy - 8}>
                {q.note}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** The legend under every grove plot. */
export function CornersLegend() {
  return <p className="muted small">Square: should light · circle: should stay dark · filled: the lantern lights.</p>;
}

/** A number as the grove shows it: whole numbers plain, others to two decimals, with a true minus. */
export const num = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(2)).replace('-', '−');
export const weights = ({ w, b }: Weights) => `w = (${num(w[0])}, ${num(w[1])}), b = ${num(b)}`;
export const corner = (p: Vec2) => `(${p[0]}, ${p[1]})`;
