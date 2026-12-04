import { useMemo, useState, type MouseEvent } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { centred, curvature2, descendCentred, descendRaw, grad2, loss2, minimum2, STOP_2D, toRaw, type Point, type Run2 } from '../../domain/descent';
import { lossCurvePrompt } from '../../domain/prompts';
import { outcomeLine } from './SlopeScope';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Contour = NonNullable<StudyKit['contour']>;

const fmt = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '∞');
const fmtLoss = (l: number) => (!Number.isFinite(l) ? '∞' : l < 10 ? l.toFixed(3) : l < 1e6 ? l.toFixed(1) : l.toExponential(2));
/** Loss levels above the minimum for the contour lines: each twice the last. */
const LEVELS = Array.from({ length: 12 }, (_, i) => 2 ** (i + 1));
/** Most points a path is drawn with (a raw run has twenty thousand). */
const MAX_DRAWN = 1500;

/** One space the map can show: its inputs, minimum, curvature and labels. */
interface Space {
  readonly xs: readonly number[];
  readonly min: Point;
  readonly ellipses: readonly (readonly Point[])[];
  readonly window: Contour['window'];
  readonly wName: string;
  readonly bName: string;
}

/** The level sets of a quadratic loss: ½ dᵀHd = ΔL is an ellipse along H's eigenvectors. */
function ellipses(min: Point, h: readonly (readonly number[])[]): Point[][] {
  const [[a, c], [, d]] = h as [[number, number], [number, number]];
  const mid = (a + d) / 2;
  const r = Math.sqrt(((a - d) / 2) ** 2 + c * c);
  const l1 = mid + r;
  const l2 = mid - r;
  // The eigenvector of l1; the other is at right angles.
  const v = Math.abs(c) > 1e-12 ? [l1 - d, c] : a >= d ? [1, 0] : [0, 1];
  const n = Math.hypot(v[0]!, v[1]!);
  const e1 = [v[0]! / n, v[1]! / n] as const;
  const e2 = [-e1[1], e1[0]] as const;
  return LEVELS.map((dl) => {
    const r1 = Math.sqrt((2 * dl) / l1);
    const r2 = Math.sqrt((2 * dl) / l2);
    return Array.from({ length: 97 }, (_, i) => {
      const t = (2 * Math.PI * i) / 96;
      const u = r1 * Math.cos(t);
      const w = r2 * Math.sin(t);
      return { w: min.w + u * e1[0] + w * e2[0], b: min.b + u * e1[1] + w * e2[1] };
    });
  });
}

/** Every point of a long path is not needed to draw it: keep an even sample, and the last. */
function thin(path: readonly Point[]): readonly Point[] {
  if (path.length <= MAX_DRAWN) return path;
  const k = Math.ceil(path.length / MAX_DRAWN);
  return [...path.filter((_, i) => i % k === 0), path.at(-1)!];
}

