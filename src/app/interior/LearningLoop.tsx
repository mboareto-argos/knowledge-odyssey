import { useEffect, useRef, useState } from 'react';

import type { StudyKit } from '../../content/studyKits';
import { mse, predict, runOptimizer, type Trial } from '../../domain/learningLoop';
import type { LoopEntry, Update, Visit } from './visit';

type Loop = NonNullable<StudyKit['loop']>;

/** w with two decimals, or four when the optimiser landed between slider steps. */
const fmtW = (w: number) => (Math.abs(w * 100 - Math.round(w * 100)) < 1e-9 ? w.toFixed(2) : w.toFixed(4));
/** Three decimals near the bottom, so 0.997 and 1.000 read differently. */
const fmtLoss = (l: number) => (l < 10 ? l.toFixed(3) : l.toFixed(1));
const fmtStep = (x: number) => String(Number(x.toPrecision(3)));

const entryOf = (t: Trial): LoopEntry => ({ by: 'optimizer', w: t.tried, loss: t.triedLoss, kept: t.kept, step: t.next.step });

/** The Journey Map: the learning loop with one knob. Turn w yourself, then watch a simplified optimiser do it. */
export function LearningLoop({ loop, s, update, journal }: { loop: Loop; s: Visit['loop']; update: Update<'loop'>; journal?: { label: string; go(): void } }) {
  const { data, units } = loop;
  const w = s.w ?? loop.wStart;
  const loss = mse(w, data);
  const [running, setRunning] = useState(false);
  const pending = useRef<Trial[]>([]);
  const timer = useRef<number | undefined>(undefined);

  const apply = (ts: readonly Trial[]) => {
    if (!ts.length) return;
    update((l) => ({ ...l, w: ts.at(-1)!.next.w, log: [...l.log, ...ts.map(entryOf)] }));
  };
  const stop = () => {
    window.clearInterval(timer.current);
    timer.current = undefined;
    apply(pending.current.splice(0));
    setRunning(false);
  };
  // Leaving the panel mid-run finishes the run, so the visit state stays whole.
  useEffect(() => stop, []); // eslint-disable-line react-hooks/exhaustive-deps

  const optimise = () => {
    const trials = runOptimizer(data, w);
    update((l) => ({ ...l, station: 'optimizer' }));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return apply(trials);
    pending.current = trials;
    setRunning(true);
    timer.current = window.setInterval(() => {
      const t = pending.current.shift();
      if (t) apply([t]);
      if (!pending.current.length) stop();
    }, 320);
  };

  const station = loop.stations.find((x) => x.id === s.station) ?? loop.stations[0]!;
  const worst = Math.max(mse(loop.wRange[0], data), mse(loop.wRange[1], data));
  const bar = Math.min(1, Math.log10(1 + loss) / Math.log10(1 + worst));

  return (
    <>
      <h2 id="ipanel-title">The learning loop</h2>
      <ol className="loop-stations" aria-label="The loop, station by station">
        {loop.stations.map((x, i) => (
          <li key={x.id}>
            <button type="button" className={x.id === station.id ? 'on' : ''} aria-pressed={x.id === station.id} onClick={() => update((l) => ({ ...l, station: x.id }))}>
              {x.label}
            </button>
            {i < loop.stations.length - 1 ? <span aria-hidden="true">→</span> : <span aria-hidden="true">↺</span>}
          </li>
        ))}
      </ol>
      <p className="station-text" aria-live="polite">
        <b>{station.label}:</b> {station.text}
      </p>

      <Plot loop={loop} w={w} />

      <div className="loop-readout">
        <label htmlFor="loop-w">
          <b>w = {fmtW(w)}</b> <span className="muted small">model: time = w × size + {data.b} {units.y}</span>
        </label>
        <input
          id="loop-w"
          type="range"
          min={loop.wRange[0]}
          max={loop.wRange[1]}
          step={loop.wStep}
          value={w}
          disabled={running}
          onChange={(e) => update((l) => ({ ...l, w: Number(e.target.value), station: 'prediction' }))}
        />
        <div className="mse">
          <span>
            <b>MSE</b> {fmtLoss(loss)} {units.y}²
          </span>
          <span className="bar" aria-hidden="true">
            <span style={{ width: `${100 * bar}%` }} />
          </span>
        </div>
      </div>

      <table className="loop-table small">
        <caption className="sr">Each example: observed time, predicted time and the error</caption>
        <thead>
          <tr>
            <th scope="col">
              size ({units.x})
            </th>
            <th scope="col">observed</th>
            <th scope="col">predicted</th>
            <th scope="col">error</th>
          </tr>
        </thead>
        <tbody>
          {data.x.map((x, i) => {
            const p = predict(w, data.b, x);
            const e = p - data.y[i]!;
            return (
              <tr key={x}>
                <td>{x}</td>
                <td>{data.y[i]}</td>
                <td>{p.toFixed(1)}</td>
                <td className={Math.abs(e) < 2 ? 'ok' : ''}>
                  {e > 0 ? '+' : ''}
                  {e.toFixed(1)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="form-row">
        <button type="button" className="ghost" disabled={running} onClick={() => update((l) => ({ ...l, station: 'loss', log: [...l.log, { by: 'you', w, loss }] }))}>
          Log this try
        </button>
        <button type="button" className="small-primary" disabled={running} onClick={optimise}>
          {running ? 'The optimizer is trying…' : 'Let the optimizer try'}
        </button>
        <button type="button" className="ghost" disabled={running} onClick={() => update((l) => ({ ...l, w: null, log: [], station: 'data' }))}>
          Reset
        </button>
      </div>
      <p className="small note">{loop.simplified}</p>

      <h3>Tries · {s.log.length}</h3>
      {s.log.length ? (
        <ol className="loop-log small" aria-live="polite">
          {s.log.map((e, i) => (
            <li key={i} className={e.by === 'optimizer' ? (e.kept ? 'kept' : 'dropped') : 'you'}>
              {e.by === 'you' ? 'you:' : 'try'} w = {fmtW(e.w)} → MSE {fmtLoss(e.loss)}
              {e.by === 'optimizer' && (e.kept ? ' ✓ kept' : ` ✗ not better — step halved to ${fmtStep(e.step!)}`)}
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted small">Move w, log a try, or let the optimizer try from where you are.</p>
      )}

      <p>{loop.closing}</p>
      {journal && (
        <button type="button" className="ghost" onClick={journal.go}>
          Go to the {journal.label}
        </button>
      )}
      <p className="muted small">Nothing here is recorded: it is a place to try the idea, as often as you like.</p>
    </>
  );
}

/** Observed points, the model's line, its predictions and the errors between them. */
function Plot({ loop, w }: { loop: Loop; w: number }) {
  const { data, units } = loop;
  const W = 320;
  const H = 200;
  const m = { l: 36, r: 8, t: 8, b: 26 };
  const xMax = Math.max(...data.x) + 10;
  const yMax = Math.ceil((loop.wRange[1] * Math.max(...data.x) + data.b) / 50) * 50;
  const sx = (x: number) => m.l + (x / xMax) * (W - m.l - m.r);
  const sy = (y: number) => H - m.b - (Math.min(yMax, Math.max(0, y)) / yMax) * (H - m.t - m.b);
  const clipX = (yAt: number) => Math.min(xMax, Math.max(0, (yAt - data.b) / (w || 1e-9)));
  const xEnd = predict(w, data.b, xMax) > yMax ? clipX(yMax) : xMax;
  return (
    <svg className="loop-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Response time against payload size, with the model's line for w = ${fmtW(w)}`}>
      <line x1={m.l} y1={H - m.b} x2={W - m.r} y2={H - m.b} className="axis" />
      <line x1={m.l} y1={m.t} x2={m.l} y2={H - m.b} className="axis" />
      {[0, yMax / 2, yMax].map((y) => (
        <text key={y} x={m.l - 4} y={sy(y) + 3} className="tick" textAnchor="end">
          {y}
        </text>
      ))}
      {data.x.map((x) => (
        <text key={x} x={sx(x)} y={H - m.b + 12} className="tick" textAnchor="middle">
          {x}
        </text>
      ))}
      <text x={W - m.r} y={H - 2} className="tick" textAnchor="end">
        {units.xName} ({units.x})
      </text>
      <text x={m.l + 4} y={m.t + 8} className="tick">
        {units.yName} ({units.y})
      </text>
      <line x1={sx(0)} y1={sy(data.b)} x2={sx(xEnd)} y2={sy(predict(w, data.b, xEnd))} className="model" />
      {data.x.map((x, i) => {
        const p = predict(w, data.b, x);
        return (
          <g key={x}>
            <line x1={sx(x)} y1={sy(data.y[i]!)} x2={sx(x)} y2={sy(p)} className="residual" />
            <rect x={sx(x) - 2.5} y={sy(p) - 2.5} width={5} height={5} className="prediction" />
            <circle cx={sx(x)} cy={sy(data.y[i]!)} r={3.5} className="observed" />
          </g>
        );
      })}
    </svg>
  );
}
