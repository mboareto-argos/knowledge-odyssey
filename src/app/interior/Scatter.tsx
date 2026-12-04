import type { Vec } from '../../domain/clusters';

/**
 * A scatter of 2D points for the Standing Stones (ADR 0021): each point in its
 * group's colour (or plain before any assignment), the markers as diamonds,
 * and, when given, a second label drawn as a shape (circle or square) so it
 * reads without colour.
 */
export const GROUP_COLOURS = 8;

export interface ScatterProps {
  readonly label: string;
  readonly points: readonly Vec[];
  readonly labels?: readonly number[] | null;
  readonly centres?: readonly Vec[];
  /** Where the markers were before (hollow diamonds). */
  readonly ghosts?: readonly Vec[];
  /** A second, hidden label: 0 draws a circle, 1 a square. */
  readonly shapes?: readonly number[] | null;
  /** Points to ring (changed colour at this step). */
  readonly ringed?: ReadonlySet<number>;
  /** One point drawn apart (the outlier). */
  readonly special?: number | null;
  readonly x: readonly [number, number];
  readonly y: readonly [number, number];
  /** The same unit on both axes, so circles stay round. */
  readonly equal?: boolean;
  readonly axes?: { readonly x: string; readonly y: string };
  readonly ticks?: { readonly x: readonly number[]; readonly y: readonly number[] };
}

const W = 300;
const H = 220;
const PAD = { l: 30, r: 8, t: 8, b: 26 };

export function Scatter({ label, points, labels, centres = [], ghosts = [], shapes, ringed, special, x, y, equal, axes, ticks }: ScatterProps) {
  const pw = W - PAD.l - PAD.r;
  const ph = H - PAD.t - PAD.b;
  let sx = pw / (x[1] - x[0]);
  let sy = ph / (y[1] - y[0]);
  let ox = PAD.l;
  let oy = PAD.t;
  if (equal) {
    const s = Math.min(sx, sy);
    ox += (pw - s * (x[1] - x[0])) / 2;
    oy += (ph - s * (y[1] - y[0])) / 2;
    sx = sy = s;
  }
  const X = (v: number) => ox + (v - x[0]) * sx;
  const Y = (v: number) => oy + (y[1] - v) * sy;
  const cls = (i: number) => (labels ? `pebble g${labels[i]! % GROUP_COLOURS}` : 'pebble');
  const x0 = X(x[0]);
  const x1 = X(x[1]);
  const y0 = Y(y[0]);
  const y1 = Y(y[1]);
  return (
    <svg className="loop-plot stones-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <line className="axis" x1={x0} y1={y0} x2={x1} y2={y0} />
      <line className="axis" x1={x0} y1={y0} x2={x0} y2={y1} />
      {ticks?.x.map((v) => (
        <text key={`x${v}`} className="tick" x={X(v)} y={y0 + 11} textAnchor="middle">
          {v}
        </text>
      ))}
      {ticks?.y.map((v) => (
        <text key={`y${v}`} className="tick" x={x0 - 4} y={Y(v) + 3} textAnchor="end">
          {v}
        </text>
      ))}
      {axes && (
        <>
          <text className="tick" x={(x0 + x1) / 2} y={H - 3} textAnchor="middle">
            {axes.x}
          </text>
          <text className="tick" x={x0 + 3} y={y1 + 8}>
            {axes.y}
          </text>
        </>
      )}
      {points.map((p, i) =>
        shapes && shapes[i] === 1 ? (
          <rect key={i} className={cls(i)} x={X(p[0]!) - 3} y={Y(p[1]!) - 3} width={6} height={6} />
        ) : (
          <circle key={i} className={`${cls(i)}${i === special ? ' special' : ''}`} cx={X(p[0]!)} cy={Y(p[1]!)} r={i === special ? 4.5 : 3.2} />
        ),
      )}
      {ringed &&
        [...ringed].map((i) => <circle key={`r${i}`} className="changed" cx={X(points[i]![0]!)} cy={Y(points[i]![1]!)} r={6} />)}
      {ghosts.map((c, k) => {
        const cx = X(c[0]!);
        const cy = Y(c[1]!);
        return <polygon key={`h${k}`} className="ghost-marker" points={`${cx},${cy - 6} ${cx + 6},${cy} ${cx},${cy + 6} ${cx - 6},${cy}`} />;
      })}
      {centres.map((c, k) => {
        const cx = X(c[0]!);
        const cy = Y(c[1]!);
        return <polygon key={`c${k}`} className={`marker g${k % GROUP_COLOURS}`} points={`${cx},${cy - 7} ${cx + 7},${cy} ${cx},${cy + 7} ${cx - 7},${cy}`} />;
      })}
    </svg>
  );
}