/** The Contour Table: two knobs, one gradient. Centred and scaled, or in raw kilobytes. */
export function ContourTable({ contour, s, update, journal }: { contour: Contour; s: Visit['contour']; update: Update<'contour'> ; journal?: { label: string; go(): void } }) {
  const { data, scale } = contour;
  const sx = useMemo(() => centred(data.x, scale), [data.x, scale]);
  const spaces = useMemo(() => {
    const cMin = minimum2(sx, data.y);
    const rMin = minimum2(data.x, data.y);
    const centredSpace: Space = { xs: sx, min: cMin, ellipses: ellipses(cMin, curvature2(sx).matrix), window: contour.window, wName: 'w_s (ms)', bName: 'b_s (ms)' };
    const rawSpace: Space = { xs: data.x, min: rMin, ellipses: ellipses(rMin, curvature2(data.x).matrix), window: contour.rawWindow, wName: 'w_x (ms per KB)', bName: 'b_x (ms)' };
    return { centred: centredSpace, raw: rawSpace };
  }, [sx, data, contour.window, contour.rawWindow]);
  const space = s.raw ? spaces.raw : spaces.centred;

  const eta = s.raw ? contour.rawRate : (s.eta ?? contour.rates[1] ?? contour.rates[0]!);
  const run: Run2 = useMemo(() => (s.raw ? descendRaw(data, scale, contour.start, eta) : descendCentred(data, scale, contour.start, eta)), [s.raw, data, scale, contour.start, eta]);
  // The two counters, with the same rule: the best centred rate against raw kilobytes.
  const goodEta = contour.rates[1] ?? contour.rates[0]!;
  const counters = useMemo(
    () => ({ centred: descendCentred(data, scale, contour.start, goodEta).steps, raw: descendRaw(data, scale, contour.start, contour.rawRate).steps }),
    [data, scale, contour.start, goodEta, contour.rawRate],
  );
  const shown = Math.min(s.shown, run.steps);
  const at = run.path[shown]!;
  const probe = s.probe;
  const g = probe && grad2(probe, space.xs, data.y);
  const rawMin = toRaw(spaces.centred.min, scale);
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => lossCurvePrompt(), []);
  const wSym = s.raw ? 'w_x' : 'w_s';
  const bSym = s.raw ? 'b_x' : 'b_s';

  return (
    <>
      <h2 id="ipanel-title">The Contour Table</h2>
      <p className="station-text">{contour.text.intro}</p>
      <div className="form-row">
        <Segmented
          label="Which ruler"
          value={s.raw ? 'raw' : 'centred'}
          options={[
            ['centred', 'Centred and scaled'],
            ['raw', 'Raw kilobytes'],
          ]}
          onChange={(v) => update((x) => ({ ...x, raw: v === 'raw', probe: null, shown: 0 }))}
        />
      </div>

      <Map space={space} path={run.path.slice(0, shown + 1)} probe={probe} grad={g} onProbe={(p) => update((x) => ({ ...x, probe: p }))} />

      <p className="small">
        <b>Minimum:</b> w_s = {fmt(spaces.centred.min.w)}, b_s = {fmt(spaces.centred.min.b, 1)} ↔ w_x = {fmt(rawMin.w, 3)} ms/KB, b_x = {fmt(rawMin.b, 1)} ms — the same line, with MSE {fmtLoss(loss2(spaces.centred.min, sx, data.y))} ms².
      </p>
      <p className="small">{contour.text.convert}</p>

      {probe && g ? (
        <p className="small" aria-live="polite">
          <b>
            At {wSym} = {fmt(probe.w, s.raw ? 3 : 2)}, {bSym} = {fmt(probe.b, 1)}:
          </b>{' '}
          ∂L/∂{wSym} = {fmt(g.w, 1)}, ∂L/∂{bSym} = {fmt(g.b, 1)} — the dataset gradient, (2/n) Σ (ŷᵢ − yᵢ)·{s.raw ? 'xᵢ' : 'sᵢ'} and (2/n) Σ (ŷᵢ − yᵢ). The rose arrow points uphill, across the contour lines; the gold one is the step downhill.
          {s.raw && <> In raw kilobytes w and b have different units, so the map is stretched and the arrow no longer looks square to the lines.</>}
        </p>
      ) : (
        <p className="small muted">
          Tap the map to see the gradient there, or{' '}
          <button type="button" className="link" onClick={() => update((x) => ({ ...x, probe: contour.start }))}>
            show it at the start
          </button>
          .
        </p>
      )}

      <div className="form-row">
        <span className="small">Learning rate η:</span>
        {s.raw ? (
          <span className="small">
            <b>{contour.rawRate}</b> (about 91% of the largest stable rate in KB)
          </span>
        ) : (
          <Segmented label="Learning rate" value={String(eta)} options={contour.rates.map((x) => [String(x), String(x)] as const)} onChange={(x) => update((v) => ({ ...v, eta: Number(x), shown: 0 }))} />
        )}
      </div>
      <div className="form-row">
        <button type="button" className="ghost" disabled={shown >= run.steps} onClick={() => update((v) => ({ ...v, shown: Math.min(run.steps, shown + 1) }))}>
          Take a step
        </button>
        <button type="button" className="small-primary" disabled={shown >= run.steps} onClick={() => update((v) => ({ ...v, shown: run.steps }))}>
          Run them all
        </button>
        <button type="button" className="ghost" disabled={!shown} onClick={() => update((v) => ({ ...v, shown: 0 }))}>
          Reset
        </button>
      </div>
      <p className="small" aria-live="polite">
        <b>
          Step {shown.toLocaleString('en')}: {wSym} = {fmt(at.w, s.raw ? 3 : 2)}, {bSym} = {fmt(at.b, 1)}, loss {fmtLoss(run.losses[shown]!)}
        </b>
        {shown === run.steps && <> — {outcomeLine(run)}</>}
      </p>
      <p className="small muted">
        Both maps use one rule: the run ends when the point is within {STOP_2D.eps} of the minimum, measured in the centred space (both coordinates in ms), when it is more than {STOP_2D.blowUp} times as far as at the start, or after{' '}
        {(s.raw ? STOP_2D.maxStepsRaw : STOP_2D.maxSteps).toLocaleString('en')} steps.
      </p>

      <table className="loop-table small counters">
        <caption className="sr">Steps to the same tolerance on each ruler</caption>
        <tbody>
          <tr>
            <th scope="row">Centred and scaled, η = {goodEta}</th>
            <td>{counters.centred.toLocaleString('en')} steps</td>
          </tr>
          <tr>
            <th scope="row">Raw kilobytes, η = {contour.rawRate}</th>
            <td>{counters.raw.toLocaleString('en')} steps</td>
          </tr>
        </tbody>
      </table>
      <p className="small">{contour.text.why}</p>
      <p className="small">
        <b>{contour.text.bridge}</b>
      </p>

      <p className="small">
        Further reading:{' '}
        <a href={contour.reference.url} target="_blank" rel="noreferrer noopener">
          {contour.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>Read my loss curve with an AI tutor</summary>
        <p className="muted small">Paste the losses of your own gradient descent: the tutor says whether the rate is too small, good or too large, or whether something is wrong.</p>
        <AssistantPicker value={ai} onChange={setAi} />
        <PromptBox prompt={prompt} assistant={assistantOf(ai)} rows={7} />
      </details>
      {journal && (
        <button type="button" className="ghost" onClick={journal.go}>
          Go to the {journal.label}
        </button>
      )}
      <p className="muted small">Nothing here is recorded: it is a place to try the idea, as often as you like.</p>
    </>
  );
}

