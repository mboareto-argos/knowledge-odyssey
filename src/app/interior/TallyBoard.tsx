import { useMemo, useState, type ReactNode } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { accuracySe, gaussLogLik, gaussMle, mean, normalPdf, paired, sampleMeans, standardError, summary } from '../../domain/stats';
import { claimsPrompt, likelihoodLabPrompt } from '../../domain/prompts';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Tally = NonNullable<StudyKit['tally']>;

const f = (x: number, d: number) => x.toFixed(d);
const sdOf = (xs: readonly number[]) => Math.sqrt(xs.reduce((s, x) => s + (x - mean(xs)) ** 2, 0) / (xs.length - 1));

/**
 * The readings' axis: 41.5 to 42.6 m drawn to scale, then a break and the
 * misread far off at the right edge, so the good readings stay readable.
 */
const AXIS = { lo: 41.5, hi: 42.6 } as const;
function readingsAxis(W: number, m: { l: number; r: number }) {
  const right = W - m.r - 34;
  const px = (v: number) => (v <= AXIS.hi ? m.l + ((v - AXIS.lo) / (AXIS.hi - AXIS.lo)) * (right - m.l) : W - m.r - 10);
  return { px, right };
}

/** The Tally Board: readings and their summaries, samples of means, and the likelihood. */
export function TallyBoard({ tally, s, update, journal }: { tally: Tally; s: Visit['tally']; update: Update<'tally'>; journal?: { label: string; go(): void } }) {
  const station = tally.stations.find((x) => x.id === s.station) ?? tally.stations[0]!;
  const xs = useMemo(() => (s.misread ? [...tally.readings, tally.misread] : [...tally.readings]), [s.misread, tally.readings, tally.misread]);
  const misread = (
    <button type="button" className={s.misread ? 'small-primary' : 'ghost'} aria-pressed={s.misread} onClick={() => update((v) => ({ ...v, misread: !v.misread }))}>
      Include the misread ({f(tally.misread, 1)})
    </button>
  );

  return (
    <>
      <h2 id="ipanel-title">The Tally Board</h2>
      <ol className="loop-stations" aria-label="The Tally Board, station by station">
        {tally.stations.map((x) => (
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

      {station.id === 'readings' && (
        <>
          <Pins xs={xs} misread={tally.misread} />
          <div className="form-row">{misread}</div>
          <ReadingsTable tally={tally} misread={s.misread} />
          <p className="small">
            <b>{tally.text.readings}</b>
          </p>
        </>
      )}

      {station.id === 'samples' && <Samples tally={tally} s={s} update={update} />}

      {station.id === 'likelihood' && <Likelihood tally={tally} xs={xs} s={s} update={update} misread={misread} />}

      <p className="small">
        Further reading:{' '}
        <a href={tally.reference.url} target="_blank" rel="noreferrer noopener">
          {tally.reference.title} ↗
        </a>
      </p>
      {journal && (
        <button type="button" className="ghost" onClick={journal.go}>
          Go to the {journal.label}
        </button>
      )}
      <p className="muted small">Nothing here is recorded: it is a place to try the idea, as often as you like.</p>
    </>
  );
}

function ReadingsTable({ tally, misread }: { tally: Tally; misread: boolean }) {
  const rows = [
    { label: `with the misread`, on: misread, s: summary([...tally.readings, tally.misread]) },
    { label: `without it`, on: !misread, s: summary(tally.readings) },
  ];
  return (
    <table className="loop-table small stats-table">
      <caption className="sr">Summaries of the readings, with and without the misread</caption>
      <thead>
        <tr>
          <th scope="col">readings</th>
          <th scope="col">n</th>
          <th scope="col">mean</th>
          <th scope="col">median</th>
          <th scope="col">SD (n − 1)</th>
          <th scope="col">SD (n)</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label} className={r.on ? 'on' : ''}>
            <th scope="row">{r.label}</th>
            <td>{r.s.n}</td>
            <td>{f(r.s.mean, 2)}</td>
            <td>{f(r.s.median, 2)}</td>
            <td>{f(r.s.sdSample, 2)}</td>
            <td>{f(r.s.sdMle, 3)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** One pin per reading, stacked in 0.1 m bins, with the mean, the median and ±1 SD. */
function Pins({ xs, misread }: { xs: readonly number[]; misread: number }) {
  const W = 320;
  const H = 130;
  const m = { l: 12, r: 8, t: 10, b: 26 };
  const { px, right } = readingsAxis(W, m);
  const s = summary(xs);
  const stacks = new Map<number, number>();
  const pins = xs.map((x) => {
    const k = Math.round(x * 10);
    const i = stacks.get(k) ?? 0;
    stacks.set(k, i + 1);
    return { x, i };
  });
  const clamp = (v: number) => Math.min(AXIS.hi, Math.max(AXIS.lo, v));
  const lo = s.mean - s.sdSample;
  const hi = s.mean + s.sdSample;
  const base = H - m.b;
  return (
    <svg className="loop-plot tally-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${xs.length} readings: mean ${f(s.mean, 2)}, median ${f(s.median, 2)}, standard deviation ${f(s.sdSample, 2)}`}>
      <rect x={px(clamp(lo))} y={m.t} width={px(clamp(hi)) - px(clamp(lo))} height={base - m.t} className="sd-band" />
      <line x1={m.l} y1={base} x2={right} y2={base} className="axis" />
      <line x1={right + 14} y1={base} x2={W - m.r} y2={base} className="axis" />
      <text x={right + 7} y={base + 3} className="tick" textAnchor="middle">
        ⋯
      </text>
      {[41.6, 41.8, 42.0, 42.2, 42.4].map((v) => (
        <text key={v} x={px(v)} y={base + 12} className="tick" textAnchor="middle">
          {f(v, 1)}
        </text>
      ))}
      <text x={px(misread)} y={base + 12} className="tick" textAnchor="middle">
        {f(misread, 1)}
      </text>
      <text x={W - m.r} y={H - 2} className="tick" textAnchor="end">
        span (m)
      </text>
      {pins.map((p, k) => (
        <circle key={k} cx={px(p.x)} cy={base - 6 - p.i * 9} r={3.5} className={p.x === misread ? 'pin misread' : 'pin'} />
      ))}
      <line x1={px(s.median)} y1={m.t} x2={px(s.median)} y2={base} className="median-line" />
      <line x1={px(s.mean)} y1={m.t} x2={px(s.mean)} y2={base} className="mean-line" />
      <text x={px(s.mean) + (s.mean > s.median ? -3 : 3)} y={m.t + 8} className="tick mean-label" textAnchor={s.mean > s.median ? 'end' : 'start'}>
        mean {f(s.mean, 2)}
      </text>
      <text x={px(s.median) + (s.mean > s.median ? -3 : 3)} y={m.t + 18} className="tick median-label" textAnchor={s.mean > s.median ? 'end' : 'start'}>
        median {f(s.median, 2)}
      </text>
      {(lo < AXIS.lo || hi > AXIS.hi) && (
        <text x={m.l + 2} y={m.t + 40} className="tick">
          ±1 SD runs off the chart: {f(lo, 2)} to {f(hi, 2)}
        </text>
      )}
    </svg>
  );
}

function Samples({ tally, s, update }: { tally: Tally; s: Visit['tally']; update: Update<'tally'> }) {
  const n = s.n ?? tally.ns[0]!;
  const { mu, sigma } = tally.population;
  const se = standardError(sigma, n);
  // Draw k (from 1) uses seed + k − 1: the same visit, redone, shows the same draws.
  const means = useMemo(() => (s.draws ? sampleMeans(tally.seed + s.draws - 1, n, tally.samples, mu, sigma) : []), [s.draws, n, tally.seed, tally.samples, mu, sigma]);
  const p = tally.paired;
  const total = p.both + p.onlyA + p.onlyB + p.neither;
  const accA = (p.both + p.onlyA) / total;
  const accB = (p.both + p.onlyB) / total;
  const cmp = paired(p.onlyA, p.onlyB, total);
  const big = paired(p.onlyA * p.scale, p.onlyB * p.scale, total * p.scale);
  const [ai, setAi] = useState<AssistantId>('gemini');
  const prompt = useMemo(() => claimsPrompt(), []);
  return (
    <>
      <div className="form-row">
        <span className="small">Readings per sample, n:</span>
        <Segmented label="Readings per sample" value={String(n)} options={tally.ns.map((x) => [String(x), String(x)] as const)} onChange={(x) => update((v) => ({ ...v, n: Number(x), draws: 0 }))} />
      </div>
      <Histogram means={means} mu={mu} se={se} sigma={sigma} />
      <div className="form-row">
        <button type="button" className="small-primary" onClick={() => update((v) => ({ ...v, n, draws: v.draws + 1 }))}>
          Draw {tally.samples} samples
        </button>
        <button type="button" className="ghost" disabled={!s.draws} onClick={() => update((v) => ({ ...v, draws: 0 }))}>
          Reset
        </button>
      </div>
      <p className="small" aria-live="polite">
        {s.draws ? (
          <>
            <b>
              Draw {s.draws}: the {tally.samples} means spread {f(sdOf(means), 4)} m; σ / √n = {f(sigma, 1)} / √{n} = {f(se, 4)} m.
            </b>{' '}
            {tally.text.samples}
          </>
        ) : (
          <>The curve is Normal(μ = {mu}, σ = {f(se, 3)}): where the means should pile up. Draw to see them.</>
        )}
      </p>

      <h3>The same idea for a metric</h3>
      <p className="small">
        An accuracy is a mean of yes/no results. Model A gets {f(accA * 100, 0)}% on {total} test examples: give or take {f(accuracySe(accA, total) * 100, 1)} points, the standard error √(p(1 − p)/n) = {f(accuracySe(accA, total), 4)}. Model B gets {f(accB * 100, 0)}% on the same examples.
      </p>
      <table className="loop-table small stats-table">
        <caption className="sr">Both models on the same test examples</caption>
        <thead>
          <tr>
            <th scope="col" />
            <th scope="col">B right</th>
            <th scope="col">B wrong</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">A right</th>
            <td>{p.both}</td>
            <td className="hot">{p.onlyA}</td>
          </tr>
          <tr>
            <th scope="row">A wrong</th>
            <td className="hot">{p.onlyB}</td>
            <td>{p.neither}</td>
          </tr>
        </tbody>
      </table>
      <p className="small">
        Only the {cmp.disagreements} disagreements decide: {p.onlyB} for B, {p.onlyA} for A. If the models were equally good, each would be a coin flip: about {f(cmp.expected, 0)} ± {f(cmp.spread, 2)} for B. {p.onlyB} is about {f(cmp.zDisagree, 2)} of those spreads above {f(cmp.expected, 0)} — the same as the paired difference, {f(cmp.diff, 2)} with a standard error of {f(cmp.se, 4)}.
      </p>
      <p className="small">
        <b>{tally.text.metric}</b> Ten times more examples at the same rates ({p.onlyB * p.scale} against {p.onlyA * p.scale}) would put the gap at about {f(big.zDisagree, 2)} spreads.
      </p>
      <details>
        <summary>Judge real claims with an AI assistant</summary>
        <p className="muted small">Suggested: Gemini, for finding sources and comparing them in a table. The prompt works in any of the three.</p>
        <AssistantPicker value={ai} onChange={setAi} />
        <PromptBox prompt={prompt} assistant={assistantOf(ai)} rows={7} />
      </details>
    </>
  );
}

/** The latest Draw's means in 0.02 m bins, with the Normal they should follow. */
function Histogram({ means, mu, se, sigma }: { means: readonly number[]; mu: number; se: number; sigma: number }) {
  const W = 320;
  const H = 130;
  const m = { l: 12, r: 8, t: 8, b: 26 };
  const lo = mu - 4 * sigma;
  const hi = mu + 4 * sigma;
  const bw = 0.02;
  const bins = Math.round((hi - lo) / bw);
  const counts = new Array<number>(bins).fill(0);
  for (const x of means) {
    const k = Math.floor((x - lo) / bw);
    if (k >= 0 && k < bins) counts[k]!++;
  }
  const count = means.length || 200;
  const expected = (x: number) => count * bw * normalPdf(x, mu, se);
  const yMax = Math.max(expected(mu), ...counts) * 1.1;
  const sx = (x: number) => m.l + ((x - lo) / (hi - lo)) * (W - m.l - m.r);
  const sy = (c: number) => H - m.b - (c / yMax) * (H - m.t - m.b);
  const curve = Array.from({ length: 161 }, (_, i) => lo + ((hi - lo) * i) / 160).map((x) => `${sx(x)},${sy(expected(x))}`);
  return (
    <svg className="loop-plot tally-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={means.length ? `${means.length} sample means` : 'No samples drawn yet'}>
      <line x1={m.l} y1={H - m.b} x2={W - m.r} y2={H - m.b} className="axis" />
      {[41.4, 41.7, 42.0, 42.3, 42.6].map((v) => (
        <text key={v} x={sx(v)} y={H - m.b + 12} className="tick" textAnchor="middle">
          {f(v, 1)}
        </text>
      ))}
      <text x={W - m.r} y={H - 2} className="tick" textAnchor="end">
        mean of each sample (m)
      </text>
      {counts.map((c, k) => (c ? <rect key={k} x={sx(lo + k * bw) + 0.5} y={sy(c)} width={Math.max(1, sx(lo + bw) - sx(lo) - 1)} height={H - m.b - sy(c)} className="hist-bar" /> : null))}
      <polyline points={curve.join(' ')} className="curve" />
    </svg>
  );
}

function Likelihood({ tally, xs, s, update, misread }: { tally: Tally; xs: readonly number[]; s: Visit['tally']; update: Update<'tally'>; misread: ReactNode }) {
  const mu = s.mu ?? 41.9;
  const sigma = s.sigma ?? tally.population.sigma;
  const best = gaussMle(xs);
  const bestSigma = Math.sqrt(best.sigma2);
  const sampleVar = best.sigma2 * (xs.length / (xs.length - 1));
  const [ai, setAi] = useState<AssistantId>('claude');
  const prompt = useMemo(() => likelihoodLabPrompt(), []);
  return (
    <>
      <Density xs={xs} mu={mu} sigma={sigma} misread={tally.misread} />
      <div className="loop-readout">
        <label htmlFor="tally-mu">
          <b>μ = {f(mu, 2)}</b>
        </label>
        <input id="tally-mu" type="range" min={41.6} max={42.8} step={0.01} value={mu} onChange={(e) => update((v) => ({ ...v, mu: Number(e.target.value) }))} />
        <label htmlFor="tally-sigma">
          <b>σ = {f(sigma, 3)}</b> <span className="muted small">(the standard deviation; σ² = {f(sigma * sigma, 4)})</span>
        </label>
        <input id="tally-sigma" type="range" min={0.05} max={2} step={0.005} value={sigma} onChange={(e) => update((v) => ({ ...v, sigma: Number(e.target.value) }))} />
      </div>
      <LogLik xs={xs} mu={mu} sigma={sigma} />
      <p className="small" aria-live="polite">
        <b>
          ℓ(μ = {f(mu, 2)}, σ = {f(sigma, 3)}) = {f(gaussLogLik(xs, mu, sigma), 2)}.
        </b>{' '}
        With σ held still, ℓ is highest at μ = {f(best.mu, 2)}, the mean of the {xs.length} readings.
      </p>
      <p className="small">
        The most likely σ is {f(bestSigma, 3)} (σ² = {f(best.sigma2, 4)}, dividing by n), against the sample’s {f(Math.sqrt(sampleVar), 3)} (σ² = {f(sampleVar, 4)}, dividing by n − 1). The first is the maximum-likelihood estimate, biased low; the second is the sample variance.
      </p>
      <div className="form-row">
        <button type="button" className="ghost" onClick={() => update((v) => ({ ...v, mu: Math.min(42.8, best.mu), sigma: Math.min(2, bestSigma) }))}>
          Set μ and σ to the most likely
        </button>
        {misread}
      </div>
      {s.misread && (
        <p className="small">
          <b>{tally.text.likelihood}</b>
        </p>
      )}
      <p className="small note">{tally.text.bridge}</p>
      <details>
        <summary>Run the experiment with an AI pair programmer</summary>
        <p className="muted small">Suggested: Claude, for reviewing your code and building small interactive plots. The prompt works in any of the three.</p>
        <AssistantPicker value={ai} onChange={setAi} />
        <PromptBox prompt={prompt} assistant={assistantOf(ai)} rows={7} />
      </details>
    </>
  );
}

/** The readings as dots, with the density of Normal(μ, σ) over them. */
function Density({ xs, mu, sigma, misread }: { xs: readonly number[]; mu: number; sigma: number; misread: number }) {
  const W = 320;
  const H = 120;
  const m = { l: 12, r: 8, t: 8, b: 26 };
  const { px, right } = readingsAxis(W, m);
  const base = H - m.b;
  const grid = Array.from({ length: 121 }, (_, i) => AXIS.lo + ((AXIS.hi - AXIS.lo) * i) / 120);
  const top = Math.max(normalPdf(mu, mu, sigma), 1e-9);
  const sy = (d: number) => base - (d / top) * (base - m.t);
  const stacks = new Map<number, number>();
  return (
    <svg className="loop-plot tally-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`The readings under Normal(μ = ${f(mu, 2)}, σ = ${f(sigma, 3)})`}>
      <line x1={m.l} y1={base} x2={right} y2={base} className="axis" />
      <line x1={right + 14} y1={base} x2={W - m.r} y2={base} className="axis" />
      <text x={right + 7} y={base + 3} className="tick" textAnchor="middle">
        ⋯
      </text>
      {[41.6, 41.8, 42.0, 42.2, 42.4].map((v) => (
        <text key={v} x={px(v)} y={base + 12} className="tick" textAnchor="middle">
          {f(v, 1)}
        </text>
      ))}
      <text x={px(misread)} y={base + 12} className="tick" textAnchor="middle">
        {f(misread, 1)}
      </text>
      <polyline points={grid.map((x) => `${px(x)},${sy(normalPdf(x, mu, sigma))}`).join(' ')} className="curve" />
      <line x1={px(Math.min(AXIS.hi, mu))} y1={m.t} x2={px(Math.min(AXIS.hi, mu))} y2={base} className="mean-line" />
      {xs.map((x, k) => {
        const key = Math.round(x * 10);
        const i = stacks.get(key) ?? 0;
        stacks.set(key, i + 1);
        return <circle key={k} cx={px(x)} cy={base - 4 - i * 7} r={3} className={x === misread ? 'pin misread' : 'pin'} />;
      })}
      <text x={W - m.r} y={H - 2} className="tick" textAnchor="end">
        span (m)
      </text>
    </svg>
  );
}

/** ℓ(μ) with σ held still, and the current μ on it. */
function LogLik({ xs, mu, sigma }: { xs: readonly number[]; mu: number; sigma: number }) {
  const W = 320;
  const H = 100;
  const m = { l: 12, r: 8, t: 10, b: 22 };
  const lo = 41.6;
  const hi = 42.8;
  const grid = Array.from({ length: 121 }, (_, i) => lo + ((hi - lo) * i) / 120);
  const ls = grid.map((x) => gaussLogLik(xs, x, sigma));
  const top = Math.max(...ls);
  const bottom = Math.min(...ls);
  const sx = (x: number) => m.l + ((x - lo) / (hi - lo)) * (W - m.l - m.r);
  const sy = (l: number) => H - m.b - ((l - bottom) / Math.max(1e-9, top - bottom)) * (H - m.t - m.b);
  const peak = mean(xs);
  return (
    <svg className="loop-plot tally-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`The log-likelihood against μ, highest at ${f(peak, 2)}`}>
      <line x1={m.l} y1={H - m.b} x2={W - m.r} y2={H - m.b} className="axis" />
      {[41.6, 41.9, 42.2, 42.5, 42.8].map((v, i, all) => (
        <text key={v} x={sx(v)} y={H - m.b + 12} className="tick" textAnchor={i === 0 ? 'start' : i === all.length - 1 ? 'end' : 'middle'}>
          {f(v, 1)}
        </text>
      ))}
      <text x={m.l + 2} y={m.t} className="tick">
        ℓ(μ), σ fixed
      </text>
      <text x={W - m.r} y={H - 1} className="tick" textAnchor="end">
        μ (m)
      </text>
      <polyline points={grid.map((x, i) => `${sx(x)},${sy(ls[i]!)}`).join(' ')} className="curve" />
      <circle cx={sx(peak)} cy={sy(gaussLogLik(xs, peak, sigma))} r={3} className="minimum" />
      <circle cx={sx(mu)} cy={sy(gaussLogLik(xs, mu, sigma))} r={3.5} className="path-dot" />
    </svg>
  );
}
