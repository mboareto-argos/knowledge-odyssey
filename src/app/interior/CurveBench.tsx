import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { choose, errorOn, fitAt, predict, weightNorm, type CurveData } from '../../domain/models';
import { curveBenchPrompt } from '../../domain/prompts';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Bench = NonNullable<StudyKit['bench']>;

const DEFAULT_DEGREE = 1;
/** An error, to three decimals. */
const err = (x: number) => x.toFixed(3);
/** λ as written in the kit: 0, 0.001, 0.01, 0.1. */
const lam = (l: number) => String(l);

/**
 * The Curve Bench (ADR 0020, proposal §8.1): fit on the training ground,
 * choose by validation in the ring, open the sealed chest once. Every number
 * comes from fits computed offline; nothing is trained here, and nothing is
 * kept past the visit.
 */
export function CurveBench({ bench, s, update, journal }: { bench: Bench; s: Visit['bench']; update: Update<'bench'>; journal?: { label: string; go(): void } }) {
  const d = bench.data as CurveData;
  const station = bench.stations.find((x) => x.id === s.station) ?? bench.stations[0]!;
  const degree = s.degree ?? DEFAULT_DEGREE;
  // On the training ground there is no brake yet: λ belongs to the choice in the ring.
  const lambda = station.id === 'fit' ? 0 : (s.lambda ?? 0);
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => curveBenchPrompt(), []);
  const spent = s.chestA;

  return (
    <>
      <h2 id="ipanel-title">The Curve Bench</h2>
      <ol className="loop-stations" aria-label="The Curve Bench, station by station">
        {bench.stations.map((x) => (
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

      {spent && station.id !== 'test' && (
        <p className="small note" role="status">
          This is no longer a test — your test score was spent on degree {spent.degree}, λ = {lam(spent.lambda)}.
        </p>
      )}

      <CurvePlot d={d} degree={degree} lambda={lambda} showValidation={station.id !== 'fit'} />
      <div className="loop-readout">
        <label className="small" htmlFor="bench-degree">
          Degree: <b>{degree}</b>
        </label>
        <input id="bench-degree" type="range" min={d.degrees[0]} max={d.degrees.at(-1)} step={1} value={degree} onChange={(e) => update((v) => ({ ...v, degree: Number(e.target.value) }))} />
        {station.id !== 'fit' && (
          <div className="form-row">
            <span className="small">L2 brake λ:</span>
            <Segmented label="L2 brake λ" value={lam(lambda)} options={d.lambdas.map((l) => [lam(l), lam(l)] as const)} onChange={(x) => update((v) => ({ ...v, lambda: Number(x) }))} />
          </div>
        )}
        <p className="small">
          Training error (MSE): <b>{err(errorOn(d, 'train', degree, lambda))}</b>
          {station.id !== 'fit' && (
            <>
              {' '}
              · validation: <b>{err(errorOn(d, 'validation', degree, lambda))}</b>
            </>
          )}
        </p>
      </div>

      {station.id === 'fit' && <p className="small">{bench.text.fit}</p>}

      {station.id === 'choose' && (
        <>
          <ErrorPlot d={d} lambda={lambda} degree={degree} cap={bench.errorCap} />
          <WeightMeter d={d} degree={degree} lambda={lambda} />
          <p className="small">{bench.text.choose}</p>
          <div className="form-row">
            <span className="small muted">{s.committed ? `Committed: degree ${s.committed.degree}, λ = ${lam(s.committed.lambda)}.` : 'Nothing committed yet.'}</span>
            <button type="button" className="small-primary" disabled={s.committed?.degree === degree && s.committed.lambda === lambda} onClick={() => update((v) => ({ ...v, committed: { degree, lambda } }))}>
              Commit degree {degree}, λ = {lam(lambda)}
            </button>
          </div>
        </>
      )}

      {station.id === 'test' && <Chest d={d} bench={bench} s={s} update={update} />}

      <p className="muted small">{bench.text.visit}</p>
      <p className="small">
        Further reading:{' '}
        <a href={bench.reference.url} target="_blank" rel="noreferrer noopener">
          {bench.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>Questions on overfitting with an AI tutor</summary>
        <p className="muted small">Suggested: Claude, for questions that ask for your own numbers. The prompt works in any of the three.</p>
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

/** The chest: opened once for the committed choice; a fresh one once; and what tuning on it would have done. */
function Chest({ d, bench, s, update }: { d: CurveData; bench: Bench; s: Visit['bench']; update: Update<'bench'> }) {
  const c = s.committed;
  const tuned = useMemo(() => choose(d, 'chestA'), [d]);
  const byVal = useMemo(() => choose(d, 'validation'), [d]);
  if (!s.chestA) {
    return c ? (
      <div className="form-row">
        <span className="small">
          Your choice: degree {c.degree}, λ = {lam(c.lambda)} · validation {err(errorOn(d, 'validation', c.degree, c.lambda))}.
        </span>
        <button type="button" className="small-primary" onClick={() => update((v) => ({ ...v, chestA: { ...c, error: errorOn(d, 'chestA', c.degree, c.lambda) } }))}>
          Break the seal
        </button>
      </div>
    ) : (
      <p className="small">Commit one choice in the ring first: the chest opens for that choice only.</p>
    );
  }
  const a = s.chestA;
  const canFresh = !s.chestB && c && (c.degree !== a.degree || c.lambda !== a.lambda);
  return (
    <>
      <p className="small chest-score">
        Test error (MSE) for degree {a.degree}, λ = {lam(a.lambda)}: <b>{err(a.error)}</b> · its validation error was {err(errorOn(d, 'validation', a.degree, a.lambda))}.
      </p>
      <p className="small note" role="status">
        This is no longer a test — your test score was spent on degree {a.degree}, λ = {lam(a.lambda)}.
      </p>
      <p className="small">{bench.text.seal}</p>
      {s.chestB ? (
        <p className="small chest-score">
          The fresh chest, for degree {s.chestB.degree}, λ = {lam(s.chestB.lambda)}: <b>{err(s.chestB.error)}</b>. There is no third chest.
        </p>
      ) : (
        <>
          <p className="small muted">{bench.text.fresh}</p>
          <div className="form-row">
            <span className="small muted">{canFresh ? `For your current choice: degree ${c!.degree}, λ = ${lam(c!.lambda)}.` : 'Commit a different choice in the ring to ask for one.'}</span>
            <button type="button" className="ghost" disabled={!canFresh} onClick={() => update((v) => ({ ...v, chestB: { ...c!, error: errorOn(d, 'chestB', c!.degree, c!.lambda) } }))}>
              Ask for a fresh chest
            </button>
          </div>
        </>
      )}
      <h4>What if you had tuned on the chest?</h4>
      <table className="loop-table">
        <thead>
          <tr>
            <th scope="col">Chosen by</th>
            <th scope="col">Choice</th>
            <th scope="col">Chest A</th>
            <th scope="col">A chest it never saw</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">the sealed chest</th>
            <td>
              {tuned.degree}, λ {lam(tuned.lambda)}
            </td>
            <td className="ok">{err(tuned.error)}</td>
            <td>{err(errorOn(d, 'chestB', tuned.degree, tuned.lambda))}</td>
          </tr>
          <tr>
            <th scope="row">validation</th>
            <td>
              {byVal.degree}, λ {lam(byVal.lambda)}
            </td>
            <td>{err(errorOn(d, 'chestA', byVal.degree, byVal.lambda))}</td>
            <td>{err(errorOn(d, 'chestB', byVal.degree, byVal.lambda))}</td>
          </tr>
        </tbody>
      </table>
      <p className="small">{bench.text.tuned}</p>
    </>
  );
}

const W = 300;
const H = 170;
const PAD = { l: 30, r: 8, t: 8, b: 20 };

/** The points and the fitted curve, clipped to the plot. */
function CurvePlot({ d, degree, lambda, showValidation }: { d: CurveData; degree: number; lambda: number; showValidation: boolean }) {
  const fit = fitAt(d, degree, lambda);
  const ys = [...d.train.y, ...d.validation.y];
  const lo = Math.floor((Math.min(...ys) - 0.3) * 2) / 2;
  const hi = Math.ceil((Math.max(...ys) + 0.3) * 2) / 2;
  const X = (x: number) => PAD.l + x * (W - PAD.l - PAD.r);
  const Y = (y: number) => PAD.t + ((hi - y) / (hi - lo)) * (H - PAD.t - PAD.b);
  const line = Array.from({ length: 121 }, (_, i) => i / 120)
    .map((x) => `${X(x).toFixed(1)},${Y(predict(d.basis, fit, x)).toFixed(1)}`)
    .join(' ');
  return (
    <svg className="loop-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Degree ${degree} fitted to the training points${showValidation ? ', with the validation points' : ''}`}>
      <defs>
        <clipPath id="bench-clip">
          <rect x={PAD.l} y={PAD.t} width={W - PAD.l - PAD.r} height={H - PAD.t - PAD.b} />
        </clipPath>
      </defs>
      <line className="axis" x1={PAD.l} y1={H - PAD.b} x2={W - PAD.r} y2={H - PAD.b} />
      <line className="axis" x1={PAD.l} y1={PAD.t} x2={PAD.l} y2={H - PAD.b} />
      {[lo, (lo + hi) / 2, hi].map((v) => (
        <text key={v} className="tick" x={PAD.l - 4} y={Y(v) + 3} textAnchor="end">
          {v.toFixed(1)}
        </text>
      ))}
      <text className="tick" x={X(0)} y={H - 6} textAnchor="middle">
        0
      </text>
      <text className="tick" x={X(1)} y={H - 6} textAnchor="middle">
        1
      </text>
      <polyline className="model" fill="none" points={line} clipPath="url(#bench-clip)" />
      {d.train.x.map((x, i) => (
        <circle key={`t${i}`} className="observed" cx={X(x)} cy={Y(d.train.y[i]!)} r={3} />
      ))}
      {showValidation &&
        d.validation.x.map((x, i) => (
          <rect key={`v${i}`} className="validation-dot" x={X(x) - 2.5} y={Y(d.validation.y[i]!) - 2.5} width={5} height={5} />
        ))}
    </svg>
  );
}

/** Training and validation error by degree, at one λ, cut at a cap with “off the chart” beyond it. */
function ErrorPlot({ d, lambda, degree, cap }: { d: CurveData; lambda: number; degree: number; cap: number }) {
  const tr = d.degrees.map((k) => errorOn(d, 'train', k, lambda));
  const va = d.degrees.map((k) => errorOn(d, 'validation', k, lambda));
  const n = d.degrees.length;
  const X = (k: number) => PAD.l + ((k - 1) / (n - 1)) * (W - PAD.l - PAD.r);
  const Y = (e: number) => PAD.t + (1 - Math.min(e, cap) / cap) * (H - PAD.t - PAD.b);
  const path = (es: number[]) => es.map((e, i) => `${X(i + 1).toFixed(1)},${Y(e).toFixed(1)}`).join(' ');
  const off = va.map((e, i) => [e, i + 1] as const).filter(([e]) => e > cap);
  return (
    <>
      <svg className="loop-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Training and validation error by degree, λ = ${lam(lambda)}`}>
        <line className="axis" x1={PAD.l} y1={H - PAD.b} x2={W - PAD.r} y2={H - PAD.b} />
        <line className="axis" x1={PAD.l} y1={PAD.t} x2={PAD.l} y2={H - PAD.b} />
        {[0, cap / 2, cap].map((v) => (
          <text key={v} className="tick" x={PAD.l - 4} y={Y(v) + 3} textAnchor="end">
            {v.toFixed(1)}
          </text>
        ))}
        {d.degrees.map((k) => (
          <text key={k} className="tick" x={X(k)} y={H - 6} textAnchor="middle">
            {k}
          </text>
        ))}
        <line className="degree-mark" x1={X(degree)} y1={PAD.t} x2={X(degree)} y2={H - PAD.b} />
        <polyline className="train-line" fill="none" points={path(tr)} />
        <polyline className="val-line" fill="none" points={path(va)} />
        {off.map(([, k]) => (
          <text key={k} className="tick off-chart" x={X(k)} y={PAD.t + 8} textAnchor="middle">
            ↑
          </text>
        ))}
      </svg>
      <p className="small muted">
        <span className="key train-key">■</span> training · <span className="key val-key">■</span> validation · the line marks degree {degree}
        {off.length > 0 && <> · off the chart: {off.map(([e, k]) => `degree ${k} (${e.toFixed(e > 10 ? 1 : 2)})`).join(', ')}</>}
      </p>
    </>
  );
}

/** ‖w‖ of the shown fit, against the largest one on the bench. */
function WeightMeter({ d, degree, lambda }: { d: CurveData; degree: number; lambda: number }) {
  const norm = weightNorm(fitAt(d, degree, lambda));
  const max = useMemo(() => Math.max(...d.fits.flat().map(weightNorm)), [d]);
  // A log scale: the free degree-10 fit is orders of magnitude larger than the rest.
  const share = Math.log10(1 + norm) / Math.log10(1 + max);
  return (
    <div className="loop-readout">
      <div className="mse">
        <span className="small">‖w‖ = {norm < 100 ? norm.toFixed(2) : norm.toFixed(0)}</span>
        <span className="bar" aria-hidden="true">
          <span style={{ width: `${(share * 100).toFixed(1)}%` }} />
        </span>
      </div>
    </div>
  );
}
