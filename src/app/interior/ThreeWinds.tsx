import { useMemo, useState, type ReactNode } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { adamFirstStep, OPTIMISER_NAME, OPTIMISERS, sgdLimit, type Optimiser, type Run, type TreeData } from '../../domain/backprop';
import { threeWindsPrompt } from '../../domain/prompts';
/** Up to 4 decimals, no trailing zeros: 0.005, 0.079, 0.9487. */
const num = (x: number) => String(+x.toFixed(4)).replace('-', '−');
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Winds = NonNullable<StudyKit['winds']>;

/** The plot: x from −4.6 to 1, y from −1.4 to 1.4, at one scale on both axes. */
const PW = 300;
const PH = 150;
const [X0, X1, Y0, Y1] = [-4.6, 1, -1.4, 1.4];
const SX = (x: number) => ((x - X0) / (X1 - X0)) * PW;
const SY = (y: number) => ((Y1 - y) / (Y1 - Y0)) * PH;
const pts = (path: readonly (readonly [number, number])[]) => path.map(([x, y]) => `${SX(x).toFixed(1)},${SY(y).toFixed(1)}`).join(' ');

const settingsOf = (w: TreeData['winds'][number]) => `η = ${num(w.settings.eta)}${w.kind === 'momentum' ? `, β = ${num(w.settings.beta ?? 0.9)}` : ''}`;
const outcome = (r: Run) => (r.reached !== null ? `reaches the floor at step ${r.reached}` : r.diverged !== null ? `diverges at step ${r.diverged}` : `has not reached the floor after ${r.path.length - 1} steps`);

/**
 * The Three Winds (ADR 0029, proposal §8.2): SGD, momentum and Adam on one
 * long, narrow valley, SGD at rising rates, momentum with rising memory, and
 * Adam's bias correction. Every run is made offline by scripts/tree-data.ts;
 * nothing is trained here, and nothing is kept past the visit.
 */
