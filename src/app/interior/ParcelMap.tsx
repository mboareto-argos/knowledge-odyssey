import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { bayesDrillPrompt } from '../../domain/prompts';
import { baseRateForHalf, counts, likelihoodRatio, posterior, update as bayesUpdate, type Counts } from '../../domain/stats';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Parcels = NonNullable<StudyKit['parcels']>;

/** A share as a percentage, with as few decimals as it needs (0.1%, 2%, 26.9%). */
export function pct(x: number, d = 1): string {
  const v = x * 100;
  const t = Number.isInteger(Math.round(v * 1e6) / 1e6) ? String(Math.round(v)) : v.toFixed(d);
  return `${t}%`;
}
/** A number with up to four decimals, trailing zeros dropped (0.9, 0.001, 16.2). */
const num = (x: number) => (Math.abs(x - Math.round(x)) < 1e-9 ? String(Math.round(x)) : String(Number(x.toFixed(4))));
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** a : b, in lowest terms when both are whole. */
function ratio(a: number, b: number): string {
  const whole = (x: number) => Math.abs(x - Math.round(x)) < 1e-9;
  if (whole(a) && whole(b) && Math.round(b) !== 0) {
    const g = gcd(Math.round(a), Math.round(b)) || 1;
    return `${Math.round(a) / g} : ${Math.round(b) / g}`;
  }
  return `${num(a)} : ${num(b)}`;
}