/** The contour map: ellipses, the minimum, the path so far and the gradient at the probed point. */
function Map({ space, path, probe, grad, onProbe }: { space: Space; path: readonly Point[]; probe: Point | null; grad: Point | null; onProbe(p: Point): void }) {
  const S = 300;
  const m = { l: 34, r: 8, t: 8, b: 26 };
  const { w: [w0, w1], b: [b0, b1] } = space.window;
  const px = (w: number) => m.l + ((w - w0) / (w1 - w0)) * (S - m.l - m.r);
  const py = (b: number) => S - m.b - ((b - b0) / (b1 - b0)) * (S - m.t - m.b);
  const pts = (ps: readonly Point[]) => ps.filter((p) => Number.isFinite(p.w) && Number.isFinite(p.b) && Math.abs(p.w) < 1e6 && Math.abs(p.b) < 1e6).map((p) => `${px(p.w)},${py(p.b)}`).join(' ');
  const click = (e: MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * S;
    const y = ((e.clientY - r.top) / r.height) * S;
    if (x < m.l || x > S - m.r || y < m.t || y > S - m.b) return;
    onProbe({ w: w0 + ((x - m.l) / (S - m.l - m.r)) * (w1 - w0), b: b0 + ((S - m.b - y) / (S - m.t - m.b)) * (b1 - b0) });
  };
  // The arrow: the gradient carried to the map's pixels, then set to a fixed length.
  let arrow: { x: number; y: number; dx: number; dy: number } | null = null;
  if (probe && grad) {
    const dx = (grad.w / (w1 - w0)) * (S - m.l - m.r);
    const dy = -(grad.b / (b1 - b0)) * (S - m.t - m.b);
    const n = Math.hypot(dx, dy);
    if (n > 1e-9) arrow = { x: px(probe.w), y: py(probe.b), dx: (36 * dx) / n, dy: (36 * dy) / n };
  }
  const drawn = thin(path);
  const last = path.at(-1);
  return (
    <svg className="loop-plot contour-plot" viewBox={`0 0 ${S} ${S}`} role="img" aria-label={`Contour lines of the loss over ${space.wName} and ${space.bName}; tap to see the gradient`} onClick={click}>
      <defs>
        <clipPath id="contour-clip">
          <rect x={m.l} y={m.t} width={S - m.l - m.r} height={S - m.t - m.b} />
        </clipPath>
        <marker id="arrow-up" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0,0 L8,4 L0,8 z" className="grad-head" />
        </marker>
        <marker id="arrow-down" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0,0 L8,4 L0,8 z" className="step-head" />
        </marker>
      </defs>
      <line x1={m.l} y1={S - m.b} x2={S - m.r} y2={S - m.b} className="axis" />
      <line x1={m.l} y1={m.t} x2={m.l} y2={S - m.b} className="axis" />
      {[w0, (w0 + w1) / 2, w1].map((w) => (
        <text key={`w${w}`} x={px(w)} y={S - m.b + 12} className="tick" textAnchor="middle">
          {+w.toFixed(2)}
        </text>
      ))}
      {[b0, (b0 + b1) / 2, b1].map((b) => (
        <text key={`b${b}`} x={m.l - 4} y={py(b) + 3} className="tick" textAnchor="end">
          {+b.toFixed(1)}
        </text>
      ))}
      <text x={S - m.r} y={S - 2} className="tick" textAnchor="end">
        {space.wName}
      </text>
      <text x={m.l + 4} y={m.t + 8} className="tick">
        {space.bName}
      </text>
      <g clipPath="url(#contour-clip)">
        {space.ellipses.map((e, i) => (
          <polyline key={i} points={pts(e)} className="contour" />
        ))}
        <circle cx={px(space.min.w)} cy={py(space.min.b)} r={3.5} className="minimum" />
        {drawn.length > 1 && <polyline points={pts(drawn)} className="path" />}
        {drawn.length <= 120 && drawn.map((p, i) => Number.isFinite(p.w) && <circle key={i} cx={px(p.w)} cy={py(p.b)} r={1.8} className="path-dot" />)}
        {last && Number.isFinite(last.w) && <circle cx={px(last.w)} cy={py(last.b)} r={3.5} className="path-dot" />}
        {arrow && (
          <>
            <line x1={arrow.x} y1={arrow.y} x2={arrow.x + arrow.dx} y2={arrow.y + arrow.dy} className="grad" markerEnd="url(#arrow-up)" />
            <line x1={arrow.x} y1={arrow.y} x2={arrow.x - arrow.dx} y2={arrow.y - arrow.dy} className="step" markerEnd="url(#arrow-down)" />
            <circle cx={arrow.x} cy={arrow.y} r={2.5} className="observed" />
          </>
        )}
      </g>
    </svg>
  );
}
