import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { accuracy, cheapest, confusion, cost, falsePositiveRate, precision, recall } from '../../domain/models';
import { thresholdPrompt } from '../../domain/prompts';
import { pct } from './ParcelMap';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Gate = NonNullable<StudyKit['gate']>;

const DEFAULT_T = 0.5;
const NEVER = Infinity;
const share = (x: number | null) => (x === null ? '—' : pct(x));

/**
 * The Threshold Gate (ADR 0020, proposal §8.2): a model's probabilities, a
 * gate that says yes when p ≥ t, and the count of what gets through. Only
 * counting: nothing is trained, and nothing is kept past the visit.
 */
export function ThresholdGate({ gate, s, update, journal }: { gate: Gate; s: Visit['gate']; update: Update<'gate'>; journal?: { label: string; go(): void } }) {
  const station = gate.stations.find((x) => x.id === s.station) ?? gate.stations[0]!;
  const set = station.id === 'imbalanced' ? gate.imbalanced : gate.balanced;
  const t = s.t ?? DEFAULT_T;
  const profile = gate.costs.find((c) => c.id === s.cost) ?? gate.costs[0]!;
  const c = confusion(set.positives, set.negatives, t);
  const best = cheapest(set.positives, set.negatives, gate.thresholds, profile.fp, profile.fn);
  const never = confusion(set.positives, set.negatives, NEVER);
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => thresholdPrompt(), []);
  const ti = gate.thresholds.indexOf(t);

  return (
    <>
      <h2 id="ipanel-title">The Threshold Gate</h2>
      <ol className="loop-stations" aria-label="The Threshold Gate, station by station">
        {gate.stations.map((x) => (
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

      {station.id === 'imbalanced' && (
        <table className="loop-table gate-never">
          <thead>
            <tr>
              <th scope="col" />
              <th scope="col">Accuracy</th>
              <th scope="col">Precision</th>
              <th scope="col">Recall</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Always say no</th>
              <td className="ok">{pct(accuracy(never))}</td>
              <td>{share(precision(never))}</td>
              <td className="bad">{pct(recall(never))}</td>
            </tr>
          </tbody>
        </table>
      )}

      <Strip positives={set.positives} negatives={set.negatives} t={t} />
      <div className="loop-readout">
        <label className="small" htmlFor="gate-t">
          Threshold: {t === NEVER ? <b>always say no</b> : <b>t = {t.toFixed(2)}</b>} · yes when p ≥ t
        </label>
        <input
          id="gate-t"
          type="range"
          min={0}
          max={gate.thresholds.length - 1}
          step={1}
          value={ti < 0 ? gate.thresholds.length - 1 : ti}
          onChange={(e) => update((v) => ({ ...v, t: gate.thresholds[Number(e.target.value)]! }))}
        />
        {station.id === 'imbalanced' && (
          <div className="form-row">
            <span />
            <button type="button" className="ghost" aria-pressed={t === NEVER} onClick={() => update((v) => ({ ...v, t: NEVER }))}>
              Always say no
            </button>
          </div>
        )}
      </div>

      <div className="gate-grid">
        <table className="loop-table confusion" aria-label="Confusion matrix">
          <thead>
            <tr>
              <th scope="col" />
              <th scope="col">Said yes</th>
              <th scope="col">Said no</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Positive</th>
              <td className="ok">TP {c.tp}</td>
              <td className="bad">FN {c.fn}</td>
            </tr>
            <tr>
              <th scope="row">Negative</th>
              <td className="bad">FP {c.fp}</td>
              <td className="ok">TN {c.tn}</td>
            </tr>
          </tbody>
        </table>
        <dl className="gate-metrics">
          <div>
            <dt>Accuracy</dt>
            <dd>{pct(accuracy(c))}</dd>
          </div>
          <div>
            <dt>Precision</dt>
            <dd>{share(precision(c))}</dd>
          </div>
          <div>
            <dt>Recall</dt>
            <dd>{pct(recall(c))}</dd>
          </div>
          <div>
            <dt>False-positive rate</dt>
            <dd>{pct(falsePositiveRate(c))}</dd>
          </div>
        </dl>
      </div>

      <div className="form-row">
        <span className="small">What a mistake costs:</span>
        <Segmented label="What a mistake costs" value={profile.id} options={gate.costs.map((x) => [x.id, x.label] as const)} onChange={(x) => update((v) => ({ ...v, cost: x }))} />
      </div>
      <p className="small">
        Cost here: {profile.fp} × FP + {profile.fn} × FN = <b>{cost(c, profile.fp, profile.fn)}</b> · cheapest on this gate: t = {best.t.toFixed(2)}, cost {best.cost}.{' '}
        <button type="button" className="link" onClick={() => update((v) => ({ ...v, t: best.t }))}>
          Move the gate there
        </button>
      </p>
      <p className="small">{station.id === 'imbalanced' ? gate.text.imbalanced : profile.fn > profile.fp ? gate.text.cost : gate.text.balanced}</p>
      <p className="small muted">{gate.text.bridge}</p>

      <p className="small">
        Further reading:{' '}
        <a href={gate.reference.url} target="_blank" rel="noreferrer noopener">
          {gate.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>More threshold problems with an AI tutor</summary>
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

const W = 300;
const H = 92;
const PAD = { l: 10, r: 10 };

/** Each example as a dot on a 0–1 line, positives above and negatives below; right of the gate is a yes. */
function Strip({ positives, negatives, t }: { positives: readonly number[]; negatives: readonly number[]; t: number }) {
  const X = (p: number) => PAD.l + p * (W - PAD.l - PAD.r);
  /** Stack dots that share a spot so every example stays visible. */
  const rows = (ps: readonly number[]) => {
    const seen = new Map<string, number>();
    return ps.map((p) => {
      const k = p.toFixed(2);
      const i = seen.get(k) ?? 0;
      seen.set(k, i + 1);
      return { p, i };
    });
  };
  const gx = t === NEVER ? X(1) + 4 : X(t);
  return (
    <svg className="loop-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${positives.length} positives and ${negatives.length} negatives by probability; the gate at ${t === NEVER ? 'always no' : t.toFixed(2)}`}>
      <rect className="gate-yes" x={Math.min(gx, W - PAD.r)} y={4} width={Math.max(0, W - PAD.r - gx)} height={H - 22} />
      <line className="axis" x1={PAD.l} y1={H / 2 - 7} x2={W - PAD.r} y2={H / 2 - 7} />
      {rows(positives).map(({ p, i }, k) => (
        <circle key={`p${k}`} className={p >= t ? 'pos-dot yes' : 'pos-dot'} cx={X(p)} cy={H / 2 - 15 - i * 7} r={3} />
      ))}
      {rows(negatives).map(({ p, i }, k) => (
        <circle key={`n${k}`} className={p >= t ? 'neg-dot yes' : 'neg-dot'} cx={X(p)} cy={H / 2 + 1 + i * 7} r={3} />
      ))}
      <line className="gate-line" x1={gx} y1={2} x2={gx} y2={H - 18} />
      {[0, 0.5, 1].map((v) => (
        <text key={v} className="tick" x={X(v)} y={H - 4} textAnchor="middle">
          {v}
        </text>
      ))}
    </svg>
  );
}