/** The Parcel Map: a clue flags some parcels; how likely is fraud given a flag, and given two? */
export function ParcelMap({ parcels, s, update, journal }: { parcels: Parcels; s: Visit['parcels']; update: Update<'parcels'>; journal?: { label: string; go(): void } }) {
  const station = parcels.stations.find((x) => x.id === s.station) ?? parcels.stations[0]!;
  const base = s.base ?? parcels.base;
  const recall = s.recall ?? parcels.recall;
  const fpr = s.fpr ?? parcels.fpr;
  const c = useMemo(() => counts(parcels.total, base, recall, fpr), [parcels.total, base, recall, fpr]);
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => bayesDrillPrompt(), []);
  const controls = (
    <div className="parcel-controls">
      <Control label="Fraud (base rate)" value={base} options={parcels.bases} onChange={(x) => update((v) => ({ ...v, base: x }))} />
      <Control label="Flags fraud (recall)" value={recall} options={parcels.recalls} onChange={(x) => update((v) => ({ ...v, recall: x }))} />
      <Control label="Flags honest (false-positive rate)" value={fpr} options={parcels.fprs} onChange={(x) => update((v) => ({ ...v, fpr: x }))} />
    </div>
  );

  return (
    <>
      <h2 id="ipanel-title">The Parcel Map</h2>
      <ol className="loop-stations" aria-label="The Parcel Map, station by station">
        {parcels.stations.map((x) => (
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

      {station.id === 'count' && (
        <>
          <Grid parcels={parcels} c={c} revealed={s.revealed} />
          {!s.revealed ? (
            <>
              <div className="form-row">
                <span className="small">Your guess, before you look:</span>
                <Segmented label="Your guess" value={s.guess === null ? '' : String(s.guess)} options={parcels.guesses.map((g) => [String(g), `≈${pct(g)}`] as const)} onChange={(x) => update((v) => ({ ...v, guess: Number(x) }))} />
              </div>
              <div className="form-row">
                <button type="button" className="small-primary" disabled={s.guess === null} onClick={() => update((v) => ({ ...v, revealed: true }))}>
                  Reveal the parcels
                </button>
                {s.guess === null && <span className="muted small">Pick a guess first: it is not saved or scored.</span>}
              </div>
            </>
          ) : (
            <Reveal parcels={parcels} c={c} base={base} recall={recall} fpr={fpr} guess={s.guess} />
          )}
          {s.revealed && controls}
        </>
      )}

      {station.id === 'update' && (
        <>
          {controls}
          <Curve parcels={parcels} base={base} recall={recall} fpr={fpr} />
          <SecondClue parcels={parcels} s={s} update={update} c={c} />
        </>
      )}

      <p className="small">
        Further reading:{' '}
        <a href={parcels.reference.url} target="_blank" rel="noreferrer noopener">
          {parcels.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>More Bayes problems with an AI tutor</summary>
        <p className="muted small">Suggested: ChatGPT, for drilling problems one at a time and keeping score. The prompt works in any of the three.</p>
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

function Control({ label, value, options, onChange }: { label: string; value: number; options: readonly number[]; onChange(x: number): void }) {
  return (
    <div className="parcel-control">
      <span className="small">{label}:</span>
      <Segmented label={label} value={String(value)} options={options.map((o) => [String(o), pct(o)] as const)} onChange={(x) => onChange(Number(x))} />
    </div>
  );
}

const KINDS = ['tp', 'fn', 'fp', 'tn'] as const;
const KIND_LABEL: Record<(typeof KINDS)[number], string> = { tp: 'fraud, flagged', fn: 'fraud, missed', fp: 'honest, flagged', tn: 'honest, not flagged' };

/** A thousand parcels, in blocks: flagged fraud, missed fraud, flagged honest, the rest. */
function Grid({ parcels, c, revealed }: { parcels: Parcels; c: Counts; revealed: boolean }) {
  const cols = parcels.cols;
  const rows = Math.ceil(parcels.total / cols);
  const cell = 8;
  const W = cols * cell;
  const H = rows * cell;
  const kinds: (typeof KINDS)[number][] = [];
  for (const k of KINDS) for (let i = 0; i < c[k]; i++) kinds.push(k);
  return (
    <>
      <svg
        className="loop-plot parcel-plot"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={revealed ? `${parcels.total} parcels: ${c.tp} fraud flagged, ${c.fn} fraud missed, ${c.fp} honest flagged, ${c.tn} honest not flagged` : `${parcels.total} parcels, not revealed yet`}
      >
        {kinds.map((k, i) => (
          <rect key={i} x={(i % cols) * cell + 0.5} y={Math.floor(i / cols) * cell + 0.5} width={cell - 1} height={cell - 1} className={revealed ? `parcel ${k}` : 'parcel'} />
        ))}
      </svg>
      {revealed && (
        <ul className="parcel-legend small">
          {KINDS.map((k) => (
            <li key={k}>
              <span className={`swatch ${k}`} aria-hidden="true" /> {c[k]} {KIND_LABEL[k]}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Reveal({ parcels, c, base, recall, fpr, guess }: { parcels: Parcels; c: Counts; base: number; recall: number; fpr: number; guess: number | null }) {
  const flagged = c.tp + c.fp;
  const exact = posterior(base, recall, fpr);
  return (
    <>
      <table className="loop-table small stats-table">
        <caption className="sr">The parcels, counted</caption>
        <thead>
          <tr>
            <th scope="col" />
            <th scope="col">fraud</th>
            <th scope="col">honest</th>
            <th scope="col">total</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">flagged</th>
            <td className="hot">{c.tp}</td>
            <td>{c.fp}</td>
            <td>{flagged}</td>
          </tr>
          <tr>
            <th scope="row">not flagged</th>
            <td>{c.fn}</td>
            <td>{c.tn}</td>
            <td>{c.fn + c.tn}</td>
          </tr>
        </tbody>
      </table>
      <p className="small" aria-live="polite">
        <b>
          P(fraud | flag) = {c.tp} / {flagged} ≈ {pct(c.tp / flagged)}
        </b>
        {guess !== null && <> — you guessed ≈{pct(guess)}</>}. The recall, P(flag | fraud), is {c.tp} / {c.tp + c.fn} = {pct(c.tp / (c.tp + c.fn))}.
      </p>
      <p className="small">
        Bayes’ rule, with the same numbers: P(fraud | flag) = P(flag | fraud) · P(fraud) / P(flag) = {num(recall)} · {num(base)} / ({num(recall)} · {num(base)} + {num(fpr)} · {num(1 - base)}) ≈ {pct(exact)}.
      </p>
      {c.rounded && <p className="small muted">The counts are rounded to whole parcels; the formula gives the exact {pct(exact, 2)}.</p>}
      <p className="small">
        <b>{parcels.text.reveal}</b>
      </p>
    </>
  );
}

/** P(fraud | flag) against the base rate, on a log scale, for the first clue's recall and false-positive rate. */
function Curve({ parcels, base, recall, fpr }: { parcels: Parcels; base: number; recall: number; fpr: number }) {
  const W = 320;
  const H = 150;
  const m = { l: 34, r: 8, t: 8, b: 26 };
  const lo = Math.log10(0.001);
  const hi = Math.log10(0.5);
  const sx = (p: number) => m.l + ((Math.log10(p) - lo) / (hi - lo)) * (W - m.l - m.r);
  const sy = (q: number) => H - m.b - q * (H - m.t - m.b);
  const grid = Array.from({ length: 121 }, (_, i) => 10 ** (lo + ((hi - lo) * i) / 120));
  const half = baseRateForHalf(recall, fpr);
  const rows = [...parcels.curve, half].sort((a, b) => a - b);
  return (
    <>
      <svg className="loop-plot parcel-curve" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`P(fraud | flag) against the base rate; half at ${pct(half, 2)}`}>
        <line x1={m.l} y1={H - m.b} x2={W - m.r} y2={H - m.b} className="axis" />
        <line x1={m.l} y1={m.t} x2={m.l} y2={H - m.b} className="axis" />
        {[0.001, 0.01, 0.1, 0.5].map((p, i, all) => (
          <text key={p} x={sx(p)} y={H - m.b + 12} className="tick" textAnchor={i === all.length - 1 ? 'end' : 'middle'}>
            {pct(p)}
          </text>
        ))}
        {[0, 0.5, 1].map((q) => (
          <text key={q} x={m.l - 4} y={sy(q) + 3} className="tick" textAnchor="end">
            {pct(q)}
          </text>
        ))}
        <text x={W - m.r} y={H - 2} className="tick" textAnchor="end">
          base rate (log scale)
        </text>
        <line x1={m.l} y1={sy(0.5)} x2={W - m.r} y2={sy(0.5)} className="half-line" />
        <polyline points={grid.map((p) => `${sx(p)},${sy(posterior(p, recall, fpr))}`).join(' ')} className="curve" />
        <circle cx={sx(half)} cy={sy(0.5)} r={3} className="minimum" />
        <circle cx={sx(base)} cy={sy(posterior(base, recall, fpr))} r={3.5} className="path-dot" />
      </svg>
      <table className="loop-table small stats-table">
        <caption className="sr">P(fraud | flag) at some base rates</caption>
        <thead>
          <tr>
            <th scope="col">base rate</th>
            <th scope="col">P(fraud | flag)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p} className={Math.abs(p - base) < 1e-12 ? 'on' : ''}>
              <th scope="row">{p === half ? `≈${pct(p, 2)} (= ${num(fpr)} / ${num(recall + fpr)})` : pct(p)}</th>
              <td>{pct(posterior(p, recall, fpr))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/** A second clue, independent of the first given the class: the first clue's answer becomes the prior. */
function SecondClue({ parcels, s, update, c }: { parcels: Parcels; s: Visit['parcels']; update: Update<'parcels'>; c: Counts }) {
  const r2 = s.recall2 ?? parcels.recall;
  const f2 = s.fpr2 ?? parcels.fpr;
  const flagged = c.tp + c.fp;
  const prior = c.tp / flagged;
  const u = bayesUpdate(prior, r2, f2);
  const lr = likelihoodRatio(r2, f2);
  const lr1 = likelihoodRatio(s.recall ?? parcels.recall, s.fpr ?? parcels.fpr);
  const fraud = c.tp + c.fn;
  const honest = c.fp + c.tn;
  const forOdds = c.tp * lr;
  return (
    <>
      <h3>A second clue</h3>
      <Control label="Second check flags fraud (sensitivity)" value={r2} options={parcels.recalls} onChange={(x) => update((v) => ({ ...v, recall2: x }))} />
      <Control label="Second check flags honest (false-positive rate)" value={f2} options={parcels.fprs} onChange={(x) => update((v) => ({ ...v, fpr2: x }))} />
      <p className="small">
        Second check: flags {pct(r2)} of fraud (sensitivity) and {pct(f2)} of honest transactions (false-positive rate). Assumed independent of the first clue, given whether the transaction is really fraud.
      </p>
      <ol className="small update-lines" aria-live="polite">
        <li>
          Before the second clue: P(fraud) = {c.tp} / {flagged} ≈ {pct(prior)}, the Count’s answer.
        </li>
        <li>
          Bayes with the second clue: P(fraud | both) = {num(r2)} · {c.tp}/{flagged} ÷ ({num(r2)} · {c.tp}/{flagged} + {num(f2)} · {c.fp}/{flagged}) ≈ <b>{pct(u.p, 2)}</b>.
        </li>
        <li>
          The same in odds: {ratio(c.tp, c.fp)} × {num(lr)} = {ratio(forOdds, c.fp)}, so{' '}
          {Math.abs(forOdds - Math.round(forOdds)) < 1e-9 ? (
            <>
              {Math.round(forOdds)} / {Math.round(forOdds) + c.fp}
            </>
          ) : (
            <>
              {num(forOdds)} / {num(forOdds + c.fp)}
            </>
          )}{' '}
          ≈ {pct(u.p, 2)}. The first clue did the same: {ratio(fraud, honest)} × {num(lr1)} = {ratio(fraud * lr1, honest)}.
        </li>
      </ol>
      <p className="small note">{parcels.text.assumption}</p>
      <p className="small">
        <b>{parcels.text.motto}</b>
      </p>
    </>
  );
}
