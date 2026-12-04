import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { descend1, secant, slope, STOP_1D, type Run1 } from '../../domain/descent';
import { bestW, mse, runOptimizer } from '../../domain/learningLoop';
import { derivativesPrompt } from '../../domain/prompts';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Scope = NonNullable<StudyKit['scope']>;

const fmtW = (w: number) => (Number.isFinite(w) ? w.toFixed(3) : '∞');
const fmtLoss = (l: number) => (!Number.isFinite(l) ? '∞' : l < 10 ? l.toFixed(3) : l < 1e6 ? l.toFixed(1) : l.toExponential(2));
const fmtSlope = (x: number) => x.toFixed(1);
const fmtEta = (x: number) => String(x);

/** What a finished run says, in a line. */
export function outcomeLine(r: { outcome: string; steps: number }): string {
  if (r.outcome === 'converged') return `Converged in ${r.steps.toLocaleString('en')} step${r.steps === 1 ? '' : 's'}.`;
  if (r.outcome === 'diverged') return `Diverged at step ${r.steps.toLocaleString('en')}: each step overshoots further than the last.`;
  return `Stopped after ${r.steps.toLocaleString('en')} steps without reaching the minimum.`;
}

/** The Great Telescope: one curve, one knob. The slope of the camp's loss, then gradient descent on it. */
export function SlopeScope({ scope, s, update, journal }: { scope: Scope; s: Visit['scope']; update: Update<'scope'>; journal?: { label: string; go(): void } }) {
  const { data } = scope;
  const station = scope.stations.find((x) => x.id === s.station) ?? scope.stations[0]!;
  const w = s.w ?? scope.wStart;
  const h = s.h ?? scope.hs[0]!;
  const eta = s.eta ?? scope.rates[1] ?? scope.rates[0]!;
  const run = useMemo(() => descend1(data, scope.wStart, eta), [data, scope.wStart, eta]);
  const shown = Math.min(s.shown, run.steps);
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => derivativesPrompt(), []);

  return (
    <>
      <h2 id="ipanel-title">The Great Telescope</h2>
      <ol className="loop-stations" aria-label="The telescope, station by station">
        {scope.stations.map((x) => (
          <li key={x.id}>
            <button type="button" className={x.id === station.id ? 'on' : ''} aria-pressed={x.id === station.id} onClick={() => update((v) => ({ ...v, station: x.id }))}>
              {x.label}
            </button>
          </li>
        ))}
      </ol>
      <p className="station-text" aria-live="polite">
        <b>{station.label}:</b> {station.text}
      </p>

      {station.id === 'slope' && (
        <>
          <Curve scope={scope} slopeAt={{ w, h }} />
          <div className="loop-readout">
            <label htmlFor="scope-w">
              <b>w = {w.toFixed(2)}</b> <span className="muted small">L(w) = {fmtLoss(mse(w, data))} ms²</span>
            </label>
            <input id="scope-w" type="range" min={scope.wRange[0]} max={scope.wRange[1]} step={scope.wStep} value={w} onChange={(e) => update((v) => ({ ...v, w: Number(e.target.value) }))} />
            <div className="form-row">
              <span className="small">Width h:</span>
              <Segmented label="Width h" value={String(h)} options={scope.hs.map((x) => [String(x), String(x)] as const)} onChange={(x) => update((v) => ({ ...v, h: Number(x) }))} />
            </div>
          </div>
          <table className="loop-table small">
            <caption className="sr">The secant’s slope and the derivative at w</caption>
            <tbody>
              <tr>
                <th scope="row">secant, (L(w + h) − L(w)) / h</th>
                <td className="secant-cell">{fmtSlope(secant(w, h, data))}</td>
              </tr>
              <tr>
                <th scope="row">derivative, (2/n) Σ (ŷᵢ − yᵢ)·xᵢ</th>
                <td className="tangent-cell">{fmtSlope(slope(w, data))}</td>
              </tr>
            </tbody>
          </table>
          <p className="small muted">Shrink h and the secant’s slope settles on the derivative. Negative means the loss falls as w grows: downhill is to the right.</p>
        </>
      )}

      {station.id === 'descend' && (
        <>
          <div className="form-row">
            <span className="small">Learning rate η:</span>
            <Segmented label="Learning rate" value={String(eta)} options={scope.rates.map((x) => [String(x), fmtEta(x)] as const)} onChange={(x) => update((v) => ({ ...v, eta: Number(x), shown: 0 }))} />
          </div>
          <Curve scope={scope} path={run.path.slice(0, shown + 1)} />
          <LossSteps run={run} shown={shown} />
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
              Step {shown}: w = {fmtW(run.path[shown]!)}, loss {fmtLoss(run.losses[shown]!)}
            </b>
            {shown > 0 && shown < run.steps && (run.path[shown]! < scope.wRange[0] || run.path[shown]! > scope.wRange[1]) && <> — off the chart now; the numbers go on.</>}
            {shown === run.steps && <> — {outcomeLine(run)}</>}
          </p>
          <p className="small muted">
            The run ends when w is within {STOP_1D.eps} of the best w ({bestW(data).toFixed(4)}), when it is more than {STOP_1D.blowUp} times as far as at the start, or after {STOP_1D.maxSteps} steps.
          </p>
        </>
      )}

      {station.id === 'compare' && <Compare scope={scope} />}

      <p className="small note">{scope.note}</p>
      <p className="small">
        Further reading:{' '}
        <a href={scope.reference.url} target="_blank" rel="noreferrer noopener">
          {scope.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>More derivatives with an AI tutor</summary>
        <p className="muted small">Ten functions to differentiate, each checked with a numerical slope.</p>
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

/** The camp's optimiser against gradient descent, from the same start. */
function Compare({ scope }: { scope: Scope }) {
  const { data } = scope;
  const tries = useMemo(() => runOptimizer(data, scope.wStart), [data, scope.wStart]);
  const eta = scope.rates[1] ?? scope.rates[0]!;
  const gd = useMemo(() => descend1(data, scope.wStart, eta), [data, scope.wStart, eta]);
  return (
    <>
      <Curve scope={scope} path={gd.path} tries={tries.map((t) => t.tried)} />
      <div className="compare-cols small">
        <div>
          <h3>The camp’s optimiser · {tries.length} tries</h3>
          <ol className="loop-log">
            {tries.map((t, i) => (
              <li key={i} className={t.kept ? 'kept' : 'dropped'}>
                w = {fmtW(t.tried)} {t.kept ? '✓' : '✗'}
              </li>
            ))}
          </ol>
        </div>
        <div>
          <h3>
            Gradient descent, η = {eta} · {gd.steps} steps
          </h3>
          <ol className="loop-log" start={0}>
            {gd.path.map((x, i) => (
              <li key={i} className="kept">
                w = {fmtW(x)}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <p>
        <b>{scope.compare}</b>
      </p>
    </>
  );
}

/** The loss after each step, on a log scale so a diverging run stays readable. */
function LossSteps({ run, shown }: { run: Run1; shown: number }) {
  const W = 320;
  const H = 90;
  const m = { l: 48, r: 8, t: 8, b: 18 };
  const finite = run.losses.filter(Number.isFinite);
  const lo = Math.log10(Math.max(1e-3, Math.min(...finite)));
  const hi = Math.log10(Math.max(...finite));
  const sx = (k: number) => m.l + (k / Math.max(1, run.steps)) * (W - m.l - m.r);
  const sy = (l: number) => H - m.b - ((Math.log10(Math.max(1e-3, l)) - lo) / Math.max(1e-9, hi - lo)) * (H - m.t - m.b);
  const pts = run.losses.slice(0, shown + 1).map((l, k) => `${sx(k)},${sy(l)}`);
  return (
    <svg className="loop-plot steps-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Loss per step, ${shown} of ${run.steps} steps shown`}>
      <line x1={m.l} y1={H - m.b} x2={W - m.r} y2={H - m.b} className="axis" />
      <line x1={m.l} y1={m.t} x2={m.l} y2={H - m.b} className="axis" />
      <text x={m.l - 4} y={m.t + 6} className="tick" textAnchor="end">
        {fmtLoss(10 ** hi)}
      </text>
      <text x={m.l - 4} y={H - m.b} className="tick" textAnchor="end">
        {fmtLoss(10 ** lo)}
      </text>
      <text x={W - m.r} y={H - 4} className="tick" textAnchor="end">
        step (loss on a log scale)
      </text>
      <polyline points={pts.join(' ')} className="path" />
      {pts.map((p, k) => {
        const [x, y] = p.split(',').map(Number);
        return <circle key={k} cx={x} cy={y} r={2} className="path-dot" />;
      })}
    </svg>
  );
}

/** The loss curve L(w), with the secant and tangent at w, a descent path, or the camp optimiser's tries. */
function Curve({ scope, slopeAt, path, tries }: { scope: Scope; slopeAt?: { w: number; h: number }; path?: readonly number[]; tries?: readonly number[] }) {
  const { data } = scope;
  const W = 320;
  const H = 180;
  const m = { l: 40, r: 8, t: 8, b: 26 };
  const [w0, w1] = scope.wRange;
  const yMax = Math.max(mse(w0, data), mse(w1, data));
  const sx = (w: number) => m.l + ((w - w0) / (w1 - w0)) * (W - m.l - m.r);
  const sy = (l: number) => H - m.b - (l / yMax) * (H - m.t - m.b);
  const inside = (w: number) => Number.isFinite(w) && w >= w0 && w <= w1;
  const curve = Array.from({ length: 121 }, (_, i) => w0 + ((w1 - w0) * i) / 120).map((w) => `${sx(w)},${sy(mse(w, data))}`);
  /** A straight line through (w, L) with this slope, clipped to the chart's w range. */
  const lineAt = (w: number, l: number, k: number, cls: string) => {
    const a = Math.max(w0, w - 0.8);
    const b = Math.min(w1, w + 0.8);
    return <line x1={sx(a)} y1={sy(l + k * (a - w))} x2={sx(b)} y2={sy(l + k * (b - w))} className={cls} />;
  };
  const visible = path?.filter(inside) ?? [];
  return (
    <svg className="loop-plot scope-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="The camp’s loss against w, with b fixed at 20 ms">
      <defs>
        <clipPath id="scope-clip">
          <rect x={m.l} y={m.t} width={W - m.l - m.r} height={H - m.t - m.b} />
        </clipPath>
      </defs>
      <line x1={m.l} y1={H - m.b} x2={W - m.r} y2={H - m.b} className="axis" />
      <line x1={m.l} y1={m.t} x2={m.l} y2={H - m.b} className="axis" />
      {[0, 1, 2, 3].filter((x) => x >= w0 && x <= w1).map((x) => (
        <text key={x} x={sx(x)} y={H - m.b + 12} className="tick" textAnchor="middle">
          {x}
        </text>
      ))}
      <text x={m.l - 4} y={sy(yMax) + 6} className="tick" textAnchor="end">
        {Math.round(yMax)}
      </text>
      <text x={m.l - 4} y={sy(0)} className="tick" textAnchor="end">
        0
      </text>
      <text x={W - m.r} y={H - 2} className="tick" textAnchor="end">
        w (ms per KB)
      </text>
      <text x={m.l + 4} y={m.t + 8} className="tick">
        loss L(w) (ms²)
      </text>
      <g clipPath="url(#scope-clip)">
        <polyline points={curve.join(' ')} className="curve" />
        {slopeAt && (
          <>
            {lineAt(slopeAt.w, mse(slopeAt.w, data), slope(slopeAt.w, data), 'tangent')}
            {lineAt(slopeAt.w, mse(slopeAt.w, data), secant(slopeAt.w, slopeAt.h, data), 'secant')}
            {inside(slopeAt.w + slopeAt.h) && <circle cx={sx(slopeAt.w + slopeAt.h)} cy={sy(mse(slopeAt.w + slopeAt.h, data))} r={3} className="secant-dot" />}
            <circle cx={sx(slopeAt.w)} cy={sy(mse(slopeAt.w, data))} r={3.5} className="observed" />
          </>
        )}
        {tries?.filter(inside).map((w, i) => <circle key={`t${i}`} cx={sx(w)} cy={sy(mse(w, data))} r={2.5} className="try-dot" />)}
        {path && path.length > 1 && (
          <polyline
            points={path
              .slice(0, path.findIndex((w) => !inside(w)) === -1 ? path.length : path.findIndex((w) => !inside(w)))
              .map((w) => `${sx(w)},${sy(mse(w, data))}`)
              .join(' ')}
            className="path"
          />
        )}
        {visible.map((w, i) => (
          <circle key={i} cx={sx(w)} cy={sy(mse(w, data))} r={i === visible.length - 1 ? 3.5 : 2} className="path-dot" />
        ))}
      </g>
    </svg>
  );
}