export function ThreeWinds({ winds, s, update, journal }: { winds: Winds; s: Visit['winds']; update: Update<'winds'>; journal?: { label: string; go(): void } }) {
  const station = winds.stations.find((x) => x.id === s.station) ?? winds.stations[0]!;
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => threeWindsPrompt(), []);
  const d = winds.data;
  return (
    <>
      <h2 id="ipanel-title">The Three Winds</h2>
      <ol className="loop-stations" aria-label="The Three Winds, station by station">
        {winds.stations.map((x) => (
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
      {station.id === 'valley' && <ValleyStation winds={winds} s={s} update={update} />}
      {station.id === 'fast' && (
        <Pick
          d={d}
          label="Learning rate"
          at={s.rate}
          setAt={(i) => update((v) => ({ ...v, rate: i }))}
          runs={d.rates.map((r) => ({ name: `η = ${num(r.eta)}`, run: r.run, kind: 'sgd' as const }))}
          note={`The limit: η < 2/${num(Math.max(d.valley.a, d.valley.b))} = ${num(sgdLimit(d.valley))}.`}
          text={winds.text.fast}
        />
      )}
      {station.id === 'memory' && (
        <Pick
          d={d}
          label="Memory β"
          at={s.beta}
          setAt={(i) => update((v) => ({ ...v, beta: i }))}
          runs={d.memory.map((m) => ({ name: `β = ${num(m.beta)}`, run: m.run, kind: 'momentum' as const }))}
          note={`About ${num(Math.round(1 / (1 - (d.memory[Math.min(s.beta, d.memory.length - 1)]!.beta))))} gradient${d.memory[Math.min(s.beta, d.memory.length - 1)]!.beta === 0 ? '' : 's'} remembered.`}
          text={winds.text.memory}
        />
      )}
      {station.id === 'correction' && <Correction winds={winds} />}
      <p className="small">
        Further reading:{' '}
        <a href={winds.reference.url} target="_blank" rel="noreferrer noopener">
          {winds.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>Optimisers with an AI tutor</summary>
        <p className="muted small">Suggested: ChatGPT, for small problems one step at a time. The prompt works in any of the three.</p>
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

/** The valley's contours (f = ½(a·x² + b·y²) at a few levels), the floor and the start. */
function ValleyPlot({ d, label, children }: { d: TreeData; label: string; children: ReactNode }) {
  const v = d.valley;
  const levels = [0.5, 2, 4.5, 8, 12.5, 0.5 * (v.a * v.start[0] ** 2 + v.b * v.start[1] ** 2)];
  const unit = PW / (X1 - X0);
  return (
    <svg className="loop-plot winds-plot" viewBox={`0 0 ${PW} ${PH}`} role="img" aria-label={label}>
      <defs>
        <clipPath id="winds-clip">
          <rect x={0} y={0} width={PW} height={PH} />
        </clipPath>
      </defs>
      <g clipPath="url(#winds-clip)">
        {levels.map((c) => (
          <ellipse key={c} className="contour" cx={SX(0)} cy={SY(0)} rx={Math.sqrt((2 * c) / v.a) * unit} ry={Math.sqrt((2 * c) / v.b) * unit} />
        ))}
        <circle className="floor" cx={SX(0)} cy={SY(0)} r={3} />
        <circle className="start" cx={SX(v.start[0])} cy={SY(v.start[1])} r={3} />
        {children}
      </g>
    </svg>
  );
}

function Leaf({ kind, path }: { kind: Optimiser; path: readonly (readonly [number, number])[] }) {
  const end = path.at(-1)!;
  return (
    <>
      <polyline className={`wind-${kind}`} points={pts(path)} />
      <circle className={`leaf wind-${kind}`} cx={SX(end[0])} cy={SY(end[1])} r={2.5} />
    </>
  );
}

function ValleyStation({ winds, s, update }: { winds: Winds; s: Visit['winds']; update: Update<'winds'> }) {
  const d = winds.data;
  const last = Math.max(...d.winds.map((w) => w.run.path.length - 1));
  const step = Math.min(s.step, last);
  const first = d.winds.reduce((a, b) => ((b.run.reached ?? Infinity) < (a.run.reached ?? Infinity) ? b : a));
  return (
    <>
      <div className="form-row stacked">
        <span className="small">Which reaches the floor first?</span>
        <Segmented label="Which reaches the floor first?" value={s.guess ?? ('' as Optimiser)} options={OPTIMISERS.map((k) => [k, OPTIMISER_NAME[k]] as const)} onChange={(g) => update((v) => ({ ...v, guess: g }))} />
      </div>
      {s.guess ? (
        <>
          <p className="small" aria-live="polite">
            <b className={s.guess === first.kind ? 'ok' : 'error'}>{s.guess === first.kind ? 'Right.' : 'Not this time.'}</b> {OPTIMISER_NAME[first.kind]}, in {first.run.reached} steps.
          </p>
          <ValleyPlot d={d} label={`The valley after ${step} steps: SGD, momentum and Adam from (${d.valley.start.join(', ')})`}>
            {d.winds.map((w) => (
              <Leaf key={w.kind} kind={w.kind} path={w.run.path.slice(0, step + 1)} />
            ))}
          </ValleyPlot>
          <Legend kinds={OPTIMISERS} />
          <div className="loop-readout">
            <label htmlFor="winds-step">
              <b>Step {step}</b>
            </label>
            <input id="winds-step" type="range" min={0} max={last} step={1} value={step} onChange={(e) => update((v) => ({ ...v, step: Number(e.target.value) }))} />
          </div>
          <div className="table-scroll">
            <table className="loop-table">
              <thead>
                <tr>
                  <th scope="col">Wind</th>
                  <th scope="col">Settings</th>
                  <th scope="col">Steps to the floor</th>
                </tr>
              </thead>
              <tbody>
                {d.winds.map((w) => (
                  <tr key={w.kind} className={w.kind === first.kind ? 'on' : ''}>
                    <th scope="row">{OPTIMISER_NAME[w.kind]}</th>
                    <td>{settingsOf(w)}</td>
                    <td>{w.run.reached ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small">{winds.text.valley}</p>
        </>
      ) : (
        <p className="muted small">Guess first: the leaves fall after.</p>
      )}
    </>
  );
}

function Pick({ d, label, at, setAt, runs, note, text }: { d: TreeData; label: string; at: number; setAt(i: number): void; runs: { name: string; run: Run; kind: Optimiser }[]; note: string; text: string }) {
  const i = Math.min(at, runs.length - 1);
  const r = runs[i]!;
  return (
    <>
      <div className="form-row stacked">
        <span className="small">{label}:</span>
        <Segmented label={label} value={String(i)} options={runs.map((x, k) => [String(k), x.name] as const)} onChange={(k) => setAt(Number(k))} />
      </div>
      <p className="small" aria-live="polite">
        <b className={r.run.reached !== null ? 'ok' : r.run.diverged !== null ? 'error' : ''}>
          {r.name}: {outcome(r.run)}.
        </b>{' '}
        {note}
      </p>
      <ValleyPlot d={d} label={`${r.name}: the path down the valley, which ${outcome(r.run)}`}>
        <Leaf kind={r.kind} path={r.run.path} />
      </ValleyPlot>
      <p className="small">{text}</p>
    </>
  );
}

function Correction({ winds }: { winds: Winds }) {
  const d = winds.data;
  const v = d.valley;
  const eta = d.winds.find((w) => w.kind === 'adam')?.settings.eta ?? 0.3;
  const g = [v.a * v.start[0], v.b * v.start[1]] as const;
  const rows = d.correction.map((c) => ({ ...c, step: g.map((gi) => adamFirstStep(gi, eta, c.correct)) }));
  return (
    <>
      <ValleyPlot d={d} label={`Adam's first ${d.correction[0]!.run.path.length - 1} steps, with the bias correction and without it`}>
        {d.correction.map((c) => (
          <polyline key={String(c.correct)} className={c.correct ? 'wind-adam' : 'wind-adam raw'} points={pts(c.run.path)} />
        ))}
      </ValleyPlot>
      <p className="muted small roots-legend">
        <span className="swatch wind-adam">with the correction</span> <span className="swatch wind-adam raw">without</span>
      </p>
      <div className="table-scroll">
        <table className="loop-table">
          <thead>
            <tr>
              <th scope="col">Adam, η = {num(eta)}</th>
              <th scope="col">First step in x</th>
              <th scope="col">First step in y</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.correct)}>
                <th scope="row">{r.correct ? 'With the correction' : 'Without'}</th>
                <td>{num(-r.step[0]!)}</td>
                <td>{num(-r.step[1]!)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small">
        The gradient at the start is ({num(g[0])}, {num(g[1])}): 25 times as steep in y, yet the first step is the same size in both.
      </p>
      <p className="small">{winds.text.correction}</p>
    </>
  );
}

function Legend({ kinds }: { kinds: readonly Optimiser[] }) {
  return (
    <p className="muted small roots-legend">
      {kinds.map((k) => (
        <span key={k} className={`swatch wind-${k}`}>
          {OPTIMISER_NAME[k]}
        </span>
      ))}{' '}
      · ellipses: equal height
    </p>
  );
}
